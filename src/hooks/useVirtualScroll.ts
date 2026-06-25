import { useState, useEffect, useRef, useMemo } from 'react';
import type { UIEvent } from 'react';

interface UseVirtualScrollOptions {
  rowHeight: number;
  viewportHeight: number; // fallback height if clientHeight is 0
  bufferCount?: number;
}

export function useVirtualScroll<T>(
  items: T[],
  options: UseVirtualScrollOptions
) {
  const { rowHeight, viewportHeight, bufferCount = 10 } = options;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [containerHeight, setContainerHeight] = useState(viewportHeight);

  // Measure container height on mount and resize
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    setContainerHeight(el.clientHeight || viewportHeight);

    const resizeObserver = new ResizeObserver(entries => {
      for (const entry of entries) {
        setContainerHeight(entry.contentRect.height || viewportHeight);
      }
    });

    resizeObserver.observe(el);
    return () => resizeObserver.disconnect();
  }, [viewportHeight]);

  const handleScroll = (e: UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  };

  const { visibleItems, totalHeight, offsetY, startIndex } = useMemo(() => {
    const totalCount = items.length;
    const totalHeight = totalCount * rowHeight;

    const rawStartIndex = Math.floor(scrollTop / rowHeight);
    const startIndex = Math.max(0, rawStartIndex - bufferCount);

    const visibleCount = Math.ceil(containerHeight / rowHeight);
    const endIndex = Math.min(totalCount, rawStartIndex + visibleCount + bufferCount);

    const visibleItems = items.slice(startIndex, endIndex).map((item, index) => ({
      item,
      index: startIndex + index
    }));

    const offsetY = startIndex * rowHeight;

    return {
      visibleItems,
      totalHeight,
      offsetY,
      startIndex
    };
  }, [items, scrollTop, containerHeight, rowHeight, bufferCount]);

  return {
    containerRef,
    visibleItems,
    totalHeight,
    offsetY,
    handleScroll,
    startIndex
  };
}
