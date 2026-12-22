import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

const notificationsService = {
  getAll: async (params?: { page?: number; limit?: number }) => {
    const { data } = await clientApi.get(endpoints.notifications.list, { params });
    return data;
  },
  markRead: async (id: string) => {
    const { data } = await clientApi.patch(endpoints.notifications.markRead(id));
    return data;
  },
  // MUST BE ABLE TO MARK AS UNREAD (RBAC foundation phase, section 14) —
  // the old system had no way to do this.
  markUnread: async (id: string) => {
    const { data } = await clientApi.patch(endpoints.notifications.markUnread(id));
    return data;
  },
  markAllRead: async () => {
    const { data } = await clientApi.patch(endpoints.notifications.markAllRead);
    return data;
  },
};

export const useAdminNotifications = (params?: { page?: number; limit?: number }, enabled = true) =>
  useQuery({
    queryKey: ["notifications", params],
    queryFn: () => notificationsService.getAll(params),
    enabled,
    // Simple polling rather than a websocket/push setup — reminders are a
    // background job firing at most a few times a day, not a live chat
    // feed, so this is enough to surface a new one within a minute or two
    // without building new realtime infrastructure for this.
    refetchInterval: 60_000,
  });

export const useMarkNotificationRead = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: notificationsService.markRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
};

// MUST BE ABLE TO MARK AS UNREAD (section 14)
export const useMarkNotificationUnread = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: notificationsService.markUnread,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
};

export const useMarkAllNotificationsRead = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: notificationsService.markAllRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
};
