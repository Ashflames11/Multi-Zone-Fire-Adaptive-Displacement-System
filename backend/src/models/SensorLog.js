const mongoose = require('mongoose');

const zoneSchema = new mongoose.Schema({
  flame: Number,
  temp: Number,
  status: String
}, { _id: false });

const sensorLogSchema = new mongoose.Schema({
  deviceId: String,
  smoke: Number,
  state: String,
  unsafeZones: [String],
  safeZones: [String],
  recommendedPath: [String],
  zones: {
    zone1: zoneSchema,
    zone2: zoneSchema,
    zone3: zoneSchema
  },
  createdAt: { type: Date, default: Date.now }
}, { versionKey: false });

module.exports = mongoose.model('SensorLog', sensorLogSchema);
