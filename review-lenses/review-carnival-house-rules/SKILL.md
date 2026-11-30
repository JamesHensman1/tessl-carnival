---
name: review-carnival-house-rules
description: Review a change to a carnival game for the house rules in AGENTS.md that a game must keep: it registers on the midway, reports each round's score through recordScore, draws only with the theme, keeps its state changes in plain exported functions, and has a start that cleans up after itself. Use as one lens in a code review run on changes under src/games/.
---

# Review lens: Carnival House Rules

Review whether each changed game under `src/games/` still keeps house rules 1 to 5 in the root `AGENTS.md`, which every booth on the midway relies on.

## Scope

- **Registration** (rule 1) Whether the game lives in `src/games/<game-id>/`, its `game.ts` has its `CarnivalGame` as the default export, and its `id` matches the folder name. `src/games/index.ts` finds games from that default export alone, so a game wired up any other way, such as an import added to `src/main.ts` or to `src/games/index.ts`, works around the midway rather than through it.
- **Scores** (rule 2) Whether the game calls `recordScore(game.id, score)` from `src/carnival` exactly once when a round ends: not on every frame or hit, not twice when two end conditions fire together, not skipped on one of the ways a round can end. A game that reads or writes local storage itself, or keeps its own high score table, splits the scores the midway shows from the ones the player earned.
- **Theme** (rule 3) Whether every colour, font and size the game draws with comes from `theme` or `canvasFont` in `src/carnival/theme.ts`. A hex, `rgb()` or named colour, or a font string, inside a game makes that booth stop matching the rest of the midway when the theme changes.
- **Testable logic and cleanup** (rules 4 and 5) Whether state changes (scoring, moving, hits, round end) live in plain exported functions that `game.test.ts` can call without a browser, with only `start` touching the canvas, the DOM or `requestAnimationFrame`. And whether the function `start` returns cancels the animation frame it scheduled and removes every listener `start` added, with the same target, event, handler and capture flag.

## Method

Start at each changed `game.ts` under `src/games/` and read its default export, then `start`, then the functions `start` calls each frame.

For scores, follow each path by which a round ends to the `recordScore` call, and check how many times each path can reach it.

For cleanup, list every `addEventListener`, `requestAnimationFrame`, `setTimeout` and `setInterval` that `start` and its callbacks make, and match each one against what the returned function undoes. A frame callback that schedules the next frame must schedule it into the handle the cleanup cancels.

For logic, find each place state changes. A change made inside a listener or the frame callback, rather than in an exported function they call, is one `game.test.ts` cannot reach.

## Threshold

Report a change that breaks one of these rules in a game, and say what it does to the player or to the next person working on the game. Be accurate about consequences:

- A `game.ts` with no default export, or whose `id` differs from its folder name, makes `src/games/index.ts` throw when the midway loads, so the midway does not open at all, not just that booth. `src/games/index.test.ts` and `npm run check` already fail on both, so report them only when the change also stops those checks running.
- A missing or repeated `recordScore` call puts the wrong scores on the booth card and in the top scores.
- A `start` that leaks a listener or an animation frame keeps that game running after the player leaves the booth, and each visit to the booth adds another copy.
- Logic kept out of exported functions breaks nothing for the player today; it leaves the behavior untested.

Do not report:

- Code outside `src/games/`. `src/carnival/` defines the theme and the scores, and `src/midway/palette.ts` has its own scenery colours built on the theme.
- Values derived from the theme, such as a theme colour with `globalAlpha`, a size computed from `theme.font` or `theme.canvas`, or a mix of two theme colours.
- Test data in `game.test.ts`, including literal colours or scores used as fixtures.
- Anything lint, the type-checker or the tests already enforce, such as a `start` whose signature does not match `CarnivalGame`.
- A rule-6 README or rule-7 one-game-per-change concern, or general correctness, security or maintainability: other lenses cover those.

## Reporting

- Name the house rule by its number in `AGENTS.md`, the file and line, and the consequence above that applies.
- For scores, name the path through which a round ends and how many times it reaches `recordScore`.
- For cleanup, name the listener or frame that is not undone, and the line in the returned function that should undo it.
- For theme, name the literal and the `theme` value or `canvasFont` call to use instead; when no theme value fits, say so, since adding one is a change to `src/carnival/` of its own.
- For logic, name the state change and the exported function it belongs in.
