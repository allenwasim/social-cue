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
  showMonthPicker?: boolean;
}

const CHIPS: { id: RangePreset; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'month', label: 'This month' },
  { id: 'previous-month', label: 'Previous month' },
  { id: 'custom', label: 'Custom' },
];

export function DateRangeFilter({
  value,
  onChange,
  className,
  showMonthPicker = false,
}: DateRangeFilterProps) {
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
      <label className={styles.mobilePreset}>
        <span className={styles.fieldLabel}>Period</span>
        <select
          aria-label="Date range"
          value={value.preset}
          onChange={(e) => pickPreset(e.target.value as RangePreset)}
        >
          {!CHIPS.some((chip) => chip.id === value.preset) ? (
            <option value={value.preset}>Current range</option>
          ) : null}
          {CHIPS.map((chip) => (
            <option key={chip.id} value={chip.id}>
              {chip.label}
            </option>
          ))}
        </select>
      </label>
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

      {showMonthPicker ? (
        <label className={styles.field}>
          Month
          <input
            type="month"
            aria-label="Statistics month"
            value={format(value.from, 'yyyy-MM')}
            onChange={(e) => {
              const d = fromInputDate(`${e.target.value}-01`);
              if (d) {
                const month = presetRange('month', d);
                onChange(customRange(month.from, month.to));
              }
            }}
          />
        </label>
      ) : null}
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
