# Water Cannon

Soak the targets on the three rails before your tank runs dry.

## How to play

- Move the mouse to aim the cannon, and click to fire a shot of water.
- You have 15 shots. The game ends when the tank is empty and the last shot has landed.
- Click again on the game over screen to play another round.

## Scoring

Each target scores 10 points for every 60 px/s of speed, rounded up:

| Rail   | Speed    | Points |
| ------ | -------- | ------ |
| Top    | 180 px/s | 30     |
| Middle | 120 px/s | 20     |
| Bottom | 60 px/s  | 10     |

Once or twice a round, after a few shots, a golden duck races across the top
rail at 360 px/s, double the top rail's speed. It crosses once, in a little over
two seconds, and leaves if you miss it. Hitting it scores 100 points and puts 2
shots back in your tank.

Your final score is saved to the carnival's score board when the game ends.

## Prizes

Your best score wins a prize, shown on the booth card on the midway with the
next prize to aim for:

| Prize       | Best score |
| ----------- | ---------- |
| Sticker     | 100        |
| Goldfish    | 200        |
| Giant Teddy | 300        |

## Options

Add `?shots=25` to the page URL to change the size of the tank, for example
`http://localhost:5173/?shots=25#/play/water-cannon`.

## Files

- `game.ts`: the game logic (`createState`, `fire`, `step`, `scoreForHit`,
  `planGoldenDucks`) and the
  `waterCannon` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
