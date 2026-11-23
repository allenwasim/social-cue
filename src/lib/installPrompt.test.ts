import type * as InstallPromptModule from './installPrompt';
import type { BeforeInstallPromptEvent } from './installPrompt';

type Store = typeof InstallPromptModule;

/** A fresh copy of the store (it is module state) listening on a fresh target. */
async function freshStore(): Promise<{ store: Store; target: Window }> {
  vi.resetModules();
  const store = await import('./installPrompt');
  const target = new EventTarget() as Window;
  store.captureInstallPrompt(target);
  return { store, target };
}

function installEvent(outcome: 'accepted' | 'dismissed' = 'accepted') {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  return Object.assign(event, {
    prompt: vi.fn().mockResolvedValue(undefined),
    userChoice: Promise.resolve({ outcome, platform: 'web' }),
  }) as BeforeInstallPromptEvent & { prompt: ReturnType<typeof vi.fn> };
}

test('holds the browser install event and keeps its own banner away', async () => {
  const { store, target } = await freshStore();
  const event = installEvent();
  target.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
  expect(store.pendingInstallPrompt()).toBe(event);
});

test('install replays the held event once and reports the choice', async () => {
  const { store, target } = await freshStore();
  const event = installEvent('accepted');
  target.dispatchEvent(event);
  await expect(store.promptInstall()).resolves.toBe('accepted');
  expect(event.prompt).toHaveBeenCalledTimes(1);
  expect(store.pendingInstallPrompt()).toBeNull();
  await expect(store.promptInstall()).resolves.toBe('dismissed');
});

test('forgets the event once the app is installed, and tells subscribers', async () => {
  const { store, target } = await freshStore();
  const listener = vi.fn();
  store.subscribeInstallPrompt(listener);
  target.dispatchEvent(installEvent());
  target.dispatchEvent(new Event('appinstalled'));
  expect(store.pendingInstallPrompt()).toBeNull();
  expect(listener).toHaveBeenCalledTimes(2);
});

test('recognises iPhones and iPads, including iPads that present as a Mac', async () => {
  const { store } = await freshStore();
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15';
  const ipadAsMac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15';
  const android = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0';
  expect(store.isAppleMobile(iphone, 5)).toBe(true);
  expect(store.isAppleMobile(ipadAsMac, 5)).toBe(true);
  expect(store.isAppleMobile(ipadAsMac, 0)).toBe(false);
  expect(store.isAppleMobile(android, 5)).toBe(false);
});
