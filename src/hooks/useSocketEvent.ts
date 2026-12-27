import { useEffect, useRef } from "react";
import { userSocket } from "./userSocket";

export function useSocketEvent<T = unknown>(
  event: string,
  handler: (data: T) => void,
  options?: { debounceMs?: number },
) {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler; // luôn là handler với params mới nhất
  });

  const debounceMs = options?.debounceMs ?? 0;

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const listener = (data: T) => {
      if (!debounceMs) return handlerRef.current(data);
      clearTimeout(timer);
      timer = setTimeout(() => handlerRef.current(data), debounceMs);
    };
    userSocket.on(event, listener);
    return () => {
      clearTimeout(timer);
      userSocket.off(event, listener);
    };
  }, [event, debounceMs]);
}

// Gọi khi nối lại sau khi mất mạng
export function useSocketReconnect(handler: () => void) {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });
  useEffect(() => {
    const fn = () => handlerRef.current();
    userSocket.io.on("reconnect", fn);
    return () => {
      userSocket.io.off("reconnect", fn);
    };
  }, []);
}
