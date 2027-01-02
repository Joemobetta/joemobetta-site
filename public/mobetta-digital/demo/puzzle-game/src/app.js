import { LEVELS } from './levels.js';
import { FLOWERS, flowerSvg, flowerName } from './flowers.js';
import {
  applyMove,
  canMove,
  countCompleteGroups,
  createState,
  isCompletePeg,
  isWon,
  topFlower,
} from './engine.js';
import { Sound } from './audio.js';

const SAVE_KEY = 'posy-pegs-save-v1';
const MAX_LEVEL = LEVELS.length;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const els = {
  startScreen: document.getElementById('startScreen'),
  gameShell: document.getElementById('gameShell'),
  playBtn: document.getElementById('playBtn'),
  startSoundBtn: document.getElementById('startSoundBtn'),
  artFlowerLeft: document.getElementById('artFlowerLeft'),
  artFlowerCenter: document.getElementById('artFlowerCenter'),
  artFlowerRight: document.getElementById('artFlowerRight'),
  board: document.getElementById('board'),
  dragLayer: document.getElementById('dragLayer'),
  levelKicker: document.getElementById('levelKicker'),
  levelSub: document.getElementById('levelSub'),
  movesChip: document.getElementById('movesChip'),
  movesValue: document.getElementById('movesValue'),
  pips: document.getElementById('pips'),
  progressText: document.getElementById('progressText'),
  soundBtn: document.getElementById('soundBtn'),
  restartBtn: document.getElementById('restartBtn'),
  winDialog: document.getElementById('winDialog'),
  winEmblem: document.getElementById('winEmblem'),
  winKicker: document.getElementById('winKicker'),
  winTitle: document.getElementById('winTitle'),
  winSub: document.getElementById('winSub'),
  winMoves: document.getElementById('winMoves'),
  winBest: document.getElementById('winBest'),
  newBest: document.getElementById('newBest'),
  nextBtn: document.getElementById('nextBtn'),
  nextBtnText: document.getElementById('nextBtnText'),
  replayBtn: document.getElementById('replayBtn'),
  confetti: document.getElementById('confetti'),
  restartDialog: document.getElementById('restartDialog'),
  keepBtn: document.getElementById('keepBtn'),
  confirmRestartBtn: document.getElementById('confirmRestartBtn'),
  srStatus: document.getElementById('srStatus'),
};

/* ---------- Saved progress ---------- */

function loadSave() {
  const fallback = { currentLevel: 1, best: {}, sound: true };
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null');
    if (!raw || typeof raw !== 'object') return fallback;
    const level = Number(raw.currentLevel);
    return {
      currentLevel: Number.isInteger(level) && level >= 1 && level <= MAX_LEVEL ? level : 1,
      best: raw.best && typeof raw.best === 'object' ? raw.best : {},
      sound: raw.sound !== false,
    };
  } catch {
    return fallback;
  }
}

function persist() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Private mode or full storage: the game still works, progress just will not stick.
  }
}

const save = loadSave();
const sound = new Sound(save.sound);

/* ---------- Game state ---------- */

let game = null;
let selected = null;
let draggingPeg = null;
let justComplete = [];
let winTimer = 0;
let layout = { ring: 68 };
let snapping = false;
let snapSeq = 0;

const gesture = {
  active: false,
  pointerId: null,
  mode: null,
  from: null,
  startX: 0,
  startY: 0,
  pointerType: 'mouse',
  dragging: false,
  ghost: null,
  hoverPeg: null,
  sourceCenter: null,
  size: 0,
  lastX: 0,
  tilt: 0,
  liftY: 0,
};

function announce(text) {
  els.srStatus.textContent = '';
  window.requestAnimationFrame(() => {
    els.srStatus.textContent = text;
  });
}

function vibrate(pattern) {
  try {
    if (typeof navigator.vibrate === 'function') navigator.vibrate(pattern);
  } catch {
    // Haptics are a bonus, not a requirement.
  }
}

/* ---------- Rendering ---------- */

function syncSoundButton() {
  for (const button of [els.soundBtn, els.startSoundBtn]) {
    if (!button) continue;
    button.setAttribute('aria-pressed', String(sound.enabled));
    button.setAttribute('aria-label', sound.enabled ? 'Turn sound off' : 'Turn sound on');
  }
}

