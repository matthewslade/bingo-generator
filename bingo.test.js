// Run with: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  CELLS,
  CHANCE_TOLERANCE,
  HITS_TOLERANCE,
  LINES,
  LINES_THROUGH,
  chanceOfBingo,
  checkEvents,
  expectedHits,
  fairBoard,
  seededRandom,
  typicalBoard,
} from "./bingo.js";

const events = JSON.parse(
  await readFile(new URL("./events.json", import.meta.url), "utf8"),
);
const typical = typicalBoard(events);
const boards = Array.from({ length: 500 }, (_, i) =>
  fairBoard(events, typical, `test-${i}`),
);

test("events.json is usable and has no repeats", () => {
  checkEvents(events);
  assert.equal(new Set(events.map((e) => e.event)).size, events.length);
});

test("the middle has 4 lines, other diagonal squares 3, the rest 2", () => {
  assert.equal(LINES_THROUGH[12], 4);
  assert.equal(LINES_THROUGH.filter((n) => n === 3).length, 8);
  assert.equal(LINES_THROUGH.filter((n) => n === 2).length, 16);
});

test("every board has 25 different events", () => {
  for (const { squares } of boards) {
    assert.equal(new Set(squares.map((s) => s.event)).size, CELLS);
  }
});

test("a likelier event never sits on a square with fewer lines", () => {
  for (const { squares } of boards) {
    for (let a = 0; a < CELLS; a++) {
      for (let b = 0; b < CELLS; b++) {
        if (LINES_THROUGH[a] > LINES_THROUGH[b]) {
          assert.ok(squares[a].chance >= squares[b].chance);
        }
      }
    }
  }
});

test("every board is within the fairness limits", () => {
  for (const { squares, chance } of boards) {
    assert.ok(Math.abs(chance - typical.chance) <= CHANCE_TOLERANCE);
    assert.ok(Math.abs(expectedHits(squares) - typical.hits) <= HITS_TOLERANCE);
  }
});

test("boards differ from each other, and a seed always gives the same one", () => {
  const keys = boards.map((b) => b.squares.map((s) => s.event).join("|"));
  assert.equal(new Set(keys).size, boards.length);
  assert.deepEqual(fairBoard(events, typical, "test-0"), boards[0]);
});

test("the bingo chance matches playing the board out many times", () => {
  const random = seededRandom("play");
  const { squares } = boards[0];
  const games = 200_000;
  let wins = 0;
  for (let g = 0; g < games; g++) {
    const hit = squares.map((s) => random() < s.chance);
    if (LINES.some((line) => line.every((cell) => hit[cell]))) wins++;
  }
  assert.ok(Math.abs(wins / games - chanceOfBingo(squares)) < 0.005);
});
