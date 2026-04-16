# Multi-Zone Fire Adaptive Displacement Guiding System

Complete prototype with:
- ESP8266 firmware with sensor monitoring and MQTT publish
- Node.js backend with MQTT ingest + Socket.IO live updates + MongoDB
- React Native (Expo) app for evacuation guidance and firefighter mode

## Project Structure
- `firmware/esp8266_fire_system.ino`
- `backend/`
- `mobile/`
- `docker-compose.yml` for local MongoDB + MQTT broker

## Quick Start
1. Backend
   - `cd backend`
   - `npm install`
   - copy `.env.example` to `.env`
   - `npm run dev`
2. Mobile
   - `cd mobile`
   - `npm install`
   - set backend URL in `src/App.js`
   - `npm run start`
3. Firmware
   - flash `firmware/esp8266_fire_system.ino` after setting WiFi/MQTT values

## Core API
- `GET /api/health`
- `GET /api/zones`
- `GET /api/path?from=zone1&to=exitA&algorithm=dijkstra|bfs`
- `POST /api/users/location`
- `GET /api/users/trapped`
- `GET /api/logs?limit=100`

## Web Control Dashboard
- Start backend, then open `http://localhost:4000/`
- Live view includes:
  - Zone heat status cards
  - Weighted Dijkstra route
  - BFS fallback route
  - Trapped users panel
