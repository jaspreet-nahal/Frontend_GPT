const { Redis } = require('@upstash/redis');
const { loadLocalRedisEnv } = require('./local-env');

function createRedisClient() {
  loadLocalRedisEnv();
  const url = (process.env.UPSTASH_REDIS_REST_URL || '').trim();
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (!url || !token) return null;
  return new Redis({ url, token });
}

module.exports = { createRedisClient };
