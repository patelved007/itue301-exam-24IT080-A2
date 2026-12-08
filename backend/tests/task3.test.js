const { before, after, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

process.env.MONGO_URI = "mongodb://127.0.0.1:27017/swiftparcel_test_task3";
process.env.JWT_SECRET = "task3_test_secret_key";

const connectDB = require("../config/db");
const app = require("../server");
const Customer = require("../models/Customer");
const Hub = require("../models/Hub");
const Parcel = require("../models/Parcel");

let server;
let baseUrl;
let customerToken;
let agentToken;
let hubId;
let parcelId;

before(async () => {
  await connectDB(process.env.MONGO_URI);
  await Promise.all([
    Customer.deleteMany({}),
    Hub.deleteMany({}),
    Parcel.deleteMany({}),
  ]);

  const hub = await Hub.create({
    name: "Ahmedabad Hub",
    city: "Ahmedabad",
    pincode: "380001",
    isOperational: true,
  });
  hubId = hub._id.toString();

  const agentHash = await bcrypt.hash("Agent@123", 10);
  await Customer.create({
    name: "Agent Neha",
    email: "agent.test@swiftparcel.com",
    password: agentHash,
    phone: "9876543210",
    role: "agent",
  });

  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}/api/v1`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe("Task 3: Express REST API, Middleware & JWT Authentication", () => {
  it("POST /auth/register creates customer, forces role customer, omits password, rejects duplicate", async () => {
    const res = await fetch(`${baseUrl}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Aarav Shah",
        email: "aarav.test@swiftparcel.com",
        password: "Password@123",
        phone: "9999999999",
        role: "admin",
      }),
    });
    const body = await res.json();
    assert.equal(res.status, 201);
    assert.equal(body.success, true);
    assert.equal(body.customer.role, "customer");
    assert.equal(body.customer.password, undefined);

    const dupRes = await fetch(`${baseUrl}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Aarav Dup",
        email: "aarav.test@swiftparcel.com",
        password: "Password@123",
      }),
    });
    assert.equal(dupRes.status, 409);
  });

  it("POST /auth/login verifies bcrypt password, issues 1h JWT with id & role", async () => {
    const badRes = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "aarav.test@swiftparcel.com",
        password: "WrongPassword",
      }),
    });
    assert.equal(badRes.status, 401);

    const custRes = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "aarav.test@swiftparcel.com",
        password: "Password@123",
      }),
    });
    const custBody = await custRes.json();
    assert.equal(custRes.status, 200);
    assert.equal(custBody.customer.password, undefined);
    customerToken = custBody.token;

    const decoded = jwt.verify(customerToken, process.env.JWT_SECRET);
    assert.ok(decoded.id);
    assert.equal(decoded.role, "customer");
    assert.equal(decoded.exp - decoded.iat, 3600);

    const agentRes = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "agent.test@swiftparcel.com",
        password: "Agent@123",
      }),
    });
    const agentBody = await agentRes.json();
    assert.equal(agentRes.status, 200);
    agentToken = agentBody.token;
  });

  it("authGuard rejects missing, invalid and expired tokens with 401", async () => {
    const missing = await fetch(`${baseUrl}/parcels/my`);
    assert.equal(missing.status, 401);

    const invalid = await fetch(`${baseUrl}/parcels/my`, {
      headers: { Authorization: "Bearer invalid.jwt.token" },
    });
    assert.equal(invalid.status, 401);

    const expiredToken = jwt.sign(
      { id: "123", role: "customer" },
      process.env.JWT_SECRET,
      { expiresIn: -10 }
    );
    const expired = await fetch(`${baseUrl}/parcels/my`, {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    assert.equal(expired.status, 401);
  });

  it("validateParcel rejects invalid payloads with 400 before DB ops", async () => {
    const res = await fetch(`${baseUrl}/parcels`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({
        originHubId: hubId,
        destinationCity: "",
        weightKg: "not-a-number",
        serviceType: "overnight",
      }),
    });
    const body = await res.json();
    assert.equal(res.status, 400);
    assert.equal(body.success, false);
    assert.equal(body.stack, undefined);
  });

  it("supports all remaining endpoints with role authorization (403/200/201/404)", async () => {
    const hubsRes = await fetch(`${baseUrl}/hubs`);
    assert.equal(hubsRes.status, 200);

    const forbidHub = await fetch(`${baseUrl}/hubs/${hubId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({ isOperational: false }),
    });
    assert.equal(forbidHub.status, 403);

    const createParcel = await fetch(`${baseUrl}/parcels`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({
        originHubId: hubId,
        destinationCity: "Surat",
        weightKg: 2,
        serviceType: "express",
      }),
    });
    const createdBody = await createParcel.json();
    assert.equal(createParcel.status, 201);
    parcelId = createdBody.parcel._id;

    const myRes = await fetch(`${baseUrl}/parcels/my`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(myRes.status, 200);

    const forbidStatus = await fetch(`${baseUrl}/parcels/${parcelId}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({ status: "in-transit" }),
    });
    assert.equal(forbidStatus.status, 403);

    const agentStatus = await fetch(`${baseUrl}/parcels/${parcelId}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${agentToken}`,
      },
      body: JSON.stringify({ status: "in-transit" }),
    });
    assert.equal(agentStatus.status, 200);

    const agentHub = await fetch(`${baseUrl}/hubs/${hubId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${agentToken}`,
      },
      body: JSON.stringify({ isOperational: true }),
    });
    assert.equal(agentHub.status, 200);

    const unknownRes = await fetch(`${baseUrl}/unknown-route`);
    const unknownBody = await unknownRes.json();
    assert.equal(unknownRes.status, 404);
    assert.equal(unknownBody.success, false);
    assert.equal(unknownBody.stack, undefined);
  });
});
