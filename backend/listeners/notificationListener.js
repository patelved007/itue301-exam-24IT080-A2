const parcelEvents = require("../events/parcelEvents");

let isRegistered = false;

function handleParcelBooked(payload) {
  try {
    if (!payload || !payload.trackingId) {
      throw new Error("Missing parcel-booked event payload.");
    }

    const { trackingId, destinationCity, customerEmail } = payload;
    console.log(
      `[NOTIFY] start ${new Date().toISOString()} | trackingId=${trackingId} destination=${destinationCity} email=${customerEmail}`
    );

    const timer = setTimeout(() => {
      try {
        console.log(
          `[NOTIFY] done ${new Date().toISOString()} | SMS dispatched for ${trackingId} to ${customerEmail}`
        );
      } catch (innerErr) {
        console.error("[NOTIFY] error during completion:", innerErr.message);
      }
    }, 2000);
    if (timer.unref) {
      timer.unref();
    }
  } catch (err) {
    console.error("[NOTIFY] listener error:", err.message);
  }
}

function registerNotificationListener() {
  if (isRegistered) {
    return;
  }
  parcelEvents.on("parcel-booked", handleParcelBooked);
  isRegistered = true;
}

module.exports = {
  registerNotificationListener,
  handleParcelBooked,
};
