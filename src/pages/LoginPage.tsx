import { useState } from 'react';
import { Navigate } from 'react-router';
import { useAuthContext } from '@/auth/useAuthContext';
import { Button } from '@/components/ui';
import { Logo } from '@/components/brand';
import { InstallAppPrompt } from '@/components/InstallAppPrompt';
import { FLOOR_PATH } from '@/routes/paths';
import styles from './LoginPage.module.css';

export function LoginPage() {
  const auth = useAuthContext();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (auth.status.state === 'authed') {
    return <Navigate to={FLOOR_PATH} replace />;
  }
  // Until the saved session has been checked, show the page without the
  // card: a signed-in visitor (the installed app starts here on socialcue.in)
  // goes straight on to the floor without "Sign in" flashing past.
  if (auth.status.state === 'loading') {
    return <main className={styles.page} aria-busy="true" />;
  }

  async function handleSignIn() {
    setError(null);
    setBusy(true);
    try {
      await auth.signIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <Logo variant="stacked" size={150} className={styles.logo} />
        <h1 className={styles.heading}>Welcome back.</h1>
        <p className={styles.subheading}>Sign in to manage the floor.</p>
        <Button size="lg" fullWidth onClick={handleSignIn} disabled={busy}>
          {busy ? 'Opening Google…' : 'Continue with Google'}
        </Button>
        {auth.status.state === 'unauthorized' ? (
          <p className={styles.error} role="alert">
            {auth.status.reason}
          </p>
        ) : null}
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
      </div>
      <InstallAppPrompt />
    </main>
  );
}
