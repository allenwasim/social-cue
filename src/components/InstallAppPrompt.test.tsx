import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15';

/** Fresh modules for each test: the held install event is module state. */
async function setup() {
  vi.resetModules();
  const store = await import('@/lib/installPrompt');
  const { InstallAppPrompt } = await import('./InstallAppPrompt');
  store.captureInstallPrompt(window);
  return { InstallAppPrompt };
}

function announceInstallable() {
  const prompt = vi.fn().mockResolvedValue(undefined);
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt,
    userChoice: Promise.resolve({ outcome: 'accepted', platform: 'web' }),
  });
  act(() => {
    window.dispatchEvent(event);
  });
  return prompt;
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('stays hidden until the browser says the app can be installed', async () => {
  const { InstallAppPrompt } = await setup();
  render(<InstallAppPrompt />);
  expect(screen.queryByRole('complementary')).not.toBeInTheDocument();

  announceInstallable();
  expect(screen.getByRole('heading', { name: 'Install the staff app' })).toBeInTheDocument();
});

test('Install opens the browser’s own install dialog', async () => {
  const { InstallAppPrompt } = await setup();
  render(<InstallAppPrompt />);
  const prompt = announceInstallable();

  await userEvent.click(screen.getByRole('button', { name: 'Install' }));
  expect(prompt).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('button', { name: 'Install' })).not.toBeInTheDocument();
});

test('Not now hides it, and keeps it away on the next visit', async () => {
  const { InstallAppPrompt } = await setup();
  const { unmount } = render(<InstallAppPrompt />);
  announceInstallable();
  await userEvent.click(screen.getByRole('button', { name: 'Not now' }));
  expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  unmount();

  const next = await setup();
  render(<next.InstallAppPrompt />);
  announceInstallable();
  expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
});

test('on an iPhone, shows the Share → Add to Home Screen steps', async () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE);
  const { InstallAppPrompt } = await setup();
  render(<InstallAppPrompt />);
  expect(screen.getByText('Add to Home Screen')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Got it' })).toBeInTheDocument();
});

test('never shows inside the installed app', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(display-mode: standalone)',
    media: query,
  }));
  const { InstallAppPrompt } = await setup();
  render(<InstallAppPrompt />);
  announceInstallable();
  expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
});
