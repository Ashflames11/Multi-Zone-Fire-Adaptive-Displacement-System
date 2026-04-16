const express = require('express');
const SensorLog = require('./models/SensorLog');
const UserLocation = require('./models/UserLocation');

function createRoutes(systemService, io) {
  const router = express.Router();

  async function emitFirefighterView(snapshot) {
    const [trappedUsers, detectedUsers] = await Promise.all([
      UserLocation.find({ isTrapped: true }).sort({ updatedAt: -1 }).lean(),
      UserLocation.find().sort({ updatedAt: -1 }).limit(100).lean()
    ]);
    io.emit('firefighter:view', { trappedUsers, detectedUsers, snapshot });
  }

  router.get('/health', (_req, res) => res.json({ status: 'ok' }));

  router.get('/zones', (_req, res) => {
    res.json(systemService.getSnapshot() || { state: 'Idle State', zones: {} });
  });

  router.get('/path', (req, res) => {
    const from = req.query.from || 'zone1';
    const to = req.query.to;
    const algorithm = req.query.algorithm || 'dijkstra';
    const path = systemService.getPath(from, to, algorithm);
    res.json({ from, to: to || 'nearest-exit', algorithm, path, reachable: path.length > 0 });
  });

  router.post('/users/location', async (req, res, next) => {
    try {
      const { userId, name, zone, isTrapped, batteryLevel } = req.body;
      if (!userId || !zone) return res.status(400).json({ error: 'userId and zone required' });

      const user = await UserLocation.findOneAndUpdate(
        { userId },
        { userId, name, zone, isTrapped: Boolean(isTrapped), batteryLevel, updatedAt: new Date() },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );

      io.emit('user:location:updated', user);
      await emitFirefighterView(systemService.getSnapshot());
      res.status(201).json(user);
    } catch (err) {
      next(err);
    }
  });

  // Simple heartbeat endpoint that a phone can hit to report presence in a zone.
  router.post('/users/ping', async (req, res, next) => {
    try {
      const { userId, zone, name, isTrapped, batteryLevel } = req.body;
      if (!userId || !zone) return res.status(400).json({ error: 'userId and zone required' });

      const user = await UserLocation.findOneAndUpdate(
        { userId },
        {
          userId,
          zone,
          name: name || userId,
          isTrapped: typeof isTrapped === 'boolean' ? isTrapped : false,
          batteryLevel,
          updatedAt: new Date()
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );

      io.emit('user:ping', user);
      await emitFirefighterView(systemService.getSnapshot());
      res.json({ ok: true, user });
    } catch (err) {
      next(err);
    }
  });

  // Browser-friendly ping endpoint for quick phone testing via URL.
  router.get('/users/ping', async (req, res, next) => {
    try {
      const { userId, zone, name, isTrapped, batteryLevel } = req.query;
      if (!userId || !zone) return res.status(400).json({ error: 'userId and zone required' });

      const user = await UserLocation.findOneAndUpdate(
        { userId: String(userId) },
        {
          userId: String(userId),
          zone: String(zone),
          name: name ? String(name) : String(userId),
          isTrapped: String(isTrapped || '').toLowerCase() === 'true',
          batteryLevel: batteryLevel == null ? undefined : Number(batteryLevel),
          updatedAt: new Date()
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );

      io.emit('user:ping', user);
      await emitFirefighterView(systemService.getSnapshot());
      res.json({ ok: true, user });
    } catch (err) {
      next(err);
    }
  });

  router.get('/users/trapped', async (_req, res, next) => {
    try {
      const users = await UserLocation.find({ isTrapped: true }).sort({ updatedAt: -1 }).lean();
      res.json(users);
    } catch (err) {
      next(err);
    }
  });

  router.get('/logs', async (req, res, next) => {
    try {
      const limit = Math.min(Number(req.query.limit || 100), 500);
      const logs = await SensorLog.find().sort({ createdAt: -1 }).limit(limit).lean();
      res.json(logs);
    } catch (err) {
      next(err);
    }
  });

  router.get('/users/detected', async (req, res, next) => {
    try {
      const withinSeconds = Math.min(Number(req.query.withinSeconds || 120), 3600);
      const since = new Date(Date.now() - withinSeconds * 1000);
      const users = await UserLocation.find({ updatedAt: { $gte: since } }).sort({ updatedAt: -1 }).lean();
      res.json(users);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { createRoutes };
