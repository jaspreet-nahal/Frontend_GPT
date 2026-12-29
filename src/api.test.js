import { checkHealth, sendQuestion } from './api';

afterEach(() => {
  jest.restoreAllMocks();
});

test('returns health fields so the interface can distinguish an unloaded model', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: () => Promise.resolve({ status: 'healthy', model_loaded: false }),
  });

  await expect(checkHealth(new AbortController().signal)).resolves.toEqual({
    status: 'healthy',
    model_loaded: false,
  });
});

test('sends stream true and preserves the existing chat fields', async () => {
  const responseData = { answer: 'A response', confidence: 0.8 };
  jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    headers: { get: () => 'application/json' },
    body: null,
    json: () => Promise.resolve(responseData),
  });

  await sendQuestion('Why is the sky blue?', new AbortController().signal);

  const [, request] = global.fetch.mock.calls[0];
  expect(JSON.parse(request.body)).toEqual({
    message: 'Why is the sky blue?',
    rag_weight: 0.7,
    max_results: 3,
    stream: true,
  });
  expect(request.headers.Accept).toBe('text/event-stream, application/json');
});

test('forwards SSE token chunks and reads the completion sentinel', async () => {
  const chunks = [
    Buffer.from('data: {"token":"Hello","confidence":0.8}\n\n'),
    Buffer.from('data: {"token":" there"}\n\n'),
    Buffer.from('data: [DONE]\n\n'),
  ];
  const reader = {
    read: jest.fn()
      .mockImplementationOnce(() => Promise.resolve({ value: chunks[0], done: false }))
      .mockImplementationOnce(() => Promise.resolve({ value: chunks[1], done: false }))
      .mockImplementationOnce(() => Promise.resolve({ value: chunks[2], done: false }))
      .mockImplementationOnce(() => Promise.resolve({ value: undefined, done: true })),
  };
  jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    headers: { get: () => 'text/event-stream' },
    body: { getReader: () => reader },
  });
  const onToken = jest.fn();

  const result = await sendQuestion('Say hello', new AbortController().signal, onToken);

  expect(onToken.mock.calls).toEqual([['Hello'], [' there']]);
  expect(result.data.answer).toBe('Hello there');
  expect(result.data.confidence).toBe(0.8);
  expect(result.doneSignal).toBe(true);
});

test('resets an obsolete streamed draft before the final answer', async () => {
  const chunks = [
    Buffer.from('data: {"token":"Draft"}\n\n'),
    Buffer.from('event: reset\ndata: {}\n\n'),
    Buffer.from('data: {"token":"Final"}\n\n'),
    Buffer.from('data: {"done":true,"final_answer":"Final"}\n\n'),
    Buffer.from('data: [DONE]\n\n'),
  ];
  const reader = {
    read: jest.fn()
      .mockImplementationOnce(() => Promise.resolve({ value: chunks[0], done: false }))
      .mockImplementationOnce(() => Promise.resolve({ value: chunks[1], done: false }))
      .mockImplementationOnce(() => Promise.resolve({ value: chunks[2], done: false }))
      .mockImplementationOnce(() => Promise.resolve({ value: chunks[3], done: false }))
      .mockImplementationOnce(() => Promise.resolve({ value: chunks[4], done: false }))
      .mockImplementationOnce(() => Promise.resolve({ value: undefined, done: true })),
  };
  jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    headers: { get: () => 'text/event-stream' },
    body: { getReader: () => reader },
  });
  const onToken = jest.fn();
  const onReset = jest.fn();

  const result = await sendQuestion('Test reset', new AbortController().signal, onToken, onReset);

  expect(onToken.mock.calls).toEqual([['Draft'], ['Final']]);
  expect(onReset).toHaveBeenCalledTimes(1);
  expect(result.data.answer).toBe('Final');
  expect(result.doneSignal).toBe(true);
});
