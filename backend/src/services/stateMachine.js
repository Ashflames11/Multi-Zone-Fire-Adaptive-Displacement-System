function resolveState(zoneDangerCount, smokeWarning, previousState) {
  if (zoneDangerCount === 0 && !smokeWarning) {
    if (previousState && previousState !== 'Idle State' && previousState !== 'Monitoring State') {
      return 'Recovery State';
    }
    return previousState ? 'Monitoring State' : 'Idle State';
  }
  if (zoneDangerCount >= 2) return 'Emergency State';
  if (zoneDangerCount >= 1) return 'Fire Detection State';
  if (smokeWarning) return 'Alert State';
  return 'Idle State';
}

module.exports = { resolveState };
