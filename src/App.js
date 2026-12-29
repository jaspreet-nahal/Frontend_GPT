import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  ChevronDown,
  Copy,
  FileText,
  Moon,
  RefreshCcw,
  Send,
  Square,
  Sun,
  Timer,
  Trash2,
} from 'lucide-react';
import './App.css';
import { checkHealth, sendQuestion } from './api';
import { site } from './site.config';
import VisitorWall from './VisitorWall';

const CHAT_KEY = 'everydaygpt.chat.v1';

function Link({ to, children, ...props }) {
  const navigate = (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (window.location.pathname !== to) {
      window.history.pushState({}, '', to);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };
  return <a href={to} onClick={navigate} {...props}>{children}</a>;
}

function Mark({ small = false }) {
  const outerPath = (
    <path d="M20 1.8 24.7 5l5.7-.2 2.4 5.2 5 2.8-.8 5.7 2.1 5.3-4 4.1-.8 5.7-5.6 1.2-4.1 4-5.2-2.4-5.7.8-2.8-5-5.2-2.4.2-5.7-3.2-4.7 3.2-4.7-.2-5.7 5.2-2.4 2.8-5 5.7.8Z" fill="var(--ink)" />
  );
  return (
    <svg className={small ? 'mark mark-small' : 'mark'} viewBox="0 0 40 40" aria-hidden="true">
      {outerPath}
      <path d="M9.5 22.7c2.3-6.2 9.2-10.9 16-9.2 4.8 1.2 7.6 5.4 6.5 9.8-1.2 4.6-6.4 7.1-11.2 5.5-3.6-1.2-5.1-4.5-3.6-7.3 1.4-2.6 5.3-3.4 8.3-1.6" fill="none" stroke="var(--paper)" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M18.5 20.7c1.7-1.6 4.8-1.8 7-.5 2.2 1.3 2.8 3.9 1.4 5.8-1.4 1.9-4.4 2.6-6.7 1.5" fill="none" stroke="var(--paper)" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function BrandMark({ small = false }) {
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const brandGradient = `${gradientId}-brand`;
  const sparkGradient = `${gradientId}-spark`;
  return (
    <svg className={`mark brand-mark${small ? ' mark-small' : ''}`} viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <linearGradient id={brandGradient} x1="4" y1="4" x2="37" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#B8A0FF" />
          <stop offset=".52" stopColor="#70C9F8" />
          <stop offset="1" stopColor="#FF907F" />
        </linearGradient>
        <linearGradient id={sparkGradient} x1="11" y1="13" x2="30" y2="29" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFD06F" />
          <stop offset="1" stopColor="#FF907F" />
        </linearGradient>
      </defs>
      <g className="brand-mark-ring">
        <path d="M20 1.8 24.7 5l5.7-.2 2.4 5.2 5 2.8-.8 5.7 2.1 5.3-4 4.1-.8 5.7-5.6 1.2-4.1 4-5.2-2.4-5.7.8-2.8-5-5.2-2.4.2-5.7-3.2-4.7 3.2-4.7-.2-5.7 5.2-2.4 2.8-5 5.7.8Z" fill={`url(#${brandGradient})`} />
      </g>
      <path d="M9.5 22.7c2.3-6.2 9.2-10.9 16-9.2 4.8 1.2 7.6 5.4 6.5 9.8-1.2 4.6-6.4 7.1-11.2 5.5-3.6-1.2-5.1-4.5-3.6-7.3 1.4-2.6 5.3-3.4 8.3-1.6" fill="none" stroke="#10101B" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M18.5 20.7c1.7-1.6 4.8-1.8 7-.5 2.2 1.3 2.8 3.9 1.4 5.8-1.4 1.9-4.4 2.6-6.7 1.5" fill="none" stroke={`url(#${sparkGradient})`} strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="27.9" cy="12.1" r="2.1" fill="#FFD06F" />
      <circle cx="12.1" cy="28.4" r="1.5" fill="#FF907F" />
    </svg>
  );
}
const landingNavItems = [
  { id: 'how', label: 'How it works', href: '#how' },
  { label: 'Paper', href: site.paper.href, external: true, icon: 'paper' },
  { label: 'GitHub', href: site.github, external: true },
];

function ThemeToggle() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'light');
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--paper').trim());
    }
    try { localStorage.setItem('everydaygpt.theme', next); } catch (_) {}
  };
  return (
    <button
      className="theme-toggle"
      type="button"
      onClick={toggle}
      aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
    >
      {theme === 'dark'
        ? <Sun size={20} strokeWidth={1.5} aria-hidden="true" />
        : <Moon size={20} strokeWidth={1.5} aria-hidden="true" />}
    </button>
  );
}

