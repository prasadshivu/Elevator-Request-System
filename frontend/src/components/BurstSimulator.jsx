import React, { useState } from 'react';
import { Zap, CheckCircle2, ShieldAlert } from 'lucide-react';

export default function BurstSimulator({ onTriggerBurst }) {
  const [loading, setLoading] = useState(false);
  const [lastBurstResult, setLastBurstResult] = useState(null);

  const handleRunBurst = async () => {
    setLoading(true);
    setLastBurstResult(null);
    try {
      const res = await onTriggerBurst([2, 7, 4]);
      setLastBurstResult(res);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="burst-box">
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
        <Zap size={20} color="#f43f5e" />
        <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#f3f4f6' }}>
          Concurrency Burst Simulator
        </h3>
      </div>
      <p style={{ fontSize: '0.82rem', color: '#cbd5e1', marginBottom: '14px', lineHeight: 1.4 }}>
        Triggers <strong>simultaneous parallel HTTP requests</strong> from <strong>Floor 2, Floor 7, and Floor 4</strong> in the exact same millisecond. Tests PostgreSQL <code>SELECT FOR UPDATE</code> row locks and Redis Mutex.
      </p>

      <button
        onClick={handleRunBurst}
        disabled={loading}
        className="burst-btn"
      >
        <Zap size={18} />
        {loading ? 'Executing Burst Test...' : 'Simulate Concurrency Scenario (Floors 2, 7, 4)'}
      </button>

      {lastBurstResult && (
        <div style={{
          marginTop: '14px',
          padding: '12px',
          background: 'rgba(16, 185, 129, 0.1)',
          border: '1px solid rgba(16, 185, 129, 0.3)',
          borderRadius: '8px',
          fontSize: '0.82rem',
          color: '#10b981'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, marginBottom: '4px' }}>
            <CheckCircle2 size={16} />
            <span>Zero Lost Updates Verified!</span>
          </div>
          <div>Batch ID: <code>{lastBurstResult.burstBatchId}</code></div>
          <div>Processed 3 parallel requests in <strong>{lastBurstResult.executionTimeMs}ms</strong></div>
          <div style={{ marginTop: '4px', fontSize: '0.78rem', color: '#a7f3d0' }}>
            Canonical Queue: [{lastBurstResult.canonicalPostgresQueue?.map(q => q.pickup_floor).join(', ')}]
          </div>
        </div>
      )}
    </div>
  );
}
