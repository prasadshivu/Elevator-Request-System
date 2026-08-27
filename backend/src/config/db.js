const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.PG_HOST || '127.0.0.1',
  port: parseInt(process.env.PG_PORT || '5432'),
  user: process.env.PG_USER || 'elevator_user',
  password: process.env.PG_PASSWORD || 'elevator_password',
  database: process.env.PG_DATABASE || 'elevator_db',
  max: 20,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  if (err.code === '57P01' || (err.message && err.message.includes('terminating connection'))) {
    // Normal idle socket termination by server or pool reset; pool replaces automatically
    return;
  }
  console.error('[PostgreSQL Error] Idle client error:', err.message);
});

const query = async (text, params, retries = 3, delayMs = 250) => {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await pool.query(text, params);
    } catch (err) {
      const isTransient = err.code === '57P01' || err.code === 'ECONNREFUSED' || err.code === 'ECONNRESET' ||
        (err.message && (err.message.includes('closed') || err.message.includes('timeout') || err.message.includes('terminating')));
      if (isTransient && attempt < retries) {
        await new Promise(resolve => setTimeout(resolve, delayMs));
      } else {
        throw err;
      }
    }
  }
};

const getClient = async (retries = 3, delayMs = 250) => {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await pool.connect();
    } catch (err) {
      const isTransient = err.code === '57P01' || err.code === 'ECONNREFUSED' || err.code === 'ECONNRESET' ||
        (err.message && (err.message.includes('closed') || err.message.includes('timeout') || err.message.includes('terminating')));
      if (isTransient && attempt < retries) {
        await new Promise(resolve => setTimeout(resolve, delayMs));
      } else {
        throw err;
      }
    }
  }
};

module.exports = {
  query,
  getClient,
  pool,
};
