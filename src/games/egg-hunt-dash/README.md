# Egg Hunt Dash

Easter's booth: race round a hedge maze and find the painted eggs before time
runs out.

## How to play

- Walk with WASD or the arrow keys. Hold a key to keep walking. Hedges block the way.
- Walk onto an egg to collect it.
- Each round lasts 60 seconds. The eggs are hidden in new places every round.
- Click, or press Space, on the game over screen to play another round.

## Scoring

| Egg   | Per round | Points |
| ----- | --------- | ------ |
| Plain | 7         | 10     |
| Gold  | 1         | 100    |

Finding every egg scores 170. Your final score is saved to the carnival's score
board when the timer runs out.

## Files

- `game.ts`: the game logic (`createState`, `placeEggs`, `move`, `step`,
  `isHedge`, `scoreForEgg`) and the `eggHuntDash` entry, the default export the
  midway finds. `placeEggs` takes a seed, so the same seed always hides the eggs
  in the same places.
- `game.test.ts`: tests for the game logic.
