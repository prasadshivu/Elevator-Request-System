# Elevator Request System — System Design Document
**System Architecture & Concurrency Control Specs**  
**Author:** AI System Engineering Team  
**Date:** August 25, 2026  
**Stack:** React.js, Node.js + Express.js, PostgreSQL, MongoDB, Redis, Socket.IO  

---

## 1. Problem Understanding & Key Assumptions

### 1.1 Problem Statement
The objective is to design and implement a reliable, concurrent **Elevator Request System** for a multi-story building (e.g., 0 to 10 floors). Users can request an elevator from any floor at any time. The system must process these requests in an optimal, sensible order (preventing starvation and minimizing transit time) while updating and broadcasting the elevator's real-time physical position floor-by-floor.

### 1.2 The Core Concurrency Challenge
The primary challenge occurs when multiple floor requests arrive at the exact same instant (e.g., requests from **Floor 2**, **Floor 7**, and **Floor 4** within the same millisecond/second) while the elevator is already moving between floors. Under high load, traditional un-synchronized systems suffer from:
1. **Lost Updates**: Double writes overwriting pending destination queues.
2. **Race Conditions**: Two requests reading the elevator state simultaneously, resulting in out-of-order routing or skipped floors.
3. **Inconsistent State**: Frontend components showing stale or conflicting elevator positions.

### 1.3 Key System Assumptions
- **Single Elevator Scope**: The initial implementation controls 1 physical elevator cabin serving 11 floors (Floor 0 / Ground to Floor 10).
- **Floor Travel Time**: Constant transit time per floor (e.g., 1.5 seconds per floor transit) and a door operation stop time (e.g., 2.0 seconds per stop).
- **Directional Requests**: Floor requests specify `pickupFloor` and optionally requested `direction` (`UP` or `DOWN`).
- **High Concurrency Threshold**: The API layer must handle up to 500 requests/sec with atomic queue operations.

---

## 2. High-Level System Architecture (HLD)

The architecture follows a decoupled, real-time event-driven model:

```
                               ┌──────────────────────────────────────────────┐
                               │             React 18 Dashboard               │
                               │  - 2D Shaft & Elevator Visualizer            │
                               │  - Live Floor Controls (0-10)                │
                               │  - Concurrency Burst Test Trigger            │
                               │  - MongoDB Live Event Audit Stream           │
                               └──────────────────────┬───────────────────────┘
                                                      │
                                           HTTP REST / WebSocket (Socket.IO)
                                                      │
                                                      ▼
                               ┌──────────────────────────────────────────────┐
                               │           Node.js / Express API              │
                               │  - REST Controllers                          │
                               │  - Socket.IO Real-Time Gateway               │
                               │  - Rate Limiter (Redis sliding window)       │
                               └──────────────┬───────────────────────────────┘
                                              │
                    ┌─────────────────────────┼─────────────────────────┐
                    │                         │                         │
                    ▼                         ▼                         ▼
      ┌─────────────────────────┐ ┌───────────────────────┐ ┌───────────────────────┐
      │  PostgreSQL 16          │ │  Redis 7              │ │  MongoDB 7            │
      │  (Primary Transactional)│ │  (In-Memory Cache &   │ │  (Audit Logs &        │
      │  - Elevator State       │ │   Distributed Lock)   │ │   Analytics)          │
      │  - Request Queue        │ │  - Hot Read Cache     │ │  - Event Lifecycle    │
      │  - SELECT FOR UPDATE    │ │  - Redlock mutex      │ │  - Concurrency Metrics│
      └─────────────────────────┘ └───────────────────────┘ └───────────────────────┘
```

### Component Breakdown
1. **React Frontend**: Rendered UI for users to call the elevator, watch floor movements real-time, view request queues, and run concurrent stress tests.
2. **Express API Server**: Handles request validation, routes, authentication, rate limiting, and dispatching to the elevator engine.
3. **Elevator Engine (LOOK Algorithm + Tick Loop)**: A background worker running inside Node.js that recalculates target queues, executes floor transit ticks, updates PostgreSQL, invalidates Redis, logs to MongoDB, and broadcasts WebSocket events.
4. **PostgreSQL**: Stores canonical elevator state (`elevators` table) and transactional request queue (`elevator_requests` table). Uses `SELECT ... FOR UPDATE` row locks.
5. **Redis**:
   - Caches current elevator status (`elevator:1:state`) for sub-millisecond API response.
   - Manages distributed locks (`lock:elevator:1`) to serialize queue recalculations.
   - Enforces sliding-window rate limiting.
