import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { forumApiRequest } from "@/apiRequests/forum";
import { useApiDataExtractor } from "@/hooks/use-api-data-extractor";
import type {
  ForumCommentListResponseType,
  ForumCommentType,
  ForumPostFilterType,
  ForumLikeDetailResponseType,
} from "@shared/types";

export const forumKeys = {
  // Key gốc cho toàn bộ forum module - dùng để invalidate tất cả
  all: ["forum"] as const,

  // Key cho danh sách posts (có filter)
  posts: (filter?: ForumPostFilterType) => ["forum", "posts", filter] as const,

  // Key cho chi tiết 1 post
  post: (postId: number) => ["forum", "post", postId] as const,

  // Key cho danh sách comments của 1 post
  comments: (postId: number) => ["forum", "comments", postId] as const,

  // Key cho likes của 1 post
  likes: (postId: number) => ["forum", "likes", postId] as const,

  // Key cho danh sách categories
  categories: () => ["forum", "categories"] as const,

  // Key cho chi tiết 1 category
  category: (categoryId: number) => ["forum", "category", categoryId] as const,

  // Key cho top posts
  topPosts: (limit: number, categoryId?: number) =>
    ["forum", "topPosts", limit, categoryId] as const,
};

// Lấy danh sách posts theo filter.
// staleTime: 2 phút - dữ liệu posts list fresh trong 2 phút
export function useForumPosts(filter: ForumPostFilterType) {
  const extractData = useApiDataExtractor("forum");

  return useQuery({
    queryKey: forumKeys.posts(filter),
    queryFn: () => forumApiRequest.getPosts(filter).then(extractData),
    staleTime: 2 * 60 * 1000, // 2 phút
  });
}

/**
 * Lấy chi tiết 1 post.
 * staleTime: 1 phút
 */
export function useForumPost(postId: number) {
  const extractData = useApiDataExtractor("forum");

  return useQuery({
    queryKey: forumKeys.post(postId),
    queryFn: () => forumApiRequest.getPostDetail(postId).then(extractData),
    enabled: postId > 0,
    staleTime: 1 * 60 * 1000, // 1 phút
  });
}

/**
 * Lấy danh sách comments của 1 post.
 * staleTime: 45 giây
 */
export function useForumComments(
  postId: number,
  page: number = 1,
  limit: number = 5,
  enabled: boolean = true,
) {
  const extractData = useApiDataExtractor("forum");

  return useQuery({
    queryKey: forumKeys.comments(postId),
    queryFn: () =>
      forumApiRequest.getComments(postId, page, limit).then(extractData),
    enabled: postId > 0 && enabled,
    staleTime: 45 * 1000, // 45 giây
  });
}

/**
 * Lấy danh sách likes của 1 post.
 */
export function useForumPostLikes(postId: number, enabled = true) {
  const extractData = useApiDataExtractor("forum");

  return useQuery({
    queryKey: forumKeys.likes(postId),
    queryFn: () => forumApiRequest.getPostLikes(postId).then(extractData),
    enabled: postId > 0 && enabled,
    staleTime: 1 * 60 * 1000,
  });
}

/**
 * Lấy danh sách categories.
 * staleTime: 30 phút - categories ít thay đổi
 */
export function useForumCategories() {
  const extractData = useApiDataExtractor("forum");

  return useQuery({
    queryKey: forumKeys.categories(),
    queryFn: () => forumApiRequest.getCategories().then(extractData),
    staleTime: 30 * 60 * 1000, // 30 phút
  });
}

/**
 * Lấy chi tiết 1 category.
 */
export function useForumCategoryDetail(categoryId: number) {
  const extractData = useApiDataExtractor("forum");

  return useQuery({
    queryKey: forumKeys.category(categoryId),
    queryFn: () =>
      forumApiRequest.getCategoryById(categoryId).then(extractData),
    enabled: categoryId > 0,
  });
}

/**
 * Lấy danh sách top posts (tương tác nhiều).
 * Truyền categoryId để giới hạn trong 1 category.
 */
