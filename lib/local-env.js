const fs = require('fs');
const path = require('path');

const REDIS_ENV_KEYS = ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'];

function parseRedisEnv(contents) {
  const values = {};
  contents.split(/\r?\n/).forEach((line) => {
    const match = line.match(/^\s*(UPSTASH_REDIS_REST_URL|UPSTASH_REDIS_REST_TOKEN)\s*=\s*(.*?)\s*$/);
    if (!match) return;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1).trim();
    }
    values[match[1]] = value;
  });
  return values;
}

function loadLocalRedisEnv(envFile = path.resolve(process.cwd(), '.env.local')) {
  if (process.env.NODE_ENV === 'test') return;

  if (!fs.existsSync(envFile)) return;
  const values = parseRedisEnv(fs.readFileSync(envFile, 'utf8'));

  REDIS_ENV_KEYS.forEach((key) => {
    if ((!process.env[key] || !process.env[key].trim()) && values[key]) {
      process.env[key] = values[key];
    }
  });
}

module.exports = { loadLocalRedisEnv, parseRedisEnv };
