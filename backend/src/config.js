require('dotenv').config();

module.exports = {
  port: Number(process.env.PORT || 4000),
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/fire_system',
  mqttUrl: process.env.MQTT_URL || 'mqtt://broker.hivemq.com:1883',
  mqttTopic: process.env.MQTT_TOPIC || 'building/fire/sensors',
  frontendOrigin: process.env.FRONTEND_ORIGIN || '*',
  thresholds: {
    tempHigh: Number(process.env.TEMP_HIGH_THRESHOLD || 45),
    tempRise: Number(process.env.TEMP_RISE_THRESHOLD || 8),
    smokeHigh: Number(process.env.SMOKE_HIGH_THRESHOLD || 350)
  }
};
