// Board logic: which events go on a board, where they sit, and whether the
// board is fair. No page code here, so it can be tested on its own.

export const SIZE = 5;
export const CELLS = SIZE * SIZE;

const range = (n) => Array.from({ length: n }, (_, i) => i);

// The 12 ways to get a bingo: five rows, five columns, two diagonals.
export const LINES = [
  ...range(SIZE).map((r) => range(SIZE).map((c) => r * SIZE + c)),
  ...range(SIZE).map((c) => range(SIZE).map((r) => r * SIZE + c)),
  range(SIZE).map((i) => i * SIZE + i),
  range(SIZE).map((i) => i * SIZE + (SIZE - 1 - i)),
];

// How many lines run through each square: 4 in the middle, 3 on the rest of
// the diagonals, 2 everywhere else.
export const LINES_THROUGH = range(CELLS).map(
  (cell) => LINES.filter((line) => line.includes(cell)).length,
);

// Squares grouped by that count, highest first: [1 square, 8 squares, 16 squares].
const TIERS = [...new Set(LINES_THROUGH)]
  .sort((a, b) => b - a)
  .map((n) => range(CELLS).filter((cell) => LINES_THROUGH[cell] === n));

// How close every board must be to the typical board.
export const CHANCE_TOLERANCE = 0.01; // chance of a bingo, +/- 1 percentage point
export const HITS_TOLERANCE = 0.75; // expected number of squares that come true
const MAX_TRIES = 5000;

// Small seeded random generator, so the same link always gives the same boards.
export function seededRandom(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Every combination of lines, with the squares it covers and its sign.
// Used to add up the exact chance that at least one line is completed.
const COMBINATIONS = range(1 << LINES.length)
  .slice(1)
  .map((mask) => {
    const cells = new Set();
    let count = 0;
    LINES.forEach((line, i) => {
      if ((mask >> i) & 1) {
        count++;
        line.forEach((cell) => cells.add(cell));
      }
    });
    return { sign: count % 2 ? 1 : -1, cells: [...cells] };
  });

// Exact chance of at least one bingo, treating events as independent.
export function chanceOfBingo(board) {
  let total = 0;
  for (const { sign, cells } of COMBINATIONS) {
    let product = sign;
    for (const cell of cells) product *= board[cell].chance;
    total += product;
  }
  return total;
}

export const expectedHits = (board) =>
  board.reduce((sum, square) => sum + square.chance, 0);

// Pick 25 events at random, then seat the likeliest on the squares with the
// most lines. Order within each group of equal squares is random.
function randomBoard(events, random) {
  const picked = shuffle(events, random)
    .slice(0, CELLS)
    .sort((a, b) => b.chance - a.chance);
  const board = Array(CELLS);
  let next = 0;
  for (const cells of TIERS) {
    const group = picked.slice(next, next + cells.length);
    next += cells.length;
    shuffle(group, random).forEach((event, i) => {
      board[cells[i]] = event;
    });
  }
  return board;
}

const median = (numbers) =>
  [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)];

// What a typical random board from this pool looks like. Every board handed
// out has to match it, so the target moves by itself when the events change.
export function typicalBoard(events) {
  const random = seededRandom("typical");
  const sample = range(400).map(() => randomBoard(events, random));
  return {
    chance: median(sample.map(chanceOfBingo)),
    hits: median(sample.map(expectedHits)),
  };
}

export function checkEvents(events) {
  if (events.length < CELLS) {
    throw new Error(
      `A board needs ${CELLS} events and events.json has ${events.length}.`,
    );
  }
  for (const { event, chance } of events) {
    if (!event || !(chance >= 0 && chance <= 1)) {
      throw new Error(
        `"${event}" in events.json needs a chance between 0 and 1.`,
      );
    }
  }
}

// A fair board: keep drawing until one is close enough to the typical board.
export function fairBoard(events, typical, seed) {
  const random = seededRandom(seed);
  let best = null;
  for (let i = 0; i < MAX_TRIES; i++) {
    const squares = randomBoard(events, random);
    const hitsOff = Math.abs(expectedHits(squares) - typical.hits);
    if (hitsOff > HITS_TOLERANCE) continue;
    const chance = chanceOfBingo(squares);
    const off = Math.abs(chance - typical.chance);
    if (!best || off < best.off) best = { squares, chance, off };
    if (off <= CHANCE_TOLERANCE) break;
  }
  return { squares: best.squares, chance: best.chance };
}
