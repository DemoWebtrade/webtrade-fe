import { useSocketEvent, useSocketReconnect } from "@/hooks/useSocketEvent";
import apiClient from "@/services/api/apiClient";
import { useAppDispatch, useAppSelector } from "@/store/hook";
import { selectToken } from "@/store/modules/auth/selector"; // đổi đúng đường dẫn selector của bạn
import { setUnreadCount } from "@/store/modules/client/slice";
import { useCallback, useEffect } from "react";
import { toast } from "sonner";

export interface NotificationItem {
  id: string;
  type: "ORDER_PLACED" | "ORDER_UPDATED" | "ORDER_MATCHED" | "ORDER_CANCELLED";
  title: string;
  body: string;
  data?: { orderId?: string; symbol?: string };
  isRead: boolean;
  createdAt: string;
}

export interface NotificationPage {
  items: NotificationItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  unreadCount: number;
}

// ── API ──────────────────────────────────────────────────────────────────────
export async function fetchNotifications(params: {
  page: number;
  limit?: number;
  unread?: boolean;
}): Promise<NotificationPage> {
  const res = await apiClient.get("/notifications", { params });
  if (res?.data?.code !== 1) throw new Error(res?.data?.message);
  return res.data.data;
}

export async function markNotificationRead(
  id: string,
): Promise<{ unreadCount: number }> {
  const res = await apiClient.patch(`/notifications/${id}/read`);
  if (res?.data?.code !== 1) throw new Error(res?.data?.message);
  return res.data.data;
}

export async function markAllNotificationsRead(): Promise<void> {
  const res = await apiClient.patch("/notifications/read-all");
  if (res?.data?.code !== 1) throw new Error(res?.data?.message);
}

export function useNotificationSync() {
  const dispatch = useAppDispatch();
  const token = useAppSelector(selectToken);

  const refreshCount = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiClient.get("/notifications/unread-count");
      if (res?.data?.code === 1) {
        dispatch(setUnreadCount(res.data.data.unreadCount));
      }
    } catch {
      console.log("no notifications");
    }
  }, [dispatch, token]);

  useEffect(() => {
    if (token) refreshCount();
    else dispatch(setUnreadCount(0));
  }, [token, refreshCount, dispatch]);

  useSocketEvent<{ notification: NotificationItem; unreadCount: number }>(
    "notification",
    ({ notification, unreadCount }) => {
      dispatch(setUnreadCount(unreadCount));
      toast(notification.title, { description: notification.body });
    },
  );

  // Đã đọc ở tab/thiết bị khác
  useSocketEvent<{ count: number }>("notificationUnread", ({ count }) => {
    dispatch(setUnreadCount(count));
  });

  // Mất mạng rồi nối lại có thể đã lỡ tin
  useSocketReconnect(refreshCount);
}
