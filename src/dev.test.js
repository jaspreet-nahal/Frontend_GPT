const fs = require('fs');
const os = require('os');
const path = require('path');
const { loadLocalRedisEnv, parseRedisEnv } = require('../lib/local-env');

test('parses and trims Upstash values from .env.local', () => {
  expect(parseRedisEnv([
    'UPSTASH_REDIS_REST_URL=  " https://redis.example.test " ',
    "UPSTASH_REDIS_REST_TOKEN=' token-value '",
    'OTHER_SETTING=ignored',
  ].join('\n'))).toEqual({
    UPSTASH_REDIS_REST_URL: 'https://redis.example.test',
    UPSTASH_REDIS_REST_TOKEN: 'token-value',
  });
});

test('loads local Redis settings when the API process did not inherit them', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'everydaygpt-env-'));
  const envFile = path.join(tempDir, '.env.local');
  const previous = {
    nodeEnv: process.env.NODE_ENV,
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  };
  fs.writeFileSync(envFile, [
    'UPSTASH_REDIS_REST_URL= https://redis.example.test ',
    'UPSTASH_REDIS_REST_TOKEN= token-value ',
  ].join('\n'));

  try {
    process.env.NODE_ENV = 'development';
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    loadLocalRedisEnv(envFile);
    expect(process.env.UPSTASH_REDIS_REST_URL).toBe('https://redis.example.test');
    expect(process.env.UPSTASH_REDIS_REST_TOKEN).toBe('token-value');
  } finally {
    if (previous.nodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous.nodeEnv;
    if (previous.url === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = previous.url;
    if (previous.token === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = previous.token;
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
