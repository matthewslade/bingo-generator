# 2027 bingo

Makes fair, printable 5x5 bingo boards from a list of things that might happen in 2027. It is a static site with nothing to build, made for GitHub Pages.

## How a board is made

1. Draw 25 events at random from `events.json`.
2. Seat them by likelihood. The middle square is in 4 bingo lines, the other diagonal squares are in 3 and the rest are in 2, so the likeliest event goes in the middle, the next 8 on the diagonals and the remaining 16 elsewhere. Order within each group is random.
3. Work out the exact chance that the board gets at least one bingo. Keep it only if that is within 1 percentage point of the typical board, and the number of squares expected to come true is within 0.75 of typical. Otherwise draw again.

Without step 3, boards from the current list range from about a 7% to an 82% chance of a bingo. The typical board, which every board has to match, is at about 42%.

The chance treats events as independent. Some are linked (Bitcoin can't easily finish above $100k and below $10k), so read it as a way to compare boards more than as a forecast.

## Updating the events

The list is kept in a Google Sheet and copied here by hand. Each entry in `events.json` is an event and its chance from 0 to 1:

```json
{"event": "Ian McKellen dies", "chance": 0.1}
```

The list needs at least 25 events. The fairness target is recalculated from whatever is in the file.

A board's link stores a seed, not the squares, so **changing `events.json` changes the boards behind old links**. Print boards, or save them as PDFs, before updating the list.

## Running it locally

```sh
npm start   # then open http://localhost:8000
npm test    # checks placement, fairness and the bingo chance
```

Fonts are Alfa Slab One and Archivo Narrow, both under the SIL Open Font License (see `fonts/`).