6. **MongoDB**: Stores high-throughput append-only audit events (`activity_logs` collection) for analysis and UI streaming.

---

## 3. Database Schema & Storage Strategy

### 3.1 Dual-Database Strategy Rationale
- **PostgreSQL (Structured Core)**: Elevator status and requests demand ACID compliance. Missing a request or corrupting floor data is unacceptable. PostgreSQL transactions ensure strict consistency.
- **MongoDB (Unstructured Audit Log)**: Every event (lock acquire, floor pass, stop, door open, request queued, burst test) produces log documents. Writing these to Postgres would bloat transactional indexes. Mongo handles write-heavy, schema-flexible audit entries effortlessly.

### 3.2 PostgreSQL Schema (`schema.sql`)

```sql
-- Custom Enums
CREATE TYPE elevator_status AS ENUM ('IDLE', 'MOVING', 'DOOR_OPEN');
CREATE TYPE elevator_direction AS ENUM ('UP', 'DOWN', 'IDLE');
CREATE TYPE request_status AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- Elevators Table
CREATE TABLE elevators (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL DEFAULT 'Elevator-1',
    current_floor INT NOT NULL DEFAULT 0 CHECK (current_floor >= 0 AND current_floor <= 10),
    target_floor INT NULL CHECK (target_floor >= 0 AND target_floor <= 10),
    direction elevator_direction NOT NULL DEFAULT 'IDLE',
    status elevator_status NOT NULL DEFAULT 'IDLE',
    version INT NOT NULL DEFAULT 1,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Elevator Requests Queue Table
CREATE TABLE elevator_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    elevator_id INT NOT NULL REFERENCES elevators(id) ON DELETE CASCADE,
    pickup_floor INT NOT NULL CHECK (pickup_floor >= 0 AND pickup_floor <= 10),
    destination_floor INT NULL CHECK (destination_floor >= 0 AND destination_floor <= 10),
    direction elevator_direction NOT NULL DEFAULT 'IDLE',
    status request_status NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE
);

-- Indexes for fast query lookup & queue filtering
CREATE INDEX idx_requests_status_pickup ON elevator_requests(status, pickup_floor);
CREATE INDEX idx_requests_elevator_status ON elevator_requests(elevator_id, status);
```

### 3.3 MongoDB Schema (`ActivityLog` Collection)

```javascript
const activityLogSchema = new mongoose.Schema({
  timestamp: { type: Date, default: Date.now, index: true },
  elevatorId: { type: Number, required: true, index: true },
  eventType: { 
    type: String, 
    enum: [
      'REQUEST_CREATED', 
      'BURST_TEST_INITIATED', 
      'LOCK_ACQUIRED', 
      'QUEUE_RECALCULATED', 
      'FLOOR_TRANSIT', 
      'DOOR_OPENED', 
      'DOOR_CLOSED', 
      'REQUEST_COMPLETED'
    ],
    required: true 
  },
  requestId: { type: String, default: null },
  details: {
    pickupFloor: Number,
    destinationFloor: Number,
    currentFloor: Number,
    direction: String,
    queuedFloorList: [Number],
    burstBatchId: String,
    executionTimeMs: Number,
    message: String
  }
});
```

---

## 4. Elevator Scheduling Algorithm: The LOOK Algorithm

### 4.1 Why LOOK / SCAN Algorithm?
FCFS (First-Come, First-Served) causes severe inefficiencies (e.g., Floor 0 -> Floor 9 -> Floor 1 -> Floor 8).  
We implement the **LOOK Algorithm** (an optimized variant of SCAN / Elevator Algorithm):

1. **Direction Persistence**: The elevator continues traveling in its current direction (`UP` or `DOWN`) as long as there are pending requests at or ahead of its current position.
2. **Intermediate Pickups**: As it passes floors in its direction of travel, it stops at any floor that has a matching pending request (`pickup_floor == current_floor`).
3. **Direction Reversal**: When no more requests exist ahead in the current direction, it evaluates if pending requests exist in the opposite direction. If so, it reverses direction.
4. **Idle Transition**: If no pending requests remain in either direction, status transitions to `IDLE` at the current floor.

