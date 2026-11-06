import { useAuthContext } from '@/auth/useAuthContext';
export function useReadOnly() {
  const auth = useAuthContext();
  return auth.status.state === 'authed' && auth.status.user.role === 'shareholder';
}
