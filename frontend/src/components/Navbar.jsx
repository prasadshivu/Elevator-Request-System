import React from 'react';
import { ChevronsUp, RotateCcw, Activity } from 'lucide-react';

export default function Navbar({ isConnected, onReset }) {
  return (
    <header className="app-navbar">
      <div className="brand-title">
        <ChevronsUp className="w-6 h-6 text-cyan-400" />
        <span>Elevator Request System</span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <div className="connection-badge">
          <div className="pulse-dot" style={{ background: isConnected ? '#10b981' : '#f43f5e' }} />
          <span>{isConnected ? 'Realtime Connected' : 'Connecting...'}</span>
        </div>

        <button
          onClick={onReset}
          style={{
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            color: '#f3f4f6',
            padding: '8px 16px',
            borderRadius: '8px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontWeight: 600,
            fontSize: '0.85rem'
          }}
        >
          <RotateCcw size={16} />
          Reset System
        </button>
      </div>
    </header>
  );
}
