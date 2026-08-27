import React from 'react';
import { BellRing } from 'lucide-react';

export default function FloorControlPanel({ elevatorState, onRequestFloor }) {
  const pendingQueue = elevatorState?.pendingQueue || [];
  const activeFloors = pendingQueue.map(q => q.pickupFloor);

  return (
    <div className="glass-panel">
      <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '6px' }}>Request Elevator</h2>
      <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
        Select a floor to request pickup. The LOOK dispatcher algorithm will calculate optimal routing.
      </p>

      <div className="button-grid">
        {Array.from({ length: 11 }, (_, i) => 10 - i).map(floorNum => {
          const isQueued = activeFloors.includes(floorNum);
          const isCurrent = elevatorState?.currentFloor === floorNum;

          return (
            <button
              key={floorNum}
              onClick={() => onRequestFloor(floorNum)}
              className={`floor-btn ${isQueued ? 'active' : ''}`}
            >
              <span>Floor {floorNum}</span>
              {isQueued ? (
                <BellRing size={16} color="#00f2fe" />
              ) : isCurrent ? (
                <span style={{ fontSize: '0.7rem', color: '#10b981', background: 'rgba(16,185,129,0.1)', padding: '2px 6px', borderRadius: '4px' }}>HERE</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
