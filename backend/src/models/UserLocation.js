const mongoose = require('mongoose');

const userLocationSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true },
  name: String,
  zone: { type: String, required: true },
  isTrapped: { type: Boolean, default: false },
  batteryLevel: Number,
  updatedAt: { type: Date, default: Date.now }
}, { versionKey: false });

module.exports = mongoose.model('UserLocation', userLocationSchema);