function setupStartArt() {
  if (els.artFlowerLeft) els.artFlowerLeft.innerHTML = flowerSvg(0, 'art-left');
  if (els.artFlowerCenter) els.artFlowerCenter.innerHTML = flowerSvg(2, 'art-center');
  if (els.artFlowerRight) els.artFlowerRight.innerHTML = flowerSvg(1, 'art-right');
}

function startDemo(event) {
  if (!els.startScreen || els.startScreen.hidden) return;
  sound.unlock();
  sound.click();

  els.startScreen.hidden = true;
  els.gameShell.removeAttribute('inert');
  els.gameShell.removeAttribute('aria-hidden');
  els.gameShell.classList.add('is-entering');
  beginLevel(initialLevelNumber());

  // Keyboard users land on the first bloom; pointer users keep the clean look.
  const keyboardStart = event && event.detail === 0;
  window.requestAnimationFrame(() => {
    if (keyboardStart) els.board.querySelector('.ring.is-top')?.focus({ preventScroll: true });
  });
}

function render() {
  renderHud();
  renderBoard();
}

function renderHud() {
  const levelNumber = game.levelIndex + 1;
  els.levelKicker.textContent = `Level ${levelNumber} of ${MAX_LEVEL}`;
  els.levelSub.textContent = `${game.colors} kinds, groups of ${game.capacity}`;
  els.movesValue.textContent = String(game.moves);

  const done = countCompleteGroups(game);
  const doneFlowers = new Set(
    game.pegs.filter((peg) => isCompletePeg(peg, game.capacity)).map((peg) => peg[0]),
  );
  els.pips.innerHTML = FLOWERS.slice(0, game.colors)
    .map((flower, index) => {
      const on = doneFlowers.has(index) ? ' is-on' : '';
      return `<span class="pip${on}" data-flower="${flower.id}"></span>`;
    })
    .join('');
  // Dot colors are palette data, so set the custom property from script (no style attributes in markup).
  [...els.pips.children].forEach((pip, index) => {
    pip.style.setProperty('--pip-color', FLOWERS[index].confetti[0]);
  });
  els.progressText.textContent = `${done} of ${game.colors} in bloom`;
}

function bumpMoves() {
  els.movesChip.classList.remove('bump');
  void els.movesChip.offsetWidth;
  els.movesChip.classList.add('bump');
  window.setTimeout(() => els.movesChip.classList.remove('bump'), 320);
}