### 4.2 LOOK Execution Pseudocode
```python
def recalculate_next_target(current_floor, current_direction, pending_requests):
    if not pending_requests:
        return None, 'IDLE'

    floors_above = [r.pickup_floor for r in pending_requests if r.pickup_floor > current_floor]
    floors_below = [r.pickup_floor for r in pending_requests if r.pickup_floor < current_floor]
    floors_at = [r.pickup_floor for r in pending_requests if r.pickup_floor == current_floor]

    if floors_at:
        return current_floor, current_direction

    if current_direction == 'UP':
        if floors_above:
            return min(floors_above), 'UP'
        elif floors_below:
            return max(floors_below), 'DOWN'
    elif current_direction == 'DOWN':
        if floors_below:
            return max(floors_below), 'DOWN'
        elif floors_above:
            return min(floors_above), 'UP'
    else: # IDLE
        closest = min(pending_requests, key=lambda r: abs(r.pickup_floor - current_floor))
        new_dir = 'UP' if closest.pickup_floor > current_floor else ('DOWN' if closest.pickup_floor < current_floor else 'IDLE')
        return closest.pickup_floor, new_dir
```

---

## 5. Concurrency Control & Race Condition Solution

### 5.1 Scenario Analysis: Simultaneous Requests (Floors 2, 7, 4)
Suppose the elevator is currently moving `UP` and passes Floor 1. In the exact same millisecond, 3 HTTP POST calls arrive:
- Call A: Request from Floor 2
- Call B: Request from Floor 7
- Call C: Request from Floor 4

#### The Race Risk
If 3 concurrent Express worker threads execute simultaneously without isolation:
- Thread A reads queue: sees `[]`, sets target to 2.
- Thread B reads queue: sees `[]`, overwrites target to 7.
- Thread C reads queue: sees `[]`, overwrites target to 4.
- **Result**: Requests from 2 and 7 get overwritten or lost!

### 5.2 The 2-Tier Concurrency Solution

```
                       Request (Floor 2, 7, 4)
                                 │
                                 ▼
                     ┌──────────────────────┐
                     │ Redis Distributed    │ <--- Lock Key: lock:elevator:1 (TTL 2s)
                     │ Lock (Mutex)         │      Blocks parallel recalculations
                     └──────────┬───────────┘
                                │ Lock Granted
                                ▼
                     ┌──────────────────────┐
                     │ PostgreSQL           │
                     │ ACID Transaction     │ <--- BEGIN TRANSACTION
                     │ SELECT ... FOR UPDATE│      Locks 'elevators' row 1
                     └──────────┬───────────┘
                                │
                                ▼
                     ┌──────────────────────┐
                     │ Insert Request &     │
                     │ Recalculate LOOK     │
                     │ Target               │
                     └──────────┬───────────┘
                                │ COMMIT
                                ▼
                     ┌──────────────────────┐
                     │ Update Redis Cache   │
                     │ & Broadcast Socket   │
                     └──────────────────────┘
```

#### Layer 1: PostgreSQL Row-Level Lock (`SELECT ... FOR UPDATE`)
```javascript
const client = await pool.connect();
try {
  await client.query('BEGIN');
  
  // Lock elevator row exclusively
  const elevatorRes = await client.query(
    'SELECT * FROM elevators WHERE id = $1 FOR UPDATE',
    [elevatorId]
  );
  
  // Insert new request idempotently
  await client.query(
    `INSERT INTO elevator_requests (elevator_id, pickup_floor, direction, status)
     VALUES ($1, $2, $3, 'PENDING')`,
    [elevatorId, pickupFloor, direction]
  );
  
  // Fetch ALL pending requests safely
  const pendingRes = await client.query(
    `SELECT * FROM elevator_requests WHERE elevator_id = $1 AND status = 'PENDING'`,
    [elevatorId]
  );
  
  // Recalculate LOOK target
  const { nextTarget, newDirection } = calculateLookTarget(elevatorRes.rows[0], pendingRes.rows);
  
  await client.query(
    `UPDATE elevators SET target_floor = $1, direction = $2, updated_at = NOW() WHERE id = $3`,
    [nextTarget, newDirection, elevatorId]
  );
  
  await client.query('COMMIT');
} catch (err) {
  await client.query('ROLLBACK');
  throw err;
} finally {
  client.release();
}
```

