# Wires

A workshop for building little machines. Toys roll along a belt and stop in
front of the machine's eyes; a grabber can pick them up and drop them in a
basket. Join the parts with wires so it catches the right toys.

Made for a young child on an iPad: everything is done by dragging and
tapping, and nothing needs reading. Gates are drawn as the usual logic
symbols, and each part shows what it does with a picture.

## Playing

- **The buddy** (a little orange spark) is you on the board: it zips to
  wherever you touch and rides on whatever you carry. It cheers when a
  puzzle is done. Tap it to see the show of the puzzle's new part again.
- **The first three puzzles teach themselves** the first time: everything
  goes dim except the next thing to do, and a finger (with the buddy riding
  along) shows it. For a tap, the buddy jumps on the button. Everything
  else keeps still, and only that move works until it's done. While this is
  showing, the buttons along the top need a long press, so a stray tap
  doesn't lose the lesson.
- **New parts get a try-it card** the first time they turn up: switches
  feeding the part and a lamp showing what comes out. Tap the switches
  (they stay on or off) to find out what the part does; for a matcher, tap
  the toy to bring the next one. The green tick closes it. NOT comes with
  YES beside it, fed by the same switch, so the two can be compared.
- **Take parts off the shelf** on the left and put them anywhere on the
  board. Nothing starts out placed. Some shelves have a spare part that isn't
  needed, so there is a choice to make. Drag a part back onto the shelf to
  put it away. A part let go on top of another glides off to a clear spot,
  so nothing gets buried.
- **Tools still to come** wait in a locked cupboard at the bottom of the
  shelf, small and grey (they wobble if tapped). When a puzzle brings a new
  one, it gets its colours and floats up to its place on the shelf.
- **Drag from a part's plug** (the round dot on its right) **to another
  part's socket** (on its left) to join them with a wire. Letting go
  anywhere on the other part works too. Drag a wire's end
  off a socket to move it; tap a wire to cut it.
- **Power glows orange** and sparks run along the wire, so you can see what
  the machine is "thinking". A gate's input lines turn orange when they are on.
- **Parts:**
  - a switch (tap it): grey when off, lit up when on;
  - **matchers**, boxes with a window: a shape cut-out for a shape; a ball,
    a block and a star, all one colour, for a colour. When the toy in front matches, the box glows and the
    toy shows in the window. Matchers with a purple round-arrow badge
    (on the workbench and in made-up puzzles) change what they look for
    when tapped; on the shelf they slowly show each thing they can look
    for, and the first time one is out, a finger shows the tap;
  - AND, OR, YES, NOT and XOR, as gate symbols;
  - a flip-flop, drawn as a slider: power on the top input (arrow up)
    pushes the knob up and it lights; power on the bottom input (arrow
    down) pushes it down. It stays wherever it was last pushed;
  - a clock: its hand goes round, and while the hand is in the shaded half,
    the clock is on;
  - a delay (dots show the power passing along it);
  - a lamp, a bell, and the grabber.
- **The goal is shown in pictures.** For catching puzzles, a sign on the
  basket shows all nine toys with the ones it wants ringed in green. The
  toy in front of the matchers is outlined on the sign, and toys queue up
  behind the matchers so there's little waiting. A puzzle is done
  when the machine has done the right thing with all nine toys: caught
  each one the sign wants, and let each other one go by. Each gets a tick
  on the sign as it's proved (the toys not yet proved come along first).
  Doing the wrong thing with a toy just takes its tick away. For the lamp
  puzzles, a card at the top right shows a little moving picture of what
  should happen.
- **Finishing** brings bubbles (tap to pop them), confetti or a rainbow
  (they take turns), then a green arrow to the next puzzle not yet done.
- **The party room** (the wrapped present, top right) stays wrapped and
  greyed out until every puzzle is done. Finishing the last one sets off
  everything at once and opens it, for good: a gold trophy with all the
  stars, the buddy in a crown, bubbles to pop, and the nine toys bouncing
  along the floor, each playing a note when tapped. The buddy keeps its
  crown everywhere after that.
- **A hand shows how** on the first puzzles if nothing happens for a few
  seconds.
- **Nothing can go wrong.** A toy caught by mistake just hops back out onto
  the belt. All eleven puzzles can be picked at any time from the numbers along
  the top; finished ones show a star.
- **Make a puzzle** (the pencil, top right): it shows the basket's sign,
  big. Tap the toys the basket should want, then the green tick (a finger
  shows how). The new puzzle gets its own button along the top (up to four)
  and a shelf with enough changeable matchers and gates to build any choice
  of toys (the tests check all 511).
- **The workbench** (the toolbox) is free play with as many parts as you
  like, and no goal. What's built there is kept for next time.
- Toys only stop in front of the matchers when something on the board could
  act on them; otherwise they roll straight by.
- **Starting over** (for grown-ups): hold the toolbox button for three
  seconds (a ring fills round it), then say OK in the box that comes up.
  Stars, lessons and unlocked tools are cleared; puzzles made in the maker
  and the workbench are kept.

The puzzles: light a lamp; make the lamp blink (a clock); catch everything;
catch red; catch stars (one shape matcher on its own); catch stars again
(one matcher of two is the right one); catch everything NOT blue (with YES
on the shelf too); red AND ball; yellow OR star; red AND NOT star; a "a red
one came" lamp: a red toy turns it on, it stays on while other toys pass,
and the switch turns it off (a flip-flop, with the switch on its OFF input;
a matcher wired straight to the lamp lets it go out, and the star it got
goes again).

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
- `src/place.js`: finds a clear spot for a part that's let go.
- `src/puzzles.js`: the puzzles as plain data: what is on the shelf, the
  goal, and one working answer (used only by the tests).
- `src/draw.js`: everything drawn, in board units (1000 × 750).
- `src/buddy.js`: the buddy.
- `src/party.js`: the celebrations.
- `src/partyroom.js`: the party room.
- `src/sound.js`: a few tones made with Web Audio (no sound files).
- `src/main.js`: touch, the belt and the grabber, saving, and the screen
  layout. `window.wires.advance(seconds)` runs the game forward from the
  browser console, for testing.
- `sw.js`: keeps a copy for offline use. It asks the network first (with
  `cache: 'no-cache'`), so changes show up straight away. Bump `CACHE` when
  adding files.
