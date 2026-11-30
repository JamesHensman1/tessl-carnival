export { createRegistry, type CarnivalGame } from './registry';
export { recordScore, bestScore, topScores, createScoreBoard, type ScoreEntry } from './scores';
export { prizeFor, prizeText, type PrizeTier } from './prizes';
export { theme, canvasFont, applyTheme } from './theme';
export {
  playSound,
  isMuted,
  setMuted,
  toggleMuted,
  createSoundKit,
  SOUND_EFFECTS,
  type SoundName,
} from './sound';
