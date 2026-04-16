const express = require('express');
const http = require('http');
const mongoose = require('mongoose');
const cors = require('cors');
const { Server } = require('socket.io');

const config = require('./config');
const SensorLog = require('./models/SensorLog');
const UserLocation = require('./models/UserLocation');
const { createRoutes } = require('./routes');
const { initMqtt } = require('./mqttClient');
const { SystemService } = require('./services/systemService');

async function boot() {
  await mongoose.connect(config.mongodbUri);

  const app = express();
  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin: config.frontendOrigin } });

  const systemService = new SystemService(config.thresholds);

  app.use(cors());
  app.use(express.json());
  app.use(express.static('public'));
  app.use('/api', createRoutes(systemService, io));

  app.use((err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  io.on('connection', async (socket) => {
    socket.emit('system:update', systemService.getSnapshot() || { state: 'Idle State', zones: {} });
    const [trappedUsers, detectedUsers] = await Promise.all([
      UserLocation.find({ isTrapped: true }).sort({ updatedAt: -1 }).lean(),
      UserLocation.find().sort({ updatedAt: -1 }).limit(100).lean()
    ]);
    socket.emit('firefighter:view', { trappedUsers, detectedUsers, snapshot: systemService.getSnapshot() });
  });

  initMqtt({
    mqttUrl: config.mqttUrl,
    topic: config.mqttTopic,
    onMessage: async (payload) => {
      const snapshot = systemService.process(payload);
      await SensorLog.create({
        deviceId: snapshot.deviceId,
        smoke: snapshot.smoke,
        state: snapshot.state,
        unsafeZones: snapshot.unsafeZones,
        safeZones: snapshot.safeZones,
        recommendedPath: snapshot.recommendedPath,
        zones: snapshot.zones
      });

      io.emit('system:update', snapshot);
      const [trappedUsers, detectedUsers] = await Promise.all([
        UserLocation.find({ isTrapped: true }).sort({ updatedAt: -1 }).lean(),
        UserLocation.find().sort({ updatedAt: -1 }).limit(100).lean()
      ]);
      io.emit('firefighter:view', { trappedUsers, detectedUsers, snapshot });
    }
  });

  server.listen(config.port, () => {
    console.log(`Backend running on ${config.port}`);
  });
}

boot().catch((err) => {
  console.error('Boot failed', err);
  process.exit(1);
});