export function useForumTopPosts(limit: number = 3, categoryId?: number) {
  const extractData = useApiDataExtractor("forum");

  return useQuery({
    queryKey: forumKeys.topPosts(limit, categoryId),
    queryFn: () =>
      forumApiRequest.getTopPosts(limit, categoryId).then(extractData),
    staleTime: 5 * 60 * 1000, // 5 phút
  });
}

/**
 * Tạo post mới.
 * Sau khi tạo thành công → invalidate posts list để refetch.
 */
export function useCreatePost() {
  const extractData = useApiDataExtractor("forum");
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      categoryId,
      title,
      content,
    }: {
      categoryId: number;
      title: string;
      content: string;
    }) =>
      forumApiRequest
        .createPost({ categoryId, title, content })
        .then(extractData),

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["forum", "posts"] });
      queryClient.invalidateQueries({ queryKey: ["forum", "top-posts"] });
      queryClient.invalidateQueries({ queryKey: ["forum", "categories"] });
    },
  });
}

/**
 * Cập nhật post.
 * Sau khi update → invalidate post detail + posts list.
 */
export function useUpdatePost() {
  const extractData = useApiDataExtractor("forum");
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      postId,
      title,
      content,
    }: {
      postId: number;
      title: string;
      content: string;
    }) =>
      forumApiRequest.updatePost(postId, { title, content }).then(extractData),

    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: forumKeys.post(variables.postId),
      });
      queryClient.invalidateQueries({ queryKey: ["forum", "posts"] });
      queryClient.invalidateQueries({ queryKey: ["forum", "top-posts"] });
    },
  });
}

/**
 * Xóa post.
 * Sau khi xóa → invalidate posts list.
 */
export function useDeletePost() {
  const extractData = useApiDataExtractor("forum");
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (postId: number) =>
      forumApiRequest.deletePost(postId).then(extractData),

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["forum", "posts"] });
      queryClient.invalidateQueries({ queryKey: ["forum", "top-posts"] });
      queryClient.invalidateQueries({ queryKey: ["forum", "categories"] });
    },
  });
}

export type CreateCommentAuthor = {
  id: number;
  displayName?: string | null;
  avatarUrl?: string | null;
};

/**
 * Tạo comment mới bằng Optimistic Update:
 * - Chèn ngay comment tạm vào đầu danh sách để hiển thị tức thì.
 * - Khi server phản hồi: thay bằng dữ liệu thật (hoặc gỡ bỏ nếu bị REJECTED / PENDING ẩn).
 * - Nếu lỗi mạng/DB: hoàn tác về danh sách ban đầu.
 */
export function useCreateComment() {
  const extractData = useApiDataExtractor("forum");
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      postId,
      content,
    }: {
      postId: number;
      content: string;
      author?: CreateCommentAuthor;
    }) => forumApiRequest.createComment(postId, content).then(extractData),

    onMutate: async ({ postId, content, author }) => {
      const previousData =
        queryClient.getQueryData<ForumCommentListResponseType>(
          forumKeys.comments(postId),
        );

      const tempId = -Date.now();
      if (author) {
        const now = new Date();
        const optimisticComment: ForumCommentType = {
          id: tempId,
          postId,
          content,
          user: {
            id: author.id,
            profile: {
              displayName: author.displayName ?? null,
              avatarUrl: author.avatarUrl ?? null,
            },
          },
          moderationStatus: "APPROVED",
          moderationScore: null,
          moderationCategories: null,
          moderationMessage: null,
          moderationLanguage: null,
          createdAt: now,
          updatedAt: now,
          likeCount: 0,
          likedByMe: false,
        };

        queryClient.setQueryData<ForumCommentListResponseType>(
          forumKeys.comments(postId),
          (old) => {
            if (!old) {
              return {
                comments: [optimisticComment],
                pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
              };
            }
            return {
              ...old,
              comments: [optimisticComment, ...old.comments],
              pagination: {
                ...old.pagination,
                total: old.pagination.total + 1,
              },
            };
          },
        );
      }

      await queryClient.cancelQueries({
        queryKey: forumKeys.comments(postId),
      });

      return { previousData, tempId };
    },

    onSuccess: (created, variables, context) => {
      if (created?.moderationStatus === "REJECTED" || created?.moderationStatus === "PENDING") {
        if (context?.previousData !== undefined) {
          queryClient.setQueryData(
            forumKeys.comments(variables.postId),
            context.previousData,
          );
        }
      } else if (created && context?.tempId) {
        queryClient.setQueryData<ForumCommentListResponseType>(
          forumKeys.comments(variables.postId),
          (old) => {
            if (!old) return old;
            return {
              ...old,
              comments: old.comments.map((item) =>
                item.id === context.tempId ? created : item,
              ),
            };
          },
        );
      }
    },

    onError: (_err, variables, context) => {
      if (context && "previousData" in context) {
        queryClient.setQueryData(
          forumKeys.comments(variables.postId),
          context.previousData,
        );
      }
    },

    onSettled: (_data, _error, variables) => {
      queryClient.invalidateQueries({
        queryKey: forumKeys.comments(variables.postId),
      });
      queryClient.invalidateQueries({
        queryKey: forumKeys.post(variables.postId),
      });
    },
  });
}

