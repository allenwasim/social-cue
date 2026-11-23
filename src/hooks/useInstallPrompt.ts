import { useCallback, useState, useSyncExternalStore } from 'react';
import {
  isAppleMobile,
  isRunningInstalled,
  pendingInstallPrompt,
  promptInstall,
  subscribeInstallPrompt,
} from '@/lib/installPrompt';

/** What can be offered: the browser's own install dialog, or the iPhone steps. */
export type InstallOffer = 'prompt' | 'apple' | null;

const DISMISSED_AT_KEY = 'socialcue.installPrompt.dismissedAt';
/** How long "Not now" keeps the offer away. */
export const INSTALL_QUIET_MS = 14 * 24 * 60 * 60 * 1000;

function dismissedRecently(now: number): boolean {
  try {
    const at = Number(localStorage.getItem(DISMISSED_AT_KEY));
    return at > 0 && now - at < INSTALL_QUIET_MS;
  } catch {
    return false;
  }
}

function rememberDismissal(now: number): void {
  try {
    localStorage.setItem(DISMISSED_AT_KEY, String(now));
  } catch {
    // Storage blocked (private browsing): the offer simply returns next visit.
  }
}

export interface InstallPrompt {
  offer: InstallOffer;
  install: () => Promise<void>;
  dismiss: () => void;
}

/**
 * Whether to offer installing the staff panel as an app, and how. Nothing is
 * offered inside the installed app, or for two weeks after "Not now".
 */
export function useInstallPrompt(): InstallPrompt {
  const pending = useSyncExternalStore(subscribeInstallPrompt, pendingInstallPrompt, () => null);
  const [dismissed, setDismissed] = useState(() => dismissedRecently(Date.now()));
  const [installed] = useState(isRunningInstalled);
  const [apple] = useState(() => isAppleMobile());

  const install = useCallback(async () => {
    await promptInstall();
  }, []);

  const dismiss = useCallback(() => {
    rememberDismissal(Date.now());
    setDismissed(true);
  }, []);

  let offer: InstallOffer = null;
  if (!dismissed && !installed) {
    if (pending) offer = 'prompt';
    else if (apple) offer = 'apple';
  }
  return { offer, install, dismiss };
}