function renderBoard() {
  if (!game) return;
  const boardWidth = els.board.clientWidth;
  const boardHeight = els.board.clientHeight;
  const pegCount = game.pegs.length;
  const capacity = game.capacity;
  const rows = pegCount <= 4 ? 1 : 2;
  const cols = rows === 1 ? pegCount : Math.ceil(pegCount / 2);
  const padX = 6;
  const padTop = 10;
  const padBottom = 8;
  const cellW = Math.max(1, (boardWidth - padX * 2) / cols);
  const cellH = Math.max(1, (boardHeight - padTop - padBottom) / rows);

  // Height of one peg (base, post, knob) measured in ring diameters.
  const heightFactor = 0.42 * 0.26 + (1.26 + 0.72 * (capacity - 1)) + 0.07 + 0.18;
  const ringByWidth = cellW * 0.84;
  const ringByHeight = (cellH - 6) / heightFactor;
  const ring = Math.max(34, Math.min(78, ringByWidth, ringByHeight));
  const step = ring * 0.72;
  const baseH = ring * 0.26;
  const postH = ring * (1.26 + 0.72 * (capacity - 1));
  const postW = Math.max(5, ring * 0.1);

  const style = els.board.style;
  style.setProperty('--ring', `${ring.toFixed(2)}px`);
  style.setProperty('--step', `${step.toFixed(2)}px`);
  style.setProperty('--base-h', `${baseH.toFixed(2)}px`);
  style.setProperty('--post-h', `${postH.toFixed(2)}px`);
  style.setProperty('--post-w', `${postW.toFixed(2)}px`);
  style.setProperty('--cap', String(capacity));
  style.gridTemplateColumns = `repeat(${cols * 2}, minmax(0, 1fr))`;
  style.gridTemplateRows = `repeat(${rows}, minmax(0, 1fr))`;
  layout = { ring };

  const dropTargets = new Set();
  if (selected !== null) {
    for (let i = 0; i < pegCount; i += 1) {
      if (canMove(game, selected, i).ok) dropTargets.add(i);
    }
  }

  let html = '';
  for (let i = 0; i < pegCount; i += 1) {
    const peg = game.pegs[i];
    const complete = isCompletePeg(peg, capacity);
    const isSource = selected === i;
    const isDragging = draggingPeg === i;
    const canDrop = dropTargets.has(i);

    const classes = ['peg'];
    if (complete) classes.push('is-complete');
    if (justComplete.includes(i)) classes.push('just-complete');
    if (isSource) classes.push('is-source');
    if (isDragging) classes.push('is-dragging');
    if (canDrop) classes.push('can-drop');

    // On odd peg counts (5 or 7), center the shorter second row.
    const centeredSecondRow = rows === 2 && pegCount % 2 === 1 && i === cols;
    if (centeredSecondRow) classes.push('is-centered-row');

    let baseLabel;
    if (canDrop) {
      baseLabel = `Place ${flowerName(topFlower(game.pegs[selected]))} on peg ${i + 1}`;
    } else if (complete) {
      baseLabel = `Peg ${i + 1}, finished, ${flowerName(peg[0])}`;
    } else if (peg.length === 0) {
      baseLabel = `Peg ${i + 1}, empty`;
    } else {
      baseLabel = `Peg ${i + 1}, top ${flowerName(topFlower(peg))}`;
    }

    let rings = '';
    for (let index = 0; index < peg.length; index += 1) {
      const flower = peg[index];
      const isTop = !complete && index === peg.length - 1;
      const isSelected = isTop && isSource;
      const ringClass = `ring${isTop ? ' is-top' : ''}`;
      const attrs = isTop
        ? `aria-label="${flowerName(flower)} on peg ${i + 1}${isSelected ? ', selected' : ''}" aria-pressed="${isSelected}"`
        : 'tabindex="-1" aria-hidden="true"';
      rings += `<button type="button" class="${ringClass}" data-peg="${i}" data-index="${index}" ${attrs}>${flowerSvg(flower, `p${i}-r${index}`)}</button>`;
    }

    html += `
      <div class="${classes.join(' ')}" data-peg="${i}">
        <span class="landing-mark" data-land-i="${peg.length}" aria-hidden="true"></span>
        <span class="peg-post" aria-hidden="true"></span>
        <div class="peg-rings">${rings}</div>
        <button type="button" class="peg-base" data-peg="${i}" aria-label="${baseLabel}"></button>
        <span class="peg-done" aria-hidden="true">
          <svg viewBox="0 0 24 24" focusable="false"><path d="m5.5 12.5 4.3 4.2 8.8-9" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </span>
      </div>`;
  }

  els.board.innerHTML = html;
}

/* ---------- Level flow ---------- */

function hiddenDialogs() {
  if (els.winDialog.open) els.winDialog.close();
  if (els.restartDialog.open) els.restartDialog.close();
}

function clearHoverClass() {
  els.board.querySelectorAll('.peg.is-hover').forEach((el) => el.classList.remove('is-hover'));
  gesture.hoverPeg = null;
}

function resetGesture() {
  snapSeq += 1;
  snapping = false;
  clearHoverClass();
  els.dragLayer.replaceChildren();
  Object.assign(gesture, {
    active: false,
    pointerId: null,
    mode: null,
    from: null,
    startX: 0,
    startY: 0,
    dragging: false,
    ghost: null,
    hoverPeg: null,
    sourceCenter: null,
    size: 0,
    lastX: 0,
    tilt: 0,
    liftY: 0,
  });
  els.board.classList.remove('is-dragging');
}

function beginLevel(levelNumber) {
  window.clearTimeout(winTimer);
  hiddenDialogs();
  resetGesture();
  selected = null;
  draggingPeg = null;
  justComplete = [];
  const index = Math.min(Math.max(levelNumber, 1), MAX_LEVEL) - 1;
  game = createState(LEVELS[index], index);
  render();

  const completeNow = countCompleteGroups(game);
  announce(`Level ${index + 1}. ${game.colors} kinds, groups of ${game.capacity}. ${completeNow} in bloom.`);
}

