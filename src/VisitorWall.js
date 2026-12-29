import React, { useCallback, useEffect, useRef, useState } from 'react';
import stickerCatalog from './stickers.json';

const STICKERS = stickerCatalog;
const STICKERS_BY_ID = new Map(STICKERS.map(sticker => [sticker.id, sticker]));
const HOUSE_STICKER_IDS = ['sunshine', 'plant', 'books', 'butterfly'];
const STICKER_CATEGORIES = ['All', ...new Set(STICKERS.map(sticker => sticker.category))];
const VISITOR_ID_KEY = 'everydaygpt.visitor-id.v1';

function createVisitorId() {
  const existing = window.localStorage.getItem(VISITOR_ID_KEY);
  if (existing && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(existing)) {
    return existing;
  }

  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
  const visitorId = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  window.localStorage.setItem(VISITOR_ID_KEY, visitorId);
  return visitorId;
}

function clampPosition(x, y) {
  return {
    x: Math.round(Math.max(4, Math.min(96, x)) * 10) / 10,
    y: Math.round(Math.max(5, Math.min(95, y)) * 10) / 10,
  };
}

function isStickerRecord(sticker) {
  return Boolean(
    sticker &&
    typeof sticker.id === 'string' &&
    STICKERS_BY_ID.has(sticker.stickerId) &&
    Number.isSafeInteger(sticker.pinnedAt) &&
    Number.isInteger(sticker.rotation) &&
    Number.isFinite(sticker.x) &&
    sticker.x >= 4 &&
    sticker.x <= 96 &&
    Number.isFinite(sticker.y) &&
    sticker.y >= 5 &&
    sticker.y <= 95 &&
    (sticker.positionScope === undefined || ['board', 'section', 'canvas'].includes(sticker.positionScope))
  );
}

