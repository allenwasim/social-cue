import { useInstallPrompt } from '@/hooks/useInstallPrompt';
import { Button } from '@/components/ui';
import styles from './InstallAppPrompt.module.css';

/** The iOS Share glyph, so the instruction matches what is on screen. */
function ShareGlyph() {
  return (
    <svg className={styles.glyph} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M12 3v12M8 7l4-4 4 4M7 11H5v10h14V11h-2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Offers to install the staff panel as an app that opens straight to the
 * floor. Where the browser can install it (Chrome, Edge, Samsung Internet),
 * Install opens the browser's own dialog; on an iPhone or iPad it shows the
 * two taps that add it to the Home Screen. Staff pages only.
 */
export function InstallAppPrompt() {
  const { offer, install, dismiss } = useInstallPrompt();
  if (!offer) return null;

  return (
    <aside className={styles.prompt} aria-labelledby="install-app-title">
      <img className={styles.icon} src="/icon-192.png" alt="" width={52} height={52} />
      <div className={styles.text}>
        <h2 id="install-app-title" className={styles.title}>
          Install the staff app
        </h2>
        {offer === 'prompt' ? (
          <p className={styles.body}>
            Opens straight to the floor, full screen, from your home screen.
          </p>
        ) : (
          <p className={styles.body}>
            In Safari, tap <ShareGlyph />
            <strong>Share</strong> (under <strong>···</strong> on iOS 26), then{' '}
            <strong>Add to Home Screen</strong>. It opens straight to the floor.
          </p>
        )}
        <div className={styles.actions}>
          {offer === 'prompt' ? (
            <>
              <Button size="sm" onClick={() => void install()}>
                Install
              </Button>
              <Button size="sm" variant="ghost" onClick={dismiss}>
                Not now
              </Button>
            </>
          ) : (
            <Button size="sm" variant="secondary" onClick={dismiss}>
              Got it
            </Button>
          )}
        </div>
      </div>
    </aside>
  );
}
