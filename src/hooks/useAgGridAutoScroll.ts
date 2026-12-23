import { AgGridReact } from "ag-grid-react";
import { useCallback, useEffect, useRef, type RefObject } from "react";

interface UseAgGridAutoScrollProps {
  containerRef: RefObject<HTMLElement | null>;
  speed?: number; // px/giây
  pauseBetweenCycles?: number; // ms
}

export const useAgGridAutoScroll = ({
  containerRef,
  speed = 60,
  pauseBetweenCycles = 1000,
}: UseAgGridAutoScrollProps) => {
  const gridRef = useRef<AgGridReact>(null);
  const rafRef = useRef<number | null>(null);
  const optionsRef = useRef({ speed, pauseBetweenCycles });

  useEffect(() => {
    optionsRef.current = { speed, pauseBetweenCycles };
  }, [speed, pauseBetweenCycles]);

  const stopAutoScroll = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  }, []);

  const resumeAutoScroll = useCallback(() => {
    if (rafRef.current !== null) return; // đang chạy rồi

    let viewport: HTMLElement | null = null;
    let position = 0; // giữ số lẻ, không phụ thuộc scrollTop bị làm tròn
    let lastTime = performance.now();
    let waitUntil = 0;
    let atBottom = false;

    const frame = (now: number) => {
      rafRef.current = requestAnimationFrame(frame);

      // chặn bước nhảy lớn khi quay lại tab
      const delta = Math.min(Math.max(now - lastTime, 0), 50);
      lastTime = now;
      if (now < waitUntil) return;

      if (!viewport?.isConnected) {
        viewport =
          containerRef.current?.querySelector<HTMLElement>(
            ".ag-body-viewport",
          ) ?? null;
        if (!viewport) return;
        position = viewport.scrollTop;
      }

      // tính lại mỗi frame vì số dòng có thể đổi (ghim, đổi sàn)
      const maxScroll = viewport.scrollHeight - viewport.clientHeight;
      if (maxScroll <= 50) return; // chưa đủ dòng thì chờ

      if (atBottom) {
        atBottom = false;
        position = 0;
        viewport.scrollTop = 0;
        waitUntil = now + optionsRef.current.pauseBetweenCycles;
        return;
      }

      // người dùng tự cuộn thì đi tiếp từ vị trí mới
      if (Math.abs(viewport.scrollTop - position) > 2) {
        position = viewport.scrollTop;
      }

      position = Math.min(
        position + (optionsRef.current.speed * delta) / 1000,
        maxScroll,
      );
      viewport.scrollTop = position;

      if (position >= maxScroll) {
        atBottom = true;
        waitUntil = now + optionsRef.current.pauseBetweenCycles; // dừng ở đáy
      }
    };

    rafRef.current = requestAnimationFrame(frame);
  }, [containerRef]);

  useEffect(() => stopAutoScroll, [stopAutoScroll]);

  return { gridRef, resumeAutoScroll, stopAutoScroll };
};
