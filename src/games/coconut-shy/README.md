# Coconut Shy

Knock the coconuts off their posts before you run out of balls.

## How to play

- Three coconuts sit on posts at three distances.
- Press on the ball, drag back and let go to throw it, like a slingshot. The
  ball flies the opposite way to your drag: a longer drag throws harder, up to a
  limit. Dots show where the throw will go.
- A soft hit only wobbles a coconut. A hit at 550 px/s or faster knocks it off.
  The far coconut takes nearly a full-power throw.
- You have 6 balls, one in the air at a time. The round ends when every
  coconut is off, or when the balls are gone and the last one has landed.
- Click again on the round over screen to play another round.

## Scoring

| Post   | Points |
| ------ | ------ |
| Near   | 10     |
| Middle | 20     |
| Far    | 30     |

Knock all three coconuts off within your 6 balls for a 50 point bonus, which
makes 110 the top score.

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `throwVelocity`, `positionAt`,
  `throwBall`, `isKnockOff`, `step`) and the `coconutShy` entry, the default
  export the midway finds.
- `game.test.ts`: tests for the game logic.
