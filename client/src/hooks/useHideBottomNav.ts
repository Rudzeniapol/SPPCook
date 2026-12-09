import { useEffect } from 'react';

export const NO_BOTTOM_NAV_CLASS = 'no-bottom-nav';

export function useHideBottomNav(hidden = true) {
  useEffect(() => {
    if (!hidden) return;
    document.body.classList.add(NO_BOTTOM_NAV_CLASS);
    return () => document.body.classList.remove(NO_BOTTOM_NAV_CLASS);
  }, [hidden]);
}
