/** Flip 7 rules constants, shared by the score calculator and the games preset. */
export const FLIP7_WINNING_SCORE = 200;
export const FLIP7_BONUS = 15;
export const FLIP7_MIN_PLAYERS = 2;
export const FLIP7_MAX_PLAYERS = 8;

export const FLIP7_NAME = 'Flip 7';

export const FLIP7_DESCRIPTION = [
  'Flip 7 is a fast push-your-luck card game. On your turn you either Hit (flip another card) or Stay (bank your points for the round). Collect number cards from 0 to 12 — but flip a number you already have and you bust, scoring 0 that round.',
  '',
  'Scoring: add up the value of your number cards. Modifier cards add to that total (+2, +4, +6, +8, +10) and the X2 card doubles your number-card total.',
  '',
  'Action cards: Freeze forces a player to bank and stop, Flip Three makes you flip three more cards, and Second Chance saves you from one bust.',
  '',
  'Flip 7 bonus: collect 7 different number cards in a single round to score a +15 bonus and immediately end the round for everyone.',
  '',
  'Winning: the first player to reach 200 points across rounds wins.',
].join('\n');
