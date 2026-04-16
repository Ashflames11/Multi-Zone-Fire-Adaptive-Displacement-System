# Database Schema

## SensorLog
- deviceId: String
- smoke: Number
- state: String
- unsafeZones: [String]
- safeZones: [String]
- recommendedPath: [String]
- zones: { zone1, zone2, zone3 }
- createdAt: Date

## UserLocation
- userId: String (unique)
- name: String
- zone: String
- isTrapped: Boolean
- batteryLevel: Number
- updatedAt: Date
