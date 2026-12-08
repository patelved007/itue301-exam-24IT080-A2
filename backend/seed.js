require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const connectDB = require("./config/db");
const Hub = require("./models/Hub");
const Customer = require("./models/Customer");

const SEED_HUBS = [
  {
    name: "Ahmedabad Central Hub",
    city: "Ahmedabad",
    pincode: "380001",
    isOperational: true,
  },
  {
    name: "Surat South Hub",
    city: "Surat",
    pincode: "395003",
    isOperational: true,
  },
  {
    name: "Vadodara Express Hub",
    city: "Vadodara",
    pincode: "390001",
    isOperational: true,
  },
  {
    name: "Rajkot Regional Hub",
    city: "Rajkot",
    pincode: "360001",
    isOperational: false,
  },
];

async function seedDatabase() {
  await connectDB();

  for (const hub of SEED_HUBS) {
    await Hub.findOneAndUpdate(
      { name: hub.name, city: hub.city },
      { $set: hub },
      { upsert: true, new: true, runValidators: true }
    );
  }

  const customerPassword = await bcrypt.hash("Swift@123", 10);
  await Customer.findOneAndUpdate(
    { email: "customer@swiftparcel.com" },
    {
      $setOnInsert: {
        name: "Aarav Shah",
        email: "customer@swiftparcel.com",
        password: customerPassword,
        phone: "9876543210",
        role: "customer",
      },
    },
    { upsert: true, new: true }
  );

  const agentPassword = await bcrypt.hash("Swift@123", 10);
  await Customer.findOneAndUpdate(
    { email: "agent@swiftparcel.com" },
    {
      $setOnInsert: {
        name: "Neha Joshi",
        email: "agent@swiftparcel.com",
        password: agentPassword,
        phone: "9876501234",
        role: "agent",
      },
    },
    { upsert: true, new: true }
  );

  const totalHubs = await Hub.countDocuments();
  console.log(`Seed complete. Total hubs in database: ${totalHubs}`);
  await mongoose.disconnect();
}

seedDatabase().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
