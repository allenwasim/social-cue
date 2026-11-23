/**
 * Installing the staff panel as an app. Chrome, Edge and Samsung Internet
 * announce that a page can be installed with a `beforeinstallprompt` event,
 * which can be held and replayed when someone taps Install. iPhones and iPads
 * have no such event, only Share → Add to Home Screen. Only the staff pages
 * link the web app manifest, so the event never fires on the public website.
 */

/** Chrome's install event; not part of the DOM typings. */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let pending: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

/**
 * Starts listening. Call once at startup, before the browser can fire the
 * event. Holding the event back also keeps Chrome's own install banner away,
 * so the staff panel's prompt is the only one.
 */
export function captureInstallPrompt(target: Window = window): void {
  target.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    pending = event as BeforeInstallPromptEvent;
    notify();
  });
  target.addEventListener('appinstalled', () => {
    pending = null;
    notify();
  });
}

export function subscribeInstallPrompt(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The held event, if the browser has said the app can be installed. */
export function pendingInstallPrompt(): BeforeInstallPromptEvent | null {
  return pending;
}

/** Opens the browser's install dialog. Each event can be used only once. */
export async function promptInstall(): Promise<'accepted' | 'dismissed'> {
  const event = pending;
  if (!event) return 'dismissed';
  pending = null;
  notify();
  await event.prompt();
  return (await event.userChoice).outcome;
}

/** True inside the installed app, rather than a browser tab. */
export function isRunningInstalled(): boolean {
  const { standalone } = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia?.('(display-mode: standalone)').matches === true || standalone === true;
}

/** An iPhone, iPod or iPad, including an iPad presenting itself as a Mac. */
export function isAppleMobile(
  userAgent: string = navigator.userAgent,
  touchPoints: number = navigator.maxTouchPoints,
): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && touchPoints > 1);
}
