/**
 * Lightweight cache with optional Redis backend and safe in-memory TTL fallback.
 * Used for RBAC/permission caching and distributed-ready lookups.
 */
const memStore = new Map();
let redisClient = null;
let redisAttempted = false;

async function getRedisClient() {
  if (redisAttempted) return redisClient;
  redisAttempted = true;
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) return null;
  try {
    // Optional dependency: load only when REDIS_URL is configured
    const { createClient } = require('redis');
    const client = createClient({ url: redisUrl });
    client.on('error', (err) => console.warn('Redis cache fallback:', err.message));
    await client.connect();
    redisClient = client;
    console.log('Redis cache connected.');
  } catch (err) {
    console.warn('Redis unavailable, using in-memory cache:', err.message);
    redisClient = null;
  }
  return redisClient;
}

async function getCache(key) {
  const client = await getRedisClient();
  if (client) {
    try {
      const raw = await client.get(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      // fallback to memory
    }
  }
  const entry = memStore.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memStore.delete(key);
    return null;
  }
  return entry.value;
}

async function setCache(key, value, ttlSeconds = 30) {
  const client = await getRedisClient();
  if (client) {
    try {
      await client.setEx(key, ttlSeconds, JSON.stringify(value));
      return;
    } catch {
      // fallback to memory
    }
  }
  memStore.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
}

async function delCache(key) {
  const client = await getRedisClient();
  if (client) {
    try {
      await client.del(key);
    } catch {
      // ignore
    }
  }
  memStore.delete(key);
}

module.exports = {
  getCache,
  setCache,
  delCache,
};
