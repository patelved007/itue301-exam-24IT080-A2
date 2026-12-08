const Hub = require("../models/Hub");

async function getHubs(req, res, next) {
  try {
    const hubs = await Hub.find().sort({ name: 1 });
    return res.status(200).json({
      success: true,
      hubs,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateHub(req, res, next) {
  try {
    const { id } = req.params;
    const updates = {};

    if (typeof req.body.isOperational === "boolean") {
      updates.isOperational = req.body.isOperational;
    }
    if (typeof req.body.name === "string" && req.body.name.trim()) {
      updates.name = req.body.name.trim();
    }
    if (typeof req.body.city === "string" && req.body.city.trim()) {
      updates.city = req.body.city.trim();
    }
    if (typeof req.body.pincode === "string" && req.body.pincode.trim()) {
      updates.pincode = req.body.pincode.trim();
    }

    const hub = await Hub.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });

    if (!hub) {
      return res.status(404).json({
        success: false,
        message: "Hub not found.",
      });
    }

    return res.status(200).json({
      success: true,
      hub,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getHubs,
  updateHub,
};
