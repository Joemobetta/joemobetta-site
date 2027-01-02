// Pure game rules for Posy Pegs. No DOM access, so the same code runs in the
// browser and in the Node tests.

/** A peg is finished when it is full and holds only one kind of flower. */
export function isCompletePeg(peg, capacity) {
  if (peg.length !== capacity) return false;
  for (let i = 1; i < peg.length; i += 1) {
    if (peg[i] !== peg[0]) return false;
  }
  return true;
}

/** Finished pegs are locked: the player cannot lift flowers from them. */
export function isPegLocked(peg, capacity) {
  return isCompletePeg(peg, capacity);
}

export function topFlower(peg) {
  return peg.length > 0 ? peg[peg.length - 1] : null;
}

/**
 * Check a move. A flower may go to an empty peg, or onto the same kind of
 * flower, as long as the target peg is not full or locked.
 * @returns {{ok: boolean, reason?: string}}
 */
export function canMove(state, from, to) {
  if (!Number.isInteger(from) || !Number.isInteger(to)) return { ok: false, reason: 'bad-peg' };
  if (from === to) return { ok: false, reason: 'same-peg' };
  const source = state.pegs[from];
  const target = state.pegs[to];
  if (!source || !target) return { ok: false, reason: 'bad-peg' };
  if (source.length === 0) return { ok: false, reason: 'empty-source' };
  if (isPegLocked(source, state.capacity)) return { ok: false, reason: 'locked-source' };
  if (target.length >= state.capacity) return { ok: false, reason: 'full-target' };
  const flower = topFlower(source);
  const targetTop = topFlower(target);
  if (targetTop !== null && targetTop !== flower) return { ok: false, reason: 'mixed-target' };
  return { ok: true };
}

/**
 * Apply one move and return a new state. Invalid moves leave the state alone.
 * @returns {{ok: boolean, state: object, reason?: string, completed: number[]}}
 */
export function applyMove(state, from, to) {
  const check = canMove(state, from, to);
  if (!check.ok) return { ok: false, state, reason: check.reason, completed: [] };

  const pegs = state.pegs.map((peg) => peg.slice());
  const flower = pegs[from].pop();
  pegs[to].push(flower);

  const newlyComplete = isCompletePeg(pegs[to], state.capacity) && !isCompletePeg(state.pegs[to], state.capacity)
    ? [to]
    : [];

  return {
    ok: true,
    state: { ...state, pegs, moves: state.moves + 1 },
    completed: newlyComplete,
  };
}

export function countCompleteGroups(state) {
  return state.pegs.filter((peg) => isCompletePeg(peg, state.capacity)).length;
}

/** The level is won when every kind of flower has its own finished peg. */
export function isWon(state) {
  return countCompleteGroups(state) === state.colors;
}

/** Build a fresh, mutable state from a level definition. */
export function createState(level, levelIndex = 0) {
  return {
    levelIndex,
    colors: level.colors,
    capacity: level.capacity,
    pegs: level.pegs.map((peg) => peg.slice()),
    moves: 0,
  };
}
