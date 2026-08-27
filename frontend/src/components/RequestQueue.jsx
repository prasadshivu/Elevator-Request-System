import React from 'react';
import { ListOrdered, Clock, CheckCircle } from 'lucide-react';

export default function RequestQueue({ pendingQueue }) {
  return (
    <div className="glass-panel" style={{ marginTop: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
        <h3 style={{ fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ListOrdered size={18} color="#00f2fe" />
          <span>Active Pending Requests ({pendingQueue.length})</span>
        </h3>
      </div>

      {pendingQueue.length === 0 ? (
        <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          No pending elevator calls. System idle.
        </div>
      ) : (
        <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
          {pendingQueue.map((req, idx) => (
            <div key={req.id || idx} className="queue-item">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{
                  background: req.status === 'IN_PROGRESS' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(0, 242, 254, 0.2)',
                  color: req.status === 'IN_PROGRESS' ? '#10b981' : '#00f2fe',
                  fontWeight: 700,
                  fontSize: '0.78rem',
                  padding: '2px 8px',
                  borderRadius: '4px'
                }}>
                  {req.status}
                </span>
                <span style={{ fontWeight: 600 }}>Floor {req.pickupFloor}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: '#9ca3af' }}>
                <Clock size={14} />
                <span>{new Date(req.createdAt).toLocaleTimeString()}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
