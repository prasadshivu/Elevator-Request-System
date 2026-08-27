const logs = [];

const logActivity = async (elevatorId, eventType, details = {}, requestId = null) => {
  const entry = {
    _id: `log-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    elevatorId, eventType, requestId, details,
    timestamp: new Date()
  };
  logs.push(entry);
  if (logs.length > 1000) logs.shift();
  return entry;
};

const getLogs = ({ page = 1, limit = 50 } = {}) => {
  const sorted = [...logs].sort((a,b) => b.timestamp - a.timestamp);
  const skip = (page - 1) * limit;
  return {
    total: sorted.length,
    page,
    pages: Math.ceil(sorted.length / limit) || 1,
    logs: sorted.slice(skip, skip + limit)
  };
};

const clearLogs = () => logs.splice(0, logs.length);

module.exports = { logActivity, getLogs, clearLogs };
