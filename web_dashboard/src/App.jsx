import { useState, useEffect, useRef } from 'react';
import './App.css';
import { AlertTriangle, MapPin, Activity, ShieldCheck, Flame, Info } from 'lucide-react';

function App() {
  const [gameState, setGameState] = useState({
    grid: {},
    userLocation: 5,
    exits: [3, 7],
    route: [],
    isTrapped: false
  });
  const [connected, setConnected] = useState(false);
  const wsRef = useRef(null);

  useEffect(() => {
    // Connect to WebSocket Server
    const connect = () => {
      const ws = new WebSocket('ws://localhost:8080');
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        console.log("Connected to System Backend");
      };

      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === 'state_update') {
          setGameState(data);
        }
      };

      ws.onclose = () => {
        setConnected(false);
        // Try reconnect in 3s
        setTimeout(connect, 3000);
      };
    };

    connect();

    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  const handleSimFire = (zone) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'sim_fire_start', zone }));
    }
  };

  const handleSimUserMove = (zone) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'sim_user_move', newLocation: zone }));
    }
  };

  const handleSimReset = () => {
     if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'sim_reset' }));
    }
  }

  // Helper flags
  const isFireAlert = Object.keys(gameState.grid).some(k => gameState.grid[k].status === 1);
  const isTrapped = gameState.isTrapped;

  return (
    <div className="dashboard-container">
      {/* HEADER SECTION */}
      <header className="dashboard-header">
        <div className="header-title">
          <Activity className="icon pulse" />
          <h1>Multi-Zone Evacuation Protocol</h1>
        </div>
        <div className={`status-badge ${connected ? 'connected' : 'disconnected'}`}>
          {connected ? "System Online" : "System Offline"}
        </div>
      </header>

      <main className="dashboard-content">
        {/* LEFT PANEL - STATUS & ALERTS */}
        <section className="side-panel">
          
          {/* Main Alert Widget */}
          <div className={`alert-widget ${isTrapped ? 'trapped' : isFireAlert ? 'danger' : 'safe'}`}>
             {isTrapped ? (
               <>
                 <AlertTriangle size={48} className="wiggle" />
                 <h2>USER TRAPPED</h2>
                 <p>No safe path to any exit. Dispatching rescue unit immediately to Zone {gameState.userLocation}!</p>
               </>
             ) : isFireAlert ? (
               <>
                 <Flame size={48} className="pulse-fast" />
                 <h2>FIRE DETECTED</h2>
                 <p>PATH HAS BEEN REROUTED. Follow the designated green path to safety.</p>
               </>
             ) : (
               <>
                 <ShieldCheck size={48} />
                 <h2>ALL CLEAR</h2>
                 <p>No fire detected in the building. Environment is safe.</p>
               </>
             )}
          </div>

          {/* Route Overview */}
          {!isTrapped && gameState.route.length > 0 && (
             <div className="route-widget">
               <h3>Evacuation Route</h3>
               <div className="route-path">
                 {gameState.route.map((zone, idx) => (
                   <span key={idx} className="route-node">
                     ZONE {zone} {idx !== gameState.route.length - 1 && '→ '}
                   </span>
                 ))}
               </div>
             </div>
          )}

          {/* Simulation Controls (Overrides) */}
          <div className="sim-controls panel-card">
             <h3>Hardware Simulator Override</h3>
             <p className="subtext">Use this if hardware sensor is unavailable.</p>
             <div className="btn-group">
                <button onClick={() => handleSimReset()} className="btn reset">Reset System</button>
             </div>
             <p className="subtext mt-10">Click on Grid Map below to trigger events:</p>
             <ul>
               <li><MapPin size={14}/> Click an Empty Zone: Move User</li>
               <li><Flame size={14}/> Double-Click Empty Zone: Start Fire</li>
             </ul>
          </div>

        </section>

        {/* RIGHT PANEL - MAP GRID VISUALIZATION */}
        <section className="map-panel">
           <div className="grid-container">
             {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(zone => {
               const node = gameState.grid[zone];
               const isFire = node?.status === 1;
               const isExit = gameState.exits.includes(zone);
               const isUser = gameState.userLocation === zone;
               const isPath = gameState.route.includes(zone);
               
               let cellClass = "grid-cell ";
               if (isFire) cellClass += "fire ";
               else if (isUser && isTrapped) cellClass += "trapped-zone ";
               else if (isPath) cellClass += "path ";
               else cellClass += "safe ";

               if (isExit) cellClass += "exit-zone ";

               return (
                 <div 
                   key={zone} 
                   className={cellClass}
                   onClick={() => handleSimUserMove(zone)}
                   onDoubleClick={() => handleSimFire(zone)}
                 >
                   <span className="zone-label">ZONE {zone}</span>
                   
                   {/* Badges inside cell */}
                   <div className="badges">
                     {isExit && <span className="badge exit">EXIT</span>}
                     {isUser && <MapPin className="user-icon bounce" size={32} />}
                     {isFire && <Flame className="fire-icon animate-flicker" size={36} />}
                   </div>
                 </div>
               );
             })}
           </div>
        </section>
      </main>
    </div>
  );
}

export default App;