function commitMove(from, to) {
  const result = applyMove(game, from, to);
  if (!result.ok) return false;

  game = result.state;
  selected = null;
  draggingPeg = null;
  justComplete = result.completed;
  render();
  bumpMoves();
  sound.place(game.moves);

  if (result.completed.length > 0) {
    const flower = flowerName(topFlower(game.pegs[result.completed[0]]));
    vibrate(18);
    window.setTimeout(() => sound.groupComplete(), 70);
    announce(`${flower} is in bloom. ${countCompleteGroups(game)} of ${game.colors} groups done.`);
    window.setTimeout(() => {
      justComplete = [];
    }, 1000);
  }

  if (isWon(game)) {
    winTimer = window.setTimeout(showWin, 720);
  }
  return true;
}

function showWin() {
  if (!game || !isWon(game)) return;
  const id = game.levelIndex + 1;
  const moves = game.moves;
  const storedBest = save.best[id];
  const previousBest =
    storedBest !== null && storedBest !== undefined && Number.isFinite(Number(storedBest))
      ? Number(storedBest)
      : null;
  const isNewBest = previousBest === null || moves < previousBest;
  if (isNewBest) save.best[id] = moves;

  const hasNext = id < MAX_LEVEL;
  if (hasNext) {
    save.currentLevel = Math.max(save.currentLevel ?? 1, id + 1);
  }
  persist();

  const colors = game.colors;
  const emblemFlowers = [0, Math.min(1, colors - 1), colors - 1];
  els.winEmblem.innerHTML = emblemFlowers
    .map((type, index) => `<span class="emblem-flower">${flowerSvg(type, `emblem-${index}`)}</span>`)
    .join('');

  els.winKicker.textContent = hasNext ? `Level ${id} complete` : `All ${MAX_LEVEL} levels complete`;
  els.winTitle.textContent = hasNext ? 'Garden in bloom!' : 'Every bloom is home!';
  els.winSub.textContent = hasNext
    ? 'Every peg has its own kind.'
    : `You sorted all ${MAX_LEVEL} levels. Lovely.`;
  els.winMoves.textContent = String(moves);
  els.winBest.textContent = String(save.best[id]);
  els.newBest.hidden = !isNewBest;
  els.nextBtnText.textContent = hasNext ? 'Next level' : 'Grow again';
  els.nextBtn.dataset.action = hasNext ? 'next' : 'restart';
  els.replayBtn.textContent = `Replay level ${id}`;

  els.winDialog.showModal();
  spawnConfetti();
  sound.win();
  vibrate([14, 40, 22]);
  announce(
    `${hasNext ? `Level ${id} complete` : 'All levels complete'}. ${moves} moves. ${isNewBest ? 'New best.' : ''}`,
  );
}

/* ---------- Confetti ---------- */

function spawnConfetti() {
  els.confetti.replaceChildren();
  if (reduceMotion.matches) return;
  const palette = FLOWERS.slice(0, game.colors).flatMap((flower) => flower.confetti);
  const pieces = 30;
  for (let i = 0; i < pieces; i += 1) {
    const petal = document.createElement('i');
    petal.className = 'petal';
    const w = 9 + Math.random() * 7;
    const h = w * (1.35 + Math.random() * 0.4);
    petal.style.setProperty('--x', `${(Math.random() * 100).toFixed(1)}vw`);
    petal.style.setProperty('--w', `${w.toFixed(1)}px`);
    petal.style.setProperty('--h', `${h.toFixed(1)}px`);
    petal.style.setProperty('--c', palette[Math.floor(Math.random() * palette.length)]);
    petal.style.setProperty('--delay', `${(Math.random() * 0.75).toFixed(2)}s`);
    petal.style.setProperty('--dur', `${(2.5 + Math.random() * 1.8).toFixed(2)}s`);
    petal.style.setProperty('--drift', `${Math.round(-90 + Math.random() * 180)}px`);
    petal.style.setProperty('--rot', `${Math.round(320 + Math.random() * 720)}deg`);
    els.confetti.appendChild(petal);
  }
}

/* ---------- Taps, selection, moves ---------- */

function canLift(index) {
  const peg = game.pegs[index];
  return Boolean(peg) && peg.length > 0 && !isCompletePeg(peg, game.capacity);
}

function shakePeg(index) {
  const el = els.board.querySelector(`.peg[data-peg="${index}"]`);
  if (!el) return;
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
  window.setTimeout(() => el.classList.remove('shake'), 360);
}

