const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema({
  timestamp: { type: Date, default: Date.now, index: true },
  elevatorId: { type: Number, required: true, index: true },
  eventType: {
    type: String,
    enum: [
      'REQUEST_CREATED',
      'BURST_TEST_INITIATED',
      'LOCK_ACQUIRED',
      'LOCK_FAILED',
      'QUEUE_RECALCULATED',
      'FLOOR_TRANSIT',
      'DOOR_OPENED',
      'DOOR_CLOSED',
      'REQUEST_COMPLETED',
      'SYSTEM_RESET'
    ],
    required: true
  },
  requestId: { type: String, default: null },
  details: {
    pickupFloor: Number,
    destinationFloor: Number,
    currentFloor: Number,
    targetFloor: Number,
    direction: String,
    queuedFloorList: [Number],
    burstBatchId: String,
    executionTimeMs: Number,
    message: String
  }
}, { timestamps: true });

module.exports = mongoose.model('ActivityLog', activityLogSchema);
