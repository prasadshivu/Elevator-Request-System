const { safeRedis } = require('../config/redis');
const { v4: uuidv4 } = require('uuid');

const acquireLock = async (resourceKey, ttlMs = 3000, maxRetries = 10, retryDelayMs = 50) => {
  const lockId = uuidv4();
  const fullKey = `lock:${resourceKey}`;

  for (let i = 0; i < maxRetries; i++) {
    const result = await safeRedis.set(fullKey, lockId, 'NX', 'PX', ttlMs);
    if (result === 'OK' || result === true) {
      return { acquired: true, lockId, key: fullKey };
    }
    await new Promise(resolve => setTimeout(resolve, retryDelayMs));
  }

  return { acquired: false, lockId: null, key: fullKey };
};

const releaseLock = async (lockHandle) => {
  if (!lockHandle || !lockHandle.key || !lockHandle.lockId) return;
  try {
    const val = await safeRedis.get(lockHandle.key);
    if (val === lockHandle.lockId) {
      await safeRedis.del(lockHandle.key);
    }
  } catch (err) {
    console.warn('[Lock Release Warning]:', err.message);
  }
};

module.exports = {
  acquireLock,
  releaseLock,
};
