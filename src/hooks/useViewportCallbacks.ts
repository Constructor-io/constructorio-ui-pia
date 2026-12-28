import { useCallback, useEffect, useRef } from 'react';
import { Callbacks, PiaCallbackContext } from '../types';

export interface UseViewportCallbacksProps {
  callbacks?: Callbacks;
  context: PiaCallbackContext;
  /**
   * Whether `onView` may fire. While false, the container's visibility is still observed, and
   * `onView` fires as soon as this turns true if the container is in view by then.
   */
  ready?: boolean;
}

export interface UseViewportCallbacksReturn {
  containerRef: (node: HTMLDivElement | null) => void;
}

export default function useViewportCallbacks({
  callbacks,
  context,
  ready = true,
}: UseViewportCallbacksProps): UseViewportCallbacksReturn {
  const callbacksRef = useRef(callbacks);
  const contextRef = useRef(context);
  const hasBeenVisibleRef = useRef(false);
  const hasFiredOutOfViewRef = useRef(false);
  const isIntersectingRef = useRef(false);
  const readyRef = useRef(ready);
  const observerRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    callbacksRef.current = callbacks;
  }, [callbacks]);

  useEffect(() => {
    contextRef.current = context;
  }, [context]);

  useEffect(() => {
    readyRef.current = ready;
    if (ready && isIntersectingRef.current && !hasBeenVisibleRef.current) {
      hasBeenVisibleRef.current = true;
      callbacksRef.current?.onView?.(contextRef.current);
    }
  }, [ready]);

  useEffect(() => {
    return () => {
      observerRef.current?.disconnect();
    };
  }, []);

  const containerRef = useCallback((node: HTMLDivElement | null) => {
    if (observerRef.current) {
      observerRef.current.disconnect();
      observerRef.current = null;
    }
    isIntersectingRef.current = false;

    if (!node) return;

    hasBeenVisibleRef.current = false;
    hasFiredOutOfViewRef.current = false;

    const observer = new IntersectionObserver(
      ([entry]) => {
        isIntersectingRef.current = entry.isIntersecting;
        if (entry.isIntersecting && !hasBeenVisibleRef.current) {
          if (!readyRef.current) return;
          hasBeenVisibleRef.current = true;
          callbacksRef.current?.onView?.(contextRef.current);
        } else if (
          !entry.isIntersecting &&
          hasBeenVisibleRef.current &&
          !hasFiredOutOfViewRef.current
        ) {
          hasFiredOutOfViewRef.current = true;
          callbacksRef.current?.onOutOfView?.(contextRef.current);
          observer.disconnect();
        }
      },
      { threshold: 0.5 },
    );

    observer.observe(node);
    observerRef.current = observer;
  }, []);

  return { containerRef };
}