function SharedHeader({ landing = false, healthStatus, onClear, canClear = true }) {
  const navRef = useRef(null);
  const [activeSection, setActiveSection] = useState('how');
  const [indicator, setIndicator] = useState({ left: 0, width: 0 });

  useEffect(() => {
    if (!landing || !('IntersectionObserver' in window)) return undefined;
    const sections = landingNavItems
      .filter(item => item.id)
      .map(item => document.getElementById(item.id))
      .filter(Boolean);
    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter(entry => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setActiveSection(visible.target.id);
    }, { threshold: 0.2, rootMargin: '-16% 0px -52% 0px' });
    sections.forEach(section => observer.observe(section));
    return () => observer.disconnect();
  }, [landing]);

  useLayoutEffect(() => {
    if (!landing || !navRef.current) return undefined;
    const nav = navRef.current;
    const measure = () => {
      const links = [...nav.querySelectorAll('a')];
      const active = links.find(link => link.dataset.section === activeSection);
      if (active) {
        setIndicator({ left: active.offsetLeft, width: active.offsetWidth });
      }
      if (links.length) {
        const gap = parseFloat(getComputedStyle(nav).columnGap) || 0;
        const width = links.reduce((total, link) => total + link.getBoundingClientRect().width, 0) +
          gap * (links.length - 1) + 24;
        nav.style.setProperty('--nav-full-width', `${width}px`);
      }
    };
    measure();
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    if (observer) observer.observe(nav);
    if (document.fonts?.ready) document.fonts.ready.then(measure);
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [activeSection, landing]);

  const setNavShine = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--shine-x', `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty('--shine-y', `${event.clientY - rect.top}px`);
  };

  useEffect(() => {
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (motion?.matches) return undefined;
    const ring = document.querySelector('.header-mark-ring');
    if (!ring || typeof ring.animate !== 'function') return undefined;
    const animation = ring.animate(
      [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
      { duration: 900, easing: 'ease-out', iterations: 1 }
    );
    return () => animation.cancel();
  }, [landing]);

  const spinLogo = () => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ring = document.querySelector('.header-mark-ring');
    if (!ring || typeof ring.animate !== 'function') return;
    ring.getAnimations().forEach(animation => animation.cancel());
    ring.animate(
      [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
      { duration: 900, easing: 'ease-out', iterations: 1 }
    );
  };

  return (
    <>
      <header className={`site-header ${landing ? 'site-header-landing' : 'site-header-chat'}`}>
        <div className="header-pill">
          <Link className="wordmark" to="/" aria-label="EverydayGPT home" onMouseEnter={spinLogo}>
            <svg className="mark" viewBox="0 0 40 40" aria-hidden="true">
              <g className="header-mark-ring">
                <path d="M20 1.8 24.7 5l5.7-.2 2.4 5.2 5 2.8-.8 5.7 2.1 5.3-4 4.1-.8 5.7-5.6 1.2-4.1 4-5.2-2.4-5.7.8-2.8-5-5.2-2.4.2-5.7-3.2-4.7 3.2-4.7-.2-5.7 5.2-2.4 2.8-5 5.7.8Z" fill="var(--ink)" />
              </g>
              <path d="M9.5 22.7c2.3-6.2 9.2-10.9 16-9.2 4.8 1.2 7.6 5.4 6.5 9.8-1.2 4.6-6.4 7.1-11.2 5.5-3.6-1.2-5.1-4.5-3.6-7.3 1.4-2.6 5.3-3.4 8.3-1.6" fill="none" stroke="var(--paper)" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M18.5 20.7c1.7-1.6 4.8-1.8 7-.5 2.2 1.3 2.8 3.9 1.4 5.8-1.4 1.9-4.4 2.6-6.7 1.5" fill="none" stroke="var(--paper)" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            <span>EverydayGPT</span>
          </Link>
          {landing ? (
            <nav className="landing-nav" ref={navRef} aria-label="Primary">
              <span className="nav-indicator" style={{ left: indicator.left, width: indicator.width }} aria-hidden="true" />
              {landingNavItems.map(item => (
                <a
                  key={item.label}
                  href={item.href}
                  data-section={item.id}
                  aria-current={item.id && activeSection === item.id ? 'location' : undefined}
                  target={item.external ? '_blank' : undefined}
                  rel={item.external ? 'noopener noreferrer' : undefined}
                  onPointerMove={setNavShine}
                >
                  {item.icon === 'paper' && <FileText size={16} strokeWidth={1.5} aria-hidden="true" />}
                  {item.label}
                  {item.external && <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />}
                </a>
              ))}
            </nav>
          ) : (
            <span className={`model-status status-${healthStatus}`} role="status">
              {healthStatus === 'checking' ? 'Checking' : healthStatus === 'online' ? 'Online' : 'Offline'}
            </span>
          )}
          <ThemeToggle />
          {landing ? (
            <Link className="button-primary header-action" to="/chat" aria-label="Open the chat">
              <span>Open the chat</span><ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          ) : (
            <button className="header-action clear-button" type="button" onClick={onClear} disabled={!canClear} aria-label="Clear chat">
              <Trash2 size={20} strokeWidth={1.5} aria-hidden="true" /><span>Clear chat</span>
            </button>
          )}
        </div>
      </header>
      <div className="header-band" aria-hidden="true" />
    </>
  );
}

function formatLatency(value) {
  if (value == null || value === '') return null;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0) return null;
    return value < 1 ? `${Math.round(value * 1000)} ms` : `${value.toFixed(2)} s`;
  }
  const text = String(value);
  if (/ms$/i.test(text)) return text.replace(/ms$/i, ' ms');
  if (/s$/i.test(text)) return text.replace(/s$/i, ' s');
  const numeric = Number(text);
  if (Number.isFinite(numeric) && numeric >= 0) return formatLatency(numeric);
  return text;
}

function formatConfidence(value) {
  if (value == null || value === '') return null;
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 0 || numeric > 100) return null;
  return `${Math.round(numeric <= 1 ? numeric * 100 : numeric)}%`;
}

function responseFacts(message) {
  return Array.isArray(message.retrievedFacts) ? message.retrievedFacts : [];
}

function isDeclined(message) {
  return message.source === 'none' || message.declined === true;
}

function passageLabel(fact, index) {
  if (typeof fact?.title === 'string' && fact.title.trim()) return fact.title;
  if (typeof fact?.source_name === 'string' && fact.source_name.trim()) return fact.source_name;
  if (typeof fact?.document === 'string' && fact.document.trim()) return fact.document;
  return `Retrieved passage ${index + 1}`;
}

function passageUrl(fact) {
  const url = [fact?.url, fact?.source_url, fact?.href].find(value =>
    typeof value === 'string' && /^https?:\/\//i.test(value)
  );
  return url || null;
}

function routingDecision(message) {
  if (isDeclined(message)) return 'Declined: no reliable evidence returned.';
  if (message.source === 'rag') return 'Answered from retrieved passages.';
  if (message.source === 'gpt') return 'Answered with model generation.';
  if (message.source === 'fallback') return 'Answered with the retrieval fallback.';
  return 'Routing decision was not returned.';
}

