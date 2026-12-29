import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import VisitorWall from './VisitorWall';
import stickerCatalog from './stickers.json';
const fs = require('fs');
const path = require('path');

jest.mock('@upstash/ratelimit', () => ({ Ratelimit: jest.fn() }));
jest.mock('../lib/redis', () => ({ createRedisClient: jest.fn() }));

process.env.UPSTASH_REDIS_REST_URL = 'https://redis.example.test';
process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token';
const { createHash } = require('crypto');
const { Ratelimit } = require('@upstash/ratelimit');
const { createRedisClient } = require('../lib/redis');
const stickers = require('../api/stickers');
const stickerAssetsPath = path.resolve(__dirname, '../public/stickers/openmoji');

const mockRateLimiter = {
  limit: jest.fn(),
};

const mockRedisClient = {
  hget: jest.fn(),
  hset: jest.fn(),
  hvals: jest.fn(),
  lrange: jest.fn(),
};

let storedStickers;
const visitorId = 'c0a80123-4567-4abc-8def-0123456789ab';
const sampleSticker = {
  id: 'a6d9fc6b74e177d1a6d9fc6b',
  stickerId: 'orbit',
  pinnedAt: 1234,
  rotation: 4,
  x: 42,
  y: 58,
};

function createResponse() {
  return {
    setHeader: jest.fn(),
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  };
}

function dispatchPointer(target, type, properties) {
  const event = new MouseEvent(type, {
    bubbles: true,
    button: properties.button || 0,
    clientX: properties.clientX,
    clientY: properties.clientY,
  });
  Object.defineProperty(event, 'pointerId', { value: properties.pointerId });
  fireEvent(target, event);
}

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
  window.fetch = jest.fn();
  Ratelimit.mockImplementation(() => mockRateLimiter);
  Ratelimit.slidingWindow = jest.fn(() => 'sliding-window');
  createRedisClient.mockReturnValue(mockRedisClient);
  mockRateLimiter.limit.mockResolvedValue({ success: true, reset: Date.now() + 60000 });
  storedStickers = {};
  mockRedisClient.hget.mockImplementation(async (key, id) => storedStickers[id] || null);
  mockRedisClient.hset.mockImplementation(async (key, fields) => {
    Object.assign(storedStickers, fields);
    return Object.keys(fields).length;
  });
  mockRedisClient.hvals.mockImplementation(async () => Object.values(storedStickers));
  mockRedisClient.lrange.mockResolvedValue([]);
  process.env.UPSTASH_REDIS_REST_URL = 'https://redis.example.test';
  process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token';
});

test('loads the shared wall, pins a sticker, and shows its saved position', async () => {
  localStorage.setItem('everydaygpt.visitor-id.v1', visitorId);
  const pinnedSticker = { ...sampleSticker, stickerId: 'flower' };
  window.fetch
    .mockResolvedValueOnce(jsonResponse({ stickers: [] }))
    .mockResolvedValueOnce(jsonResponse({ stickers: [pinnedSticker] }, 201));

  render(<VisitorWall />);

  expect(await screen.findByText(/choose one below and add your own sticker/i)).toBeInTheDocument();
  expect(screen.queryByText(/No names or messages are posted/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Sticker artwork by OpenMoji/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Wildflower' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add to the wall' }));

  expect(await screen.findByRole('button', { name: /wildflower sticker/i })).toBeInTheDocument();
  expect(await screen.findByText(/wildflower pinned\. everyone sees its position/i)).toBeInTheDocument();
  expect(JSON.parse(window.fetch.mock.calls[0][1].body)).toEqual({ action: 'list', visitorId });
  expect(JSON.parse(window.fetch.mock.calls[1][1].body)).toEqual({
    action: 'pin',
    visitorId,
    stickerId: 'flower',
  });
  expect(screen.getByRole('button', { name: /wildflower sticker/i }).parentElement).toHaveStyle({
    '--sticker-x': '42%',
    '--sticker-y': '58%',
  });
});

