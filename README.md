# Wires

A workshop for building little machines. Toys roll along a belt and stop in
front of the machine's eyes; a grabber can pick them up and drop them in a
basket. Join the parts with wires so it catches the right toys.

Made for a young child on an iPad: everything is done by dragging and
tapping, and nothing needs reading. Gates are drawn as the usual logic
symbols, and each part shows what it does with a picture.

## Playing

- **Take parts off the shelf** on the left and put them anywhere on the
  board. Nothing starts out placed. Some shelves have a spare part that isn't
  needed, so there is a choice to make. Drag a part back onto the shelf to
  put it away.
- **Drag from a part's plug** (the round dot on its right) **to another
  part's socket** (on its left) to join them with a wire. Drag a wire's end
  off a socket to move it; tap a wire to cut it.
- **Power glows orange** and sparks run along the wire, so you can see what
  the machine is "thinking". A gate's input lines turn orange when they are on.
- **Parts:**
  - a switch (tap it);
  - **matchers**, boxes with a window: a shape cut-out for a shape, a blob of
    paint for a colour. When the toy in front matches, the box glows and the
    toy shows in the window. On the workbench and in made-up puzzles, tap a
    matcher to change what it looks for;
  - AND, OR, NOT and XOR, as gate symbols;
  - a flip-flop (the green socket turns its light on, the red one off, and
    it stays that way);
  - a clock (its hand goes round and it turns on and off by itself);
  - a delay (dots show the power passing along it);
  - a lamp, a bell, and the grabber.
- **The card at the top right** shows the goal in pictures: for catching
  puzzles, all nine toys with the ones to catch ringed in green. Three stars
  fill in as you go. Finishing gives a "Yay!" and a green arrow to the next
  puzzle.
- **A hand shows how** on the first puzzles if nothing happens for a few
  seconds.
- **Nothing can go wrong.** A toy caught by mistake just hops back out onto
  the belt. All ten puzzles can be picked at any time from the numbers along
  the top; finished ones show a star.
- **Make a puzzle** (the pencil, top right): tap the toys to catch, then the
  green tick. The new puzzle gets its own button along the top (up to four)
  and a shelf of tunable matchers and gates.
- **The workbench** (the toolbox) is free play with as many parts as you
  like. What's built there is kept for next time.

The puzzles: light a lamp; catch everything; catch red; catch stars (one
matcher of two is the right one); catch everything NOT blue; red AND ball;
yellow OR star; red AND NOT star; make the lamp blink; keep the lamp on after
a red toy has gone by (a flip-flop remembers).

## Running it

There is no build step and there are no libraries. The files in this folder
are the game.

```bash
npm run serve
```

Then open http://localhost:8002. Tests (the parts, and a check that every
puzzle can be solved with the parts on its shelf):

```bash
npm test
```

### On an iPad (tested for iPad Pro 2017, Safari)

Put it on GitHub Pages (or any https host), open it in Safari, and use
Share → *Add to Home Screen*. It then opens full screen like an app and works
offline after the first visit. It plays in either orientation.

## How it's made

- `src/circuit.js`: parts, wires and how power moves through them. Every
  part updates from its inputs a moment ago, so power takes a visible moment
  to travel, and loops flicker instead of hanging. No drawing, so it can be
  tested on its own.
- `src/puzzles.js`: the puzzles as plain data: what is on the shelf, the
  goal, and one working answer (used only by the tests).
- `src/draw.js`: everything drawn, in board units (1000 × 750).
- `src/sound.js`: a few tones made with Web Audio (no sound files).
- `src/main.js`: touch, the belt and the grabber, saving, and the screen
  layout. `window.wires.advance(seconds)` runs the game forward from the
  browser console, for testing.
- `sw.js`: keeps a copy for offline use. It asks the network first (with
  `cache: 'no-cache'`), so changes show up straight away. Bump `CACHE` when
  adding files.
