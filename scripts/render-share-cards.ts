/**
 * Renders the link-preview images (Open Graph cards) designed in
 * src/share-cards to public/share/<card>.jpg: starts Vite on the card page,
 * captures each card at exactly 1200 × 630 in headless Chrome once its fonts
 * and photos have loaded, and saves it as a JPEG.
 *
 *   pnpm share-cards
 *
 * Needs Google Chrome or Chromium; set CHROME_PATH if it is not installed in
 * the usual place for this platform. Commit the images it writes.
 */
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { createServer } from 'vite';

const CARDS = ['website', 'staff'] as const;
const WIDTH = 1200;
const HEIGHT = 630;
const JPEG_QUALITY = 88;

const projectRoot = path.resolve(import.meta.dirname, '..');
const outDir = path.join(projectRoot, 'public', 'share');

/** Resolves once the card is on screen with its fonts and photos in. */
const CARD_READY = `(async () => {
  while (!document.querySelector('#root > *')) await new Promise((r) => setTimeout(r, 50));
  // One frame of layout first, so every font the card uses has been requested.
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  await document.fonts.ready;
  await Promise.all([...document.images].map((image) => image.decode().catch(() => undefined)));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
})()`;

function chromePath(): string {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  if (process.platform === 'darwin') {
    return '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  }
  if (process.platform === 'win32') {
    return 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  }
  return 'google-chrome';
}

/** Chrome writes the DevTools port it picked into the profile once it is up. */
async function devToolsPort(profileDir: string): Promise<number> {
  const file = path.join(profileDir, 'DevToolsActivePort');
  for (let attempt = 0; attempt < 150; attempt++) {
    const port = await readFile(file, 'utf8').then(
      (text) => Number(text.split('\n')[0]),
      () => NaN,
    );
    if (port > 0) return port;
    await sleep(100);
  }
  throw new Error(`Chrome did not start; is it at ${chromePath()}? Set CHROME_PATH otherwise.`);
}

interface CdpReply {
  id: number;
  result?: Record<string, unknown>;
  error?: { message: string };
}

/** The smallest DevTools-protocol client this needs: commands and one event. */
class DevTools {
  private nextId = 1;
  private readonly replies = new Map<number, (reply: CdpReply) => void>();
  private readonly waiters = new Map<string, () => void>();

  private constructor(private readonly socket: WebSocket) {
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(String(event.data)) as Partial<CdpReply> & { method?: string };
      if (typeof message.id === 'number') {
        this.replies.get(message.id)?.(message as CdpReply);
        this.replies.delete(message.id);
      } else if (message.method) {
        this.waiters.get(message.method)?.();
        this.waiters.delete(message.method);
      }
    });
  }

  static async connect(url: string): Promise<DevTools> {
    const socket = new WebSocket(url);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });
    return new DevTools(socket);
  }

  send(method: string, params: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.replies.set(id, (reply) => {
        if (reply.error) reject(new Error(`${method}: ${reply.error.message}`));
        else resolve(reply.result ?? {});
      });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  next(event: string): Promise<void> {
    return new Promise((resolve) => this.waiters.set(event, resolve));
  }

  close(): void {
    this.socket.close();
  }
}

const vite = await createServer({
  root: projectRoot,
  logLevel: 'error',
  server: { port: 0, hmr: false },
});
await vite.listen();
const base = vite.resolvedUrls?.local[0];
const profileDir = await mkdtemp(path.join(os.tmpdir(), 'share-cards-'));
const chrome = spawn(
  chromePath(),
  [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profileDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--hide-scrollbars',
    `--window-size=${WIDTH},${HEIGHT}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);

try {
  if (!base) throw new Error('Vite did not report a local URL');
  const port = await devToolsPort(profileDir);
  const targets = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as {
    type: string;
    webSocketDebuggerUrl: string;
  }[];
  const page = targets.find((target) => target.type === 'page');
  if (!page) throw new Error('Chrome opened no page');

  const devtools = await DevTools.connect(page.webSocketDebuggerUrl);
  await devtools.send('Page.enable');
  await devtools.send('Emulation.setDeviceMetricsOverride', {
    width: WIDTH,
    height: HEIGHT,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await mkdir(outDir, { recursive: true });

  for (const card of CARDS) {
    const loaded = devtools.next('Page.loadEventFired');
    await devtools.send('Page.navigate', {
      url: new URL(`src/share-cards/index.html?card=${card}`, base).href,
    });
    await loaded;
    await devtools.send('Runtime.evaluate', { expression: CARD_READY, awaitPromise: true });
    const shot = await devtools.send('Page.captureScreenshot', {
      format: 'jpeg',
      quality: JPEG_QUALITY,
      clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 1 },
    });
    const file = path.join(outDir, `${card}.jpg`);
    await writeFile(file, Buffer.from(String(shot.data), 'base64'));
    const kilobytes = Math.round((await stat(file)).size / 1024);
    console.log(`${path.relative(projectRoot, file)} (${kilobytes} kB)`);
  }
  devtools.close();
} finally {
  chrome.kill();
  await vite.close();
  await rm(profileDir, { recursive: true, force: true, maxRetries: 5 });
}