function handlePegTap(index, tappedRing = false) {
  if (!game || !Number.isInteger(index) || index < 0 || index >= game.pegs.length) return;

  if (selected === null) {
    if (canLift(index)) {
      selected = index;
      draggingPeg = null;
      justComplete = [];
      render();
      sound.pick();
      vibrate(5);
      announce(`Picked up ${flowerName(topFlower(game.pegs[index]))}.`);
    }
    return;
  }

  if (selected === index) {
    selected = null;
    justComplete = [];
    render();
    sound.click();
    announce('Put back.');
    return;
  }

  const check = canMove(game, selected, index);
  if (check.ok) {
    commitMove(selected, index);
    return;
  }

  sound.error();
  shakePeg(index);
  if (!tappedRing) {
    const reason =
      check.reason === 'full-target' || check.reason === 'mixed-target'
        ? 'That peg cannot take this bloom.'
        : 'That move is not allowed.';
    announce(reason);
  }
}

/* ---------- Pointer drag and drop ---------- */

function pegAtPoint(x, y) {
  const hit = document.elementFromPoint(x, y);
  const pegEl = hit && typeof hit.closest === 'function' ? hit.closest('.peg') : null;
  if (pegEl && els.board.contains(pegEl)) return Number(pegEl.dataset.peg);

  const br = els.board.getBoundingClientRect();
  if (x < br.left || x > br.right || y < br.top || y > br.bottom) return null;

  let nearest = null;
  let nearestDistance = Infinity;
  els.board.querySelectorAll('.peg').forEach((el) => {
    const rect = el.getBoundingClientRect();
    const distance = Math.hypot(x - (rect.left + rect.width / 2), y - (rect.top + rect.height / 2));
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = el;
    }
  });
  if (!nearest) return null;
  const rect = nearest.getBoundingClientRect();
  if (x >= rect.left - 6 && x <= rect.right + 6 && y >= rect.top - 6 && y <= rect.bottom + 6) {
    return Number(nearest.dataset.peg);
  }
  return null;
}

function setHoverPeg(index) {
  if (gesture.hoverPeg === index) return;
  if (gesture.hoverPeg !== null) {
    const old = els.board.querySelector(`.peg[data-peg="${gesture.hoverPeg}"]`);
    old?.classList.remove('is-hover');
  }
  gesture.hoverPeg = index;
  if (index !== null) {
    const next = els.board.querySelector(`.peg[data-peg="${index}"]`);
    next?.classList.add('is-hover');
  }
}

