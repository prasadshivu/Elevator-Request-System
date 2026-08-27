const { calculateLookTarget } = require('./lookScheduler');
const { logActivity, getLogs, clearLogs } = require('./auditLogger');
const { v4: uuidv4 } = require('uuid');

let ioInstance = null;
let isProcessingTick = false;
let doorHoldCounter = 0;

// Local in-memory replacement for PostgreSQL/Redis/MongoDB.
// This version needs only Node.js and npm.
const elevators = new Map([
  [1, {
    id: 1,
    name: 'Main Elevator',
    currentFloor: 0,
    targetFloor: null,
    direction: 'IDLE',
    status: 'IDLE',
    version: 1,
    updatedAt: new Date()
  }]
]);
const requests = [];
const lockQueues = new Map();

const setSocketIO = (io) => { ioInstance = io; };

const withLock = async (elevatorId, fn) => {
  const previous = lockQueues.get(elevatorId) || Promise.resolve();
  let release;
  const current = new Promise(resolve => { release = resolve; });
  lockQueues.set(elevatorId, previous.then(() => current));
  await previous;
  try { return await fn(); }
  finally {
    release();
    if (lockQueues.get(elevatorId) === current) lockQueues.delete(elevatorId);
  }
};

const publicRequest = r => ({
  id: r.id,
  pickupFloor: r.pickupFloor,
  direction: r.direction,
  status: r.status,
  createdAt: r.createdAt
});

const getElevatorFullState = async (elevatorId = 1) => {
  const elev = elevators.get(elevatorId);
  if (!elev) return null;
  return {
    ...elev,
    pendingQueue: requests
      .filter(r => r.elevatorId === elevatorId && ['PENDING', 'IN_PROGRESS'].includes(r.status))
      .sort((a,b) => a.createdAt - b.createdAt)
      .map(publicRequest)
  };
};

const broadcastState = async (elevatorId = 1) => {
  const state = await getElevatorFullState(elevatorId);
  if (ioInstance && state) ioInstance.emit('elevator:state_update', state);
  return state;
};

const addElevatorRequest = async (elevatorId, pickupFloor, direction = 'IDLE', burstBatchId = null) => {
  return withLock(elevatorId, async () => {
    const startTime = Date.now();
    const elevator = elevators.get(elevatorId);
    if (!elevator) throw new Error(`Elevator ID ${elevatorId} not found`);

    let existing = requests.find(r =>
      r.elevatorId === elevatorId && r.pickupFloor === pickupFloor && r.status === 'PENDING'
    );

    let requestId;
    if (existing) {
      requestId = existing.id;
    } else {
      requestId = uuidv4();
      requests.push({
        id: requestId, elevatorId, pickupFloor,
        destinationFloor: null, direction, status: 'PENDING',
        createdAt: new Date(), completedAt: null
      });
    }

    const pending = requests.filter(r => r.elevatorId === elevatorId && r.status === 'PENDING');
    const { targetFloor, direction: newDir } =
      calculateLookTarget(elevator.currentFloor, elevator.direction, pending.map(r => ({
        pickup_floor: r.pickupFloor
      })));

    elevator.targetFloor = targetFloor;
    elevator.direction = newDir;
    if (elevator.status === 'IDLE' && targetFloor !== null) {
      elevator.status = targetFloor === elevator.currentFloor ? 'DOOR_OPEN' : 'MOVING';
      if (elevator.status === 'DOOR_OPEN') doorHoldCounter = 0;
    }
    elevator.updatedAt = new Date();
    elevator.version++;

    await logActivity(elevatorId, 'REQUEST_CREATED', {
      pickupFloor, currentFloor: elevator.currentFloor, targetFloor,
      direction: newDir,
      queuedFloorList: pending.map(r => r.pickupFloor),
      burstBatchId, executionTimeMs: Date.now() - startTime
    }, requestId);

    return { requestId, state: await broadcastState(elevatorId) };
  });
};

