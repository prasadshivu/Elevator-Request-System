const { query } = require('../config/db');

const initPostgresDb = async () => {
  try {
    console.log('[PostgreSQL Schema] Initializing database tables...');

    // 1. Create Enums if not exist
    await query(`
      DO $$ BEGIN
        CREATE TYPE elevator_status AS ENUM ('IDLE', 'MOVING', 'DOOR_OPEN');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;

      DO $$ BEGIN
        CREATE TYPE elevator_direction AS ENUM ('UP', 'DOWN', 'IDLE');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;

      DO $$ BEGIN
        CREATE TYPE request_status AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    // 2. Create Elevators Table
    await query(`
      CREATE TABLE IF NOT EXISTS elevators (
        id SERIAL PRIMARY KEY,
        name VARCHAR(50) NOT NULL DEFAULT 'Elevator-1',
        current_floor INT NOT NULL DEFAULT 0 CHECK (current_floor >= 0 AND current_floor <= 10),
        target_floor INT NULL CHECK (target_floor >= 0 AND target_floor <= 10),
        direction elevator_direction NOT NULL DEFAULT 'IDLE',
        status elevator_status NOT NULL DEFAULT 'IDLE',
        version INT NOT NULL DEFAULT 1,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 3. Create Elevator Requests Table
    await query(`
      CREATE TABLE IF NOT EXISTS elevator_requests (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        elevator_id INT NOT NULL REFERENCES elevators(id) ON DELETE CASCADE,
        pickup_floor INT NOT NULL CHECK (pickup_floor >= 0 AND pickup_floor <= 10),
        destination_floor INT NULL CHECK (destination_floor >= 0 AND destination_floor <= 10),
        direction elevator_direction NOT NULL DEFAULT 'IDLE',
        status request_status NOT NULL DEFAULT 'PENDING',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        completed_at TIMESTAMP WITH TIME ZONE
      );
    `);

    // 4. Create Indexes
    await query(`
      CREATE INDEX IF NOT EXISTS idx_requests_status_pickup ON elevator_requests(status, pickup_floor);
      CREATE INDEX IF NOT EXISTS idx_requests_elevator_status ON elevator_requests(elevator_id, status);
    `);

    // 5. Seed default elevator row if empty
    const checkElevator = await query(`SELECT count(*) FROM elevators`);
    if (parseInt(checkElevator.rows[0].count) === 0) {
      await query(`
        INSERT INTO elevators (id, name, current_floor, target_floor, direction, status)
        VALUES (1, 'Main Elevator', 0, NULL, 'IDLE', 'IDLE')
      `);
      console.log('[PostgreSQL Schema] Seeded default elevator (ID: 1) at Floor 0.');
    }

    console.log('[PostgreSQL Schema] Ready.');
  } catch (error) {
    console.error('[PostgreSQL Schema Error] Migration failed:', error.message);
  }
};

module.exports = initPostgresDb;
