import { WebSocketServer, WebSocket } from 'ws';
import express from 'express';
import cors from 'cors';
import http from 'http';

const app = express();
app.use(cors());
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// --- STATE MANAGEMENT --- //
// 3x3 Grid: 1 through 9
// Status: 0 = Safe, 1 = Fire
let gridSpace = {
    1: { status: 0, adjacent: [2, 4] },
    2: { status: 0, adjacent: [1, 3, 5] },
    3: { status: 0, adjacent: [2, 6] },    // EXIT A
    4: { status: 0, adjacent: [1, 5, 7] },
    5: { status: 0, adjacent: [2, 4, 6, 8] },
    6: { status: 0, adjacent: [3, 5, 9] },
    7: { status: 0, adjacent: [4, 8] },    // EXIT B
    8: { status: 0, adjacent: [5, 7, 9] },
    9: { status: 0, adjacent: [6, 8] }
};

const exits = [3, 7];
let userLocation = 5;

// Fire Spread Time (ms)
const FIRE_SPREAD_INTERVAL = 15000; 

// Track when a zone caught fire to manage spreading
let fireTimestamps = {};
let lastSpreadCheck = Date.now();

// --- PATHFINDING (DIJKSTRA) --- //
function findSafestRoute(startNode) {
    // If user is already at an exit and it's safe
    if (exits.includes(startNode) && gridSpace[startNode].status === 0) {
        return [startNode];
    }
    
    // Dijkstra initialization
    let distances = {};
    let previous = {};
    let unvisited = new Set(Object.keys(gridSpace).map(Number));

    unvisited.forEach(node => {
        distances[node] = Infinity;
        previous[node] = null;
    });
    distances[startNode] = 0;

    while (unvisited.size > 0) {
        // Get unvisited node with smallest distance
        let currNode = null;
        let minDistance = Infinity;
        unvisited.forEach(node => {
            if (distances[node] < minDistance) {
                minDistance = distances[node];
                currNode = node;
            }
        });

        if (currNode === null || minDistance === Infinity) {
            break; // No reachable target
        }
        
        // If we reached an exit, build path and return (assuming we want fastest exit)
        if (exits.includes(currNode)) {
             let path = [];
             let curr = currNode;
             while(curr !== null) {
                 path.unshift(curr);
                 curr = previous[curr];
             }
             return path;
        }

        unvisited.delete(currNode);

        // Check neighbors
        gridSpace[currNode].adjacent.forEach(neighbor => {
            if (unvisited.has(neighbor)) {
                // If fire, weight is Infinity (impassable)
                let weight = gridSpace[neighbor].status === 1 ? Infinity : 1;
                let alt = distances[currNode] + weight;
                if (alt < distances[neighbor]) {
                    distances[neighbor] = alt;
                    previous[neighbor] = currNode;
                }
            }
        });
    }

    // Trapped: No valid path to any exit
    return [];
}

// --- GAME LOOP / FIRE SPREAD --- //
setInterval(() => {
    let now = Date.now();
    let spreadOccurred = false;
    
    // Spread fire to adjacent nodes if it's been burning long enough
    let currentFires = Object.keys(fireTimestamps).map(Number);
    
    currentFires.forEach(zone => {
        if (now - fireTimestamps[zone] > FIRE_SPREAD_INTERVAL) {
            // It's time to spread
            gridSpace[zone].adjacent.forEach(adj => {
                if (gridSpace[adj].status === 0) {
                    gridSpace[adj].status = 1;
                    fireTimestamps[adj] = now;
                    spreadOccurred = true;
                    console.log(`[FIRE SPREAD] Zone ${zone} spread fire to Zone ${adj}`);
                }
            });
            // Update timestamp so we don't infinitely trigger this specific spread event immediately 
            // (it will try again in FIRE_SPREAD_INTERVAL ms)
            fireTimestamps[zone] = now + FIRE_SPREAD_INTERVAL * 10; 
        }
    });

    if (spreadOccurred) {
        broadcastState();
    }
}, 3000);

// --- WEBSOCKETS --- //
function broadcastState() {
    let route = findSafestRoute(userLocation);
    let isTrapped = route.length === 0;

    let payload = JSON.stringify({
        type: 'state_update',
        grid: gridSpace,
        userLocation,
        exits,
        route,
        isTrapped
    });

    wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(payload);
        }
    });
}

wss.on('connection', (ws) => {
    console.log('[WS] Client connected');
    
    // Send immediate state on connect
    broadcastState();

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            
            // From ESP32 Node
            if (data.type === 'sensor_update') {
               let z = data.zone;
               if (data.fire_alert === 1 && gridSpace[z].status === 0) {
                   console.log(`[HARDWARE] Fire detected at Zone ${z}!`);
                   gridSpace[z].status = 1;
                   fireTimestamps[z] = Date.now();
                   broadcastState();
               }
            }
            
            // From React UI Simulation Controls
            if (data.type === 'sim_user_move') {
                userLocation = data.newLocation;
                broadcastState();
            }
            
            if (data.type === 'sim_fire_start') {
                let z = data.zone;
                if (gridSpace[z].status === 0) {
                   console.log(`[SIM] Manual Fire Started at Zone ${z}`);
                   gridSpace[z].status = 1;
                   fireTimestamps[z] = Date.now();
                   broadcastState();
                }
            }

            if (data.type === 'sim_reset') {
                 console.log(`[SIM] System Reset`);
                 for(let i=1; i<=9; i++) {
                     gridSpace[i].status = 0;
                 }
                 fireTimestamps = {};
                 userLocation = 5;
                 broadcastState();
            }

        } catch (e) {
            console.error('Error parsing msg:', e);
        }
    });

    ws.on('close', () => console.log('[WS] Client disconnected'));
});

// REST API for basic health check
app.get('/', (req, res) => res.send('System Backend Active'));

const PORT = 8080;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`[SERVER] Backend listening on port ${PORT}`);
});
