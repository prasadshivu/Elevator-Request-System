const { addElevatorRequest, resetElevator, getElevatorFullState } = require('../src/services/elevatorEngine');
const initPostgresDb = require('../src/models/initDb');

describe('Elevator System Concurrency & LOOK Algorithm Tests', () => {
  beforeAll(async () => {
    await initPostgresDb();
    await resetElevator(1);
  });

  afterEach(async () => {
    await resetElevator(1);
  });

  test('Simultaneous Burst Requests (Floors 2, 7, 4) produce no lost updates', async () => {
    const targetFloors = [2, 7, 4];
    
    // Launch all 3 requests in parallel at the exact same instant
    const promises = targetFloors.map(floor =>
      addElevatorRequest(1, floor, 'IDLE', 'test-burst-1')
    );

    const results = await Promise.all(promises);

    expect(results).toHaveLength(3);

    // Fetch canonical queue state
    const state = await getElevatorFullState(1);
    const queuedFloors = state.pendingQueue.map(q => q.pickupFloor).sort((a, b) => a - b);

    // Verify all floors were registered without any dropped request
    expect(queuedFloors).toEqual([2, 4, 7]);
  });
});
