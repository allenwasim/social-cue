import { describe, expect, it } from 'vitest';
import { autoFormatTutorial } from './tutorialFormat';

describe('autoFormatTutorial', () => {
  it('promotes known section words to headings', () => {
    const out = autoFormatTutorial('Overview\nA quick game.');
    expect(out).toContain('## Overview');
  });

  it('numbers lines under step sections and bullets the rest', () => {
    const input = [
      'Setup',
      'Shuffle the deck.',
      'Deal 7 cards.',
      'Components',
      'Cards',
      'Dice',
    ].join('\n');
    const out = autoFormatTutorial(input);
    expect(out).toContain('## Setup\n1. Shuffle the deck.\n2. Deal 7 cards.');
    expect(out).toContain('## Components\n- Cards\n- Dice');
  });

  it('keeps the intro paragraph before the first heading as plain text', () => {
    const out = autoFormatTutorial('UNO is a card game.\nOverview\nMatch cards.');
    expect(out.startsWith('UNO is a card game.')).toBe(true);
  });

  it('renumbers and re-bullets lines that already carry the wrong marker', () => {
    const input = ['How to Play', '5. Roll the dice.', '- Move your piece.'].join('\n');
    const out = autoFormatTutorial(input);
    expect(out).toContain('## How to Play\n1. Roll the dice.\n2. Move your piece.');
  });

  it('strips a trailing colon and bold wrapper from headings', () => {
    expect(autoFormatTutorial('**Quick Tips:**\nSave wilds.')).toContain(
      '## Quick Tips\n- Save wilds.',
    );
  });

  it('is idempotent on already-formatted text', () => {
    const formatted = autoFormatTutorial('Setup\nShuffle.\nDeal.');
    expect(autoFormatTutorial(formatted)).toBe(formatted);
  });
});
