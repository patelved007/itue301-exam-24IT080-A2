const { before, after, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");

process.env.MONGO_URI = "mongodb://127.0.0.1:27017/swiftparcel_test_task5";
process.env.JWT_SECRET = "task5_test_secret_key";

const connectDB = require("../config/db");
const app = require("../server");
const Customer = require("../models/Customer");
const Hub = require("../models/Hub");
const Parcel = require("../models/Parcel");
const parcelEvents = require("../events/parcelEvents");
const { cache } = require("../controllers/hubController");

let server;
let baseUrl;
let hubId;
let customerToken;
let agentToken;

before(async () => {
  await connectDB(process.env.MONGO_URI);
  await Promise.all([
    Customer.deleteMany({}),
    Hub.deleteMany({}),
    Parcel.deleteMany({}),
  ]);
  cache.flushAll();

  const hub = await Hub.create({
    name: "Ahmedabad Central Hub",
    city: "Ahmedabad",
    pincode: "380001",
    isOperational: true,
  });
  hubId = hub._id.toString();

  const agentHash = await bcrypt.hash("Agent@123", 10);
  await Customer.create({
    name: "Agent Neha",
    email: "agent.t5@swiftparcel.com",
    password: agentHash,
    role: "agent",
  });

  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
      resolve();
    });
  });

  await fetch(`${baseUrl}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Customer T5",
      email: "cust.t5@swiftparcel.com",
      password: "Password@123",
    }),
  });
  const custLogin = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "cust.t5@swiftparcel.com",
      password: "Password@123",
    }),
  });
  customerToken = (await custLogin.json()).token;

  const agentLogin = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "agent.t5@swiftparcel.com",
      password: "Agent@123",
    }),
  });
  agentToken = (await agentLogin.json()).token;
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe("Task 5: node-cache & EventEmitter Background Processing", () => {
  it("returns X-Cache MISS then HIT, invalidates on PATCH /hubs/:id, and measures actual latencies", async () => {
    const missTimes = [];
    const hitTimes = [];

    for (let i = 0; i < 3; i += 1) {
      cache.del("hubs:all");
      const start = performance.now();
      const res = await fetch(`${baseUrl}/hubs`);
      await res.json();
      const elapsed = Number((performance.now() - start).toFixed(2));
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("x-cache"), "MISS");
      missTimes.push(elapsed);
    }

    for (let i = 0; i < 3; i += 1) {
      const start = performance.now();
      const res = await fetch(`${baseUrl}/hubs`);
      await res.json();
      const elapsed = Number((performance.now() - start).toFixed(2));
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("x-cache"), "HIT");
      hitTimes.push(elapsed);
    }

    const patchRes = await fetch(`${baseUrl}/hubs/${hubId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${agentToken}`,
      },
      body: JSON.stringify({ isOperational: false }),
    });
    assert.equal(patchRes.status, 200);

    const afterPatch = await fetch(`${baseUrl}/hubs`);
    const afterPatchBody = await afterPatch.json();
    assert.equal(afterPatch.headers.get("x-cache"), "MISS");
    assert.equal(afterPatchBody.hubs[0].isOperational, false);

    // Restore operational state
    await fetch(`${baseUrl}/hubs/${hubId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${agentToken}`,
      },
      body: JSON.stringify({ isOperational: true }),
    });

    const missAvg = (missTimes.reduce((a, b) => a + b, 0) / 3).toFixed(2);
    const hitAvg = (hitTimes.reduce((a, b) => a + b, 0) / 3).toFixed(2);
    console.log("CACHE_MEASUREMENTS_MISS_MS:", JSON.stringify(missTimes), "AVG:", missAvg);
    console.log("CACHE_MEASUREMENTS_HIT_MS:", JSON.stringify(hitTimes), "AVG:", hitAvg);
  });

  it("emits parcel-booked asynchronously so 201 returns before [NOTIFY] done", async () => {
    const logs = [];
    const origLog = console.log;
    console.log = (...args) => {
      logs.push(args.join(" "));
      origLog(...args);
    };

    try {
      const start = performance.now();
      const res = await fetch(`${baseUrl}/parcels`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${customerToken}`,
        },
        body: JSON.stringify({
          originHubId: hubId,
          destinationCity: "Vadodara",
          weightKg: 2,
          serviceType: "express",
        }),
      });
      const elapsed = performance.now() - start;
      assert.equal(res.status, 201);
      assert.ok(elapsed < 1000, `Expected immediate 201, took ${elapsed}ms`);

      await new Promise((resolve) => setTimeout(resolve, 2200));

      const startIdx = logs.findIndex((l) => l.includes("[NOTIFY] start"));
      const postIdx = logs.findIndex((l) => l.includes("[POST /api/v1/parcels] 201"));
      const doneIdx = logs.findIndex((l) => l.includes("[NOTIFY] done"));

      assert.ok(startIdx !== -1, "Missing [NOTIFY] start log");
      assert.ok(postIdx !== -1, "Missing [POST /api/v1/parcels] 201 log");
      assert.ok(doneIdx !== -1, "Missing [NOTIFY] done log");
      assert.ok(startIdx < doneIdx && postIdx < doneIdx, "201 response must finish before [NOTIFY] done");
    } finally {
      console.log = origLog;
    }
  });

  it("catches and logs listener errors safely without throwing", () => {
    const errors = [];
    const origErr = console.error;
    console.error = (...args) => errors.push(args.join(" "));
    try {
      assert.doesNotThrow(() => {
        parcelEvents.emit("parcel-booked", null);
      });
      assert.ok(errors.some((e) => e.includes("[NOTIFY] listener error")));
    } finally {
      console.error = origErr;
    }
  });
});
