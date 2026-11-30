# Balloon Darts

Pop the balloons on the board with 10 darts.

## How to play

- Move the mouse to aim, and click to throw a dart.
- Darts fly in a gentle arc and drop on the way, so aim slightly above the balloon you want.
- The board has three rows of eight balloons. The middle row drifts slowly side to side.
- You have 10 darts. The round ends when the last dart has popped a balloon or left the board.
- Click again on the game over screen to play another round.

## Scoring

| Balloon                    | Points |
| -------------------------- | ------ |
| Any balloon                | 10     |
| One hiding a golden ticket | 50     |

Three balloons hide a golden ticket, picked afresh each round. Your final score
is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `throwDart`, `moveDart`, `step`,
  `scoreForPop`) and the `balloonDarts` entry, the default export the midway finds.
  `createState(seed)` takes a seed, so the same seed always hides the golden
  tickets behind the same balloons.
- `game.test.ts`: tests for the game logic.
