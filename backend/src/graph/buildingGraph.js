const graph = {
  zone1: ['zone2', 'exitA'],
  zone2: ['zone1', 'zone3', 'exitA', 'exitB'],
  zone3: ['zone2', 'exitB'],
  exitA: ['zone1', 'zone2'],
  exitB: ['zone2', 'zone3']
};

module.exports = { graph };
