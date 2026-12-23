import { useEffect, useRef } from "react";

export function useRefetchOnVisible(
  onVisible: () => void,
  minHiddenMs = 15_000,
) {
  const cbRef = useRef(onVisible);

  useEffect(() => {
    cbRef.current = onVisible;
  }, [onVisible]);

  useEffect(() => {
    let hiddenAt: number | null =
      document.visibilityState === "hidden" ? Date.now() : null;

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        return;
      }
      const shouldRefetch =
        hiddenAt !== null && Date.now() - hiddenAt >= minHiddenMs;
      hiddenAt = null;
      if (shouldRefetch) cbRef.current();
    };

    // khôi phục từ bfcache: socket cũ không còn dùng được
    const handlePageShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      hiddenAt = null;
      cbRef.current();
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pageshow", handlePageShow);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [minHiddenMs]);
}
