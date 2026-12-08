const EventEmitter = require("events");

class ParcelEventEmitter extends EventEmitter {}

module.exports = new ParcelEventEmitter();
