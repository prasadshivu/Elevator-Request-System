import React from 'react';
import { ArrowUp, ArrowDown, DoorClosed, DoorOpen, Minus } from 'lucide-react';

export default function ElevatorShaft({ elevatorState }) {
  const totalFloors = 10;
  const currentFloor = elevatorState?.currentFloor ?? 0;
  const targetFloor = elevatorState?.targetFloor;
  const direction = elevatorState?.direction ?? 'IDLE';
  const status = elevatorState?.status ?? 'IDLE';
  const pendingQueue = elevatorState?.pendingQueue || [];
  const requestedFloors = pendingQueue.map(q => q.pickupFloor);

  // Height calculation for shaft cab position (0 to 550px)
  const bottomPosition = (currentFloor / totalFloors) * 540;

  const renderDirectionIcon = () => {
    if (direction === 'UP') return <ArrowUp size={18} color="#00f2fe" />;
    if (direction === 'DOWN') return <ArrowDown size={18} color="#f43f5e" />;
    return <Minus size={18} color="#9ca3af" />;
  };

  return (
    <div className="glass-panel" style={{ flex: 1 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>2D Elevator Shaft & Cab Visualizer</h2>
        <div style={{ display: 'flex', gap: '8px' }}>
          <span style={{
            fontSize: '0.8rem',
            padding: '4px 10px',
            borderRadius: '6px',
            background: status === 'DOOR_OPEN' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(0, 242, 254, 0.1)',
            color: status === 'DOOR_OPEN' ? '#10b981' : '#00f2fe',
            fontWeight: 700
          }}>
            {status}
          </span>
        </div>
      </div>

      <div className="shaft-container">
        {/* Render 11 floor levels (10 down to 0) */}
        {Array.from({ length: 11 }, (_, i) => 10 - i).map(floorNum => {
          const isRequested = requestedFloors.includes(floorNum);
          const isCurrent = currentFloor === floorNum;

          return (
            <div
              key={floorNum}
              className={`floor-level ${isRequested ? 'requested' : ''}`}
            >
              <span>Floor {floorNum}</span>
              {isRequested && (
                <span style={{ fontSize: '0.75rem', background: 'rgba(0,242,254,0.2)', padding: '2px 8px', borderRadius: '4px', color: '#00f2fe', fontWeight: 600 }}>
                  CALL QUEUED
                </span>
              )}
            </div>
          );
        })}

        {/* Moving Elevator Cab */}
        <div
          className={`elevator-cab ${status === 'DOOR_OPEN' ? 'door-open' : ''}`}
          style={{ bottom: `${bottomPosition}px` }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div className="led-display">
              F-{currentFloor}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              {renderDirectionIcon()}
              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#9ca3af' }}>
                {direction}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {status === 'DOOR_OPEN' ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#10b981', fontWeight: 700, fontSize: '0.85rem' }}>
                <DoorOpen size={20} />
                <span>DOORS OPEN</span>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#6b7280', fontSize: '0.85rem' }}>
                <DoorClosed size={18} />
                <span>DOORS CLOSED</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
