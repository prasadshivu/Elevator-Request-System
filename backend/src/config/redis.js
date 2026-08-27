const Redis = require('ioredis');
require('dotenv').config();

let redisClient;
let isRedisConnected = false;
const inMemoryCache = new Map();

try {
  redisClient = new Redis({
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    lazyConnect: true,
    connectTimeout: 5000,
    maxRetriesPerRequest: 1,
    retryStrategy(times) {
      if (times > 3) {
        console.warn('[Redis] Max retries reached. Operating in fallback in-memory mode.');
        return null;
      }
      return Math.min(times * 100, 2000);
    }
  });

  redisClient.connect().then(() => {
    isRedisConnected = true;
    console.log('[Redis] Connected successfully.');
  }).catch((err) => {
    console.warn('[Redis Warning] Could not connect to Redis server. Fallback to memory cache enabled:', err.message);
  });

  redisClient.on('error', (err) => {
    isRedisConnected = false;
  });
} catch (e) {
  console.warn('[Redis Exception] Operating with mock memory cache.');
}

const safeRedis = {
  async get(key) {
    if (isRedisConnected && redisClient) {
      try { return await redisClient.get(key); } catch (e) {}
    }
    return inMemoryCache.get(key) || null;
  },

  async set(key, value, mode, durationMode, duration) {
    if (isRedisConnected && redisClient) {
      try {
        if (mode && durationMode && duration) {
          return await redisClient.set(key, value, mode, durationMode, duration);
        }
        return await redisClient.set(key, value);
      } catch (e) {}
    }
    // In-memory fallback
    if (mode === 'NX' && inMemoryCache.has(key)) {
      return null;
    }
    inMemoryCache.set(key, value);
    if (durationMode === 'PX' && duration) {
      setTimeout(() => inMemoryCache.delete(key), duration);
    }
    return 'OK';
  },

  async del(key) {
    if (isRedisConnected && redisClient) {
      try { return await redisClient.del(key); } catch (e) {}
    }
    return inMemoryCache.delete(key) ? 1 : 0;
  },

  isAvailable() {
    return isRedisConnected;
  }
};

module.exports = {
  redisClient,
  safeRedis,
};