function updateDrag(e) {
  const x = e.clientX;
  const y = e.clientY;
  const velocity = x - gesture.lastX;
  gesture.lastX = x;
  const targetTilt = Math.max(-13, Math.min(13, velocity * 2.1));
  gesture.tilt += (targetTilt - gesture.tilt) * 0.32;

  const ghost = gesture.ghost;
  if (ghost) {
    const left = x - gesture.size / 2;
    const top = y - gesture.size / 2 + gesture.liftY;
    ghost.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0) rotate(${gesture.tilt.toFixed(1)}deg) scale(1.1)`;
  }

  const index = pegAtPoint(x, y);
  const validHover =
    index !== null && selected !== null && index !== selected && canMove(game, selected, index).ok
      ? index
      : null;
  setHoverPeg(validHover);
}

function startDrag(e) {
  gesture.dragging = true;
  draggingPeg = gesture.from;
  selected = gesture.from;
  justComplete = [];
  render();
  els.board.classList.add('is-dragging');

  const sourceRing = els.board.querySelector(`.ring.is-top[data-peg="${gesture.from}"]`);
  const rect = sourceRing ? sourceRing.getBoundingClientRect() : null;
  const size = layout.ring;
  gesture.size = size;
  gesture.sourceCenter = rect
    ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    : { x: e.clientX, y: e.clientY };
  gesture.liftY = gesture.pointerType === 'touch' ? -size * 0.55 : 0;
  gesture.hoverPeg = null;
  gesture.lastX = e.clientX;
  gesture.tilt = 0;

  const flower = topFlower(game.pegs[gesture.from]);
  const ghost = document.createElement('div');
  ghost.className = 'drag-ghost';
  ghost.style.width = `${size}px`;
  ghost.style.height = `${size}px`;
  ghost.innerHTML = flowerSvg(flower, 'ghost');
  els.dragLayer.replaceChildren(ghost);
  gesture.ghost = ghost;

  sound.pick();
  vibrate(5);
  updateDrag(e);
}

function finishGestureBase() {
  gesture.active = false;
  gesture.pointerId = null;
  gesture.mode = null;
  gesture.from = null;
  gesture.dragging = false;
  gesture.hoverPeg = null;
  gesture.ghost = null;
  gesture.sourceCenter = null;
}

function snapBack(dragState, shakeIndex) {
  clearHoverClass();
  const ghost = dragState.ghost;
  const seq = ++snapSeq;
  snapping = true;

  const finish = () => {
    if (seq !== snapSeq) {
      ghost?.remove();
      return;
    }
    snapping = false;
    ghost?.remove();
    els.board.classList.remove('is-dragging');
    selected = dragState.from;
    draggingPeg = null;
    justComplete = [];
    render();
    if (shakeIndex !== null) shakePeg(shakeIndex);
  };

  if (!ghost || reduceMotion.matches) {
    finish();
    return;
  }

  ghost.style.transition = 'transform 0.24s cubic-bezier(0.3, 1.2, 0.5, 1), opacity 0.2s ease';
  ghost.style.transform = `translate3d(${dragState.sourceCenter.x - dragState.size / 2}px, ${dragState.sourceCenter.y - dragState.size / 2}px, 0) rotate(0deg) scale(1)`;
  window.setTimeout(finish, 230);
}

function finishDrag(e) {
  const dragState = { ...gesture };
  const target = pegAtPoint(e.clientX, e.clientY);
  const allowed = target !== null ? canMove(game, dragState.from, target).ok : false;

  if (allowed) {
    dragState.ghost?.remove();
    els.dragLayer.replaceChildren();
    clearHoverClass();
    els.board.classList.remove('is-dragging');
    draggingPeg = null;
    finishGestureBase();
    commitMove(dragState.from, target);
    return;
  }

  const wrongPeg = target !== null && target !== dragState.from ? target : null;
  clearHoverClass();
  finishGestureBase();
  if (wrongPeg !== null) {
    sound.error();
  } else {
    sound.click();
  }
  snapBack(dragState, wrongPeg);
}

function onPointerDown(e) {
  if (gesture.active || snapping) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (els.winDialog.open || els.restartDialog.open) return;
  if (!(e.target instanceof Element)) return;

  sound.unlock();

  const ringEl = e.target.closest('.ring.is-top');
  const pegEl = e.target.closest('.peg');
  let mode = 'outside';
  let from = null;

  if (ringEl) {
    mode = 'ring';
    from = Number(ringEl.dataset.peg);
    if (!canLift(from)) return;
  } else if (pegEl) {
    mode = 'peg';
    from = Number(pegEl.dataset.peg);
  } else if (selected === null) {
    return;
  }

  justComplete = [];
  Object.assign(gesture, {
    active: true,
    pointerId: e.pointerId,
    mode,
    from,
    startX: e.clientX,
    startY: e.clientY,
    pointerType: e.pointerType || 'mouse',
    dragging: false,
    ghost: null,
    hoverPeg: null,
    sourceCenter: null,
    size: 0,
    lastX: e.clientX,
    tilt: 0,
    liftY: 0,
  });
}

function onPointerMove(e) {
  if (!gesture.active || e.pointerId !== gesture.pointerId) return;
  const dx = e.clientX - gesture.startX;
  const dy = e.clientY - gesture.startY;

  if (!gesture.dragging) {
    if (gesture.mode !== 'ring') return;
    if (Math.hypot(dx, dy) < 8) return;
    startDrag(e);
    return;
  }

  if (e.cancelable) e.preventDefault();
  updateDrag(e);
}

function onPointerUp(e) {
  if (!gesture.active || e.pointerId !== gesture.pointerId) return;

  if (gesture.dragging) {
    finishDrag(e);
    return;
  }

  const mode = gesture.mode;
  const from = gesture.from;
  const moved = Math.hypot(e.clientX - gesture.startX, e.clientY - gesture.startY) > 10;
  const cancelled = e.type === 'pointercancel';
  finishGestureBase();

  if (cancelled) return;

  if (mode === 'outside') {
    if (selected !== null) {
      selected = null;
      render();
      sound.click();
    }
    return;
  }

  if (moved) return;

  if (mode === 'ring') {
    handlePegTap(from, true);
  } else if (mode === 'peg') {
    const index = pegAtPoint(e.clientX, e.clientY);
    handlePegTap(index ?? from, false);
  }
}

/* ---------- Keyboard activation ---------- */

function onKeyboardClick(e) {
  // Real pointer clicks have a detail count. Keyboard and assistive clicks have 0.
  if (e.detail !== 0 || !game) return;
  if (!(e.target instanceof Element)) return;
  const ringEl = e.target.closest('.ring.is-top');
  const pegEl = e.target.closest('.peg');
  if (!ringEl && !pegEl) return;

  sound.unlock();
  justComplete = [];
  const index = Number((ringEl ?? pegEl).dataset.peg);
  handlePegTap(index, Boolean(ringEl));

  window.requestAnimationFrame(() => {
    if (!game) return;
    let nextFocus = null;
    if (selected !== null) {
      nextFocus =
        els.board.querySelector(`.ring.is-top[data-peg="${selected}"]`) ??
        els.board.querySelector(`.peg[data-peg="${selected}"] .peg-base`);
    } else {
      nextFocus = els.board.querySelector('.ring.is-top') ?? els.board.querySelector('.peg-base');
    }
    nextFocus?.focus({ preventScroll: true });
  });
}

/* ---------- Resize ---------- */

let resizeRaf = 0;
function scheduleLayout() {
  if (resizeRaf) return;
  resizeRaf = window.requestAnimationFrame(() => {
    resizeRaf = 0;
    if (!game || gesture.active || snapping) return;
    renderBoard();
  });
}

/* ---------- Buttons and dialogs ---------- */

function toggleSound() {
  sound.setEnabled(!sound.enabled);
  save.sound = sound.enabled;
  persist();
  syncSoundButton();
  if (sound.enabled) sound.click();
}

function bindEvents() {
  [els.soundBtn, els.startSoundBtn].forEach((button) => {
    button?.addEventListener('click', toggleSound);
  });
  els.playBtn?.addEventListener('click', startDemo);

  els.restartBtn.addEventListener('click', () => {
    sound.unlock();
    if (!game) return;
    if (game.moves === 0) {
      beginLevel(game.levelIndex + 1);
      sound.click();
      return;
    }
    sound.click();
    els.restartDialog.showModal();
  });

  els.keepBtn.addEventListener('click', () => {
    els.restartDialog.close();
    sound.click();
  });

  els.confirmRestartBtn.addEventListener('click', () => {
    const levelNumber = game.levelIndex + 1;
    els.restartDialog.close();
    beginLevel(levelNumber);
    sound.click();
  });

  els.restartDialog.addEventListener('click', (e) => {
    if (e.target === els.restartDialog) els.restartDialog.close();
  });

  els.winDialog.addEventListener('cancel', (e) => {
    e.preventDefault();
  });

  els.nextBtn.addEventListener('click', () => {
    sound.unlock();
    sound.click();
    if (els.nextBtn.dataset.action === 'restart') {
      save.currentLevel = 1;
      persist();
      beginLevel(1);
    } else {
      beginLevel(game.levelIndex + 2);
    }
  });

  els.replayBtn.addEventListener('click', () => {
    sound.unlock();
    sound.click();
    beginLevel(game.levelIndex + 1);
  });

  els.board.addEventListener('pointerdown', onPointerDown);
  els.board.addEventListener('click', onKeyboardClick);
  els.board.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('pointermove', onPointerMove, { passive: false });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  window.addEventListener('resize', scheduleLayout);
  window.addEventListener('orientationchange', scheduleLayout);
  if ('ResizeObserver' in window) {
    new ResizeObserver(scheduleLayout).observe(els.board);
  }
}

/* ---------- Service worker (offline play) ---------- */

function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || window.location.protocol === 'file:') return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error) => {
      console.warn('Posy Pegs: service worker was not registered.', error);
    });
  });
}

/* ---------- Start ---------- */

function initialLevelNumber() {
  const jump = Number(new URLSearchParams(window.location.search).get('level'));
  if (Number.isInteger(jump) && jump >= 1 && jump <= MAX_LEVEL) return jump;
  return save.currentLevel;
}

function init() {
  setupStartArt();
  syncSoundButton();
  bindEvents();
  registerServiceWorker();
}

init();
