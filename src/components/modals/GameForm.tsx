import { useRef, useState, type FormEvent } from 'react';
import { Button, Input } from '@/components/ui';
import { fileToDownscaledDataUrl } from '@/lib/image';
import { buildHowToPlayPrompt } from '@/lib/gamePrompt';
import { autoFormatTutorial } from '@/lib/tutorialFormat';
import type { GameInput } from '@/hooks/useGames';
import { ScorerFields } from '@/components/scorer/ScorerFields';
import { isFlip7Game } from '@/lib/scorer';
import { draftOf, scorerFromDraft, starterDraft, type ScorerDraft } from '@/lib/scorerDraft';
import type { Game } from '@/lib/schemas';
import styles from './GameForm.module.css';

interface GameFormProps {
  initial?: Pick<Game, 'name' | 'description' | 'images' | 'order' | 'calculator' | 'scorer'>;
  /** Open with a calculator already switched on, for "Add calculator". */
  startWithScorer?: boolean;
  /** Show only the calculator settings; the rest of the game is saved as it was. */
  scorerOnly?: boolean;
  onCancel: () => void;
  onSubmit: (input: GameInput) => Promise<void>;
}

const MAX_IMAGES = 5;

export function GameForm({
  initial,
  startWithScorer = false,
  scorerOnly = false,
  onCancel,
  onSubmit,
}: GameFormProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [scorerDraft, setScorerDraft] = useState<ScorerDraft | null>(() =>
    initial?.scorer
      ? draftOf(initial.scorer)
      : startWithScorer
        ? starterDraft(initial?.name ?? '')
        : null,
  );
  const scorerRequired = initial != null && isFlip7Game(initial);
  const [description, setDescription] = useState(initial?.description ?? '');
  const [images, setImages] = useState<string[]>(initial?.images ?? []);
  const [imageUrl, setImageUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [promptCopied, setPromptCopied] = useState(false);
  const [failedSrcs, setFailedSrcs] = useState<Set<string>>(new Set());
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(buildHowToPlayPrompt(name));
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 2000);
    } catch {
      setError('Could not copy the prompt. Check clipboard permissions.');
    }
  }

  /** Prefixes each selected line with `marker` (for headings / list items). */
  function prefixLines(marker: string) {
    const el = textRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const value = description;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const before = value.slice(0, lineStart);
    const selected = value.slice(lineStart, end) || '';
    const updated = selected
      .split('\n')
      .map((l) => marker + l)
      .join('\n');
    const next = before + updated + value.slice(end);
    setDescription(next);
    queueCaret(lineStart + updated.length);
  }

  /** Wraps the current selection with `token` on both sides (for bold). */
  function wrap(token: string) {
    const el = textRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const value = description;
    const selected = value.slice(start, end) || 'text';
    const next = value.slice(0, start) + token + selected + token + value.slice(end);
    setDescription(next);
    queueCaret(start + token.length + selected.length + token.length);
  }

  function insertBlock(text: string) {
    const el = textRef.current;
    const value = description;
    const at = el ? el.selectionStart : value.length;
    const needsLeadingBreak = at > 0 && value[at - 1] !== '\n';
    const block = `${needsLeadingBreak ? '\n' : ''}${text}\n`;
    const next = value.slice(0, at) + block + value.slice(at);
    setDescription(next);
    queueCaret(at + block.length);
  }

  function queueCaret(pos: number) {
    requestAnimationFrame(() => {
      const el = textRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(pos, pos);
    });
  }

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    setProcessing(true);
    try {
      const room = MAX_IMAGES - images.length;
      const picked = Array.from(files).slice(0, Math.max(0, room));
      const urls = await Promise.all(picked.map((f) => fileToDownscaledDataUrl(f)));
      setImages((prev) => [...prev, ...urls].slice(0, MAX_IMAGES));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process that image.');
    } finally {
      setProcessing(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  /**
   * Rewrites the 1-based `[image:N]` tokens after the image list is reordered,
   * so inline placements keep pointing at the same photo. `map` returns the new
   * 0-based index for each old 0-based index.
   */
  function remapTokens(text: string, map: (oldIdx: number) => number | null): string {
    return text.replace(/\[image:(\d+)\]/g, (_m, d: string) => {
      const next = map(Number(d) - 1);
      return next === null ? '' : `[image:${next + 1}]`;
    });
  }

  /** Moves image `i` to the front so it becomes the cover / profile photo. */
  function makeCover(i: number) {
    if (i === 0) return;
    setImages((prev) => {
      const next = [...prev];
      const [picked] = next.splice(i, 1);
      if (picked !== undefined) next.unshift(picked);
      return next;
    });
    setDescription((prev) => remapTokens(prev, (old) => (old === i ? 0 : old < i ? old + 1 : old)));
  }

  function removeImage(i: number) {
    setImages((prev) => prev.filter((_, idx) => idx !== i));
    setDescription((prev) =>
      remapTokens(prev, (old) => (old === i ? null : old < i ? old : old - 1)),
    );
  }

  /**
   * Adds one or more image URLs (whitespace/newline separated) to the gallery,
   * so an AI-written article that lists image links can be pasted in at once.
   */
  function addUrls() {
    const urls = imageUrl
      .split(/\s+/)
      .map((u) => u.trim())
      .filter((u) => /^https?:\/\//i.test(u))
      // The site is served over https, so an http image is blocked as mixed
      // content; upgrade it so hosts that support https still load.
      .map((u) => u.replace(/^http:\/\//i, 'https://'));
    if (urls.length === 0) {
      setError('Paste one or more image URLs starting with http(s).');
      return;
    }
    setError(null);
    setImages((prev) => [...prev, ...urls].slice(0, MAX_IMAGES));
    setImageUrl('');
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Enter a game name.');
      return;
    }
    const scorer = scorerDraft ? scorerFromDraft(scorerDraft) : null;
    if (scorer && 'error' in scorer) {
      setError(`Score calculator: ${scorer.error}`);
      return;
    }
    setBusy(true);
    try {
      await onSubmit({
        name,
        description,
        images,
        order: initial?.order ?? 0,
        scorer: scorer ? scorer.scorer : null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the game.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      {scorerOnly ? null : (
        <>
          <Input
            label="Game name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />

          <div className={styles.field}>
            <div className={styles.fieldHead}>
              <span className={styles.label}>How to play</span>
              <div className={styles.fieldActions}>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setDescription((d) => autoFormatTutorial(d))}
                  disabled={!description.trim()}
                >
                  Auto-format
                </Button>
                <Button variant="secondary" size="sm" onClick={() => void copyPrompt()}>
                  {promptCopied ? 'Copied ✓' : 'Copy AI prompt'}
                </Button>
              </div>
            </div>
            <span className={styles.hint}>
              Tap <strong>Copy AI prompt</strong>, paste it into ChatGPT or any AI, then paste the
              reply back here and tap <strong>Auto-format</strong> to lay out the headings and
              steps.
            </span>
            <div className={styles.toolbar} role="toolbar" aria-label="Formatting">
              <button type="button" className={styles.tool} onClick={() => prefixLines('## ')}>
                Heading
              </button>
              <button type="button" className={styles.tool} onClick={() => prefixLines('### ')}>
                Sub-heading
              </button>
              <button type="button" className={styles.tool} onClick={() => prefixLines('- ')}>
                • Bullet
              </button>
              <button type="button" className={styles.tool} onClick={() => prefixLines('1. ')}>
                1. Step
              </button>
              <button type="button" className={styles.tool} onClick={() => wrap('**')}>
                <strong>B</strong>old
              </button>
              {images.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  className={styles.tool}
                  onClick={() => insertBlock(`[image:${i + 1}]`)}
                >
                  Photo {i + 1}
                </button>
              ))}
            </div>
            <textarea
              ref={textRef}
              className={styles.textarea}
              rows={10}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Select text and tap a button above, or just type. Heading → a section title, Bullet → a list, Photo → drops an uploaded image here."
            />
            <span className={styles.hint}>
              Tip: upload photos below, then use the <strong>Photo</strong> buttons to place them
              between sections.
            </span>
          </div>

          <div className={styles.images}>
            <span className={styles.label}>
              Images ({images.length}/{MAX_IMAGES})
            </span>
            <span className={styles.hint}>
              The first image is the <strong>cover</strong> — it shows on the game card as the
              profile photo. Tap “Make cover” on any other photo to promote it.
            </span>
            {images.length > 0 ? (
              <div className={styles.thumbs}>
                {images.map((src, i) => (
                  <div key={i} className={styles.thumb}>
                    <img
                      src={src}
                      alt={`${name || 'Game'} ${i + 1}`}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedSrcs((p) => new Set(p).add(src))}
                    />
                    {failedSrcs.has(src) ? (
                      <span className={styles.broken}>Can’t load this URL</span>
                    ) : null}
                    {i === 0 ? <span className={styles.cover}>Cover</span> : null}
                    <button
                      type="button"
                      className={styles.remove}
                      aria-label="Remove image"
                      onClick={() => removeImage(i)}
                    >
                      ×
                    </button>
                    {i !== 0 ? (
                      <button
                        type="button"
                        className={styles.makeCover}
                        onClick={() => makeCover(i)}
                      >
                        Make cover
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => void onFiles(e.target.files)}
              disabled={processing || images.length >= MAX_IMAGES}
            />
            <div className={styles.urlRow}>
              <Input
                label="…or add image by URL"
                placeholder="https://…  (paste one or several)"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                disabled={images.length >= MAX_IMAGES}
              />
              <Button
                variant="secondary"
                onClick={addUrls}
                disabled={!imageUrl.trim() || images.length >= MAX_IMAGES}
              >
                Add URL
              </Button>
            </div>
            {processing ? <p className={styles.note}>Processing images…</p> : null}
          </div>
        </>
      )}

      <ScorerFields
        gameName={name}
        draft={scorerDraft}
        onChange={setScorerDraft}
        required={scorerRequired}
      />

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      <div className={styles.actions}>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy || processing}>
          {busy ? 'Saving…' : 'Save game'}
        </Button>
      </div>
    </form>
  );
}