/**
 * Cập nhật comment.
 * Sau khi update → invalidate comments list.
 */
export function useUpdateComment() {
  const extractData = useApiDataExtractor("forum");
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      postId,
      commentId,
      content,
    }: {
      postId: number;
      commentId: number;
      content: string;
    }) =>
      forumApiRequest.editComment(postId, commentId, content).then(extractData),

    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: forumKeys.comments(variables.postId),
      });
      queryClient.invalidateQueries({
        queryKey: forumKeys.post(variables.postId),
      });
    },
  });
}

/**
 * Xóa comment bằng Optimistic Update: ẩn ngay khỏi giao diện và hoàn tác nếu API lỗi.
 */
export function useDeleteComment() {
  const extractData = useApiDataExtractor("forum");
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      postId,
      commentId,
    }: {
      postId: number;
      commentId: number;
    }) => forumApiRequest.deleteComment(postId, commentId).then(extractData),

    onMutate: async ({ postId, commentId }) => {
      const previousData =
        queryClient.getQueryData<ForumCommentListResponseType>(
          forumKeys.comments(postId),
        );

      queryClient.setQueryData<ForumCommentListResponseType>(
        forumKeys.comments(postId),
        (old) => {
          if (!old) return old;
          const existed = old.comments.some((c) => c.id === commentId);
          return {
            ...old,
            comments: old.comments.filter((c) => c.id !== commentId),
            pagination: {
              ...old.pagination,
              total: existed
                ? Math.max(0, old.pagination.total - 1)
                : old.pagination.total,
            },
          };
        },
      );

      await queryClient.cancelQueries({
        queryKey: forumKeys.comments(postId),
      });

      return { previousData };
    },

    onError: (_err, variables, context) => {
      if (context && "previousData" in context) {
        queryClient.setQueryData(
          forumKeys.comments(variables.postId),
          context.previousData,
        );
      }
    },

    onSettled: (_data, _error, variables) => {
      queryClient.invalidateQueries({
        queryKey: forumKeys.comments(variables.postId),
      });
      queryClient.invalidateQueries({
        queryKey: forumKeys.post(variables.postId),
      });
    },
  });
}

function togglePostLikeInList(
  old: ForumLikeDetailResponseType | undefined,
  postId: number,
  currentUserId: number,
  forceLiked?: boolean,
): ForumLikeDetailResponseType {
  const list = old ?? [];
  const hasLiked = list.some((like) => like.userId === currentUserId);
  const nextLiked = forceLiked ?? !hasLiked;

  if (!nextLiked) {
    return list.filter((like) => like.userId !== currentUserId);
  }
  if (hasLiked) {
    return list;
  }

  return [
    ...list,
    {
      id: -1,
      userId: currentUserId,
      postId,
      commentId: null,
      reactionType: "LIKE",
      createdAt: new Date(),
      user: {
        id: currentUserId,
        profile: null,
      },
    },
  ];
}

