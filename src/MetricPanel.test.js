import React from 'react';
import { act, render } from '@testing-library/react';
import App from './App';

const observers = [];

class TestIntersectionObserver {
  constructor(callback, options) {
    this.callback = callback;
    this.options = options;
    this.targets = [];
    observers.push(this);
  }

  observe(target) {
    this.targets.push(target);
  }

  unobserve() {}

  disconnect() {}

  intersect(target, ratio) {
    this.callback([{
      target,
      isIntersecting: ratio > 0,
      intersectionRatio: ratio,
    }]);
  }
}

function installBrowserMocks({ reducedMotion = false } = {}) {
  observers.length = 0;
  window.IntersectionObserver = TestIntersectionObserver;
  window.matchMedia = query => ({
    matches: query.includes('prefers-reduced-motion') && reducedMotion,
    addEventListener() {},
    removeEventListener() {},
  });
  window.fetch = jest.fn().mockResolvedValue({
    ok: true,
    headers: { get: () => 'application/json' },
    json: () => Promise.resolve({ count: 0, visits: [] }),
  });
}

test('counts once at 20 percent visibility over 1.2 seconds with ease-out', () => {
  installBrowserMocks();
  const callbacks = [];
  const originalRequestAnimationFrame = window.requestAnimationFrame;
  const originalCancelAnimationFrame = window.cancelAnimationFrame;
  const originalPerformanceNow = performance.now;
  window.requestAnimationFrame = callback => {
    callbacks.push(callback);
    return callbacks.length;
  };
  window.cancelAnimationFrame = jest.fn();
  performance.now = () => 1000;

  try {
    const { container } = render(<App />);
    const panel = container.querySelector('.numbers-panel');
    const observer = observers.find(candidate => candidate.targets.includes(panel));
    const [firstNumber] = container.querySelectorAll('.metric-number-live');

    expect(observer.options.threshold).toBe(0.2);
    expect(firstNumber).toHaveTextContent('0');
    act(() => observer.intersect(panel, 0.19));
    expect(callbacks).toHaveLength(0);

    act(() => observer.intersect(panel, 0.2));
    expect(callbacks).toHaveLength(1);
    act(() => callbacks.shift()(1600));
    expect(firstNumber).toHaveTextContent('179');
    expect(callbacks).toHaveLength(1);

    act(() => callbacks.shift()(2199));
    expect(callbacks).toHaveLength(1);
    act(() => callbacks.shift()(2200));
    expect([...container.querySelectorAll('.metric-number-live')].map(node => node.textContent)).toEqual([
      '205', '10', '<2', '>120',
    ]);

    act(() => observer.intersect(panel, 0.8));
    expect(callbacks).toHaveLength(0);
  } finally {
    window.requestAnimationFrame = originalRequestAnimationFrame;
    window.cancelAnimationFrame = originalCancelAnimationFrame;
    performance.now = originalPerformanceNow;
  }
});

test('shows final metric values immediately when reduced motion is enabled', () => {
  installBrowserMocks({ reducedMotion: true });
  const { container } = render(<App />);

  expect([...container.querySelectorAll('.metric-number-live')].map(node => node.textContent)).toEqual([
    '205', '10', '<2', '>120',
  ]);
  expect(observers.some(observer => observer.targets.includes(container.querySelector('.numbers-panel')))).toBe(false);
});
