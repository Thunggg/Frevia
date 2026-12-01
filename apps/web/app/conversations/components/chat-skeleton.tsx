import { Skeleton } from "@repo/ui/components/shadcn/skeleton";

const MESSAGE_SKELETON_ITEMS = [
  { side: "left", bubbleClass: "h-10 w-52 sm:w-64" },
  { side: "right", bubbleClass: "h-10 w-40 sm:w-48" },
  { side: "left", bubbleClass: "h-14 w-60 sm:w-72" },
  { side: "right", bubbleClass: "h-10 w-36 sm:w-44" },
  { side: "left", bubbleClass: "h-10 w-44 sm:w-52" },
  { side: "right", bubbleClass: "h-10 w-48 sm:w-56" },
] as const;

export function ChatMessagesSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-busy="true">
      {MESSAGE_SKELETON_ITEMS.map((item, index) => {
        if (item.side === "left") {
          return (
            <div key={index} className="flex justify-start">
              <div className="flex max-w-[78%] items-end gap-2 sm:max-w-[68%]">
                <Skeleton className="mb-1 size-7 shrink-0 rounded-full" />
                <div className="space-y-1.5">
                  <Skeleton
                    className={`${item.bubbleClass} rounded-[22px] rounded-bl-[4px]`}
                  />
                  <Skeleton className="ml-1 h-2.5 w-10 rounded-full opacity-60" />
                </div>
              </div>
            </div>
          );
        }

        return (
          <div key={index} className="flex justify-end">
            <div className="flex max-w-[78%] flex-col items-end space-y-1.5 sm:max-w-[68%]">
              <Skeleton
                className={`${item.bubbleClass} rounded-[22px] rounded-br-[4px]`}
              />
              <Skeleton className="mr-1 h-2.5 w-10 rounded-full opacity-60" />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ChatViewSkeleton() {
  return (
    <div className="flex h-full flex-col bg-background">
      <div className="flex items-center justify-between border-b border-border bg-background/80 px-4 py-3 backdrop-blur sm:px-6">
        <div className="flex items-center gap-3">
          <Skeleton className="size-8 shrink-0 rounded-full md:hidden" />
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-32 rounded-full" />
            <Skeleton className="h-3 w-20 rounded-full opacity-70" />
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <ChatMessagesSkeleton />
      </div>

      <div className="border-t border-border bg-background/95 p-3 sm:p-4">
        <div className="flex items-center gap-2 rounded-full border border-border/60 bg-[#F3F3F7] px-3 py-1.5 dark:bg-zinc-800/80">
          <Skeleton className="size-8 shrink-0 rounded-full" />
          <Skeleton className="size-8 shrink-0 rounded-full" />
          <Skeleton className="h-4 flex-1 rounded-full" />
          <Skeleton className="size-8 shrink-0 rounded-full" />
        </div>
      </div>
    </div>
  );
}
