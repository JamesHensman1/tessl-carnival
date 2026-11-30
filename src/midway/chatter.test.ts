import { describe, expect, it } from 'vitest';
import {
  BUBBLE_TIME,
  bubbleBox,
  CHAT_RANGE,
  CHATTER,
  chatterLine,
  createChatter,
  MAX_BUBBLES,
  pickSpeaker,
  playerBox,
  updateChatter,
} from './chatter';
import {
  createVisitors,
  createWalker,
  layoutMidway,
  seededRandom,
  updateVisitor,
  type Visitor,
} from './world';

const games = [{ name: 'Water Cannon' }, { name: 'Coconut Shy' }];
const measure = (text: string) => ({ w: text.length * 4 + 10, h: 14 });

const visitorAt = (x: number, y: number): Visitor => ({
  ...createWalker({ x, y }),
  rest: 10,
  look: 0,
});

const overlaps = (a: ReturnType<typeof playerBox>, b: ReturnType<typeof playerBox>) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

describe('chatterLine', () => {
  it('says the same thing for the same seed', () => {
    expect(chatterLine(games, seededRandom(3))).toBe(chatterLine(games, seededRandom(3)));
  });

  it('names real games some of the time, and only real ones', () => {
    const lines = Array.from({ length: 100 }, (_, seed) => chatterLine(games, seededRandom(seed)));
    const named = lines.filter((line) => !(CHATTER as readonly string[]).includes(line));
    expect(named.length).toBeGreaterThan(20);
    expect(lines.length - named.length).toBeGreaterThan(20);
    for (const line of named) {
      expect(games.some((g) => line.includes(g.name))).toBe(true);
      expect(line).not.toContain('{game}');
    }
  });

  it('talks about a new game as soon as it is registered', () => {
    const more = [...games, { name: 'Ring Toss' }];
    const lines = Array.from({ length: 100 }, (_, seed) => chatterLine(more, seededRandom(seed)));
    expect(lines.some((line) => line.includes('Ring Toss'))).toBe(true);
  });

  it('sticks to general chatter on a midway with no games', () => {
    for (let seed = 0; seed < 50; seed++) {
      expect(CHATTER).toContain(chatterLine([], seededRandom(seed)));
    }
  });
});

describe('pickSpeaker', () => {
  const player = { x: 10, y: 10 };

  it('picks a visitor near the player, not one far away', () => {
    const near = visitorAt(8, 8);
    const far = visitorAt(10 + CHAT_RANGE + 2, 10);
    for (let seed = 0; seed < 20; seed++) {
      const bubble = pickSpeaker(
        createChatter(seededRandom(seed)),
        [near, far],
        player,
        games,
        seededRandom(seed),
        measure,
      );
      expect(bubble?.speaker).toBe(near);
    }
  });

  it('never picks someone whose bubble would cover the player', () => {
    // Standing just in front of the player, so their bubble floats over the player's head.
    const inFront = visitorAt(11.5, 11.5);
    expect(overlaps(bubbleBox(inFront, measure('Popcorn, anyone?')), playerBox(player))).toBe(true);
    const bubble = pickSpeaker(
      createChatter(seededRandom(1)),
      [inFront],
      player,
      games,
      seededRandom(1),
      measure,
    );
    expect(bubble).toBeUndefined();
  });

  it('skips visitors who are already talking', () => {
    const talking = visitorAt(8, 8);
    const quiet = visitorAt(12, 7);
    const chatter = createChatter(seededRandom(1));
    chatter.bubbles.push({ speaker: talking, text: 'Hi!', age: 0 });
    const bubble = pickSpeaker(chatter, [talking, quiet], player, games, seededRandom(2), measure);
    expect(bubble?.speaker).toBe(quiet);
  });
});

describe('updateChatter', () => {
  const player = { x: 10, y: 10 };

  it('has a nearby visitor speak up within a few seconds, for about 3 seconds', () => {
    const random = seededRandom(5);
    const chatter = createChatter(random);
    const visitor = visitorAt(8, 8);
    let seconds = 0;
    while (chatter.bubbles.length === 0 && seconds < 5) {
      updateChatter(chatter, [visitor], player, games, 0.1, random, measure);
      seconds += 0.1;
    }
    expect(chatter.bubbles).toHaveLength(1);
    expect(chatter.bubbles[0].speaker).toBe(visitor);

    updateChatter(chatter, [visitor], player, games, BUBBLE_TIME - 0.2, random, measure);
    expect(chatter.bubbles[0]?.speaker).toBe(visitor);
    updateChatter(chatter, [visitor], player, games, 0.3, random, measure);
    expect(chatter.bubbles.some((b) => b.age >= BUBBLE_TIME)).toBe(false);
  });

  it('keeps bubbles few and never over the player as everyone walks about', () => {
    const map = layoutMidway(['water-cannon', 'coconut-shy']);
    const random = seededRandom(9);
    const visitors = createVisitors(map, 9, random);
    const chatter = createChatter(random);
    const centre = { x: map.width / 2, y: map.height / 2 };
    let most = 0;
    let spoken = 0;
    for (let i = 0; i < 30 * 60; i++) {
      for (const v of visitors) updateVisitor(map, v, 1 / 30, random);
      const before = chatter.bubbles.length;
      updateChatter(chatter, visitors, centre, games, 1 / 30, random, measure);
      if (chatter.bubbles.length > before) spoken++;
      most = Math.max(most, chatter.bubbles.length);
      for (const b of chatter.bubbles) {
        expect(overlaps(bubbleBox(b.speaker, measure(b.text)), playerBox(centre))).toBe(false);
      }
    }
    expect(spoken).toBeGreaterThan(5);
    expect(most).toBeLessThanOrEqual(MAX_BUBBLES);
  });

  it('drops a bubble when its speaker walks in front of the player', () => {
    const random = seededRandom(2);
    const visitor = visitorAt(8, 8);
    const chatter = createChatter(random);
    chatter.bubbles.push({ speaker: visitor, text: 'Hi!', age: 0 });
    chatter.wait = 10;
    visitor.x = 11.5;
    visitor.y = 11.5;
    updateChatter(chatter, [visitor], player, games, 0.1, random, measure);
    expect(chatter.bubbles).toHaveLength(0);
  });
});
