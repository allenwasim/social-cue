/**
 * Turns the loosely-formatted "How to play" text an AI usually returns into the
 * markup `TutorialContent` renders. AI replies are almost always the same shape:
 * a standalone section word (Overview, Setup, …) followed by the lines that
 * belong to it. So we promote known section words to `## headings`, number the
 * lines under step-based sections, and bullet the rest. The intro paragraph
 * before the first heading is left as plain text.
 */

/** Section titles whose lines read as ordered steps. */
const NUMBERED_SECTIONS = new Set([
  'setup',
  'set up',
  'how to set up',
  'how to play',
  'gameplay',
  'game play',
  'playing',
  'playing the game',
  'rules',
  'getting started',
  'on your turn',
]);

/** All recognised section titles (numbered ones included). */
const HEADINGS = new Set([
  ...NUMBERED_SECTIONS,
  'overview',
  'objective',
  'the goal',
  'goal',
  'introduction',
  'about',
  'components',
  'contents',
  'materials',
  'what you need',
  'card types',
  'pieces',
  'how to win',
  'winning',
  'scoring',
  'end of game',
  'end of the game',
  'quick tips',
  'tips',
  'tips and tricks',
  'building costs',
  'costs',
]);

type Mode = 'intro' | 'numbered' | 'bulleted';

/** Strips bold wrappers and a trailing colon, returning the bare title text. */
function headingText(line: string): string {
  return line
    .replace(/^\*\*(.+)\*\*$/, '$1')
    .replace(/:$/, '')
    .trim();
}

function isHeading(line: string): boolean {
  return HEADINGS.has(headingText(line).toLowerCase());
}

export function autoFormatTutorial(text: string): string {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let mode: Mode = 'intro';
  let counter = 0;

  const pushHeading = (title: string): Mode => {
    counter = 0;
    if (out.length > 0 && out[out.length - 1] !== '') out.push('');
    out.push(`## ${title}`);
    return NUMBERED_SECTIONS.has(title.toLowerCase()) ? 'numbered' : 'bulleted';
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (line === '') {
      out.push('');
      continue;
    }

    const existingHeading = /^#{2,3}\s+(.*)$/.exec(line);
    if (existingHeading) {
      mode = pushHeading(headingText(existingHeading[1] ?? ''));
      continue;
    }
    if (isHeading(line)) {
      mode = pushHeading(headingText(line));
      continue;
    }

    // Body line: normalise any marker it already carries, then re-apply the
    // marker the current section calls for.
    const body = line.replace(/^[-*]\s+/, '').replace(/^\d+\.\s+/, '');
    if (mode === 'numbered') {
      counter += 1;
      out.push(`${counter}. ${body}`);
    } else if (mode === 'bulleted') {
      out.push(`- ${body}`);
    } else {
      out.push(body);
    }
  }

  return out
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
