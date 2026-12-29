/*
 * EverydayGPT API contract
 * POST: API_URL + "/api/chat"
 * Body: { message: string, rag_weight: 0.7, max_results: 3, stream: true }
 * With stream:true, the backend returns SSE token events and a [DONE] sentinel.
 */
export const API_URL = (
  process.env.REACT_APP_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'https://merciless-admiral-rag-gpt-backend.hf.space'
).replace(/\/$/, '');

export function checkHealth(signal) {
  return fetch(`${API_URL}/api/health`, { signal }).then(async (response) => {
    if (!response.ok) throw new Error(`Health check failed (${response.status})`);
    try { return await response.json(); } catch (_) { return true; }
  });
}

export async function sendQuestion(message, signal, onToken = () => {}, onReset = () => {}) {
  const response = await fetch(`${API_URL}/api/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream, application/json',
    },
    body: JSON.stringify({ message, rag_weight: 0.7, max_results: 3, stream: true }),
    signal,
  });

  if (!response.ok) {
    let data = null;
    try { data = await response.json(); } catch (_) {}
    const error = new Error(data?.detail || `Request failed (${response.status})`);
    error.response = { data };
    throw error;
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/event-stream') || !response.body?.getReader) {
    return { data: await response.json(), streamed: false, cleanEnd: true, doneSignal: true, tokenCount: 0 };
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let eventName = 'message';
  let eventData = [];
  let data = {};
  let answer = '';
  let tokenCount = 0;
  let doneSignal = false;

  const emitToken = (token) => {
    if (typeof token !== 'string' || token.length === 0) return;
    answer += token;
    tokenCount += 1;
    onToken(token);
  };

  const processEvent = () => {
    if (eventName === 'reset') {
      answer = '';
      eventData = [];
      eventName = 'message';
      onReset();
      return;
    }
    if (eventName === 'done' || eventName === 'end') doneSignal = true;
    const raw = eventData.join('\n');
    eventData = [];
    eventName = 'message';
    if (!raw) return;
    if (raw.trim() === '[DONE]') {
      doneSignal = true;
      return;
    }

    let payload;
    try { payload = JSON.parse(raw); } catch (_) {
      emitToken(raw);
      return;
    }
    if (typeof payload === 'string') {
      emitToken(payload);
      return;
    }
    if (!payload || typeof payload !== 'object') return;
    if (payload.error) throw new Error(String(payload.error));
    if (typeof payload.final_answer === 'string') answer = payload.final_answer;

    const token = payload.token ?? payload.delta ?? payload.chunk ??
      payload.choices?.[0]?.delta?.content;
    if (typeof token === 'string') emitToken(token);
    else if (typeof payload.answer === 'string') emitToken(payload.answer);

    for (const field of ['confidence', 'source', 'retrieved_facts', 'response_time']) {
      if (payload[field] !== undefined) data[field] = payload[field];
    }
    if (payload.done === true || payload.finished === true) doneSignal = true;
  };

  while (true) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (line === '') {
        processEvent();
      } else if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        eventData.push(line.slice(5).replace(/^ /, ''));
      }
    }
    if (done) break;
  }
  if (buffer.startsWith('event:')) eventName = buffer.slice(6).trim();
  else if (buffer.startsWith('data:')) eventData.push(buffer.slice(5).replace(/^ /, ''));
  processEvent();
  return {
    data: { ...data, answer: answer || data.answer || '' },
    streamed: true,
    cleanEnd: true,
    doneSignal,
    tokenCount,
  };
}
