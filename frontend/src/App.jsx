import React, { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import Navbar from './components/Navbar';
import ElevatorShaft from './components/ElevatorShaft';
import FloorControlPanel from './components/FloorControlPanel';
import BurstSimulator from './components/BurstSimulator';
import RequestQueue from './components/RequestQueue';
import AuditLogViewer from './components/AuditLogViewer';

export default function App() {
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [elevatorState, setElevatorState] = useState(null);

  useEffect(() => {
    // Connect Socket.IO
    const socketUri = window.location.hostname === 'localhost' ? 'http://localhost:5000' : '/';
    const newSocket = io(socketUri, {
      transports: ['websocket', 'polling']
    });

    newSocket.on('connect', () => {
      console.log('[Socket.IO] Connected to backend server');
      setIsConnected(true);
    });

    newSocket.on('disconnect', () => {
      setIsConnected(false);
    });

    newSocket.on('elevator:state_update', (state) => {
      setElevatorState(state);
    });

    setSocket(newSocket);

    // Initial HTTP fetch
    fetch('/api/elevator/status')
      .then(res => res.json())
      .then(data => {
        if (data.success) setElevatorState(data.state);
      })
      .catch(err => console.error(err));

    return () => {
      newSocket.disconnect();
    };
  }, []);

  const handleRequestFloor = async (pickupFloor) => {
    try {
      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pickupFloor, direction: 'IDLE' })
      });
      const data = await res.json();
      if (data.success && data.elevatorState) {
        setElevatorState(data.elevatorState);
      }
    } catch (err) {
      console.error('Request failed:', err);
    }
  };

  const handleTriggerBurst = async (floors) => {
    const res = await fetch('/api/requests/burst', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ floors })
    });
    return await res.json();
  };

  const handleResetSystem = async () => {
    try {
      const res = await fetch('/api/elevator/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ elevatorId: 1 })
      });
      const data = await res.json();
      if (data.success) setElevatorState(data.state);
    } catch (err) {
      console.error('Reset failed:', err);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar isConnected={isConnected} onReset={handleResetSystem} />

      <main className="dashboard-grid">
        {/* Left Column: Floor Controls & Burst Simulator */}
        <div>
          <FloorControlPanel
            elevatorState={elevatorState}
            onRequestFloor={handleRequestFloor}
          />
          <BurstSimulator onTriggerBurst={handleTriggerBurst} />
        </div>

        {/* Center Column: 2D Elevator Shaft & Active Queue */}
        <div>
          <ElevatorShaft elevatorState={elevatorState} />
          <RequestQueue pendingQueue={elevatorState?.pendingQueue || []} />
        </div>

        {/* Right Column: MongoDB Audit Logs Stream */}
        <div>
          <AuditLogViewer />
        </div>
      </main>
    </div>
  );
}