/**
 * Xử lý Like/Unlike bài viết tức thì (Optimistic UI kiểu Facebook):
 * - Cập nhật cache đồng bộ ngay tại thời điểm click (không chờ cancelQueries/API).
 * - Hỗ trợ bấm nhanh liên tục bằng cách gộp lượt bấm thừa nối tiếp an toàn.
 * - Nếu API lỗi, hoàn tác về trạng thái đã xác nhận và gọi callback onError.
 */
export function useTogglePostLike(
  postId: number,
  currentUserId: number | null,
  options?: { onError?: (error: unknown) => void },
) {
  const extractData = useApiDataExtractor("forum");
  const queryClient = useQueryClient();
  const [isPending, setIsPending] = useState(false);

  const inFlightRef = useRef(false);
  const pendingExtraToggleRef = useRef(false);
  const confirmedLikesRef = useRef<ForumLikeDetailResponseType | undefined>(
    undefined,
  );
  const mountedRef = useRef(true);
  const onErrorRef = useRef(options?.onError);

  useEffect(() => {
    onErrorRef.current = options?.onError;
  }, [options?.onError]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const syncWithServer = useCallback(async () => {
    try {
      while (true) {
        const result = await forumApiRequest
          .toggleLikePost(postId)
          .then(extractData);

        if (currentUserId) {
          confirmedLikesRef.current = togglePostLikeInList(
            confirmedLikesRef.current,
            postId,
            currentUserId,
            result.liked,
          );
        }

        if (!pendingExtraToggleRef.current || !mountedRef.current) {
          break;
        }
        pendingExtraToggleRef.current = false;
      }

      if (mountedRef.current) {
        void queryClient.invalidateQueries({
          queryKey: forumKeys.likes(postId),
        });
        void queryClient.invalidateQueries({
          queryKey: forumKeys.post(postId),
        });
        void queryClient.invalidateQueries({ queryKey: ["forum", "posts"] });
      }
    } catch (error) {
      pendingExtraToggleRef.current = false;
      queryClient.setQueryData(
        forumKeys.likes(postId),
        confirmedLikesRef.current,
      );
      if (mountedRef.current) {
        onErrorRef.current?.(error);
      }
    } finally {
      inFlightRef.current = false;
      if (mountedRef.current) {
        setIsPending(false);
      }
    }
  }, [currentUserId, extractData, postId, queryClient]);

  const triggerMutate = useCallback(() => {
    if (!currentUserId) return;

    const wasInFlight = inFlightRef.current;

    if (!wasInFlight) {
      confirmedLikesRef.current =
        queryClient.getQueryData<ForumLikeDetailResponseType>(
          forumKeys.likes(postId),
        );
      inFlightRef.current = true;
      pendingExtraToggleRef.current = false;
      setIsPending(true);
    } else {
      pendingExtraToggleRef.current = !pendingExtraToggleRef.current;
    }

    // Cập nhật UI ngay lập tức trước khi huỷ query nền hoặc gọi DB
    queryClient.setQueryData<ForumLikeDetailResponseType>(
      forumKeys.likes(postId),
      (old) => togglePostLikeInList(old, postId, currentUserId),
    );
    void queryClient.cancelQueries({
      queryKey: forumKeys.likes(postId),
    });

    if (!wasInFlight) {
      void syncWithServer();
    }
  }, [currentUserId, postId, queryClient, syncWithServer]);

  return { mutate: triggerMutate, isPending };
}
function toggleCommentLikeInCache(
  old: ForumCommentListResponseType | undefined,
  commentId: number,
  forceLiked?: boolean,
): ForumCommentListResponseType | undefined {
  if (!old) return old;
  return {
    ...old,
    comments: old.comments.map((comment) => {
      if (comment.id !== commentId) return comment;
      const nextLiked = forceLiked ?? !comment.likedByMe;
      if (nextLiked === comment.likedByMe) return comment;
      return {
        ...comment,
        likedByMe: nextLiked,
        likeCount: nextLiked
          ? comment.likeCount + 1
          : Math.max(0, comment.likeCount - 1),
      };
    }),
  };
}

/**
 * Xử lý Like/Unlike bình luận tức thì (Optimistic UI kiểu Facebook):
 * - Cập nhật cache đồng bộ ngay lập tức trước khi huỷ query nền hoặc gọi API.
 * - Hỗ trợ bấm nhanh liên tục trên cùng một bình luận bằng cơ chế gộp lượt bấm thừa.
 * - Nếu API lỗi, hoàn tác trạng thái bình luận đã xác nhận và gọi callback onError.
 */
export function useToggleCommentLike(
  postId: number,
  options?: { onError?: (error: unknown) => void },
) {
  const extractData = useApiDataExtractor("forum");
  const queryClient = useQueryClient();

  const inFlightIdsRef = useRef<Set<number>>(new Set());
  const pendingExtraToggleIdsRef = useRef<Set<number>>(new Set());
  const confirmedStateMapRef = useRef<
    Map<number, { likedByMe: boolean; likeCount: number }>
  >(new Map());
  const mountedRef = useRef(true);
  const onErrorRef = useRef(options?.onError);

  useEffect(() => {
    onErrorRef.current = options?.onError;
  }, [options?.onError]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const syncCommentWithServer = useCallback(
    async (commentId: number) => {
      try {
        while (true) {
          const result = await forumApiRequest
            .toggleLikeComment(postId, commentId)
            .then(extractData);

          const prev = confirmedStateMapRef.current.get(commentId);
          if (prev && prev.likedByMe !== result.liked) {
            confirmedStateMapRef.current.set(commentId, {
              likedByMe: result.liked,
              likeCount: result.liked
                ? prev.likeCount + 1
                : Math.max(0, prev.likeCount - 1),
            });
          }

          if (
            !pendingExtraToggleIdsRef.current.has(commentId) ||
            !mountedRef.current
          ) {
            break;
          }
          pendingExtraToggleIdsRef.current.delete(commentId);
        }

        if (mountedRef.current) {
          void queryClient.invalidateQueries({
            queryKey: forumKeys.comments(postId),
          });
        }
      } catch (error) {
        pendingExtraToggleIdsRef.current.delete(commentId);
        const confirmed = confirmedStateMapRef.current.get(commentId);
        if (confirmed) {
          queryClient.setQueryData<ForumCommentListResponseType>(
            forumKeys.comments(postId),
            (old) => {
              if (!old) return old;
              return {
                ...old,
                comments: old.comments.map((c) =>
                  c.id === commentId ? { ...c, ...confirmed } : c,
                ),
              };
            },
          );
        }
        if (mountedRef.current) {
          onErrorRef.current?.(error);
        }
      } finally {
        inFlightIdsRef.current.delete(commentId);
        confirmedStateMapRef.current.delete(commentId);
      }
    },
    [extractData, postId, queryClient],
  );

  const mutate = useCallback(
    (commentId: number) => {
      if (commentId <= 0) return;

      const wasInFlight = inFlightIdsRef.current.has(commentId);
      if (!wasInFlight) {
        const cached = queryClient.getQueryData<ForumCommentListResponseType>(
          forumKeys.comments(postId),
        );
        const target = cached?.comments.find((c) => c.id === commentId);
        if (target) {
          confirmedStateMapRef.current.set(commentId, {
            likedByMe: target.likedByMe,
            likeCount: target.likeCount,
          });
        }
        inFlightIdsRef.current.add(commentId);
        pendingExtraToggleIdsRef.current.delete(commentId);
      } else if (pendingExtraToggleIdsRef.current.has(commentId)) {
        pendingExtraToggleIdsRef.current.delete(commentId);
      } else {
        pendingExtraToggleIdsRef.current.add(commentId);
      }

      queryClient.setQueryData<ForumCommentListResponseType>(
        forumKeys.comments(postId),
        (old) => toggleCommentLikeInCache(old, commentId),
      );
      void queryClient.cancelQueries({
        queryKey: forumKeys.comments(postId),
      });

      if (!wasInFlight) {
        void syncCommentWithServer(commentId);
      }
    },
    [postId, queryClient, syncCommentWithServer],
  );

  return { mutate };
}
