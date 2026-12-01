import { sessionApiRequest } from "@/apiRequests/session";
import { useApiDataExtractor } from "@/hooks/use-api-data-extractor";
import type { SessionFilterType } from "@shared/types";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

export const sessionKeys = {
  all: ["sessions"] as const,
  lists: () => [...sessionKeys.all, "list"] as const,
  list: (filter: Partial<SessionFilterType>) =>
    [...sessionKeys.lists(), filter] as const,
  detail: (id: number) => [...sessionKeys.all, "detail", id] as const,
};

export function useSessions(filter: Partial<SessionFilterType> = {}, enabled = true) {
  const normalized: Partial<SessionFilterType> = {
    page: filter.page ?? 1,
    limit: filter.limit ?? 10,
    search: filter.search || undefined,
    sortBy: filter.sortBy ?? "createdAt",
    order: filter.order ?? "desc",
  };

  const extractData = useApiDataExtractor("sessions");

  return useQuery({
    queryKey: sessionKeys.list(normalized),
    queryFn: () => sessionApiRequest.getSessions(normalized).then(extractData),
    placeholderData: keepPreviousData,
    staleTime: 2 * 60 * 1000,
    enabled,
  });
}

export function useSession(id: number, enabled = true) {
  const extractData = useApiDataExtractor("sessions");

  return useQuery({
    queryKey: sessionKeys.detail(id),
    queryFn: () => sessionApiRequest.getSession(id).then(extractData),
    enabled: enabled && id > 0,
    staleTime: 2 * 60 * 1000,
  });
}

const REVOKE_BATCH_SIZE = 8;

export function useRevokeSession() {
  const extractData = useApiDataExtractor("sessions");
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) =>
      sessionApiRequest.revokeSession(id).then(extractData),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: sessionKeys.lists() });
      queryClient.removeQueries({ queryKey: sessionKeys.detail(id) });
    },
  });
}

export function useRevokeSessions() {
  const extractData = useApiDataExtractor("sessions");
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ids: number[]) => {
      let revokedCount = 0;
      let failedCount = 0;
      const revokedIds: number[] = [];

      for (let i = 0; i < ids.length; i += REVOKE_BATCH_SIZE) {
        const chunk = ids.slice(i, i + REVOKE_BATCH_SIZE);
        const results = await Promise.allSettled(
          chunk.map((id) =>
            sessionApiRequest.revokeSession(id).then(extractData),
          ),
        );
        results.forEach((result, idx) => {
          const targetId = chunk[idx];
          if (result.status === "fulfilled" && targetId !== undefined) {
            revokedCount += 1;
            revokedIds.push(targetId);
          } else {
            failedCount += 1;
          }
        });
      }

      if (revokedCount === 0 && failedCount > 0) {
        throw new Error("Failed to revoke selected sessions");
      }

      return { revokedCount, failedCount, revokedIds };
    },
    onSettled: (data) => {
      queryClient.invalidateQueries({ queryKey: sessionKeys.lists() });
      if (data?.revokedIds) {
        for (const id of data.revokedIds) {
          queryClient.removeQueries({ queryKey: sessionKeys.detail(id) });
        }
      }
    },
  });
}