const runSimulationTick = async (elevatorId = 1) => {
  if (isProcessingTick) return;
  isProcessingTick = true;
  try {
    await withLock(elevatorId, async () => {
      const elev = elevators.get(elevatorId);
      if (!elev) return;

      let pending = requests.filter(r => r.elevatorId === elevatorId && r.status === 'PENDING');

      if (elev.status === 'DOOR_OPEN') {
        doorHoldCounter++;
        if (doorHoldCounter >= 2) {
          requests.forEach(r => {
            if (r.elevatorId === elevatorId && r.pickupFloor === elev.currentFloor &&
                ['PENDING','IN_PROGRESS'].includes(r.status)) {
              r.status = 'COMPLETED';
              r.completedAt = new Date();
            }
          });
          await logActivity(elevatorId, 'DOOR_CLOSED', { currentFloor: elev.currentFloor });
          doorHoldCounter = 0;

          pending = requests.filter(r => r.elevatorId === elevatorId && r.status === 'PENDING');
          const next = calculateLookTarget(elev.currentFloor, elev.direction,
            pending.map(r => ({ pickup_floor: r.pickupFloor })));
          elev.targetFloor = next.targetFloor;
          elev.direction = next.direction;
          elev.status = next.targetFloor === null ? 'IDLE' :
            next.targetFloor === elev.currentFloor ? 'DOOR_OPEN' : 'MOVING';
          elev.updatedAt = new Date();
          elev.version++;
        }
        await broadcastState(elevatorId);
        return;
      }

      if (elev.status === 'MOVING' && elev.targetFloor !== null) {
        if (elev.currentFloor < elev.targetFloor) elev.currentFloor++;
        else if (elev.currentFloor > elev.targetFloor) elev.currentFloor--;

        await logActivity(elevatorId, 'FLOOR_TRANSIT', {
          currentFloor: elev.currentFloor, targetFloor: elev.targetFloor, direction: elev.direction
        });

        const matching = pending.filter(r => r.pickupFloor === elev.currentFloor);
        if (matching.length || elev.currentFloor === elev.targetFloor) {
          elev.status = 'DOOR_OPEN';
          doorHoldCounter = 0;
          matching.forEach(r => { r.status = 'IN_PROGRESS'; });
          await logActivity(elevatorId, 'DOOR_OPENED', {
            currentFloor: elev.currentFloor,
            message: `Stopped at Floor ${elev.currentFloor} for passenger pickup/dropoff`
          });
        }

        pending = requests.filter(r => r.elevatorId === elevatorId && r.status === 'PENDING');
        const next = calculateLookTarget(elev.currentFloor, elev.direction,
          pending.map(r => ({ pickup_floor: r.pickupFloor })));
        elev.targetFloor = next.targetFloor;
        if (next.targetFloor !== null && elev.status !== 'DOOR_OPEN') elev.direction = next.direction;
        elev.updatedAt = new Date();
        elev.version++;
      } else if (pending.length > 0) {
        const next = calculateLookTarget(elev.currentFloor, elev.direction,
          pending.map(r => ({ pickup_floor: r.pickupFloor })));
        elev.targetFloor = next.targetFloor;
        elev.direction = next.direction;
        elev.status = next.targetFloor === elev.currentFloor ? 'DOOR_OPEN' : 'MOVING';
        doorHoldCounter = 0;
        elev.updatedAt = new Date();
        elev.version++;
      }

      await broadcastState(elevatorId);
    });
  } catch (err) {
    console.error('[Simulation Tick Error]:', err.message);
  } finally {
    isProcessingTick = false;
  }
};

const resetElevator = async (elevatorId = 1) => {
  await withLock(elevatorId, async () => {
    requests.splice(0, requests.length, ...requests.filter(r => r.elevatorId !== elevatorId));
    const elev = elevators.get(elevatorId);
    if (!elev) throw new Error(`Elevator ID ${elevatorId} not found`);
    Object.assign(elev, {
      currentFloor: 0, targetFloor: null, direction: 'IDLE',
      status: 'IDLE', updatedAt: new Date(), version: elev.version + 1
    });
    doorHoldCounter = 0;
    clearLogs();
    await logActivity(elevatorId, 'SYSTEM_RESET', {
      message: 'Elevator system reset to ground floor (0).'
    });
  });
  return broadcastState(elevatorId);
};

const getPending = (elevatorId = 1) =>
  requests.filter(r => r.elevatorId === elevatorId && ['PENDING','IN_PROGRESS'].includes(r.status));

module.exports = {
  setSocketIO, getElevatorFullState, addElevatorRequest,
  runSimulationTick, resetElevator, broadcastState, getPending,
  getLogs
};
