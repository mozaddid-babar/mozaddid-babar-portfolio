import { useEffect } from 'react';
import { requestCitationSync } from '../api';

/**
 * Once the page has fully loaded, asks the server to look for new citations.
 * The server saves what it finds and the next page load shows it, so the
 * counts on screen never change during a visit.
 */
export function useBackgroundCitationSync(dataLoaded: boolean) {
  useEffect(() => {
    if (!dataLoaded) return;
    const sync = () => {
      requestCitationSync().catch(error => console.warn('Citation check failed:', error));
    };
    if (document.readyState === 'complete') {
      sync();
      return;
    }
    window.addEventListener('load', sync, { once: true });
    return () => window.removeEventListener('load', sync);
  }, [dataLoaded]);
}
