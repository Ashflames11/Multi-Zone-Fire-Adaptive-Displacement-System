# Deployment Steps

## Backend
1. Create MongoDB Atlas and MQTT broker.
2. Set environment variables from `backend/.env.example`.
3. Deploy backend (`npm install && npm start`) on Render/Railway/EC2.

## Mobile
1. Set backend URL in `mobile/src/App.js`.
2. Build with Expo EAS (`eas build --platform android`).

## Optional Enhancements
- AI fire spread prediction model.
- Historical heatmap dashboard from SensorLog data.
- Offline mobile fallback using latest cached safe route.
