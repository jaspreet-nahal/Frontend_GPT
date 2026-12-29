jest.mock('@upstash/redis', () => ({ Redis: jest.fn() }));

const { Redis } = require('@upstash/redis');
const { createRedisClient } = require('../lib/redis');

afterEach(() => {
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  jest.clearAllMocks();
});

test('trims whitespace from Redis environment values', () => {
  process.env.UPSTASH_REDIS_REST_URL = ' https://redis.example.test ';
  process.env.UPSTASH_REDIS_REST_TOKEN = ' token-value ';

  createRedisClient();

  expect(Redis).toHaveBeenCalledWith({
    url: 'https://redis.example.test',
    token: 'token-value',
  });
});

test('does not create a client when either Redis value is blank', () => {
  process.env.UPSTASH_REDIS_REST_URL = '   ';
  process.env.UPSTASH_REDIS_REST_TOKEN = 'token-value';

  expect(createRedisClient()).toBeNull();
  expect(Redis).not.toHaveBeenCalled();
});
