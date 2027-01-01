import { LINES_THROUGH, checkEvents, fairBoard, typicalBoard } from "./bingo.js";

const MAX_BOARDS = 40;
const PAPERS = ["pink", "yellow", "green", "blue", "orange"];

const $ = (id) => document.getElementById(id);
const names = new Map(); // typed names stay on this page only
let events;
let typical;
let state;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const clampCount = (value) =>
  Math.min(MAX_BOARDS, Math.max(1, Math.round(Number(value)) || 1));

const newSeed = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) =>
    (n % 36).toString(36),
  ).join("");

function readAddress() {
  const params = new URLSearchParams(location.hash.slice(1));
  const seed = params.get("boards");
  return {
    seed: /^[a-z0-9]{1,32}$/.test(seed ?? "") ? seed : newSeed(),
    count: clampCount(params.get("count")),
  };
}

function writeAddress() {
  const params = new URLSearchParams({ boards: state.seed, count: state.count });
  history.replaceState(null, "", `#${params}`);
}

function formatOdds(chance) {
  const percent = chance * 100;
  const digits = percent < 10 || percent > 99 ? 1 : 0;
  return `${percent.toFixed(digits).replace(/\.0$/, "")}%`;
}

function textSize(text) {
  if (text.length <= 24) return "short";
  return text.length <= 44 ? "medium" : "long";
}

function boardTable(squares, label) {
  const table = el("table");
  table.append(el("caption", "hidden", label));
  const headRow = el("tr");
  for (const letter of "BINGO") {
    const th = el("th", "", letter);
    th.scope = "col";
    headRow.append(th);
  }
  const head = el("thead");
  head.append(headRow);
  const body = el("tbody");
  for (let r = 0; r < 5; r++) {
    const row = el("tr");
    for (let c = 0; c < 5; c++) {
      const cell = r * 5 + c;
      const { event, chance } = squares[cell];
      const td = el("td", `lines-${LINES_THROUGH[cell]} ${textSize(event)}`);
      td.append(el("span", "event", event), el("span", "chance", formatOdds(chance)));
      row.append(td);
    }
    body.append(row);
  }
  table.append(head, body);
  return table;
}

function ticket(board, index) {
  const label = `Board ${index + 1}`;
  const article = el("article", `ticket ${PAPERS[index % PAPERS.length]}`);
  const foot = el("div", "stub");
  const nameLabel = el("label", "name", "Name");
  const input = el("input");
  input.type = "text";
  input.maxLength = 40;
  input.autocomplete = "off";
  input.value = names.get(index) ?? "";
  input.addEventListener("input", () => names.set(index, input.value));
  nameLabel.append(input);
  foot.append(
    nameLabel,
    el("p", "", `${label}, ${(board.chance * 100).toFixed(1)}% chance of a bingo`),
  );
  article.append(boardTable(board.squares, label), foot);
  return article;
}

function render() {
  const boards = Array.from({ length: state.count }, (_, i) =>
    fairBoard(events, typical, `${state.seed}-${i}`),
  );
  $("boards").replaceChildren(...boards.map(ticket));
  $("boards").classList.toggle("single", state.count === 1);
  $("count").value = state.count;
  $("summary").textContent =
    `Each board draws 25 of ${events.length} events, and every board has ` +
    `about the same chance of a bingo: ${Math.round(typical.chance * 100)}%.`;
  writeAddress();
}

$("controls").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!events) return;
  state = { seed: newSeed(), count: clampCount($("count").value) };
  render();
});

// Changing the number keeps the boards already on the page.
$("count").addEventListener("change", () => {
  if (!events) return;
  state.count = clampCount($("count").value);
  render();
});

$("odds").addEventListener("change", (e) =>
  document.body.classList.toggle("show-odds", e.target.checked),
);
$("print").addEventListener("click", () => window.print());
window.addEventListener("hashchange", () => {
  if (!events) return;
  state = readAddress();
  render();
});

try {
  const response = await fetch("events.json", { cache: "no-cache" });
  if (!response.ok) throw new Error(`events.json didn't load (${response.status}).`);
  const loaded = await response.json();
  checkEvents(loaded);
  typical = typicalBoard(loaded);
  events = loaded;
  state = readAddress();
  render();
} catch (error) {
  $("summary").textContent = `Can't make boards. ${error.message}`;
}
