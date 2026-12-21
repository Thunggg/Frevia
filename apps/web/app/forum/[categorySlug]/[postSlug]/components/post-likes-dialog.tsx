"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@repo/ui/components/shadcn/dialog";
import {
  Avatar,
  AvatarImage,
  AvatarFallback,
} from "@repo/ui/components/shadcn/avatar";
import { Loader2, Heart } from "@/components/icons";
import { useForumPostLikes } from "@/hooks/use-forum";

type PostLikesDialogProps = {
  postId: number;
  count: number;
};

export function PostLikesDialog({ postId, count }: PostLikesDialogProps) {
  const t = useTranslations("forum");
  const tCommon = useTranslations("common");
  const [open, setOpen] = useState(false);

  // Chỉ fetch danh sách người like khi dialog mở
  const { data: likes, isLoading } = useForumPostLikes(postId, open);

  const likers =
    likes?.map((like) => ({
      id: like.userId,
      displayName:
        like.user?.profile?.displayName ??
        t("userFallback", { id: like.userId }),
      avatarUrl: like.user?.profile?.avatarUrl ?? null,
    })) ?? [];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          disabled={count === 0}
          className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-xs uppercase tracking-[0.04em] text-[var(--lp-fg-muted)] transition-colors hover:text-[var(--lp-fg)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Heart className="size-3.5" />
          <span className="tabular-nums">{count}</span> {tCommon("likes", { count })}
        </button>
      </DialogTrigger>
      <DialogContent className="rounded-none border border-[#090a0c]/15 bg-[#ffffff] text-[#090a0c] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("likesTitle")}</DialogTitle>
          <DialogDescription className="text-[#4b5563] dark:text-[#c7ccd2]">
            {t("likesDescription")}
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-80 overflow-y-auto pr-2">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="size-5 animate-spin text-[#686c72] dark:text-[#9a9fa5]" />
            </div>
          ) : likers.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#686c72] dark:text-[#9a9fa5]">
              {t("noLikes")}
            </p>
          ) : (
            <ul className="divide-y divide-[#090a0c]/10 dark:divide-white/10">
              {likers.map((liker) => (
                <li
                  key={liker.id}
                  className="flex items-center gap-3 p-2.5 transition-colors hover:bg-[#f4f5f7] dark:hover:bg-[#1a1d21]"
                >
                  <Avatar className="rounded-none border border-[#090a0c]/12 dark:border-white/12">
                    <AvatarImage
                      src={liker.avatarUrl ?? undefined}
                      alt={liker.displayName}
                      className="rounded-none object-cover"
                    />
                    <AvatarFallback className="rounded-none font-mono text-xs">
                      {liker.displayName.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-sm font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                    {liker.displayName}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
