# Haunted Hayride

Halloween's seasonal booth. Ride a cart down a dark track and zap the ghosts
with your lantern, but leave the friendly boo-ghosts alone.

## How to play

- Move the mouse to swing your lantern, and click a ghost to zap it.
- Ghosts pop out from both sides of the track for a moment, then duck back in.
- Boo-ghosts are the friendly ones: they are paler, smile and wave.
- The cart speeds up as it rolls, so ghosts pop out more and more often.
- The ride lasts 45 seconds. Click on the ride over screen to ride again.

## Scoring

| Zap         | Points |
| ----------- | ------ |
| A ghost     | +10    |
| A boo-ghost | -20    |

Your score never drops below zero. Your final score is saved to the carnival's
score board when the ride ends.

## Files

- `game.ts`: the game logic (`createState`, `step`, `zap`, `spawnGhost`,
  `speedAt`) and the `hauntedHayride` entry, the default export the midway
  finds. Ghost spawns come from a seed, so the same seed gives the same ride.
- `game.test.ts`: tests for the game logic.
