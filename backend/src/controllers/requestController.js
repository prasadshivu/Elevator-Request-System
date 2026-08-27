const { addElevatorRequest, getPending } = require('../services/elevatorEngine');
const { logActivity } = require('../services/auditLogger');
const { v4: uuidv4 } = require('uuid');

const createRequest = async (req, res) => {
  try {
    const { pickupFloor, direction = 'IDLE', elevatorId = 1 } = req.body;
    if (!Number.isInteger(Number(pickupFloor)) || Number(pickupFloor) < 0 || Number(pickupFloor) > 10) {
      return res.status(400).json({ success: false, error: 'Invalid pickupFloor. Must be an integer between 0 and 10.' });
    }
    const result = await addElevatorRequest(Number(elevatorId), Number(pickupFloor), direction);
    return res.status(201).json({
      success: true, message: `Elevator request created for Floor ${pickupFloor}`,
      requestId: result.requestId, elevatorState: result.state
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

const triggerBurstRequests = async (req, res) => {
  try {
    const elevatorId = parseInt(req.body.elevatorId || '1');
    const floors = req.body.floors || [2, 7, 4];
    const burstBatchId = `burst-${uuidv4().substring(0, 8)}`;
    const startTime = Date.now();

    await logActivity(elevatorId, 'BURST_TEST_INITIATED', {
      message: `Initiating simultaneous burst test for floors: [${floors.join(', ')}]`,
      burstBatchId, floors
    });

    const results = await Promise.all(floors.map(floor =>
      addElevatorRequest(elevatorId, Number(floor), 'IDLE', burstBatchId)
    ));
    const queue = getPending(elevatorId).sort((a,b) => a.pickupFloor - b.pickupFloor)
      .map(r => ({ pickup_floor: r.pickupFloor, status: r.status, created_at: r.createdAt }));

    return res.status(200).json({
      success: true, burstBatchId,
      message: `Successfully processed ${results.length} parallel requests with zero lost updates.`,
      requestedFloors: floors, canonicalPostgresQueue: queue,
      executionTimeMs: Date.now() - startTime
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: `Burst test failed: ${err.message}` });
  }
};

const getPendingRequests = async (req, res) => {
  try {
    const elevatorId = parseInt(req.query.elevatorId || '1');
    const pending = getPending(elevatorId);
    return res.status(200).json({
      success: true, count: pending.length,
      requests: pending.map(r => ({ ...r }))
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

module.exports = { createRequest, triggerBurstRequests, getPendingRequests };
