const { graph } = require('../graph/buildingGraph');
const { bfsSafestPath, dijkstraSafestPath } = require('../graph/pathfinding');
const { evaluatePayload } = require('./hazardService');
const { resolveState } = require('./stateMachine');

class SystemService {
  constructor(thresholds) {
    this.thresholds = thresholds;
    this.lastSnapshot = null;
    this.exits = ['exitA', 'exitB'];
  }

  getNodeRiskWeights(zones) {
    return {
      zone1: zones.zone1?.status === 'warning' ? 3 : 0,
      zone2: zones.zone2?.status === 'warning' ? 3 : 0,
      zone3: zones.zone3?.status === 'warning' ? 3 : 0,
      exitA: 0,
      exitB: 0
    };
  }

  process(payload) {
    const hazard = evaluatePayload(payload, this.lastSnapshot, this.thresholds);
    const previousState = this.lastSnapshot?.state;
    const state0 = resolveState(hazard.unsafeZones.length, hazard.smokeWarning, previousState);
    const blocked = new Set(hazard.unsafeZones);
    const riskWeights = this.getNodeRiskWeights(hazard.zones);
    const recommendedPath = dijkstraSafestPath(
      graph,
      'zone1',
      this.exits,
      blocked,
      (node) => riskWeights[node] || 0
    );
    const fallbackPath = bfsSafestPath(graph, 'zone1', this.exits, blocked);

    let state = state0;
    if (
      ['Fire Detection State', 'Alert State', 'Recovery State'].includes(state0) &&
      recommendedPath.length === 0
    ) {
      state = 'Path Decision State';
    } else if (
      ['Fire Detection State', 'Alert State', 'Recovery State'].includes(state0) &&
      recommendedPath.length > 0
    ) {
      state = 'Guidance State';
    }

    this.lastSnapshot = {
      deviceId: payload.deviceId || 'esp8266',
      state,
      smoke: hazard.smoke,
      zones: hazard.zones,
      unsafeZones: hazard.unsafeZones,
      safeZones: hazard.safeZones,
      recommendedPath,
      recommendedPathBfs: fallbackPath,
      updatedAt: new Date().toISOString()
    };

    return this.lastSnapshot;
  }

  getSnapshot() {
    return this.lastSnapshot;
  }

  getPath(from, to, algorithm = 'dijkstra') {
    const blocked = new Set(this.lastSnapshot?.unsafeZones || []);
    const exits = to ? [to] : this.exits;
    const zones = this.lastSnapshot?.zones || {};
    const riskWeights = this.getNodeRiskWeights(zones);
    if (algorithm === 'bfs') return bfsSafestPath(graph, from, exits, blocked);
    return dijkstraSafestPath(graph, from, exits, blocked, (node) => riskWeights[node] || 0);
  }
}

module.exports = { SystemService };