function AssistantBubble({ message, onRetry, canRetry }) {
  const [copied, setCopied] = useState(false);
  const [disclosurePreference, setDisclosurePreference] = useState(null);
  const disclosureOpen = disclosurePreference ?? isDeclined(message);
  const detailsId = `reply-details-${message.id}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(message.content || ''); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch (_) {}
  };
  const caret = message.state === 'waiting' || message.state === 'streaming';
  const failureLine = message.state === 'incomplete' || message.state === 'stopped';
  const facts = responseFacts(message);
  const confidence = formatConfidence(message.confidence);
  return (
    <li className="chat-message assistant-message" aria-label="From EverydayGPT">
      <div className={`answer-content ${isDeclined(message) ? 'answer-declined' : ''}`}>
        <div className="answer-bubble">
          {message.content}{caret && <span className="typing-caret" aria-hidden="true" />}
        </div>
        {message.state !== 'error' && (
          <div className="answer-meta">
            {formatLatency(message.responseTime) && (
              <span className="latency-pill"><Timer size={16} strokeWidth={1.5} aria-hidden="true" />{formatLatency(message.responseTime)}</span>
            )}
            {message.content && (
              <button type="button" className="copy-button" onClick={copy} aria-label={copied ? 'Copied reply' : 'Copy reply'}>
                {copied ? <RefreshCcw size={16} strokeWidth={1.5} aria-hidden="true" /> : <Copy size={16} strokeWidth={1.5} aria-hidden="true" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            )}
          </div>
        )}
        {failureLine && (
          <div className="reply-status">
            <span>{message.state === 'stopped' ? 'Stopped' : 'This reply stopped early.'}</span>
            <button type="button" onClick={() => onRetry(message)} disabled={!canRetry}>Retry</button>
          </div>
        )}
        <section className="reply-disclosure" aria-label="Answer details">
          <button
            type="button"
            className={`disclosure-trigger ${disclosureOpen ? 'is-open' : ''}`}
            aria-expanded={disclosureOpen}
            aria-controls={detailsId}
            onClick={() => setDisclosurePreference(!disclosureOpen)}
          >
            <span>{isDeclined(message) ? 'Why this was declined' : 'How this answer was made'}</span>
            <ChevronDown size={20} strokeWidth={1.5} aria-hidden="true" />
          </button>
          <div
            className={`disclosure-panel ${disclosureOpen ? 'is-open' : ''}`}
            id={detailsId}
            aria-hidden={!disclosureOpen}
            inert={!disclosureOpen}
          >
            <div className="disclosure-inner">
              {caret ? (
                <p className="retrieving-line">Retrieving answer details…</p>
              ) : (
                <>
                  <p className="routing-decision">{routingDecision(message)}</p>
                  <div className="confidence-line">
                    <span>Confidence</span>
                    {confidence ? <span className="confidence-value">{confidence}</span> : <span>Not returned</span>}
                  </div>
                  <div className="source-list">
                    <h3>Retrieved passages <span>{facts.length}</span></h3>
                    {facts.length ? (
                      <ul>
                        {facts.map((fact, index) => {
                          const url = passageUrl(fact);
                          return (
                            <li id={`passage-${message.id}-${index}`} key={`${message.id}-fact-${index}`}>
                              <a
                                href={url || `#passage-${message.id}-${index}`}
                                target={url ? '_blank' : undefined}
                                rel={url ? 'noopener noreferrer' : undefined}
                              >
                                <span>{passageLabel(fact, index)}</span>
                                {url && <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />}
                              </a>
                              {typeof fact?.text === 'string' && <p>{fact.text}</p>}
                              {typeof fact?.distance === 'number' && Number.isFinite(fact.distance) && (
                                <span className="passage-distance">Distance {fact.distance.toFixed(3)}</span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="no-passages">No retrieved passages were returned.</p>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </section>
      </div>
    </li>
  );
}

function ErrorCard({ message, onRetry, canRetry }) {
  return (
    <li className="chat-message error-card" role="alert" aria-label="Reply error">
      <div className="error-surface">
        <strong>The model did not answer.</strong>
        {message.reason && <p>{message.reason}</p>}
        <button type="button" onClick={() => onRetry(message)} disabled={!canRetry}>Try again</button>
      </div>
    </li>
  );
}

function UserBubble({ message }) {
  return <li className="chat-message user-message" aria-label="From you"><div className="user-bubble">{message.content}</div></li>;
}

function ChatPage() {
  useEffect(() => { document.title = 'Chat · EverydayGPT'; }, []);
  const [messages, setMessages] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CHAT_KEY));
      if (Array.isArray(saved)) return saved.slice(-site.limits.historyMessages);
    } catch (_) {}
    return [];
  });
  const [input, setInput] = useState('');
  const [generating, setGenerating] = useState(false);
  const [undoVisible, setUndoVisible] = useState(false);
  const [jumpVisible, setJumpVisible] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [healthStatus, setHealthStatus] = useState('checking');
  const [offlineReason, setOfflineReason] = useState('The API cannot be reached. Retry the health check.');
  const [activeChip, setActiveChip] = useState(null);
  const healthRunRef = useRef(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const abortRef = useRef(null);
  const watchdogRef = useRef(null);
  const streamTextRef = useRef('');
  const streamFrameRef = useRef(null);
  const undoRef = useRef(null);

  const checkApiHealth = useCallback(async () => {
    const run = ++healthRunRef.current;
    setHealthStatus('checking');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const health = await checkHealth(controller.signal);
      if (run === healthRunRef.current) {
        if (health && typeof health === 'object' && health.model_loaded === false) {
          setOfflineReason('The model is not loaded. Retry the health check.');
          setHealthStatus('offline');
        } else {
          setOfflineReason('');
          setHealthStatus('online');
        }
      }
    } catch (_) {
      if (run === healthRunRef.current) {
        setOfflineReason('The API cannot be reached. Retry the health check.');
        setHealthStatus('offline');
      }
    } finally {
      clearTimeout(timeout);
    }
  }, []);

  useEffect(() => {
    checkApiHealth();
    const interval = setInterval(checkApiHealth, 30000);
    return () => clearInterval(interval);
  }, [checkApiHealth]);

  useEffect(() => {
    try { localStorage.setItem(CHAT_KEY, JSON.stringify(messages.slice(-site.limits.historyMessages))); } catch (_) {}
  }, [messages]);

  const clearWatchdog = () => { if (watchdogRef.current) clearTimeout(watchdogRef.current); watchdogRef.current = null; };
  const resetWatchdog = useCallback((assistantId, startedAt) => {
    clearWatchdog();
    watchdogRef.current = setTimeout(() => {
      abortRef.current?.abort();
      setMessages(prev => prev.map(m => m.id === assistantId ? {
        ...m,
        state: 'incomplete',
        responseTime: (Date.now() - startedAt) / 1000,
      } : m));
      setGenerating(false);
      setAnnouncement('Reply stopped early');
    }, 20000);
  }, []);
  useEffect(() => () => {
    clearWatchdog();
    abortRef.current?.abort();
    if (streamFrameRef.current !== null) cancelAnimationFrame(streamFrameRef.current);
  }, []);

  const stickAtBottom = useCallback(() => {
    const el = listRef.current;
    if (!el) return false;
    return el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }, []);
  useEffect(() => {
    if (!stickAtBottom() || !listRef.current) return;
    if (typeof listRef.current.scrollTo === 'function') {
      listRef.current.scrollTo({ top: listRef.current.scrollHeight });
    } else {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, stickAtBottom]);
  const onListScroll = () => setJumpVisible(!stickAtBottom());

  const sendMessage = useCallback(async (text, appendUser = true) => {
    const question = (text ?? input).trim();
    if (!question || generating || healthStatus !== 'online') return;
    if (question.length > site.limits.maxInputChars) return;
    const userId = `${Date.now()}-u`;
    const assistantId = `${Date.now()}-a`;
    const requestStartedAt = Date.now();
    setMessages(prev => [
      ...prev,
      ...(appendUser ? [{ id: userId, role: 'user', content: question }] : []),
      { id: assistantId, role: 'assistant', state: 'waiting', content: '', ts: Date.now() },
    ].slice(-site.limits.historyMessages));
    setInput('');
    setGenerating(true);
    setAnnouncement('Reply started');
    abortRef.current = new AbortController();
    streamTextRef.current = '';
    let receivedToken = false;
    const flushStreamText = () => {
      streamFrameRef.current = null;
      const chunk = streamTextRef.current;
      if (!chunk) return;
      streamTextRef.current = '';
      setMessages(prev => prev.map(m => m.id === assistantId
        ? { ...m, state: 'streaming', content: m.content + chunk }
        : m));
    };
    resetWatchdog(assistantId, requestStartedAt);
    try {
      const result = await sendQuestion(question, abortRef.current.signal, token => {
        receivedToken = true;
        streamTextRef.current += token;
        resetWatchdog(assistantId, requestStartedAt);
        if (streamFrameRef.current === null) {
          streamFrameRef.current = requestAnimationFrame(flushStreamText);
        }
      }, () => {
        if (streamFrameRef.current !== null) {
          cancelAnimationFrame(streamFrameRef.current);
          streamFrameRef.current = null;
        }
        streamTextRef.current = '';
        setMessages(prev => prev.map(m => m.id === assistantId
          ? { ...m, state: 'streaming', content: '' }
          : m));
      });
      flushStreamText();
      clearWatchdog();
      const { data } = result;
      const answer = typeof data.answer === 'string' ? data.answer : data.answer == null ? '' : String(data.answer);
      const replyDetails = {
        confidence: data.confidence ?? null,
        source: data.source ?? null,
        retrievedFacts: Array.isArray(data.retrieved_facts) ? data.retrieved_facts : [],
      };
      if (result.streamed && (!result.cleanEnd || (result.tokenCount === 0 && !result.doneSignal))) {
        setMessages(prev => prev.map(m => m.id === assistantId ? {
          ...m,
          state: 'incomplete',
          ...(answer && !m.content ? { content: answer } : {}),
          responseTime: data.response_time ?? (Date.now() - requestStartedAt) / 1000,
          ...replyDetails,
        } : m));
        setAnnouncement('Reply stopped early');
      } else if (!answer) {
        setMessages(prev => prev.map(m => m.id === assistantId ? {
          ...m,
          state: 'incomplete',
          content: '',
          responseTime: data.response_time ?? (Date.now() - requestStartedAt) / 1000,
          ...replyDetails,
        } : m));
        setAnnouncement('Reply stopped early');
      } else {
        setMessages(prev => prev.map(m => m.id === assistantId ? {
          ...m,
          state: 'done',
          content: answer,
          responseTime: data.response_time ?? (Date.now() - requestStartedAt) / 1000,
          ...replyDetails,
        } : m));
        setAnnouncement('Reply complete');
      }
    } catch (error) {
      clearWatchdog();
      if (error.name === 'AbortError') {
        flushStreamText();
        setMessages(prev => prev.map(m => m.id === assistantId
          ? {
            ...m,
            state: m.state === 'incomplete' ? 'incomplete' : 'stopped',
            responseTime: (Date.now() - requestStartedAt) / 1000,
          }
          : m));
        setAnnouncement('Reply stopped');
      } else if (receivedToken) {
        flushStreamText();
        setMessages(prev => prev.map(m => m.id === assistantId
          ? { ...m, state: 'incomplete', responseTime: (Date.now() - requestStartedAt) / 1000 }
          : m));
        setAnnouncement('Reply stopped early');
      } else {
        setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, role: 'error', state: 'error', reason: error?.response?.data?.detail || error?.message || null } : m));
        setAnnouncement('The model did not answer');
      }
    } finally {
      if (streamFrameRef.current !== null) {
        cancelAnimationFrame(streamFrameRef.current);
        streamFrameRef.current = null;
        flushStreamText();
      }
      setGenerating(false);
      abortRef.current = null;
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [input, generating, healthStatus, resetWatchdog]);

  const stopGeneration = () => abortRef.current?.abort();
  const retry = (failed) => {
    const idx = messages.findIndex(m => m.id === failed.id);
    const prior = idx >= 0 ? [...messages.slice(0, idx), ...messages.slice(idx + 1)] : messages;
    const user = [...messages.slice(0, idx)].reverse().find(m => m.role === 'user');
    if (generating || !user) return;
    setMessages(prior);
    sendMessage(user.content, false);
  };

  const clearChat = () => {
    const previous = messages;
    setMessages([]);
    setInput('');
    setUndoVisible(true);
    undoRef.current = previous;
    setTimeout(() => { setUndoVisible(false); undoRef.current = null; }, 6000);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendMessage(); }
  };
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const maxHeight = 168;
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 48), maxHeight)}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, [input]);

  const overLimit = input.length > site.limits.maxInputChars;
  const showCounter = input.length >= site.limits.warnAtChars;
  const canRetry = (message) => {
    const index = messages.findIndex(item => item.id === message.id);
    return !generating && healthStatus === 'online' && index > 0 &&
      messages.slice(0, index).some(item => item.role === 'user');
  };

  return (
    <div className="chat-app">
      <SharedHeader
        landing={false}
        healthStatus={healthStatus}
        onClear={clearChat}
        canClear={messages.length > 0 || input.length > 0}
      />
      <main id="main-content" className="chat-main">
        <h1 className="sr-only">EverydayGPT chat</h1>
        <div className={`chat-list-wrap${messages.length ? ' has-messages' : ''}`}>
          {messages.length === 0 ? (
            <section className="chat-empty" aria-labelledby="chat-empty-heading">
              <p className="section-label">EverydayGPT · evidence-led answers</p>
              <h2 id="chat-empty-heading">What do you want to know?</h2>
              <p className="chat-empty-copy">Ask a question. EverydayGPT checks retrieved text before answering.</p>
              <div className="suggestion-grid" role="group" aria-label="Example questions">
                {site.suggestions.map(({ emoji, text }, index) => (
                  <button
                    type="button"
                    className={`suggestion-chip ${activeChip === index ? 'fired' : ''}`}
                    key={text}
                    disabled={generating || healthStatus !== 'online'}
                    onClick={() => {
                      if (generating || healthStatus !== 'online') return;
                      setActiveChip(index);
                      setInput(text);
                      setTimeout(() => {
                        sendMessage(text);
                        setActiveChip(null);
                      }, 120);
                      setTimeout(() => inputRef.current?.focus(), 130);
                    }}
                  >
                    <span className="suggestion-emoji" aria-hidden="true">{emoji}</span>
                    <span className="suggestion-text">{text}</span>
                    <ArrowUpRight className="suggestion-arrow" size={16} strokeWidth={1.5} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <ul className="chat-list" ref={listRef} onScroll={onListScroll}>
              {messages.map(message => message.role === 'user'
                ? <UserBubble key={message.id} message={message} />
                : message.role === 'error'
                  ? <ErrorCard key={message.id} message={message} onRetry={retry} canRetry={canRetry(message)} />
                  : <AssistantBubble key={message.id} message={message} onRetry={retry} canRetry={canRetry(message)} />)}
            </ul>
          )}
          {jumpVisible && (
            <button type="button" className="jump-button" onClick={() => {
              if (!listRef.current) return;
              if (typeof listRef.current.scrollTo === 'function') {
                listRef.current.scrollTo({
                  top: listRef.current.scrollHeight,
                  behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                });
              } else {
                listRef.current.scrollTop = listRef.current.scrollHeight;
              }
            }}>Jump to latest <ArrowUp size={16} strokeWidth={1.5} aria-hidden="true" /></button>
          )}
        </div>
        <div className="input-dock">
          {healthStatus === 'offline' && (
            <div className="offline-line" role="status">
              <span>{offlineReason}</span>
              <button type="button" onClick={checkApiHealth}>Retry</button>
            </div>
          )}
          {showCounter && <div className={`char-counter ${overLimit ? 'over' : ''}`}>{overLimit ? `Over limit · ${input.length}/${site.limits.maxInputChars}` : `${input.length}/${site.limits.maxInputChars}`}</div>}
          <div className="composer">
            <textarea
              ref={inputRef}
              value={input}
              onChange={event => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              placeholder={healthStatus === 'offline' ? 'API unavailable' : 'Ask a question…'}
              aria-label="Question"
              disabled={healthStatus !== 'online'}
            />
            {generating ? (
              <button type="button" className="send-button stop-button" onClick={stopGeneration} aria-label="Stop reply">
                <Square size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                className="send-button"
                onClick={() => sendMessage()}
                disabled={!input.trim() || overLimit || healthStatus !== 'online'}
                aria-label="Send question"
              >
                <Send size={20} strokeWidth={1.5} aria-hidden="true" />
              </button>
            )}
          </div>
          <p className="composer-note">Enter to send <span aria-hidden="true">·</span> Shift + Enter for a new line</p>
        </div>
      </main>
      <div className="sr-live" aria-live="polite">{announcement}</div>
      {undoVisible && (
        <div className="undo-bar" role="status">
          <span>Chat cleared.</span>
          <button type="button" onClick={() => { setMessages(undoRef.current || []); setUndoVisible(false); undoRef.current = null; }}>Undo</button>
        </div>
      )}
    </div>
  );
}

function AppRoutes() {
  const [path, setPath] = useState(window.location.pathname);
  const previousPathRef = useRef(path);
  useEffect(() => {
    const update = () => {
      const nextPath = window.location.pathname;
      if (previousPathRef.current === '/chat' && nextPath !== '/chat') {
        try { localStorage.removeItem(CHAT_KEY); } catch (_) {}
      }
      previousPathRef.current = nextPath;
      setPath(nextPath);
    };
    window.addEventListener('popstate', update);
    return () => window.removeEventListener('popstate', update);
  }, []);
  useEffect(() => {
    if (path !== '/' && path !== '/chat') {
      window.history.replaceState(null, '', '/');
      setPath('/');
    }
  }, [path]);
  return <>
    <a className={`skip-link ${path === '/' ? 'landing-skip-link' : ''}`} href="#main-content">Skip to main content</a>
    {path === '/chat' ? <ChatPage /> : <LandingPage />}
  </>;
}

export default function App() {
  return <AppRoutes />;
}

const paperMetrics = [
  { value: '205', unit: 'M', label: 'parameters', note: 'A compact language model.' },
  { value: '10', unit: 'B tokens', label: 'FineWeb-Edu training data', note: 'The paper describes the training corpus.' },
  { value: '<2', unit: 'GB', label: 'memory footprint', note: 'Reported for a consumer CPU.' },
  { value: '>120', unit: '×', label: 'lower latency', note: 'For 85% of queries when GPT generation is skipped.' },
];

const capabilityPhrases = [
  'retrieval before generation',
  'confidence-gated routing',
  '205M parameters',
  'under 2GB memory',
  'paper under review',
  'arXiv preprint',
];

function CapabilityBand({ reverse = false }) {
  const items = [...capabilityPhrases, ...capabilityPhrases];
  return (
    <div className={`capability-band ${reverse ? 'capability-band-reverse' : ''}`} aria-hidden="true">
      <div className="capability-track">
        {items.map((phrase, index) => (
          <span className={index % 3 === 1 ? 'capability-italic' : ''} key={`${phrase}-${index}`}>
            {phrase}<i />
          </span>
        ))}
      </div>
    </div>
  );
}

function metricNumberParts(value) {
  const match = String(value).match(/^([<>]?)([\d,]+(?:\.\d+)?)(.*)$/);
  if (!match) return { prefix: '', finalValue: 0, decimals: 0 };
  const decimals = (match[2].split('.')[1] || '').length;
  return {
    prefix: match[1],
    finalValue: Number(match[2].replace(/,/g, '')),
    decimals,
  };
}

function formatMetricNumber(value, decimals) {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

function MetricPanel() {
  const panelRef = useRef(null);
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;
  const [values, setValues] = useState(() => paperMetrics.map(metric => (
    reducedMotion ? metricNumberParts(metric.value).finalValue : 0
  )));

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel || reducedMotion) return undefined;

    let started = false;
    let frame = null;
    const startCounting = () => {
      if (started) return;
      started = true;
      const startTime = performance.now();
      const tick = (now) => {
        const progress = Math.min((now - startTime) / 1200, 1);
        const eased = 1 - ((1 - progress) ** 3);
        setValues(paperMetrics.map(metric => metricNumberParts(metric.value).finalValue * eased));
        if (progress < 1) {
          frame = requestAnimationFrame(tick);
        } else {
          setValues(paperMetrics.map(metric => metricNumberParts(metric.value).finalValue));
          frame = null;
        }
      };
      frame = requestAnimationFrame(tick);
    };

    if (!('IntersectionObserver' in window)) {
      startCounting();
      return () => {
        if (frame !== null) cancelAnimationFrame(frame);
      };
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries.some(entry => entry.target === panel && entry.isIntersecting && entry.intersectionRatio >= 0.2)) {
        observer.unobserve(panel);
        startCounting();
      }
    }, { threshold: 0.2 });
    observer.observe(panel);
    return () => {
      observer.disconnect();
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [reducedMotion]);

  return (
    <div className="numbers-panel" ref={panelRef}>
      <div className="metrics-grid">
        {paperMetrics.map((metric, index) => (
          <article className="metric-cell scroll-reveal" key={metric.label} style={{ '--stagger-delay': `${index * 60}ms` }}>
            <p className="metric-value">
              <span className="sr-only">{metric.value}{metric.unit}</span>
              <span className="metric-number-wrap" aria-hidden="true">
                <span className="metric-number-live">
                  {metricNumberParts(metric.value).prefix}{formatMetricNumber(values[index], metricNumberParts(metric.value).decimals)}
                </span>
                <span className="metric-number-reserve">
                  {metricNumberParts(metric.value).prefix}
                  {formatMetricNumber(metricNumberParts(metric.value).finalValue, metricNumberParts(metric.value).decimals)}
                </span>
              </span>
              <span className="metric-unit" aria-hidden="true">{metric.unit}</span>
            </p>
            <h3>{metric.label}</h3>
            <p className="metric-note">{metric.note}</p>
            <a href={site.paper.href} target="_blank" rel="noopener noreferrer">
              Paper abstract <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </a>
          </article>
        ))}
      </div>
      <p className="metrics-source">All figures are reported in the <a href={site.paper.href} target="_blank" rel="noopener noreferrer">paper abstract</a>.</p>
    </div>
  );
}

function LandingPage() {
  const heroRef = useRef(null);
  const heroTitleRef = useRef(null);
  const heroLogoRef = useRef(null);

  useEffect(() => {
    document.title = 'EverydayGPT';
  }, []);
  useEffect(() => {
    const ring = heroLogoRef.current?.querySelector('.brand-mark-ring');
    if (!ring || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || typeof ring.animate !== 'function') {
      return undefined;
    }
    const animation = ring.animate(
      [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
      { duration: 900, easing: 'ease-out', iterations: 1 }
    );
    return () => animation.cancel();
  }, []);
  useEffect(() => {
    const hero = heroRef.current;
    const heading = heroTitleRef.current;
    const characters = heading ? [...heading.querySelectorAll('.hero-letter')] : [];
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const touchInput = window.matchMedia?.('(hover: none), (pointer: coarse)');
    if (!hero || !characters.length || reducedMotion?.matches || touchInput?.matches || window.navigator.maxTouchPoints > 0) {
      return undefined;
    }

    const radius = 140;
    let pointer = null;
    let previousX = null;
    let previousY = null;
    let frame = null;
    let resetTimer = null;
    const reset = (animateReset = true) => {
      pointer = null;
      previousX = null;
      previousY = null;
      if (frame !== null) {
        cancelAnimationFrame(frame);
        frame = null;
      }
      if (resetTimer !== null) clearTimeout(resetTimer);
      if (animateReset) heading.classList.add('hero-pointer-resetting');
      else heading.classList.remove('hero-pointer-resetting');
      characters.forEach(character => character.style.setProperty('--hero-intensity', '0%'));
      if (animateReset) {
        resetTimer = setTimeout(() => {
          heading.classList.remove('hero-pointer-resetting');
          resetTimer = null;
        }, 180);
      }
    };
    const updateCharacters = () => {
      frame = null;
      if (!pointer) return;
      characters.forEach((character) => {
        const bounds = character.getBoundingClientRect();
        const dx = pointer.x - (bounds.left + bounds.width / 2);
        const dy = pointer.y - (bounds.top + bounds.height / 2);
        const intensity = Math.max(0, 1 - (Math.hypot(dx, dy) / radius));
        character.style.setProperty('--hero-intensity', `${intensity * 100}%`);
      });
    };
    const handlePointerMove = (event) => {
      if (event.pointerType === 'touch' || (event.clientX === previousX && event.clientY === previousY)) return;
      if (resetTimer !== null) {
        clearTimeout(resetTimer);
        resetTimer = null;
      }
      heading.classList.remove('hero-pointer-resetting');
      previousX = event.clientX;
      previousY = event.clientY;
      pointer = { x: event.clientX, y: event.clientY };
      if (frame === null) frame = requestAnimationFrame(updateCharacters);
    };

    hero.addEventListener('pointermove', handlePointerMove);
    hero.addEventListener('pointerleave', reset);
    return () => {
      hero.removeEventListener('pointermove', handlePointerMove);
      hero.removeEventListener('pointerleave', reset);
      reset(false);
    };
  }, []);
  useEffect(() => {
    const page = document.querySelector('.landing-page');
    if (!page) return undefined;
    page.classList.add('landing-motion-ready');
    if (!('IntersectionObserver' in window)) {
      page.querySelectorAll('.scroll-reveal, .closing-section').forEach(element => element.classList.add('is-visible'));
      page.querySelectorAll('.capability-stage, .closing-section').forEach(element => element.classList.add('is-inview'));
      return () => page.classList.remove('landing-motion-ready');
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const element = entry.target;
        if (element.classList.contains('capability-stage')) {
          element.classList.toggle('is-inview', entry.isIntersecting);
          return;
        }
        if (element.classList.contains('closing-section')) {
          element.classList.toggle('is-inview', entry.isIntersecting);
          if (entry.isIntersecting) element.classList.add('is-visible');
          return;
        }
        if (entry.isIntersecting) {
          element.classList.add('is-visible');
          observer.unobserve(element);
        }
      });
    }, { threshold: 0.15 });
    const observed = page.querySelectorAll('.scroll-reveal, .capability-stage');
    observed.forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      page.classList.remove('landing-motion-ready');
    };
  }, []);
  const updateCardHighlight = (event) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--pointer-x', `${event.clientX - bounds.left}px`);
    event.currentTarget.style.setProperty('--pointer-y', `${event.clientY - bounds.top}px`);
  };
  const moveClosingLayers = (event) => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    event.currentTarget.style.setProperty('--parallax-x', `${x * -18}%`);
    event.currentTarget.style.setProperty('--parallax-y', `${y * -14}%`);
    const button = event.currentTarget.querySelector('.magnetic-button');
    if (button) {
      button.style.setProperty('--magnetic-x', `${x * 16}px`);
      button.style.setProperty('--magnetic-y', `${y * 16}px`);
    }
  };
  const resetClosingLayers = (event) => {
    event.currentTarget.style.setProperty('--parallax-x', '0%');
    event.currentTarget.style.setProperty('--parallax-y', '0%');
    const button = event.currentTarget.querySelector('.magnetic-button');
    if (button) {
      button.style.setProperty('--magnetic-x', '0px');
      button.style.setProperty('--magnetic-y', '0px');
    }
  };
  const spinHeroLogo = (event) => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ring = event.currentTarget.querySelector('.brand-mark-ring');
    if (!ring || typeof ring.animate !== 'function') return;
    ring.getAnimations().forEach(animation => animation.cancel());
    ring.animate(
      [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
      { duration: 900, easing: 'ease-out', iterations: 1 }
    );
  };
  const scrollToTop = () => window.scrollTo({
    top: 0,
    behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  });
  return (
    <div className="landing-page">
      <SharedHeader landing />
      <main id="main-content">
        <section className="landing-hero" aria-labelledby="hero-title" ref={heroRef}>
          <div className="hero-grid" aria-hidden="true" />
          <div className="hero-glow" aria-hidden="true" />
          <div className="landing-hero-inner">
            <div className="hero-logo hero-enter hero-enter-one" ref={heroLogoRef} onMouseEnter={spinHeroLogo} aria-hidden="true">
              <BrandMark />
            </div>
            <p className="hero-kicker hero-enter hero-enter-two">EverydayGPT</p>
            <h1
              id="hero-title"
              ref={heroTitleRef}
              className="hero-wordmark hero-enter hero-enter-three"
              aria-label="Grounded answers."
            >
              {Array.from('Grounded answers.').map((character, index) => (
                <span className="hero-letter" aria-hidden="true" key={`${character}-${index}`}>{character}</span>
              ))}
            </h1>
            <p className="hero-tagline hero-enter hero-enter-four">A little curiosity goes a long way</p>
            <p className="landing-lede hero-enter hero-enter-four">
              A 205M-parameter language model that retrieves evidence before it responds.
            </p>
            <div className="landing-actions hero-enter hero-enter-five">
              <Link className="button-primary" to="/chat">Try the demo <ArrowRight size={20} strokeWidth={1.5} aria-hidden="true" /></Link>
              <a className="button-quiet" href={site.paper.href} target="_blank" rel="noopener noreferrer">
                <FileText size={16} strokeWidth={1.5} aria-hidden="true" /> Read the paper <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </a>
            </div>
          </div>
          <div className="capability-stage" aria-label="Product capabilities">
            <CapabilityBand />
            <CapabilityBand reverse />
          </div>
        </section>

        <section className="about-section page-section" id="how" aria-labelledby="about-heading">
          <div className="section-heading scroll-reveal">
            <p className="section-label">A different kind of answer</p>
            <h2 id="about-heading">Evidence first. Generation by exception.</h2>
          </div>
          <div className="bento-grid">
            <article className="bento-card model-card scroll-reveal" style={{ '--stagger-delay': '0ms' }} onPointerMove={updateCardHighlight}>
              <p className="card-label">The model</p>
              <h3>Small by design.<br />Grounded by retrieval.</h3>
              <p>EverydayGPT pairs a compact language model with retrieved passages, then routes each query through a confidence gate.</p>
              <div className="model-mark-large" aria-hidden="true"><Mark /></div>
            </article>
            <article className="bento-card routing-card scroll-reveal" style={{ '--stagger-delay': '60ms' }} onPointerMove={updateCardHighlight}>
              <p className="card-label">The decision</p>
              <h3>One question.<br />Three honest paths.</h3>
              <div className="decision-routes" aria-label="Possible outcomes based on evidence strength">
                <div className="decision-route">
                  <span className="decision-route-condition">
                    <strong>Strong support</strong><small>Retrieved passages support a clear answer.</small>
                  </span>
                  <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span>Answer from retrieved passages</span>
                </div>
                <div className="decision-route">
                  <span className="decision-route-condition">
                    <strong>Incomplete support</strong><small>Relevant evidence is available, but has gaps.</small>
                  </span>
                  <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span>Generate when warranted</span>
                </div>
                <div className="decision-route">
                  <span className="decision-route-condition">
                    <strong>Thin support</strong><small>Reliable evidence is missing.</small>
                  </span>
                  <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span>Decline rather than guess</span>
                </div>
              </div>
            </article>
            <article className="bento-card paper-card scroll-reveal" id="paper" style={{ '--stagger-delay': '120ms' }} onPointerMove={updateCardHighlight}>
              <p className="card-label">The research</p>
              <h3>{site.paper.status}</h3>
              <p>{site.paper.title}</p>
              <div className="paper-card-focus">
                <p className="paper-card-focus-label">Research focus</p>
                <p>When should a conversational system answer from retrieved evidence, generate, or abstain?</p>
              </div>
              <a className="text-link" href={site.paper.href} target="_blank" rel="noopener noreferrer">
                Read on arXiv <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </a>
            </article>
            <article className="bento-card evidence-card scroll-reveal" style={{ '--stagger-delay': '180ms' }} onPointerMove={updateCardHighlight}>
              <p className="card-label">The principle</p>
              <blockquote>Do not fill gaps with a confident-sounding guess.</blockquote>
              <p className="card-note">A design aim described in the paper,not a claim that every response is correct.</p>
            </article>
          </div>
        </section>

        <section className="numbers-section page-section scroll-reveal" id="numbers" aria-labelledby="numbers-heading">
          <div className="section-heading section-heading-numbers">
            <p className="section-label">What the paper reports</p>
            <h2 id="numbers-heading">The numbers, in context.</h2>
          </div>
          <MetricPanel />
        </section>

        <section className="inside-section page-section" id="inside" aria-labelledby="inside-heading">
          <div className="section-heading scroll-reveal">
            <p className="section-label">A reply, opened up</p>
            <h2 id="inside-heading">Inside an answer</h2>
            <p className="section-intro">A real response, captured directly from the EverydayGPT chat.</p>
          </div>
          <figure className="reply-evidence scroll-reveal">
            <div className="reply-image-frame">
              <img
                src="/everydaygpt-answer-capture.png"
                alt="EverydayGPT chat showing the question How do volcanoes form?, the answer, response time, and answer-details control."
                width="991"
                height="325"
                loading="lazy"
                decoding="async"
              />
            </div>
          </figure>
        </section>

        <section
          className="closing-section scroll-reveal"
          aria-labelledby="closing-heading"
          onPointerMove={moveClosingLayers}
          onPointerLeave={resetClosingLayers}
        >
          <div className="closing-glow" aria-hidden="true" />
          <p className="section-label">The next question is yours</p>
          <h2 id="closing-heading">Stay curious.<br /><em>Check the evidence.</em></h2>
          <Link className="button-primary magnetic-button" to="/chat">
            Open EverydayGPT <ArrowRight size={20} strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </section>
        <VisitorWall />
      </main>
      <footer className="landing-footer scroll-reveal">
        <div className="footer-main">
          <Link className="footer-brand" to="/" aria-label="EverydayGPT home">
            <BrandMark small /><span>EverydayGPT</span>
          </Link>
          <nav className="footer-links" aria-label="Footer">
            <a href={site.demo} target="_blank" rel="noopener noreferrer">Demo <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" /></a>
            <a href={site.paper.href} target="_blank" rel="noopener noreferrer">
              <FileText size={16} strokeWidth={1.5} aria-hidden="true" />Paper <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </a>
            <a href={site.github} target="_blank" rel="noopener noreferrer">GitHub <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" /></a>
            <a href={`mailto:${site.author.email}`}>Email <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" /></a>
            <a href={site.license} target="_blank" rel="noopener noreferrer">Licence <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" /></a>
          </nav>
        </div>
        <div className="footer-bottom">
          <span>© EverydayGPT</span>
          <span>Grounded in evidence. Honest about uncertainty.</span>
          <button className="back-to-top" type="button" onClick={scrollToTop} aria-label="Back to top">
            Back to top <ArrowUp size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </footer>
    </div>
  );
}