#### Layer 2: Redis Distributed Mutex (Redlock Pattern)
Before initiating database queue calculations, Express acquires a Redis lock:
```javascript
const lockKey = `lock:elevator:${elevatorId}`;
const acquired = await redis.set(lockKey, workerId, 'NX', 'PX', 2000); // 2 sec TTL
```
If another thread holds the lock, incoming requests wait and retry (spin lock with backoff) or proceed once the lock is released. This guarantees absolute single-threaded queue mutation even across clustered backend instances.

---

## 6. Redis Caching & Rate Limiting Plan

### 6.1 Status Cache (`GET /api/elevator/status`)
- **Key**: `elevator:1:state`
- **Value**: JSON string containing elevator current floor, target floor, status, direction, and pending floor list.
- **TTL**: 5 seconds (with active invalidation on every state tick).
- **Benefit**: Frontends polling status bypass PostgreSQL entirely, reducing database IOPS by > 90%.

### 6.2 Rate Limiting (`POST /api/requests`)
- **Algorithm**: Sliding window counter using Redis multi-exec.
- **Limit**: Maximum 10 requests per 5 seconds per IP.
- **HTTP Code**: Returns `429 Too Many Requests` when exceeded.

---

## 7. API Specification & Contracts

### 7.1 Request Elevator
- **Endpoint**: `POST /api/requests`
- **Headers**: `Content-Type: application/json`
- **Body**:
  ```json
  {
    "pickupFloor": 5,
    "direction": "UP"
  }
  ```
- **Response (201 Created)**:
  ```json
  {
    "success": true,
    "requestId": "d3b07384-d113-4603-9c88-e2d3df3e4811",
    "message": "Elevator requested for Floor 5",
    "elevatorState": {
      "currentFloor": 0,
      "targetFloor": 5,
      "status": "MOVING",
      "direction": "UP"
    }
  }
  ```

### 7.2 Burst Concurrency Simulator
- **Endpoint**: `POST /api/requests/burst`
- **Body**:
  ```json
  {
    "requests": [
      { "pickupFloor": 2 },
      { "pickupFloor": 7 },
      { "pickupFloor": 4 }
    ]
  }
  ```
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "burstId": "burst-1724610000",
    "processedCount": 3,
    "queuedFloors": [2, 4, 7],
    "executionTimeMs": 14
  }
  ```

### 7.3 Get Elevator Status
- **Endpoint**: `GET /api/elevator/status`
- **Response (200 OK)**:
  ```json
  {
    "id": 1,
    "currentFloor": 3,
    "targetFloor": 7,
    "status": "MOVING",
    "direction": "UP",
    "pendingQueue": [4, 7]
  }
  ```

### 7.4 Reset Elevator
- **Endpoint**: `POST /api/elevator/reset`
- **Response (200 OK)**: Clears queue, sets floor to 0, resets status to IDLE.

---

## 8. Non-Functional Requirements & Security

### 8.1 Security Architecture
1. **Input Validation**: `express-validator` checks bounds (`0 <= floor <= 10`).
2. **SQL Injection Prevention**: Parameterized queries exclusively (`$1, $2`).
3. **NoSQL Injection Guard**: Strict schema casting in Mongoose.
4. **Environment Variables**: Credentials stored in `.env` (never hardcoded).

### 8.2 Horizontally Scaling to 100x Traffic
- **App Tier**: Stateless Express instances behind NGINX / ALB load balancers.
- **Postgres Layer**: Read-replicas for `GET` queries; PgBouncer for connection pooling.
- **Redis Cluster**: Sharded key space (`{elevator:1}:lock` hash tags).

---

## 9. Known Trade-Offs & Limitations

1. **Single Elevator Model**: Simplifies routing. Multi-elevator dispatching would require nearest-car calculation (ETA estimation).
2. **In-Memory Simulation Tick**: The movement tick runs via `setInterval` inside Node.js. In production, a dedicated worker process (e.g. BullMQ / Redis PubSub) would drive physical hardware telemetry.

---
*End of Design Document*
