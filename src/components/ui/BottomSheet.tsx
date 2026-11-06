import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';
import clsx from 'clsx';
import styles from './BottomSheet.module.css';

const openSheets: HTMLElement[] = [];
let bodyOverflow = '';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  size?: 'auto' | 'large';
  className?: string;
}

export function BottomSheet({
  open,
  onClose,
  title,
  children,
  size = 'auto',
  className,
}: BottomSheetProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open || !overlayRef.current || !sheetRef.current) return;
    const overlay = overlayRef.current;
    const sheet = sheetRef.current;
    const previousFocus = document.activeElement as HTMLElement | null;
    if (openSheets.length === 0) {
      bodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    openSheets.push(overlay);
    const focusable = () =>
      Array.from(
        sheet.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]',
        ),
      ).filter((element) => !element.closest('[hidden], [inert]'));
    if (!sheet.contains(document.activeElement)) (focusable()[0] ?? sheet).focus();
    const onKey = (event: KeyboardEvent) => {
      if (openSheets.at(-1) !== overlay) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      }
      if (event.key === 'Tab') {
        const elements = focusable();
        const first = elements[0] ?? sheet;
        const last = elements.at(-1) ?? sheet;
        if (
          !sheet.contains(document.activeElement) ||
          (event.shiftKey && document.activeElement === first) ||
          (!event.shiftKey && document.activeElement === last) ||
          elements.length === 0
        ) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }
    };
    const viewport = window.visualViewport;
    const updateViewport = () => {
      const mobile = window.innerWidth < 768 && viewport;
      overlay.style.top = mobile ? `${viewport.offsetTop}px` : '';
      overlay.style.height = mobile ? `${viewport.height}px` : '';
      overlay.style.bottom = mobile ? 'auto' : '';
    };
    updateViewport();
    viewport?.addEventListener('resize', updateViewport);
    viewport?.addEventListener('scroll', updateViewport);
    window.addEventListener('resize', updateViewport);
    window.addEventListener('keydown', onKey);
    return () => {
      viewport?.removeEventListener('resize', updateViewport);
      viewport?.removeEventListener('scroll', updateViewport);
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('keydown', onKey);
      const wasTop = openSheets.at(-1) === overlay;
      openSheets.splice(openSheets.indexOf(overlay), 1);
      if (openSheets.length === 0) document.body.style.overflow = bodyOverflow;
      if (wasTop && previousFocus?.isConnected) previousFocus.focus();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      ref={overlayRef}
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label={typeof title === 'string' ? title : undefined}
    >
      <button
        type="button"
        className={styles.scrim}
        tabIndex={-1}
        aria-label="Dismiss"
        onClick={onClose}
      />
      <div ref={sheetRef} tabIndex={-1} className={clsx(styles.sheet, styles[size], className)}>
        <div className={styles.handle} />
        {title ? (
          <header className={styles.header}>
            <h2 className={styles.title}>{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className={styles.close}>
              ×
            </button>
          </header>
        ) : null}
        <div className={styles.body}>{children}</div>
      </div>
    </div>,
    document.body,
  );
}
