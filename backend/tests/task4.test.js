const { before, after, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");

process.env.MONGO_URI = "mongodb://127.0.0.1:27017/swiftparcel_test_task4";
process.env.JWT_SECRET = "task4_test_secret_key";

const connectDB = require("../config/db");
const app = require("../server");
const Customer = require("../models/Customer");
const Hub = require("../models/Hub");
const Parcel = require("../models/Parcel");

let server;
let baseUrl;
let operationalHubId;
let offlineHubId;
let ownerToken;
let otherCustomerToken;
let agentToken;
let parcelId;

before(async () => {
  await connectDB(process.env.MONGO_URI);
  await Promise.all([
    Customer.deleteMany({}),
    Hub.deleteMany({}),
    Parcel.deleteMany({}),
  ]);
  await Parcel.syncIndexes();

  const opHub = await Hub.create({
    name: "Ahmedabad Central Hub",
    city: "Ahmedabad",
    pincode: "380001",
    isOperational: true,
  });
  operationalHubId = opHub._id.toString();

  const offHub = await Hub.create({
    name: "Rajkot Regional Hub",
    city: "Rajkot",
    pincode: "360001",
    isOperational: false,
  });
  offlineHubId = offHub._id.toString();

  const agentHash = await bcrypt.hash("Agent@123", 10);
  await Customer.create({
    name: "Agent Neha",
    email: "agent.t4@swiftparcel.com",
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
      name: "Owner User",
      email: "owner.t4@swiftparcel.com",
      password: "Password@123",
    }),
  });
  const ownerLogin = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "owner.t4@swiftparcel.com",
      password: "Password@123",
    }),
  });
  ownerToken = (await ownerLogin.json()).token;

  await fetch(`${baseUrl}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Other User",
      email: "other.t4@swiftparcel.com",
      password: "Password@123",
    }),
  });
  const otherLogin = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "other.t4@swiftparcel.com",
      password: "Password@123",
    }),
  });
  otherCustomerToken = (await otherLogin.json()).token;

  const agentLogin = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "agent.t4@swiftparcel.com",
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

describe("Task 4: MongoDB Schemas, Indexing & Business Logic", () => {
  it("defines compound index { customerId: 1, createdAt: -1 } on Parcel", async () => {
    const indexes = await Parcel.collection.indexes();
    const hasCompound = indexes.some(
      (idx) => idx.key && idx.key.customerId === 1 && idx.key.createdAt === -1
    );
    assert.equal(hasCompound, true);
  });

  it("rejects non-operational, missing and invalid hub IDs and ValidationError weights", async () => {
    const nonOpRes = await fetch(`${baseUrl}/parcels`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        originHubId: offlineHubId,
        destinationCity: "Surat",
        weightKg: 2,
        serviceType: "express",
      }),
    });
    assert.equal(nonOpRes.status, 400);

    const castRes = await fetch(`${baseUrl}/parcels`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        originHubId: "not-a-valid-objectid",
        destinationCity: "Surat",
        weightKg: 2,
        serviceType: "express",
      }),
    });
    assert.equal(castRes.status, 400);

    const missingHubId = new mongoose.Types.ObjectId().toString();
    const notFoundRes = await fetch(`${baseUrl}/parcels`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        originHubId: missingHubId,
        destinationCity: "Surat",
        weightKg: 2,
        serviceType: "express",
      }),
    });
    assert.equal(notFoundRes.status, 404);

    const overweightRes = await fetch(`${baseUrl}/parcels`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        originHubId: operationalHubId,
        destinationCity: "Surat",
        weightKg: 45,
        serviceType: "standard",
      }),
    });
    assert.equal(overweightRes.status, 400);
  });

  it("calculates server charge (2 kg express = 135), ignores client charge, and generates SP trackingId", async () => {
    const res = await fetch(`${baseUrl}/parcels`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        originHubId: operationalHubId,
        destinationCity: "Pune",
        weightKg: 2,
        serviceType: "express",
        charge: 1,
      }),
    });
    const body = await res.json();
    assert.equal(res.status, 201);
    assert.equal(body.parcel.charge, 135);
    assert.match(body.parcel.trackingId, /^SP\d+$/);
    parcelId = body.parcel._id;
  });

  it("populates originHubId (name, city) and sorts newest first on GET /parcels/my", async () => {
    const secondRes = await fetch(`${baseUrl}/parcels`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        originHubId: operationalHubId,
        destinationCity: "Mumbai",
        weightKg: 1,
        serviceType: "standard",
      }),
    });
    const secondParcel = (await secondRes.json()).parcel;
    assert.equal(secondParcel.charge, 70);

    const myRes = await fetch(`${baseUrl}/parcels/my`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    const myBody = await myRes.json();
    assert.equal(myRes.status, 200);
    assert.equal(myBody.parcels.length, 2);
    assert.equal(myBody.parcels[0]._id, secondParcel._id);
    assert.equal(myBody.parcels[0].originHubId.name, "Ahmedabad Central Hub");
    assert.equal(myBody.parcels[0].originHubId.city, "Ahmedabad");
  });

  it("enforces owner-only cancellation on booked parcels and sequential status updates", async () => {
    const otherCancel = await fetch(`${baseUrl}/parcels/${parcelId}/cancel`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${otherCustomerToken}` },
    });
    assert.equal(otherCancel.status, 403);

    const skipStatus = await fetch(`${baseUrl}/parcels/${parcelId}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${agentToken}`,
      },
      body: JSON.stringify({ status: "delivered" }),
    });
    assert.equal(skipStatus.status, 400);

    const step1 = await fetch(`${baseUrl}/parcels/${parcelId}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${agentToken}`,
      },
      body: JSON.stringify({ status: "in-transit" }),
    });
    assert.equal(step1.status, 200);

    const cancelAfterTransit = await fetch(`${baseUrl}/parcels/${parcelId}/cancel`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(cancelAfterTransit.status, 400);

    const backward = await fetch(`${baseUrl}/parcels/${parcelId}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${agentToken}`,
      },
      body: JSON.stringify({ status: "booked" }),
    });
    assert.equal(backward.status, 400);

    const step2 = await fetch(`${baseUrl}/parcels/${parcelId}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${agentToken}`,
      },
      body: JSON.stringify({ status: "out-for-delivery" }),
    });
    assert.equal(step2.status, 200);

    const step3 = await fetch(`${baseUrl}/parcels/${parcelId}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${agentToken}`,
      },
      body: JSON.stringify({ status: "delivered" }),
    });
    assert.equal(step3.status, 200);
  });
});
