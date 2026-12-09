import { useLayoutEffect, useRef, useState } from 'react';

/**
 * True when the element's content is taller than the element. Re-measured on resize
 * because the user can resize a card without the content changing.
 */
export function useIsOverflowing<T extends HTMLElement = HTMLDivElement>(content: unknown) {
  const ref = useRef<T>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setIsOverflowing(el.scrollHeight > el.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [content]);
  return [ref, isOverflowing] as const;
}
