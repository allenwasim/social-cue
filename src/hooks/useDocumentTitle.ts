import { useEffect } from 'react';

/** Sets the document title for the lifetime of the page component. */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = title;
  }, [title]);
}
