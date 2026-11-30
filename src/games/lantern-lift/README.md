# Lantern Lift

Lunar New Year's booth. Light the paper lanterns as they float up past the flame
line, and send them soaring into the night.

## How to play

- Lanterns float up from the bottom of the booth, one at a time.
- Click as a lantern crosses the flame line across the middle to light it. The
  closer to the line, the higher it soars.
- A lantern that drifts too far past the line, or that you click too early,
  floats away unlit.
- A round is 12 lanterns, and each one rises a little faster than the last.
- Click again on the game over screen to play another round.

## Scoring

| Light   | Distance from the line | Points |
| ------- | ---------------------- | ------ |
| Perfect | up to 8 px             | 50     |
| Good    | up to 24 px            | 25     |
| OK      | up to 50 px            | 10     |
| Missed  | further                | 0      |

- A perfect light sets off fireworks. Perfects in a row multiply: the second in
  a row scores ×2, the third ×3, and so on. Any other light, or a missed
  lantern, resets the run.
- One lantern each round, picked at random, is the year's zodiac animal. It is
  gold, carries the animal's name, and scores double, multiplier included.
- The animal comes from the calendar year: 2020 was the Rat, and the twelve
  animals repeat from there (2026 is the Horse, 2027 the Goat).

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `light`, `step`, `gradeFor`,
  `pointsFor`, `zodiacAnimal`) and the `lanternLift` entry, the default export
  the midway finds.
- `game.test.ts`: tests for the game logic.