test('bundles each curated OpenMoji asset locally and filters the picker', async () => {
  localStorage.setItem('everydaygpt.visitor-id.v1', visitorId);
  stickerCatalog.forEach((sticker) => {
    const asset = fs.readFileSync(path.join(stickerAssetsPath, `${sticker.asset}.svg`), 'utf8');
    expect(asset).toContain('<svg');
  });
  window.fetch.mockResolvedValueOnce(jsonResponse({ stickers: [] }));

  render(<VisitorWall />);
  const search = await screen.findByLabelText('Search stickers');
  fireEvent.change(search, { target: { value: 'butterfly' } });

  expect(screen.getByRole('button', { name: 'Butterfly' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Little plant' })).not.toBeInTheDocument();
  fireEvent.change(search, { target: { value: 'nothing here' } });
  expect(screen.getByText('No stickers match that search.')).toBeInTheDocument();
});

test('pins a sticker dragged beyond the content column but inside the full-width canvas', async () => {
  localStorage.setItem('everydaygpt.visitor-id.v1', visitorId);
  const droppedSticker = {
    ...sampleSticker,
    stickerId: 'sunshine',
    x: 50,
    y: 50,
    positionScope: 'canvas',
  };
  window.fetch
    .mockResolvedValueOnce(jsonResponse({ stickers: [] }))
    .mockResolvedValueOnce(jsonResponse({ stickers: [droppedSticker] }, 201));

  render(<VisitorWall />);
  expect(await screen.findByText(/choose one below and add your own sticker/i)).toBeInTheDocument();
  const pickerSticker = screen.getByRole('button', { name: 'Sunshine' });
  const section = screen.getByRole('region', { name: 'Stuck on these.' });
  jest.spyOn(section, 'getBoundingClientRect').mockReturnValue({
    left: 200,
    top: 200,
    right: 824,
    bottom: 800,
    width: 624,
    height: 600,
    x: 200,
    y: 200,
    toJSON: () => ({}),
  });

  dispatchPointer(pickerSticker, 'pointerdown', { pointerId: 7, button: 0, clientX: 130, clientY: 500 });
  dispatchPointer(pickerSticker, 'pointermove', { pointerId: 7, clientX: 900, clientY: 500 });
  dispatchPointer(pickerSticker, 'pointerup', { pointerId: 7, clientX: 900, clientY: 500 });

  await waitFor(() => expect(window.fetch).toHaveBeenCalledTimes(2));
  expect(JSON.parse(window.fetch.mock.calls[1][1].body)).toEqual({
    action: 'pin',
    visitorId,
    stickerId: 'sunshine',
    x: 87.9,
    y: 50,
  });
  expect(JSON.parse(window.fetch.mock.calls[1][1].body).positionScope).toBeUndefined();
  expect(await screen.findByText(/sunshine pinned/i)).toBeInTheDocument();
});

test('converts an existing board position into viewport-wide canvas coordinates', async () => {
  localStorage.setItem('everydaygpt.visitor-id.v1', visitorId);
  window.fetch.mockResolvedValueOnce(jsonResponse({
    stickers: [{ ...sampleSticker, x: 50, y: 50, positionScope: 'board' }],
  }));

  render(<VisitorWall />);
  const section = screen.getByRole('region', { name: 'Stuck on these.' });
  const board = document.querySelector('.sticker-wall-board');
  jest.spyOn(section, 'getBoundingClientRect').mockReturnValue({
    left: 112,
    top: 200,
    right: 912,
    bottom: 700,
    width: 800,
    height: 500,
    x: 112,
    y: 200,
    toJSON: () => ({}),
  });
  jest.spyOn(board, 'getBoundingClientRect').mockReturnValue({
    left: 312,
    top: 300,
    right: 712,
    bottom: 500,
    width: 400,
    height: 200,
    x: 312,
    y: 300,
    toJSON: () => ({}),
  });

  const sticker = await screen.findByRole('button', { name: /ringed planet sticker/i });
  expect(sticker.parentElement).toHaveStyle({
    '--sticker-x': '50%',
    '--sticker-y': '40%',
  });
});

test('converts an existing section position into viewport-wide canvas coordinates', async () => {
  localStorage.setItem('everydaygpt.visitor-id.v1', visitorId);
  window.fetch.mockResolvedValueOnce(jsonResponse({
    stickers: [{ ...sampleSticker, x: 10, y: 80, positionScope: 'section' }],
  }));

  render(<VisitorWall />);
  const section = screen.getByRole('region', { name: 'Stuck on these.' });
  jest.spyOn(section, 'getBoundingClientRect').mockReturnValue({
    left: 112,
    top: 200,
    right: 912,
    bottom: 700,
    width: 800,
    height: 500,
    x: 112,
    y: 200,
    toJSON: () => ({}),
  });

  const sticker = await screen.findByRole('button', { name: /ringed planet sticker/i });
  expect(sticker.parentElement).toHaveStyle({
    '--sticker-x': '18.75%',
    '--sticker-y': '80%',
  });
});

test('keeps stickers usable while moves save in the background and coalesces rapid moves', async () => {
  localStorage.setItem('everydaygpt.visitor-id.v1', visitorId);
  let resolveFirstMove;
  let resolveSecondMove;
  window.fetch
    .mockResolvedValueOnce(jsonResponse({ stickers: [sampleSticker] }))
    .mockImplementationOnce(() => new Promise(resolve => { resolveFirstMove = resolve; }))
    .mockImplementationOnce(() => new Promise(resolve => { resolveSecondMove = resolve; }));

  render(<VisitorWall />);
  const sticker = await screen.findByRole('button', { name: /ringed planet sticker/i });
  fireEvent.keyDown(sticker, { key: 'ArrowRight' });
  expect(sticker.parentElement).toHaveStyle({ '--sticker-x': '44%' });
  expect(sticker).not.toBeDisabled();

  await waitFor(() => expect(window.fetch).toHaveBeenCalledTimes(2));
  fireEvent.keyDown(sticker, { key: 'ArrowRight' });
  expect(sticker.parentElement).toHaveStyle({ '--sticker-x': '46%' });
  expect(window.fetch).toHaveBeenCalledTimes(2);
  resolveFirstMove(jsonResponse({
    stickers: [{ ...sampleSticker, x: 44, positionScope: 'canvas' }],
  }));
  await waitFor(() => expect(window.fetch).toHaveBeenCalledTimes(3));
  expect(JSON.parse(window.fetch.mock.calls[2][1].body)).toMatchObject({
    action: 'move',
    visitorId,
    stickerId: sampleSticker.id,
    x: 46,
    y: sampleSticker.y,
  });
  resolveSecondMove(jsonResponse({
    stickers: [{ ...sampleSticker, x: 46, positionScope: 'canvas' }],
  }));
  expect(await screen.findByText('Position saved for everyone.')).toBeInTheDocument();
});

test('migrates the legacy list into persistent positioned hash entries without deleting it', async () => {
  const response = createResponse();
  const legacySticker = { ...sampleSticker, id: 'a6d9fc6b74e177d1' };
  mockRedisClient.lrange.mockResolvedValue([JSON.stringify(legacySticker)]);

  await stickers({
    method: 'POST',
    headers: { 'x-forwarded-for': '203.0.113.8' },
    body: { action: 'list', visitorId },
  }, response);

  expect(response.statusCode).toBe(200);
  expect(response.body).toEqual({ stickers: [{
    ...legacySticker,
    x: 8,
    y: 15,
    positionScope: 'board',
  }] });
  expect(mockRedisClient.hset).toHaveBeenCalledWith(
    'visitor-wall:sticker-board:v2',
    { [legacySticker.id]: JSON.stringify({ ...legacySticker, x: 8, y: 15, positionScope: 'board' }) }
  );
  expect(mockRedisClient.lrange).toHaveBeenCalledWith('visitor-wall:stickers', 0, -1);
  expect(mockRateLimiter.limit).toHaveBeenCalledWith(createHash('sha256').update(visitorId).digest('hex'));
  expect(JSON.stringify(response.body)).not.toContain(visitorId);
  expect(JSON.stringify(response.body)).not.toContain('203.0.113.8');
});

test('pins without evicting existing stickers and records percentage positions', async () => {
  const response = createResponse();
  const existing = { ...sampleSticker };
  storedStickers[existing.id] = JSON.stringify(existing);

  await stickers({
    method: 'POST',
    headers: {},
    body: { action: 'pin', visitorId, stickerId: 'plant' },
  }, response);

  const [key, fields] = mockRedisClient.hset.mock.calls[0];
  const pinned = JSON.parse(Object.values(fields)[0]);
  expect(key).toBe('visitor-wall:sticker-board:v2');
  expect(pinned).toMatchObject({
    id: expect.stringMatching(/^[0-9a-f]{24}$/),
    stickerId: 'plant',
    pinnedAt: expect.any(Number),
    rotation: expect.any(Number),
    x: expect.any(Number),
    y: expect.any(Number),
    positionScope: 'canvas',
  });
  expect(pinned.x).toBeGreaterThanOrEqual(4);
  expect(pinned.x).toBeLessThanOrEqual(96);
  expect(pinned.y).toBeGreaterThanOrEqual(5);
  expect(pinned.y).toBeLessThanOrEqual(95);
  expect(response.statusCode).toBe(201);
  expect(response.body.stickers).toHaveLength(2);
  expect(mockRedisClient.hset).toHaveBeenCalledTimes(1);
  expect(mockRedisClient.hset).toHaveBeenCalledWith('visitor-wall:sticker-board:v2', {
    [pinned.id]: JSON.stringify(pinned),
  });
});

test('stores a picker drop at the requested position on the viewport canvas', async () => {
  const response = createResponse();

  await stickers({
    method: 'POST',
    headers: {},
    body: { action: 'pin', visitorId, stickerId: 'sunshine', x: 54.2, y: 38.6 },
  }, response);

  const [, fields] = mockRedisClient.hset.mock.calls[0];
  const pinned = JSON.parse(Object.values(fields)[0]);
  expect(pinned).toMatchObject({
    stickerId: 'sunshine',
    x: 54.2,
    y: 38.6,
    positionScope: 'canvas',
  });
  expect(response.statusCode).toBe(201);
  expect(response.body.stickers).toContainEqual(pinned);
});

test('accepts positions nearer each edge of the canvas', async () => {
  for (const position of [{ x: 4, y: 5 }, { x: 96, y: 95 }]) {
    const response = createResponse();
    await stickers({
      method: 'POST',
      headers: {},
      body: { action: 'pin', visitorId, stickerId: 'sunshine', ...position },
    }, response);

    expect(response.statusCode).toBe(201);
    expect(response.body.stickers).toContainEqual(expect.objectContaining(position));
  }
});

test('moves a sticker and preserves its identity and original pin time', async () => {
  const response = createResponse();
  const moved = { ...sampleSticker, x: 61.3, y: 22.8, positionScope: 'canvas' };
  storedStickers[sampleSticker.id] = JSON.stringify(sampleSticker);

  await stickers({
    method: 'POST',
    headers: {},
    body: { action: 'move', visitorId, stickerId: sampleSticker.id, x: 61.34, y: 22.76 },
  }, response);

  expect(mockRedisClient.hset).toHaveBeenLastCalledWith(
    'visitor-wall:sticker-board:v2',
    { [sampleSticker.id]: JSON.stringify(moved) }
  );
  expect(response.statusCode).toBe(200);
  expect(response.body.stickers).toContainEqual(moved);
});

test('rejects invalid visitor IDs, sticker choices, and positions', async () => {
  const invalidVisitorResponse = createResponse();
  await stickers({
    method: 'POST',
    headers: {},
    body: { action: 'list', visitorId: 'not-a-uuid' },
  }, invalidVisitorResponse);
  expect(invalidVisitorResponse.statusCode).toBe(400);

  const invalidStickerResponse = createResponse();
  await stickers({
    method: 'POST',
    headers: {},
    body: { action: 'pin', visitorId, stickerId: '<script>' },
  }, invalidStickerResponse);
  expect(invalidStickerResponse.statusCode).toBe(400);

  const invalidPositionResponse = createResponse();
  await stickers({
    method: 'POST',
    headers: {},
    body: { action: 'move', visitorId, stickerId: sampleSticker.id, x: 120, y: 50 },
  }, invalidPositionResponse);
  expect(invalidPositionResponse.statusCode).toBe(400);
  expect(mockRedisClient.hset).not.toHaveBeenCalled();
});

test('returns a retry delay when the sticker wall request is rate limited', async () => {
  mockRateLimiter.limit.mockResolvedValue({ success: false, reset: Date.now() + 30000 });
  const response = createResponse();

  await stickers({
    method: 'POST',
    headers: {},
    body: { action: 'pin', visitorId, stickerId: 'sunshine' },
  }, response);

  expect(response.statusCode).toBe(429);
  expect(response.setHeader).toHaveBeenCalledWith('Retry-After', expect.any(String));
  expect(response.body.error).toMatch(/Too many sticker wall requests/);
  expect(mockRedisClient.hset).not.toHaveBeenCalled();
});

test('reports missing Redis configuration instead of fabricating a board', async () => {
  createRedisClient.mockReturnValue(null);
  const response = createResponse();

  await stickers({
    method: 'POST',
    headers: {},
    body: { action: 'list', visitorId },
  }, response);

  expect(response.statusCode).toBe(503);
  expect(response.body.error).toMatch(/Upstash Redis is not configured/);
  expect(createRedisClient).toHaveBeenCalled();
});
