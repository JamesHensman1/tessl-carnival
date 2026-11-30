# Snowball Sledge

Christmas's seasonal booth. Sledge down a snowy lane for 60 seconds, grabbing
presents and dodging snowmen.

## How to play

- The lane scrolls up past your sledge. Steer left and right with the arrow keys
  or A and D. The fences stop you at the edges of the lane.
- Sledge over a present to collect it.
- Avoid the snowmen: hitting one throws up a spray of snow and slows you to half
  speed for 2 seconds.
- You speed up gently the longer you go. The run lasts 60 seconds.
- Press space or Enter, or click, on the game over screen to sledge again.

## Scoring

- Each present is worth 10 points.
- You get a distance bonus of 1 point for every 100 px you sledge.
- Your final score is presents plus the distance bonus, and it is saved to the
  carnival's score board when the run ends.

## Files

- `game.ts`: the game logic (`createState`, `createCourse`, `step`,
  `currentSpeed`, `distanceBonus`, `score`) and the `snowballSledge` entry, the
  default export the midway finds. The lane is laid out from a seed, so the same
  seed always gives the same presents and snowmen.
- `game.test.ts`: tests for the game logic.
