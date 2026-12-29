import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from './App';

beforeAll(() => {
  window.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.history.pushState({}, '', '/');
});

test('renders the EverydayGPT landing page', () => {
  render(<App />);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Grounded answers.');
  expect(screen.getByRole('heading', { name: 'Inside an answer' })).toBeInTheDocument();
  expect(screen.getByRole('img', { name: /EverydayGPT chat showing the question/ })).toHaveAttribute(
    'src',
    '/everydaygpt-answer-capture.png'
  );
  expect(screen.queryByText(/A real chat capture:/)).not.toBeInTheDocument();
  expect(screen.getByText('Strong support')).toBeInTheDocument();
  expect(screen.getByText('Generate when warranted')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Stuck on these.' })).toBeInTheDocument();
  expect(screen.getByText('Research focus')).toBeInTheDocument();
  expect(screen.queryByText(/placeholder|example needed/i)).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'When the evidence is thin.' })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: /read on arxiv/i })).toHaveAttribute(
    'href',
    'https://arxiv.org/abs/2606.11212'
  );
});

test('landing links keep the chat route and configured paper destination', () => {
  render(<App />);
  expect(screen.getByRole('link', { name: 'How it works' })).toHaveAttribute('href', '#how');
  expect(screen.getByRole('link', { name: /try the demo/i })).toHaveAttribute('href', '/chat');
  expect(screen.getByRole('link', { name: /open the chat/i })).toHaveAttribute('href', '/chat');
  expect(screen.getByRole('link', { name: /read on arxiv/i })).toHaveAttribute(
    'href',
    'https://arxiv.org/abs/2606.11212'
  );
});

test('clears chat immediately without showing a confirmation dialog', async () => {
  localStorage.removeItem('everydaygpt.chat.v1');
  localStorage.setItem('everydaygpt.chat.v1', JSON.stringify([
    { id: 'saved-question', role: 'user', content: 'A saved question' },
  ]));
  window.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: () => Promise.resolve({}),
  });
  window.history.pushState({}, '', '/chat');
  render(<App />);
  await screen.findByText('Online');
  fireEvent.click(screen.getByRole('button', { name: /clear chat/i }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByText('Chat cleared.')).toBeInTheDocument();
  expect(screen.queryByText('A saved question')).not.toBeInTheDocument();
});

test('starts a fresh chat after navigating home and returning', async () => {
  localStorage.setItem('everydaygpt.chat.v1', JSON.stringify([
    { id: 'saved-question', role: 'user', content: 'A previous conversation' },
  ]));
  window.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: () => Promise.resolve({ status: 'healthy' }),
  });
  window.history.pushState({}, '', '/chat');
  render(<App />);
  expect(await screen.findByText('A previous conversation')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('link', { name: 'EverydayGPT home' }));
  expect(await screen.findByRole('heading', { name: 'Grounded answers.' })).toBeInTheDocument();
  await waitFor(() => expect(localStorage.getItem('everydaygpt.chat.v1')).toBeNull());

  fireEvent.click(screen.getByRole('link', { name: 'Open the chat' }));
  expect(await screen.findByText('What do you want to know?')).toBeInTheDocument();
  expect(screen.queryByText('A previous conversation')).not.toBeInTheDocument();
});

test('suggestion chip submits and the answer disclosure shows returned response metadata', async () => {
  localStorage.removeItem('everydaygpt.chat.v1');
  window.fetch = jest.fn()
    .mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ status: 'healthy' }),
    })
    .mockResolvedValueOnce({
      ok: true,
      headers: { get: () => 'application/json' },
      body: null,
      json: () => Promise.resolve({
        answer: 'Wings generate lift as air moves around them.',
        confidence: 0.8,
        source: 'rag',
        retrieved_facts: [{ text: 'Air flowing over a wing creates a pressure difference.', distance: 0.12 }],
        response_time: 0.14,
      }),
    });
  window.history.pushState({}, '', '/chat');
  render(<App />);
  await screen.findByText('Online');
  expect(screen.getByText('What do you want to know?')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /what is machine learning/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /why do we have leap years/i })).toBeInTheDocument();
  const suggestions = within(screen.getByRole('group', { name: 'Example questions' })).getAllByRole('button');
  expect(suggestions).toHaveLength(6);
  expect(within(suggestions[0]).getByText('✈️')).toBeInTheDocument();
  expect(within(suggestions[3]).getByText('🌱')).toBeInTheDocument();
  expect(within(suggestions[5]).getByText('🌈')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /ice float on liquid water/i })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /how do airplanes generate enough lift/i }));

  expect(await screen.findByText('Wings generate lift as air moves around them.')).toBeInTheDocument();
  expect(JSON.parse(window.fetch.mock.calls[1][1].body).message).toBe('How do airplanes generate enough lift to fly?');
  fireEvent.click(screen.getByRole('button', { name: /how this answer was made/i }));
  expect(screen.getByText('80%')).toBeInTheDocument();
  expect(screen.getByText('Answered from retrieved passages.')).toBeInTheDocument();
  expect(screen.getByText('Air flowing over a wing creates a pressure difference.')).toBeInTheDocument();
  expect(screen.getByText('140 ms')).toBeInTheDocument();
  expect(screen.queryByText(/regenerate/i)).not.toBeInTheDocument();
});

test('a refusal opens its answer disclosure by default', async () => {
  localStorage.removeItem('everydaygpt.chat.v1');
  window.fetch = jest.fn()
    .mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ status: 'healthy' }),
    })
    .mockResolvedValueOnce({
      ok: true,
      headers: { get: () => 'application/json' },
      body: null,
      json: () => Promise.resolve({
        answer: 'I cannot answer that from the available evidence.',
        confidence: 0.18,
        source: 'none',
        retrieved_facts: [],
        response_time: 0.14,
      }),
    });
  window.history.pushState({}, '', '/chat');
  render(<App />);
  await screen.findByText('Online');
  fireEvent.change(screen.getByRole('textbox', { name: 'Question' }), {
    target: { value: 'A question with no supporting evidence?' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send question' }));

  expect(await screen.findByText('I cannot answer that from the available evidence.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /why this was declined/i })).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByText('Declined: no reliable evidence returned.')).toBeInTheDocument();
});

test('offline health disables chat controls and offers a retry', async () => {
  localStorage.removeItem('everydaygpt.chat.v1');
  window.fetch = jest.fn()
    .mockRejectedValueOnce(new Error('API unavailable'))
    .mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ status: 'healthy' }),
    });
  window.history.pushState({}, '', '/chat');
  render(<App />);

  await screen.findByText('Offline');
  expect(screen.getByRole('textbox', { name: 'Question' })).toBeDisabled();
  expect(screen.getByText('The API cannot be reached. Retry the health check.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('Online')).toBeInTheDocument();
});

test('health response reports an unloaded model as offline', async () => {
  localStorage.removeItem('everydaygpt.chat.v1');
  window.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: () => Promise.resolve({ status: 'healthy', model_loaded: false }),
  });
  window.history.pushState({}, '', '/chat');
  render(<App />);

  await screen.findByText('Offline');
  expect(screen.getByText('The model is not loaded. Retry the health check.')).toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Question' })).toBeDisabled();
});
