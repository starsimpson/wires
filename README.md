# Wires

A workshop for building little machines. Toys roll along a belt and stop in
front of the machine's eyes; a grabber can pick them up and drop them in a
basket. Join the parts with wires so it catches the right toys.

Made for a young child on an iPad: everything is done by dragging and
tapping, and the only words are AND, OR and NOT on the gates, the ones the
game is about.

## Playing

- **Drag from a part's plug** (the round dot on its right) **to another
  part's socket** (on its left) to join them with a wire. Drag a wire's end
  off a socket to move it; tap a wire to cut it. Parts can be dragged around.
- **Power glows orange** and sparks run along the wire, so you can see what
  the machine is "thinking".
- **Parts:** a switch (tap it), eyes that light up when they see a colour or
  a shape, AND (both inputs on), OR (either), NOT (flips it), a lamp, a bell,
  and the grabber.
- **The card at the top left** shows all nine toys; the ones ringed in green
  are the ones to catch. Catch three and it's done: a "Yay!" and a green
  arrow to the next puzzle.
- **Nothing can go wrong.** A toy caught by mistake just hops back out onto
  the belt, and nothing is lost. All eight puzzles can be picked at any time
  from the numbers along the top; finished ones show a star.
- **The workbench** (the toolbox, top right) is for free play: drag parts
  out of the tray, tap an eye to change what it looks for, drag a part back
  onto the tray to put it away. What's built there is kept for next time.

The puzzles: light a lamp; catch everything; catch red; catch stars (one
eye of two is the right one); catch everything NOT blue; red AND ball;
yellow OR star; red AND NOT star.

## Running it

There is no build step and there are no libraries. The files in this folder
are the game.

```bash
npm run serve
```

Then open http://localhost:8002. Tests (the gates, and a check that every
puzzle can be solved with its parts and that nothing overlaps):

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
- `src/puzzles.js`: the puzzles as plain data: which parts, where, which
  toys to catch, and one working answer (used only by the tests).
- `src/draw.js`: everything drawn, in board units (1000 × 750).
- `src/sound.js`: a few tones made with Web Audio (no sound files).
- `src/main.js`: touch, the belt and the grabber, saving, and the screen
  layout. `window.wires.advance(seconds)` runs the game forward from the
  browser console, for testing.
- `sw.js`: keeps a copy for offline use. It asks the network first (with
  `cache: 'no-cache'`), so changes show up straight away. Bump `CACHE` when
  adding files.
