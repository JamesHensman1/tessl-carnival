# High Striker

Swing the mallet and send the puck up the tower to ring the bell.

## How to play

- The power meter beside the tower sweeps up and down.
- Click, or press Space, to swing. The meter's position when you swing sets how
  high the puck flies: a full meter rings the bell.
- The meter sweeps faster after every swing.
- You get 5 swings. The round ends when the fifth puck lands.
- Click or press Space on the game over screen to play another round.

## Scoring

Each swing scores the highest mark the puck reaches:

| Mark      | Height on the tower | Points |
| --------- | ------------------- | ------ |
| Bell      | the top             | 100    |
| Strongman | 80%                 | 50     |
| Mighty    | 60%                 | 30     |
| Not bad   | 40%                 | 20     |
| Wimpy     | 20%                 | 10     |
| Below 20% |                     | 0      |

The meter starts by moving 0.8 of its length a second and gets 1.3 times faster after every
swing. Your final score is saved to the carnival's score board when the round
ends.

## Files

- `game.ts`: the game logic (`createState`, `stepMeter`, `swing`, `step`,
  `puckPeak`, `scoreForHeight`, `meterSpeedAfter`) and the `highStriker` entry,
  the default export the midway finds.
- `game.test.ts`: tests for the game logic.
