# Pie Toss

Thanksgiving's seasonal booth. Grab pies as they slide out of the oven and fling
them at the cut-outs moving along the back fence: a scarecrow, a turkey and a
farmer.

## How to play

- Pies slide out of the oven on the conveyor at the bottom. Click a pie to pick it up.
- Move the mouse to aim, and click again to fling it. The dashed circle shows how
  wide the pie will splat where it lands.
- There are two pies:

  | Pie   | Flight speed | Splat radius |
  | ----- | ------------ | ------------ |
  | Cream | 320 px/s     | 48 px        |
  | Pecan | 720 px/s     | 16 px        |

  The targets keep moving while a pie flies, so lead them, especially with a cream pie.

- A round is 12 pies. It ends when the 12th pie has landed.
- Click again on the game over screen to play another round.

## Scoring

- A pie hits when its splat touches a target. One pie counts as one hit, even if
  its splat touches two targets.
- A hit scores 20 points, times the combo: hits in a row score 20, 40, 60 and so on.
- A miss scores nothing and resets the combo, so the next hit scores 20 again.

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `pickUp`, `fling`, `land`, `step`,
  `splatHits`) and the `pieToss` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
