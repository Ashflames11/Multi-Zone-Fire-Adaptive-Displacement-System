function classifyZone(zone, prevTemp, thresholds) {
  const flame = Number(zone?.flame || 0);
  const temp = Number(zone?.temp || 0);
  const rise = prevTemp != null ? temp - prevTemp : 0;

  const danger = flame === 1 || temp >= thresholds.tempHigh || rise >= thresholds.tempRise;
  const warning = !danger && temp >= thresholds.tempHigh - 5;

  return { flame, temp, status: danger ? 'danger' : warning ? 'warning' : 'safe' };
}

function evaluatePayload(payload, previousSnapshot, thresholds) {
  const prevZones = previousSnapshot?.zones || {};
  const zones = {
    zone1: classifyZone(payload.zone1, prevZones.zone1?.temp, thresholds),
    zone2: classifyZone(payload.zone2, prevZones.zone2?.temp, thresholds),
    zone3: classifyZone(payload.zone3, prevZones.zone3?.temp, thresholds)
  };

  const smoke = Number(payload.smoke || 0);
  const smokeWarning = smoke >= thresholds.smokeHigh;
  if (smokeWarning) {
    Object.keys(zones).forEach((k) => {
      if (zones[k].status === 'safe') zones[k].status = 'warning';
    });
  }

  const unsafeZones = Object.entries(zones).filter(([, z]) => z.status === 'danger').map(([k]) => k);
  const safeZones = Object.entries(zones).filter(([, z]) => z.status !== 'danger').map(([k]) => k);

  return { zones, smoke, smokeWarning, unsafeZones, safeZones };
}

module.exports = { evaluatePayload };
