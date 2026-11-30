import type { NotificationItemType } from "@shared/types";
import { notificationApiRequest } from "@/apiRequests/notification";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const DELETE_BATCH_SIZE = 8;

export const notificationKeys = {
  all: ["notifications"] as const,
};

export function useNotifications(enabled = true) {
  return useQuery({
    queryKey: notificationKeys.all,
    queryFn: () =>
      notificationApiRequest
        .getAll()
        .then((response) => (response.success ? response.data : [])),
    staleTime: 30_000,
    enabled,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => notificationApiRequest.markRead(id),
    onMutate: async (id: number) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });
      const previous = queryClient.getQueryData<NotificationItemType[]>(
        notificationKeys.all,
      );
      queryClient.setQueryData<NotificationItemType[]>(
        notificationKeys.all,
        (current) =>
          current?.map((item) =>
            item.id === id ? { ...item, isRead: true } : item,
          ),
      );
      return { previous };
    },
    onError: (_error, _id, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(notificationKeys.all, context.previous);
      }
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => notificationApiRequest.markAllRead(),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}

export function useDeleteNotification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => notificationApiRequest.delete(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}

export function useDeleteNotifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (ids: number[]) => {
      let deletedCount = 0;
      let failedCount = 0;

      for (let i = 0; i < ids.length; i += DELETE_BATCH_SIZE) {
        const chunk = ids.slice(i, i + DELETE_BATCH_SIZE);
        const results = await Promise.allSettled(
          chunk.map((id) => notificationApiRequest.delete(id)),
        );
        for (const result of results) {
          if (result.status === "fulfilled" && result.value.success) {
            deletedCount += 1;
          } else {
            failedCount += 1;
          }
        }
      }

      if (deletedCount === 0 && failedCount > 0) {
        throw new Error("Failed to delete selected notifications");
      }

      return { deletedCount, failedCount };
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}
