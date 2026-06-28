import { format } from 'date-fns';
import {
  customRange,
  fromInputDate,
  inputDateValue,
  presetRange,
  type DateRange,
  type RangePreset,
} from '@/lib/dateRange';
import styles from './DateRangeFilter.module.css';

interface DateRangeFilterProps {
  value: DateRange;
  onChange: (next: DateRange) => void;
  className?: string;
}

const CHIPS: { id: RangePreset; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7 days' },
  { id: '30d', label: '30 days' },
  { id: 'custom', label: 'Custom' },
];

export function DateRangeFilter({ value, onChange, className }: DateRangeFilterProps) {
  function pickPreset(p: RangePreset) {
    if (p === 'custom') {
      onChange(customRange(value.from, value.to));
    } else {
      onChange(presetRange(p));
    }
  }

  function setFrom(s: string) {
    const d = fromInputDate(s);
    if (!d) return;
    onChange(customRange(d, value.to));
  }

  function setTo(s: string) {
    const d = fromInputDate(s);
    if (!d) return;
    onChange(customRange(value.from, d));
  }

  return (
    <div className={`${styles.filter} ${className ?? ''}`}>
      <div className={styles.chips} role="tablist" aria-label="Date range">
        {CHIPS.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={value.preset === c.id}
            className={`${styles.chip} ${value.preset === c.id ? styles.chipActive : ''}`}
            onClick={() => pickPreset(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      {value.preset === 'custom' ? (
        <div className={styles.custom}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>From</span>
            <input
              type="date"
              value={inputDateValue(value.from)}
              onChange={(e) => setFrom(e.target.value)}
              max={inputDateValue(value.to)}
            />
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>To</span>
            <input
              type="date"
              value={inputDateValue(value.to)}
              onChange={(e) => setTo(e.target.value)}
              min={inputDateValue(value.from)}
            />
          </label>
        </div>
      ) : (
        <span className={styles.summary}>
          {format(value.from, 'd MMM')} → {format(value.to, 'd MMM yyyy')}
        </span>
      )}
    </div>
  );
}
