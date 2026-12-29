const { createHash, randomBytes, randomInt } = require('crypto');
const { Ratelimit } = require('@upstash/ratelimit');
const { createRedisClient } = require('../lib/redis');
const STICKERS = require('../src/stickers.json');

const STICKER_HASH_KEY = 'visitor-wall:sticker-board:v2';
const LEGACY_STICKER_LIST_KEY = 'visitor-wall:stickers';
const STICKER_IDS = new Set(STICKERS.map(sticker => sticker.id));
const STICKER_ID_PATTERN = /^(?:[0-9a-f]{16}|[0-9a-f]{24})$/;
const VISITOR_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const POSITION_MIN_X = 4;
const POSITION_MAX_X = 96;
const POSITION_MIN_Y = 5;
const POSITION_MAX_Y = 95;

function isValidPosition(x, y) {
  return (
    typeof x === 'number' &&
    Number.isFinite(x) &&
    x >= POSITION_MIN_X &&
    x <= POSITION_MAX_X &&
    typeof y === 'number' &&
    Number.isFinite(y) &&
    y >= POSITION_MIN_Y &&
    y <= POSITION_MAX_Y
  );
}

function parseSticker(entry) {
  const sticker = typeof entry === 'string' ? JSON.parse(entry) : entry;
  if (
    !sticker ||
    typeof sticker.id !== 'string' ||
    !STICKER_ID_PATTERN.test(sticker.id) ||
    !STICKER_IDS.has(sticker.stickerId) ||
    !Number.isSafeInteger(sticker.pinnedAt) ||
    !Number.isInteger(sticker.rotation) ||
    sticker.rotation < -10 ||
    sticker.rotation > 10 ||
    !isValidPosition(sticker.x, sticker.y) ||
    (sticker.positionScope !== undefined && !['board', 'section', 'canvas'].includes(sticker.positionScope))
  ) {
    throw new Error('Sticker wall contains an invalid entry.');
  }
  return {
    id: sticker.id,
    stickerId: sticker.stickerId,
    pinnedAt: sticker.pinnedAt,
    rotation: sticker.rotation,
    x: sticker.x,
    y: sticker.y,
    positionScope: sticker.positionScope || 'board',
  };
}

function migrateLegacySticker(entry, index) {
  const sticker = typeof entry === 'string' ? JSON.parse(entry) : entry;
  if (
    !sticker ||
    typeof sticker.id !== 'string' ||
    !STICKER_ID_PATTERN.test(sticker.id) ||
    !STICKER_IDS.has(sticker.stickerId) ||
    !Number.isSafeInteger(sticker.pinnedAt) ||
    !Number.isInteger(sticker.rotation) ||
    sticker.rotation < -10 ||
    sticker.rotation > 10
  ) {
    throw new Error('Legacy sticker wall contains an invalid entry.');
  }
  return {
    id: sticker.id,
    stickerId: sticker.stickerId,
    pinnedAt: sticker.pinnedAt,
    rotation: sticker.rotation,
    x: 8 + (index % 6) * 16.8,
    y: 15 + Math.floor(index / 6) * 14,
    positionScope: 'board',
  };
}

async function readStickers(redis) {
  let entries = await redis.hvals(STICKER_HASH_KEY);
  if (entries.length === 0) {
    const legacyEntries = await redis.lrange(LEGACY_STICKER_LIST_KEY, 0, -1);
    if (legacyEntries.length > 0) {
      const migrated = legacyEntries.map(migrateLegacySticker);
      const fields = Object.fromEntries(migrated.map(sticker => [sticker.id, JSON.stringify(sticker)]));
      await redis.hset(STICKER_HASH_KEY, fields);
      entries = migrated.map(sticker => JSON.stringify(sticker));
    }
  }
  return entries.map(parseSticker).sort((left, right) => left.pinnedAt - right.pinnedAt);
}

module.exports = async function stickers(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return response.status(405).json({ error: 'Method not allowed.' });
  }

  const body = request.body || {};
  const visitorId = body.visitorId;
  if (typeof visitorId !== 'string' || !VISITOR_ID_PATTERN.test(visitorId)) {
    return response.status(400).json({ error: 'A valid random visitor ID is required.' });
  }
  if (!['list', 'pin', 'move'].includes(body.action)) {
    return response.status(400).json({ error: 'Choose a valid sticker wall action.' });
  }
  if (body.action === 'pin' && (typeof body.stickerId !== 'string' || !STICKER_IDS.has(body.stickerId))) {
    return response.status(400).json({ error: 'Choose a sticker from the available set.' });
  }
  if (
    body.action === 'pin' &&
    ((body.x !== undefined || body.y !== undefined) && !isValidPosition(body.x, body.y))
  ) {
    return response.status(400).json({ error: 'The sticker position is outside the wall.' });
  }
  if (body.action === 'move') {
    if (typeof body.stickerId !== 'string' || !STICKER_ID_PATTERN.test(body.stickerId)) {
      return response.status(400).json({ error: 'Choose a sticker on the wall to move.' });
    }
    if (!isValidPosition(body.x, body.y)) {
      return response.status(400).json({ error: 'The sticker position is outside the wall.' });
    }
  }

  const redis = createRedisClient();
  if (!redis) {
    return response.status(503).json({ error: 'Upstash Redis is not configured for the sticker wall.' });
  }

  const visitorDigest = createHash('sha256').update(visitorId).digest('hex');
  const isMove = body.action === 'move';
  const rateLimiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(isMove ? 60 : 10, '1 m'),
    prefix: isMove ? 'visitor-wall:sticker-move-ratelimit' : 'visitor-wall:sticker-ratelimit',
  });
  const rateLimit = await rateLimiter.limit(visitorDigest);
  if (!rateLimit.success) {
    const retryAfter = Math.max(1, Math.ceil((rateLimit.reset - Date.now()) / 1000));
    response.setHeader('Retry-After', String(retryAfter));
    return response.status(429).json({ error: 'Too many sticker wall requests. Try again shortly.' });
  }

  if (body.action !== 'list') {
    await readStickers(redis);
  }

  if (body.action === 'list') {
    return response.status(200).json({ stickers: await readStickers(redis) });
  }

  if (body.action === 'pin') {
    const sticker = {
      id: randomBytes(12).toString('hex'),
      stickerId: body.stickerId,
      pinnedAt: Date.now(),
      rotation: randomInt(-10, 11),
      x: body.x === undefined ? randomInt(POSITION_MIN_X, POSITION_MAX_X + 1) : Math.round(body.x * 10) / 10,
      y: body.y === undefined ? randomInt(POSITION_MIN_Y, POSITION_MAX_Y + 1) : Math.round(body.y * 10) / 10,
      positionScope: 'canvas',
    };
    await redis.hset(STICKER_HASH_KEY, { [sticker.id]: JSON.stringify(sticker) });
    return response.status(201).json({ stickers: await readStickers(redis) });
  }

  if (body.action === 'move') {
    const currentEntry = await redis.hget(STICKER_HASH_KEY, body.stickerId);
    if (!currentEntry) {
      return response.status(404).json({ error: 'That sticker is no longer on the wall.' });
    }
    const currentSticker = parseSticker(currentEntry);
    const updatedSticker = {
      ...currentSticker,
      x: Math.round(body.x * 10) / 10,
      y: Math.round(body.y * 10) / 10,
      positionScope: 'canvas',
    };
    await redis.hset(STICKER_HASH_KEY, { [updatedSticker.id]: JSON.stringify(updatedSticker) });
    return response.status(200).json({ stickers: await readStickers(redis) });
  }

};
