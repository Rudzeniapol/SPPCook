export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function scrollToFraction(element: HTMLElement, fraction: number): void {
  window.scrollTo({
    top: element.getBoundingClientRect().top + window.scrollY - window.innerHeight * fraction,
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
  });
}

export function scrollToId(id: string): void {
  const element = document.getElementById(id);
  if (!element) return;
  element.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
}