export default function VisitorWall() {
  const visitorIdRef = useRef(null);
  const sectionRef = useRef(null);
  const boardRef = useRef(null);
  const dragRef = useRef(null);
  const pickerDragRef = useRef(null);
  const suppressPickerClickRef = useRef(null);
  const moveQueuesRef = useRef(new Map());
  const busyRef = useRef(false);
  const [wall, setWall] = useState({ status: 'loading', stickers: [] });
  const [selectedSticker, setSelectedSticker] = useState(STICKERS[0].id);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [saving, setSaving] = useState(false);
  const [draggingId, setDraggingId] = useState(null);
  const [pickerDrag, setPickerDrag] = useState(null);
  const [message, setMessage] = useState('');
  const visibleStickers = STICKERS.filter((sticker) => {
    const matchesSearch = sticker.label.toLowerCase().includes(search.trim().toLowerCase());
    const matchesCategory = category === 'All' || sticker.category === category;
    return matchesSearch && matchesCategory;
  });

  const loadWall = useCallback(async (signal) => {
    setWall(current => ({ ...current, status: 'loading' }));
    try {
      const visitorId = visitorIdRef.current || createVisitorId();
      visitorIdRef.current = visitorId;
      const response = await fetch('/api/stickers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'list', visitorId }),
        signal,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Sticker wall request failed (${response.status})`);
      if (!Array.isArray(data.stickers) || !data.stickers.every(isStickerRecord)) {
        throw new Error('The sticker wall returned invalid data.');
      }
      setWall({ status: 'ready', stickers: data.stickers });
      setMessage('');
    } catch (error) {
      if (error.name === 'AbortError') return;
      setWall({ status: 'error', stickers: [] });
      setMessage(error.message || 'The sticker wall could not be loaded.');
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadWall(controller.signal);
    return () => controller.abort();
  }, [loadWall]);

  const updateStickerPosition = useCallback((id, position) => {
    setWall(current => ({
      ...current,
      stickers: current.stickers.map(sticker => (
        sticker.id === id ? { ...sticker, ...position } : sticker
      )),
    }));
  }, []);

  const updateWallFromServer = (stickers) => {
    setWall(current => {
      const currentById = new Map(current.stickers.map(sticker => [sticker.id, sticker]));
      return {
        status: 'ready',
        stickers: stickers.map(sticker => {
          const localSticker = currentById.get(sticker.id);
          if (!localSticker || !moveQueuesRef.current.has(sticker.id)) return sticker;
          return {
            ...sticker,
            x: localSticker.x,
            y: localSticker.y,
            positionScope: localSticker.positionScope,
          };
        }),
      };
    });
  };

  const getCanvasBounds = () => {
    const sectionBounds = sectionRef.current && sectionRef.current.getBoundingClientRect();
    const width = window.innerWidth || document.documentElement.clientWidth;
    if (!sectionBounds || !sectionBounds.width || !sectionBounds.height || !width) return null;
    const left = sectionBounds.left + (sectionBounds.width - width) / 2;
    return {
      left,
      top: sectionBounds.top,
      right: left + width,
      bottom: sectionBounds.bottom,
      width,
      height: sectionBounds.height,
    };
  };

  const getCanvasPosition = (sticker) => {
    if (sticker.positionScope === 'canvas' || !sectionRef.current) {
      return { x: sticker.x, y: sticker.y };
    }
    const sectionBounds = sectionRef.current.getBoundingClientRect();
    const canvasBounds = getCanvasBounds();
    const positionBounds = sticker.positionScope === 'section'
      ? sectionBounds
      : boardRef.current && boardRef.current.getBoundingClientRect();
    if (
      !canvasBounds ||
      !positionBounds ||
      !sectionBounds.width ||
      !sectionBounds.height ||
      !positionBounds.width ||
      !positionBounds.height
    ) {
      return { x: sticker.x, y: sticker.y };
    }
    return {
      x: ((positionBounds.left - canvasBounds.left + positionBounds.width * sticker.x / 100) / canvasBounds.width) * 100,
      y: ((positionBounds.top - canvasBounds.top + positionBounds.height * sticker.y / 100) / canvasBounds.height) * 100,
    };
  };

  const saveStickerPosition = (sticker, position) => {
    let queue = moveQueuesRef.current.get(sticker.id);
    if (!queue) {
      queue = {
        pending: null,
        saving: false,
        saved: {
          x: sticker.x,
          y: sticker.y,
          positionScope: sticker.positionScope || 'board',
        },
      };
      moveQueuesRef.current.set(sticker.id, queue);
    }
    queue.pending = { ...position, positionScope: 'canvas' };
    setMessage('');
    if (queue.saving) return;

    queue.saving = true;
    const savePendingMoves = async () => {
      while (queue.pending) {
        const nextPosition = queue.pending;
        queue.pending = null;
        try {
          const response = await fetch('/api/stickers', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'move',
              visitorId: visitorIdRef.current || createVisitorId(),
              stickerId: sticker.id,
              x: nextPosition.x,
              y: nextPosition.y,
            }),
          });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || `Sticker move failed (${response.status})`);
          if (!Array.isArray(data.stickers) || !data.stickers.every(isStickerRecord)) {
            throw new Error('The sticker wall returned invalid data.');
          }
          const savedSticker = data.stickers.find(item => item.id === sticker.id);
          if (!savedSticker) throw new Error('The sticker wall did not return the moved sticker.');
          queue.saved = {
            x: savedSticker.x,
            y: savedSticker.y,
            positionScope: savedSticker.positionScope,
          };
          if (!queue.pending) setMessage('Position saved for everyone.');
        } catch (error) {
          if (!queue.pending) {
            updateStickerPosition(sticker.id, queue.saved);
          }
          setMessage(error.message || 'Could not save that move; the sticker was returned to its last saved position.');
        }
      }
      queue.saving = false;
      moveQueuesRef.current.delete(sticker.id);
    }
    savePendingMoves();
  };

  const pinSticker = async (stickerId = selectedSticker, position = null) => {
    if (wall.status !== 'ready' || busyRef.current) return;
    busyRef.current = true;
    setSaving(true);
    setMessage('');
    try {
      const response = await fetch('/api/stickers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'pin',
          visitorId: visitorIdRef.current || createVisitorId(),
          stickerId,
          ...(position || {}),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Sticker could not be pinned (${response.status})`);
      if (!Array.isArray(data.stickers) || !data.stickers.every(isStickerRecord)) {
        throw new Error('The sticker wall returned invalid data.');
      }
      updateWallFromServer(data.stickers);
      setMessage(`${STICKERS_BY_ID.get(stickerId).label} pinned. Everyone sees its position.`);
    } catch (error) {
      setMessage(error.message || 'The sticker could not be pinned.');
    } finally {
      busyRef.current = false;
      setSaving(false);
    }
  };

  const positionFromPointer = (clientX, clientY) => {
    const bounds = getCanvasBounds();
    if (!bounds || !bounds.width || !bounds.height) return null;
    return clampPosition(
      ((clientX - bounds.left) / bounds.width) * 100,
      ((clientY - bounds.top) / bounds.height) * 100
    );
  };

  const startStickerDrag = (event, sticker) => {
    if (busyRef.current || (event.button !== undefined && event.button !== 0) || !sectionRef.current) return;
    event.preventDefault();
    const stickerBounds = event.currentTarget.getBoundingClientRect();
    const position = getCanvasPosition(sticker);
    dragRef.current = {
      id: sticker.id,
      pointerId: event.pointerId,
      offsetX: event.clientX - (stickerBounds.left + stickerBounds.width / 2),
      offsetY: event.clientY - (stickerBounds.top + stickerBounds.height / 2),
      startX: position.x,
      startY: position.y,
      originalX: sticker.x,
      originalY: sticker.y,
      originalScope: sticker.positionScope || 'board',
      x: position.x,
      y: position.y,
      moved: false,
    };
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    setDraggingId(sticker.id);
  };

  const moveStickerDrag = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const bounds = getCanvasBounds();
    if (!bounds) return;
    if (!bounds.width || !bounds.height) return;
    const position = clampPosition(
      ((event.clientX - drag.offsetX - bounds.left) / bounds.width) * 100,
      ((event.clientY - drag.offsetY - bounds.top) / bounds.height) * 100
    );
    if (position.x === drag.x && position.y === drag.y) return;
    drag.x = position.x;
    drag.y = position.y;
    drag.moved = true;
    updateStickerPosition(drag.id, { ...position, positionScope: 'canvas' });
  };

  const finishStickerDrag = (event, cancelled = false) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDraggingId(null);
    if (cancelled) {
      updateStickerPosition(drag.id, {
        x: drag.originalX,
        y: drag.originalY,
        positionScope: drag.originalScope,
      });
      return;
    }
    if (drag.moved) {
      saveStickerPosition(
        { id: drag.id, x: drag.startX, y: drag.startY, positionScope: 'canvas' },
        { x: drag.x, y: drag.y, positionScope: 'canvas' }
      );
    }
  };

  const startPickerDrag = (event, sticker) => {
    if (busyRef.current || (event.button !== undefined && event.button !== 0)) return;
    suppressPickerClickRef.current = null;
    setSelectedSticker(sticker.id);
    pickerDragRef.current = {
      id: sticker.id,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
    if (typeof event.currentTarget.setPointerCapture === 'function') {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const movePickerDrag = (event) => {
    const drag = pickerDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 8) return;
    drag.moved = true;
    const position = positionFromPointer(event.clientX, event.clientY);
    if (position) setPickerDrag({ id: drag.id, ...position });
  };

  const finishPickerDrag = (event, cancelled = false) => {
    const drag = pickerDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    pickerDragRef.current = null;
    setPickerDrag(null);
    if (cancelled || !drag.moved) return;

    const bounds = getCanvasBounds();
    if (!bounds || event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
      setMessage('Drop the sticker inside this section to add it.');
      return;
    }
    const position = positionFromPointer(event.clientX, event.clientY);
    if (position) {
      suppressPickerClickRef.current = drag.id;
      window.setTimeout(() => {
        if (suppressPickerClickRef.current === drag.id) suppressPickerClickRef.current = null;
      }, 0);
      pinSticker(drag.id, position);
    }
  };

  const nudgeSticker = (event, sticker) => {
    const movement = {
      ArrowLeft: [-2, 0],
      ArrowRight: [2, 0],
      ArrowUp: [0, -2],
      ArrowDown: [0, 2],
    }[event.key];
    if (!movement) return;
    event.preventDefault();
    if (busyRef.current) return;
    const currentPosition = getCanvasPosition(sticker);
    const position = clampPosition(currentPosition.x + movement[0], currentPosition.y + movement[1]);
    if (position.x === currentPosition.x && position.y === currentPosition.y) return;
    updateStickerPosition(sticker.id, { ...position, positionScope: 'canvas' });
    saveStickerPosition(
      { id: sticker.id, ...currentPosition, positionScope: 'canvas' },
      { ...position, positionScope: 'canvas' }
    );
  };

  return (
    <section className="visitor-wall page-section" ref={sectionRef} aria-labelledby="visitor-wall-heading">
      <div className="visitor-wall-heading">
        <p className="section-label">A little note from each of us</p>
        <h2 id="visitor-wall-heading">Stuck on these.</h2>
        <p className="visitor-wall-intro">Drag a sticker onto this section, or select one and add it with the button.</p>
      </div>
      <div className="sticker-wall-panel">
        <div
          className="sticker-wall-board"
          ref={boardRef}
        >
          {wall.status === 'loading' ? (
            <p className="sticker-wall-empty" role="status">Loading the wall…</p>
          ) : wall.status === 'error' ? (
            <p className="sticker-wall-empty" role="status">The wall is unavailable right now.</p>
          ) : wall.stickers.length === 0 ? (
            <div className="sticker-house-picks">
              <p className="sticker-house-label">A few house picks to get us started</p>
              <div className="sticker-house-row" aria-hidden="true">
                {HOUSE_STICKER_IDS.map((stickerId, index) => {
                  const sticker = STICKERS_BY_ID.get(stickerId);
                  return (
                    <span className={`house-sticker house-sticker-${index + 1}`} key={sticker.id}>
                      <img src={`/stickers/openmoji/${sticker.asset}.svg`} alt="" />
                    </span>
                  );
                })}
              </div>
              <p className="sticker-wall-empty">Choose one below and add your own sticker to the wall.</p>
            </div>
          ) : null}
        </div>

        <div className="sticker-wall-compose">
          <p className="sticker-picker-label">Choose your sticker</p>
          <div className="sticker-picker-filters">
            <label className="sr-only" htmlFor="sticker-search">Search stickers</label>
            <input
              id="sticker-search"
              className="sticker-search"
              type="search"
              placeholder="Search stickers"
              value={search}
              disabled={saving}
              onChange={event => setSearch(event.target.value)}
            />
            <label className="sr-only" htmlFor="sticker-category">Sticker category</label>
            <select
              id="sticker-category"
              className="sticker-category"
              value={category}
              disabled={saving}
              onChange={event => setCategory(event.target.value)}
            >
              {STICKER_CATEGORIES.map(option => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </div>
          <div className="sticker-picker" role="group" aria-label="Choose a sticker">
            {visibleStickers.map(sticker => (
              <button
                className="sticker-choice"
                key={sticker.id}
                type="button"
                aria-label={sticker.label}
                aria-pressed={selectedSticker === sticker.id}
                disabled={saving}
                onPointerDown={event => startPickerDrag(event, sticker)}
                onPointerMove={movePickerDrag}
                onPointerUp={finishPickerDrag}
                onPointerCancel={event => finishPickerDrag(event, true)}
                onClick={() => {
                  if (suppressPickerClickRef.current === sticker.id) {
                    suppressPickerClickRef.current = null;
                    return;
                  }
                  setSelectedSticker(sticker.id);
                }}
              >
                <img src={`/stickers/openmoji/${sticker.asset}.svg`} alt="" draggable="false" />
              </button>
            ))}
          </div>
          {visibleStickers.length === 0 && (
            <p className="sticker-no-results">No stickers match that search.</p>
          )}
          <div className="sticker-wall-actions">
            <button
              className="button-primary sticker-pin-button"
              type="button"
              onClick={() => pinSticker()}
              disabled={wall.status !== 'ready' || saving}
            >
              {saving ? 'Saving…' : 'Add to the wall'}
            </button>
            {wall.status === 'error' && (
              <button className="text-button" type="button" onClick={() => loadWall()}>
                Try again
              </button>
            )}
            <p className="sticker-wall-message" role="status">{message}</p>
          </div>
          <p className="sticker-wall-tip">Drag stickers from the picker onto the wall. Use the button to place your selection instead.</p>
        </div>
      </div>
      {wall.status === 'ready' && wall.stickers.length > 0 && (
        <ul className="sticker-board-list sticker-wall-overlay" aria-label="Stickers on the wall">
          {wall.stickers.map((sticker) => {
            const definition = STICKERS_BY_ID.get(sticker.stickerId);
            const position = getCanvasPosition(sticker);
            return (
              <li
                key={sticker.id}
                style={{
                  '--sticker-x': `${position.x}%`,
                  '--sticker-y': `${position.y}%`,
                }}
              >
                <button
                  className={`wall-sticker${draggingId === sticker.id ? ' is-dragging' : ''}`}
                  type="button"
                  disabled={saving}
                  style={{ '--sticker-rotation': `${sticker.rotation}deg` }}
                  aria-label={`${definition.label} sticker. Drag to move, or use arrow keys to reposition.`}
                  title={`${definition.label} — drag to move`}
                  onPointerDown={(event) => startStickerDrag(event, sticker)}
                  onPointerMove={moveStickerDrag}
                  onPointerUp={finishStickerDrag}
                  onPointerCancel={(event) => finishStickerDrag(event, true)}
                  onKeyDown={(event) => nudgeSticker(event, sticker)}
                >
                  <img
                    className="wall-sticker-art"
                    src={`/stickers/openmoji/${definition.asset}.svg`}
                    alt=""
                    draggable="false"
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {pickerDrag && (
        <img
          className="sticker-drag-preview"
          src={`/stickers/openmoji/${STICKERS_BY_ID.get(pickerDrag.id).asset}.svg`}
          alt=""
          aria-hidden="true"
          style={{
            left: `${pickerDrag.x}%`,
            top: `${pickerDrag.y}%`,
          }}
        />
      )}
    </section>
  );
}
