import { Link } from 'react-router';
import { FLOOR_PATH } from '@/routes/paths';
import styles from './NotFound.module.css';

export function NotFound() {
  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>404</h1>
      <p>That page does not exist.</p>
      <Link to={FLOOR_PATH}>Back to the floor</Link>
    </div>
  );
}
