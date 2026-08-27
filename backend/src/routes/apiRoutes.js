const express = require('express');
const router = express.Router();
const elevatorController = require('../controllers/elevatorController');
const requestController = require('../controllers/requestController');
const logController = require('../controllers/logController');

// Elevator State & Control
router.get('/elevator/status', elevatorController.getStatus);
router.post('/elevator/reset', elevatorController.handleReset);

// Floor Requests
router.post('/requests', requestController.createRequest);
router.post('/requests/burst', requestController.triggerBurstRequests);
router.get('/requests/pending', requestController.getPendingRequests);

// MongoDB Audit Logs
router.get('/logs', logController.getAuditLogs);

module.exports = router;
