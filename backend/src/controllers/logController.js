const { getLogs } = require('../services/auditLogger');

const getAuditLogs = async (req, res) => {
  try {
    const page = parseInt(req.query.page || '1');
    const limit = parseInt(req.query.limit || '50');
    return res.status(200).json({ success: true, ...getLogs({ page, limit }) });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};
module.exports = { getAuditLogs };
