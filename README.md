# Elevator Request System

A full-stack elevator control and scheduling system built with Node.js, Express, React, and Socket.IO. This standalone edition keeps elevator state and audit logs in memory, so Docker and external databases are not required. The system handles concurrent floor calls, prevents race conditions, and provides a real-time 2D visualization dashboard.

## Overview

In multi-floor buildings, multiple users often call the elevator simultaneously. Without proper synchronization, concurrent requests can cause race conditions, lost updates, or inefficient routing paths.

This project addresses these challenges using:
1. Redis Distributed Locks to serialize incoming concurrent requests.
2. PostgreSQL Transactions with row-level locks (SELECT ... FOR UPDATE) to maintain ACID-compliant queue state.
3. The LOOK Scheduling Algorithm to minimize travel time and prevent starvation by servicing calls in the current direction of travel before reversing.
4. MongoDB for high-throughput audit logging and concurrency tracking.
5. Socket.IO for real-time state synchronization between the server and the frontend visualizer.

## System Architecture

```
[React Frontend] <---> [Socket.IO / REST API] <---> [Express Server]
                                                            |
                     +--------------------------------------+------------------------------------+
                     |                                      |                                    |
            [PostgreSQL 16]                             [Redis 7]                           [MongoDB 7]
        (Elevator State & Queue)                 (Mutex Locks & Cache)                    (Audit Logs)
```

### Storage Breakdown
- PostgreSQL: Stores the canonical state of the elevator and pending floor requests. Row-level locks prevent concurrent write conflicts.
- Redis: Provides distributed locking (lock:elevator:1) with automatic TTL and caches the latest elevator state for fast lookups.
- MongoDB: Stores immutable activity logs (requests created, floor transit events, door operations) without adding write load to the primary database.

## LOOK Scheduling Algorithm

The scheduler follows the LOOK algorithm:
1. The elevator moves in its active direction (UP or DOWN), stopping at all requested floors along the path.
2. When no further requests exist in the current direction, the elevator reverses direction if there are pending requests behind it.
3. If no pending requests remain in either direction, the elevator transitions to IDLE.

Example: If the elevator is at Floor 0 and requests arrive for Floors 2, 7, and 4 simultaneously, the elevator travels upward servicing Floor 2, then Floor 4, then Floor 7 in order.

## Project Structure

```
.
├── docker-compose.yml     # PostgreSQL, MongoDB, and Redis container definitions
├── start.bat              # Windows startup script
├── backend/
│   ├── src/
│   │   ├── config/        # Database and Redis connections
│   │   ├── controllers/   # Route handlers
│   │   ├── models/        # Database schemas and initialization
│   │   ├── routes/        # API route definitions
│   │   ├── services/      # Elevator engine, LOOK scheduler, lock manager, audit logger
│   │   ├── socket/        # WebSocket event handlers
│   │   └── server.js      # Server entry point and simulation tick loop
│   ├── tests/             # Jest concurrency and integration tests
│   └── package.json
└── frontend/
    ├── src/
    │   ├── components/    # Elevator shaft, control panel, and audit log components
    │   ├── App.jsx        # Main dashboard component
    │   └── main.jsx
    └── package.json
```

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/elevator/status | Get current elevator position, direction, and queue |
| POST | /api/requests | Submit a single floor pickup request |
| POST | /api/requests/burst | Submit concurrent parallel requests (stress test) |
| GET | /api/requests/pending | List all active pending requests |
| GET | /api/logs | Get paginated MongoDB audit logs |
| POST | /api/elevator/reset | Reset elevator to Floor 0 and clear queues |

## How to Run the Project — Standalone Edition

### Prerequisites
- Node.js v18 or higher
- npm

**Docker, PostgreSQL, MongoDB, and Redis are NOT required.**

### Option 1: Windows one-click launcher
Double-click `start.bat`. It opens the backend and frontend in separate terminals and then opens the dashboard.

### Option 2: Run manually

Open Terminal 1:
```cmd
cd backend
npm install
npm start
```

Open Terminal 2:
```cmd
cd frontend
npm install
npm run dev
```

Then open `http://localhost:5173`.

### Standalone architecture
- React + Vite frontend
- Express + Socket.IO backend
- In-memory elevator/request state
- In-memory audit log
- Built-in JavaScript lock queue for concurrent requests
- LOOK scheduling algorithm

Because this version stores data in memory, **all requests and audit logs are cleared when the backend is stopped/restarted**. This is intentional so the project can run on a PC without Docker or database installations.

### API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/elevator/status | Get current elevator position, direction, and queue |
| POST | /api/requests | Submit a floor pickup request |
| POST | /api/requests/burst | Submit concurrent parallel requests |
| GET | /api/requests/pending | List active pending requests |
| GET | /api/logs | Get audit logs |
| POST | /api/elevator/reset | Reset elevator to Floor 0 |

### Tests
The original PostgreSQL integration test depends on the database-backed version. For this standalone edition, use the dashboard's Burst Simulator to test concurrent requests.
