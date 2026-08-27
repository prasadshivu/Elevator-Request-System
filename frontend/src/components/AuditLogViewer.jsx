import React, { useEffect, useState } from 'react';
import { Database, RefreshCw } from 'lucide-react';

export default function AuditLogViewer() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/logs?limit=30');
      const data = await res.json();
      if (data.success) {
        setLogs(data.logs || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
    const interval = setInterval(fetchLogs, 3000);
    return () => clearInterval(interval);
  }, []);

  const getTagClass = (eventType) => {
    if (eventType.includes('BURST')) return 'tag-burst';
    if (eventType.includes('TRANSIT')) return 'tag-transit';
    if (eventType.includes('DOOR')) return 'tag-door';
    return 'tag-request';
  };

  return (
    <div className="glass-panel" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
        <h3 style={{ fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Database size={18} color="#7f00ff" />
          <span>MongoDB Audit Trail Stream</span>
        </h3>
        <button
          onClick={fetchLogs}
          style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer' }}
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', maxHeight: '680px' }}>
        <table className="log-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Event</th>
              <th>Floor</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr>
                <td colSpan="4" style={{ textAlign: 'center', color: '#6b7280', padding: '20px' }}>
                  No audit logs recorded yet.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log._id}>
                  <td style={{ whiteSpace: 'nowrap', color: '#9ca3af' }}>
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </td>
                  <td>
                    <span className={`tag-badge ${getTagClass(log.eventType)}`}>
                      {log.eventType}
                    </span>
                  </td>
                  <td style={{ fontWeight: 600, color: '#f3f4f6' }}>
                    {log.details?.pickupFloor !== undefined ? `F-${log.details.pickupFloor}` : `F-${log.details?.currentFloor ?? '-'}`}
                  </td>
                  <td style={{ color: '#cbd5e1', fontSize: '0.78rem' }}>
                    {log.details?.burstBatchId ? (
                      <span style={{ color: '#f43f5e' }}>Burst Batch {log.details.burstBatchId}</span>
                    ) : log.details?.executionTimeMs ? (
                      `Exec: ${log.details.executionTimeMs}ms`
                    ) : (
                      log.details?.message || `Target: F-${log.details?.targetFloor ?? '-'}`
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
