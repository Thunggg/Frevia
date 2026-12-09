"use client";

import {
  ReviewPromptSkeleton,
  ReviewWorkspaceSkeleton,
} from "@/components/reviews/review-skeleton";
import { contractApi } from "@/apiRequests/contract";
import { reviewApi } from "@/apiRequests/review";
import { useActionPermission } from "@/hooks/use-action-permission";
import { ApiFail } from "@/lib/http";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@repo/ui/components/shadcn/alert-dialog";
import { Badge } from "@repo/ui/components/shadcn/badge";
import { Button } from "@repo/ui/components/shadcn/button";
import { Input } from "@repo/ui/components/shadcn/input";
import { Label } from "@repo/ui/components/shadcn/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/shadcn/select";
import { Skeleton } from "@repo/ui/components/shadcn/skeleton";
import { Textarea } from "@repo/ui/components/shadcn/textarea";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import type { ContractDetailType, ReviewType } from "@shared/types";
import {
  CalendarDays,
  CheckCircle2,
  Eye,
  Loader2,
  MessageSquareReply,
  Pencil,
  Plus,
  Star,
  Trash2,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";

const initialBreakdown = { quality: "5", communication: "5", deadlines: "5" };
const BREAKDOWN_KEYS: Record<keyof typeof initialBreakdown, string> = {
  quality: "breakdownQuality",
  communication: "breakdownCommunication",
  deadlines: "breakdownDeadlines",
};

/**
 * Lỗi từ ApiFail đi qua proxy BFF đã được dịch sẵn (error.details[].message
 * chứa key i18n), nên GIỮ NGUYÊN. Mọi lỗi khác (TypeError khi mất mạng...) là
 * text tiếng Anh do runtime sinh ra nên trả về fallback đã dịch.
 */
function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiFail) {
    return error.response.error.details?.[0]?.message ?? error.message;
  }
  return fallback;
}

function reviewUserName(
  review: ReviewType,
  key: "reviewer" | "reviewee",
  fallback: string,
) {
  return review[key].profile?.displayName?.trim() || fallback;
}

function responseUserName(review: ReviewType, fallback: string) {
  return review.response?.user.profile?.displayName?.trim() || fallback;
}

function contractUserName(
  contract: ContractDetailType,
  key: "client" | "freelancer",
  fallback: string,
) {
  return contract[key].profile?.displayName?.trim() || fallback;
}

export function ReviewManager({ userId }: { userId: number }) {
  const searchParams = useSearchParams();
  const t = useTranslations("reviewManager");
  const tSettings = useTranslations("clientProfileSettings");
  const tCommon = useTranslations("common");
  const format = useFormatter();

  const { can, isLoading: isPermissionLoading } = useActionPermission();
  const canViewReviews = can("GET", "/api/reviews/contracts/:contractId");
  const canCreateReview = can("POST", "/api/reviews/contracts/:contractId");
  const canViewReviewDetail = can("GET", "/api/reviews/:reviewId");
  const canUpdateReview = can("PATCH", "/api/reviews/:reviewId");
  const canDeleteReview = can("DELETE", "/api/reviews/:reviewId");
  const canRespondReview = can("POST", "/api/reviews/:reviewId/response");
  const canUpdateResponse = can("PATCH", "/api/reviews/responses/:responseId");
  const canDeleteResponse = can("DELETE", "/api/reviews/responses/:responseId");

  // Bọc trong useCallback để effect bên dưới có thể phụ thuộc mà không lặp vô hạn.
  const toMessage = useCallback(
    (error: unknown) => errorMessage(error, tSettings("somethingWentWrong")),
    [tSettings],
  );

  const memberFallback = t("memberFallback");
  const breakdownLabel = (key: string) =>
    key in BREAKDOWN_KEYS
      ? t(BREAKDOWN_KEYS[key as keyof typeof BREAKDOWN_KEYS])
      : key;
  const formatDate = (value: string | Date) =>
    format.dateTime(new Date(value), {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const requestedContractId = Number(searchParams.get("contractId"));
  const [contracts, setContracts] = useState<ContractDetailType[]>([]);
  const [contractsLoading, setContractsLoading] = useState(true);
  const [contractsError, setContractsError] = useState<string | null>(null);
  const [contractId, setContractId] = useState<number | null>(null);
  const [reviews, setReviews] = useState<ReviewType[]>([]);
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  const [breakdown, setBreakdown] = useState(initialBreakdown);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [responseReviewId, setResponseReviewId] = useState<number | null>(null);
  const [responseText, setResponseText] = useState("");
  const [editingResponseId, setEditingResponseId] = useState<number | null>(
    null,
  );
  const [deleteReviewId, setDeleteReviewId] = useState<number | null>(null);
  const [deleteResponseReviewId, setDeleteResponseReviewId] = useState<
    number | null
  >(null);
  const [pending, setPending] = useState<string | null>(null);

  const selectedContract =
    contracts.find((contract) => contract.id === contractId) ?? null;
  const ownReview =
    reviews.find((review) => review.reviewerId === userId) ?? null;
  const counterpart = selectedContract
    ? selectedContract.clientId === userId
      ? contractUserName(selectedContract, "freelancer", memberFallback)
      : contractUserName(selectedContract, "client", memberFallback)
    : null;

  const replaceReview = (review: ReviewType) =>
    setReviews((current) =>
      current.map((item) => (item.id === review.id ? review : item)),
    );

  const resetReviewForm = () => {
    setEditingId(null);
    setRating("5");
    setComment("");
    setBreakdown(initialBreakdown);
  };

  useEffect(() => {
    let cancelled = false;

    async function loadCompletedContracts() {
      setContractsLoading(true);
      setContractsError(null);
      try {
        const response = await contractApi.listCompleted();
        if (cancelled) return;
        setContracts(response.data.data);

        const requestedContract = Number.isInteger(requestedContractId)
          ? response.data.data.find(
              (contract) => contract.id === requestedContractId,
            )
          : null;
        if (requestedContract) {
          setContractId(requestedContract.id);
          if (canViewReviews) {
            setPending("load");
            try {
              const reviewResponse = await reviewApi.list(requestedContract.id);
              if (cancelled) return;
              setReviews(reviewResponse.data);
            } catch (error) {
              if (!cancelled) setReviewsError(toMessage(error));
            }
          }
        }
      } catch (error) {
        if (!cancelled) setContractsError(toMessage(error));
      } finally {
        if (!cancelled) {
          setContractsLoading(false);
          setPending(null);
        }
      }
    }

    void loadCompletedContracts();
    return () => {
      cancelled = true;
    };
  }, [requestedContractId, toMessage, canViewReviews]);

  const loadReviews = async (nextContractId: number) => {
    setContractId(nextContractId);
    setReviews([]);
    setReviewsError(null);
    resetReviewForm();
    setExpandedId(null);
    setResponseReviewId(null);
    if (!canViewReviews) return;
    setPending("load");
    try {
      const response = await reviewApi.list(nextContractId);
      setReviews(response.data);
    } catch (error) {
      const message = toMessage(error);
      setReviewsError(message);
      toastError({ message });
    } finally {
      setPending(null);
    }
  };

  const submitReview = async (event: FormEvent) => {
    event.preventDefault();
    if (!contractId) return;
    if (editingId ? !canUpdateReview : !canCreateReview) return;

    const body = {
      overallRating: Number(rating),
      breakdown: {
        quality: Number(breakdown.quality),
        communication: Number(breakdown.communication),
        deadlines: Number(breakdown.deadlines),
      },
      comment: comment.trim() || null,
    };
    setPending(editingId ? `review-${editingId}` : "create");
    try {
      if (editingId) {
        const response = await reviewApi.update(editingId, body);
        replaceReview(response.data);
        toastSuccess({ message: t("reviewUpdated") });
      } else {
        const response = await reviewApi.create(contractId, body);
        setReviews((current) => [response.data, ...current]);
        toastSuccess({
          message: t("reviewSubmitted"),
        });
      }
      resetReviewForm();
    } catch (error) {
      toastError({ message: toMessage(error) });
    } finally {
      setPending(null);
    }
  };

  const startEdit = (review: ReviewType) => {
    setEditingId(review.id);
    setRating(String(review.overallRating));
    setComment(review.comment ?? "");
    setBreakdown({
      quality: String(review.breakdown?.quality ?? review.overallRating),
      communication: String(
        review.breakdown?.communication ?? review.overallRating,
      ),
      deadlines: String(review.breakdown?.deadlines ?? review.overallRating),
    });
    document
      .getElementById("review-editor")
      ?.scrollIntoView({ block: "start" });
  };

  const removeReview = async () => {
    if (!deleteReviewId || !canDeleteReview) return;
    setPending(`delete-${deleteReviewId}`);
    try {
      await reviewApi.remove(deleteReviewId);
      setReviews((current) =>
        current.filter((item) => item.id !== deleteReviewId),
      );
      if (editingId === deleteReviewId) resetReviewForm();
      toastSuccess({ message: t("reviewDeleted") });
      setDeleteReviewId(null);
    } catch (error) {
      toastError({ message: toMessage(error) });
    } finally {
      setPending(null);
    }
  };

  const viewDetail = async (reviewId: number) => {
    if (!canViewReviewDetail) return;
    if (expandedId === reviewId) {
      setExpandedId(null);
      return;
    }
    setPending(`detail-${reviewId}`);
    try {
      const response = await reviewApi.detail(reviewId);
      replaceReview(response.data);
      setExpandedId(reviewId);
    } catch (error) {
      toastError({ message: toMessage(error) });
    } finally {
      setPending(null);
    }
  };

  const submitResponse = async (event: FormEvent, review: ReviewType) => {
    event.preventDefault();
    const responseId = review.response?.id;
    if (responseId && !canUpdateResponse) return;
    if (!responseId && !canRespondReview) return;
    setPending(`response-${review.id}`);
    try {
      const response =
        responseId && editingResponseId === responseId
          ? await reviewApi.updateResponse(responseId, { responseText })
          : await reviewApi.respond(review.id, { responseText });
      replaceReview({ ...review, response: response.data });
      setResponseReviewId(null);
      setEditingResponseId(null);
      setResponseText("");
      toastSuccess({
        message: responseId ? t("responseUpdated") : t("responsePosted"),
      });
    } catch (error) {
      toastError({ message: toMessage(error) });
    } finally {
      setPending(null);
    }
  };

  const removeResponse = async (review: ReviewType) => {
    if (!review.response || !canDeleteResponse) return;
    setPending(`response-delete-${review.id}`);
    try {
      await reviewApi.removeResponse(review.response.id);
      replaceReview({ ...review, response: null });
      setDeleteResponseReviewId(null);
      toastSuccess({ message: t("responseDeleted") });
    } catch (error) {
      toastError({ message: toMessage(error) });
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="space-y-8">
      <section className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416] sm:p-6">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-none border border-[#0069d3]/25 bg-[#0069d3]/10 text-[#0069d3] dark:border-[#388efa]/25 dark:bg-[#388efa]/15 dark:text-[#388efa]">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]">
              {t("completedTitle")}
            </h2>
            <p className="mt-1 text-sm leading-6 text-[#686c72] dark:text-[#9a9fa5]">
              {t("completedHint")}
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-2">
          <Label htmlFor="review-contract" className="font-mono text-[11px] uppercase tracking-[0.06em]">
            {t("completedContractLabel")}
          </Label>
          {contractsLoading ? (
            <Skeleton className="h-10 w-full rounded-none" />
          ) : contractsError ? (
            <div className="rounded-none border border-destructive/30 bg-destructive/5 p-4">
              <p className="text-sm font-medium text-destructive">
                {t("couldNotLoadContracts")}
              </p>
              <p className="mt-1 text-sm text-[#686c72] dark:text-[#9a9fa5]">
                {contractsError}
              </p>
            </div>
          ) : contracts.length ? (
            <Select
              value={contractId ? String(contractId) : undefined}
              onValueChange={(value) => void loadReviews(Number(value))}
            >
              <SelectTrigger id="review-contract" className="h-10 rounded-none border-[#090a0c]/15 bg-[#f4f5f7] dark:border-white/12 dark:bg-[#1a1d21]">
                <SelectValue placeholder={t("chooseContractPlaceholder")} />
              </SelectTrigger>
              <SelectContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
                {contracts.map((contract) => (
                  <SelectItem key={contract.id} value={String(contract.id)} className="rounded-none">
                    {t("contractOption", {
                      id: contract.id,
                      title: contract.job.title,
                    })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <div className="rounded-none border border-dashed border-[#090a0c]/15 bg-[#f4f5f7] px-5 py-8 text-center dark:border-white/12 dark:bg-[#1a1d21]">
              <p className="text-sm font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                {t("noCompletedContracts")}
              </p>
              <p className="mt-1 text-sm text-[#686c72] dark:text-[#9a9fa5]">
                {t("noCompletedContractsHint")}
              </p>
            </div>
          )}
        </div>

        {selectedContract ? (
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#090a0c]/12 pt-4 font-mono text-xs text-[#686c72] dark:border-white/10 dark:text-[#9a9fa5]">
            <span className="font-sans font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
              {selectedContract.job.title}
            </span>
            <span>
              {t("reviewing", { name: counterpart ?? memberFallback })}
            </span>
            {selectedContract.completedAt ? (
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <CalendarDays className="size-3.5" aria-hidden="true" />
                {t("completedAt", {
                  date: formatDate(selectedContract.completedAt),
                })}
              </span>
            ) : null}
          </div>
        ) : null}
      </section>

      {contractsLoading ? (
        Number.isInteger(requestedContractId) && requestedContractId > 0 ? (
          <ReviewWorkspaceSkeleton
            label={t("loadingReviewsAria")}
            showEditor={canCreateReview || isPermissionLoading}
          />
        ) : (
          <ReviewPromptSkeleton label={t("loadingReviewsAria")} />
        )
      ) : contractId ? (
        !isPermissionLoading && !canViewReviews ? (
          <div className="rounded-none border border-dashed border-[#090a0c]/15 bg-[#f4f5f7] px-6 py-12 text-center text-[#686c72] dark:border-white/12 dark:bg-[#121416] dark:text-[#9a9fa5]">
            <p className="font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
              {t("noPermissionTitle")}
            </p>
            <p className="mt-1 text-sm">
              {t("noPermissionViewReviews")}
            </p>
          </div>
        ) : pending === "load" || isPermissionLoading ? (
          <ReviewWorkspaceSkeleton
            label={t("loadingReviewsAria")}
            showEditor={canCreateReview || isPermissionLoading}
          />
        ) : reviewsError ? (
          <div className="rounded-none border border-destructive/30 bg-destructive/5 px-6 py-10 text-center">
            <p className="font-medium text-destructive">
              {t("couldNotLoadReviews")}
            </p>
            <p className="mt-1 text-sm text-[#686c72] dark:text-[#9a9fa5]">{reviewsError}</p>
            <Button
              type="button"
              variant="outline"
              className="mt-4 h-9 rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
              onClick={() => void loadReviews(contractId)}
            >
              {tSettings("tryAgain")}
            </Button>
          </div>
        ) : (
          <div
            className={`grid gap-8 ${
              ownReview || canCreateReview || (editingId && canUpdateReview)
                ? "lg:grid-cols-[360px_minmax(0,1fr)]"
                : ""
            }`}
          >
            {ownReview || canCreateReview || (editingId && canUpdateReview) ? (
              <section
                id="review-editor"
                className="h-fit scroll-mt-24 rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416] sm:p-6"
              >
                {ownReview && !editingId ? (
                  <div>
                    <div className="flex items-center gap-2 text-[#0069d3] dark:text-[#388efa]">
                      <CheckCircle2 className="size-5" aria-hidden="true" />
                      <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.08em]">{t("ownReviewTitle")}</h2>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-[#686c72] dark:text-[#9a9fa5]">
                      {t("ownReviewHint")}
                    </p>
                    {canUpdateReview && (
                      <Button
                        type="button"
                        variant="outline"
                        className="mt-4 h-9 rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] hover:border-[#0069d3] hover:text-[#0069d3] dark:border-white/12 dark:hover:border-[#388efa] dark:hover:text-[#388efa]"
                        onClick={() => startEdit(ownReview)}
                      >
                        <Pencil aria-hidden="true" /> {t("editYourReview")}
                      </Button>
                    )}
                  </div>
                ) : (editingId ? canUpdateReview : canCreateReview) ? (
                  <>
                    <h2 className="text-lg font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                      {editingId
                        ? t("editYourReview")
                        : t("reviewCounterpart", {
                            name: counterpart ?? memberFallback,
                          })}
                    </h2>
                    <p className="mt-1 text-sm leading-6 text-[#686c72] dark:text-[#9a9fa5]">
                      {t("feedbackHint")}
                    </p>
                    <form className="mt-5 space-y-5" onSubmit={submitReview}>
                    <fieldset className="space-y-2">
                      <legend className="font-mono text-[11px] font-medium uppercase tracking-[0.06em]">
                        {t("overallRating")}
                      </legend>
                      <div className="flex gap-1" role="radiogroup">
                        {[1, 2, 3, 4, 5].map((value) => {
                          const selected = Number(rating) >= value;
                          return (
                            <button
                              key={value}
                              type="button"
                              role="radio"
                              aria-checked={Number(rating) === value}
                              aria-label={t("starAria", { count: value })}
                              className="cursor-pointer rounded-none p-1.5 text-[#686c72] transition-colors hover:bg-[#0069d3]/10 hover:text-[#0069d3] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#0069d3] active:scale-95 dark:text-[#9a9fa5] dark:hover:text-[#388efa]"
                              onClick={() => setRating(String(value))}
                            >
                              <Star
                                className={`size-6 ${selected ? "fill-[#0069d3] text-[#0069d3] dark:fill-[#388efa] dark:text-[#388efa]" : ""}`}
                                aria-hidden="true"
                              />
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>

                    {Object.entries(breakdown).map(([key, value]) => (
                      <div className="space-y-2" key={key}>
                        <Label htmlFor={`rating-${key}`} className="font-mono text-[11px] uppercase tracking-[0.06em]">
                          {breakdownLabel(key)}
                        </Label>
                        <Input
                          id={`rating-${key}`}
                          type="number"
                          min="1"
                          max="5"
                          step="0.5"
                          required
                          className="h-10 rounded-none border-[#090a0c]/15 bg-[#f4f5f7] font-mono tabular-nums shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
                          value={value}
                          onChange={(event) =>
                            setBreakdown((current) => ({
                              ...current,
                              [key]: event.target.value,
                            }))
                          }
                        />
                      </div>
                    ))}

                    <div className="space-y-2">
                      <Label htmlFor="review-comment" className="font-mono text-[11px] uppercase tracking-[0.06em]">{t("commentLabel")}</Label>
                      <Textarea
                        id="review-comment"
                        maxLength={3000}
                        rows={5}
                        className="rounded-none border-[#090a0c]/15 bg-[#f4f5f7] shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
                        placeholder={t("commentPlaceholder")}
                        value={comment}
                        onChange={(event) => setComment(event.target.value)}
                      />
                      <p className="font-mono text-[11px] tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
                        {t("characters", { count: comment.length })}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        className="h-10 cursor-pointer rounded-none border border-[#090a0c] bg-[#090a0c] px-4 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                        disabled={
                          pending === "create" ||
                          pending === `review-${editingId}`
                        }
                      >
                        {pending === "create" ||
                        pending === `review-${editingId}` ? (
                          <Loader2
                            className="animate-spin"
                            aria-hidden="true"
                          />
                        ) : editingId ? (
                          <Pencil aria-hidden="true" />
                        ) : (
                          <Plus aria-hidden="true" />
                        )}
                        {editingId
                          ? tSettings("saveChanges")
                          : t("submitReview")}
                      </Button>
                      {editingId ? (
                        <Button
                          type="button"
                          variant="ghost"
                          className="h-10 rounded-none font-mono text-[11px] uppercase tracking-[0.06em]"
                          onClick={resetReviewForm}
                        >
                          {tCommon("cancel")}
                        </Button>
                      ) : null}
                    </div>
                  </form>
                </>
              ) : null}
            </section>
          ) : null}

            <section aria-labelledby="contract-review-list-heading">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2
                  id="contract-review-list-heading"
                  className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#090a0c] dark:text-[#f0f2f5]"
                >
                  {t("contractFeedback")}
                </h2>
                <Badge
                  variant="secondary"
                  className="rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] font-mono text-[11px] tabular-nums dark:border-white/10 dark:bg-[#1a1d21]"
                >
                  {t("reviewCount", { count: reviews.length })}
                </Badge>
              </div>

              {reviews.length ? (
                <div className="space-y-4">
                  {reviews.map((review) => (
                    <article
                      key={review.id}
                      className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] p-5 dark:border-white/10 dark:bg-[#121416] sm:p-6"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <p className="font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
                            {t("reviewedBy", {
                              reviewer: reviewUserName(
                                review,
                                "reviewer",
                                memberFallback,
                              ),
                              reviewee: reviewUserName(
                                review,
                                "reviewee",
                                memberFallback,
                              ),
                            })}
                          </p>
                          <p className="mt-1 font-mono text-[11px] tabular-nums text-[#686c72] dark:text-[#9a9fa5]">
                            {formatDate(review.createdAt)}
                            {new Date(review.updatedAt).getTime() !==
                            new Date(review.createdAt).getTime()
                              ? t("editedSuffix")
                              : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 font-mono text-[#0069d3] dark:text-[#388efa]">
                          <Star
                            className="size-4 fill-current"
                            aria-hidden="true"
                          />
                          <span className="font-semibold tabular-nums">
                            {review.overallRating.toFixed(1)}
                          </span>
                          <span className="sr-only">{t("outOf5")}</span>
                        </div>
                      </div>

                      {review.comment ? (
                        <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-[#4b5563] dark:text-[#c7ccd2]">
                          {review.comment}
                        </p>
                      ) : (
                        <p className="mt-4 text-sm italic text-[#686c72] dark:text-[#9a9fa5]">
                          {t("noWrittenComment")}
                        </p>
                      )}

                      {expandedId === review.id ? (
                        <div className="mt-4 rounded-none border border-[#090a0c]/12 bg-[#f4f5f7] p-4 text-sm dark:border-white/10 dark:bg-[#1a1d21]">
                          <dl className="grid gap-3 sm:grid-cols-2">
                            <div>
                              <dt className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                                {t("createdLabel")}
                              </dt>
                              <dd className="mt-1 font-mono text-xs font-medium tabular-nums">
                                {formatDate(review.createdAt)}
                              </dd>
                            </div>
                            <div>
                              <dt className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#686c72] dark:text-[#9a9fa5]">
                                {t("lastUpdated")}
                              </dt>
                              <dd className="mt-1 font-mono text-xs font-medium tabular-nums">
                                {formatDate(review.updatedAt)}
                              </dd>
                            </div>
                          </dl>
                          <div className="mt-4 grid gap-2 sm:grid-cols-3">
                            {Object.entries(review.breakdown ?? {}).map(
                              ([key, value]) => (
                                <div
                                  key={key}
                                  className="rounded-none border border-[#090a0c]/12 bg-[#ffffff] px-3 py-2 dark:border-white/10 dark:bg-[#121416]"
                                >
                                  <p className="font-mono text-[10px] uppercase tracking-[0.05em] text-[#686c72] dark:text-[#9a9fa5]">
                                    {breakdownLabel(key)}
                                  </p>
                                  <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#090a0c] dark:text-[#f0f2f5]">
                                    {value}/5
                                  </p>
                                </div>
                              ),
                            )}
                          </div>
                        </div>
                      ) : null}

                      {review.response ? (
                        <div className="mt-5 border-l-2 border-[#0069d3] pl-4 dark:border-[#388efa]">
                          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.04em] text-[#686c72] dark:text-[#9a9fa5]">
                            {t("responseFrom", {
                              name: responseUserName(review, memberFallback),
                            })}
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-[#4b5563] dark:text-[#c7ccd2]">
                            {review.response.responseText}
                          </p>
                          {new Date(review.response.updatedAt).getTime() >
                          new Date(review.response.createdAt).getTime() ? (
                            <p className="mt-1 font-mono text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
                              {t("editedAt", {
                                date: formatDate(review.response.updatedAt),
                              })}
                            </p>
                          ) : null}
                          {review.response.userId === userId ? (
                            <div className="mt-2 flex flex-wrap gap-2">
                              {canUpdateResponse && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-8 rounded-none font-mono text-[11px] uppercase tracking-[0.06em]"
                                  onClick={() => {
                                    setResponseReviewId(review.id);
                                    setEditingResponseId(
                                      review.response?.id ?? null,
                                    );
                                    setResponseText(
                                      review.response?.responseText ?? "",
                                    );
                                  }}
                                >
                                  <Pencil aria-hidden="true" />{" "}
                                  {t("editResponse")}
                                </Button>
                              )}
                              {canDeleteResponse && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-8 rounded-none font-mono text-[11px] uppercase tracking-[0.06em] text-destructive hover:text-destructive"
                                  onClick={() =>
                                    setDeleteResponseReviewId(review.id)
                                  }
                                  disabled={
                                    pending === `response-delete-${review.id}`
                                  }
                                >
                                  <Trash2 aria-hidden="true" />{" "}
                                  {t("deleteResponse")}
                                </Button>
                              )}
                            </div>
                          ) : null}
                        </div>
                      ) : null}

                      {responseReviewId === review.id &&
                      (editingResponseId
                        ? canUpdateResponse
                        : canRespondReview) ? (
                        <form
                          className="mt-4 space-y-3"
                          onSubmit={(event) =>
                            void submitResponse(event, review)
                          }
                        >
                          <Label htmlFor={`response-${review.id}`} className="font-mono text-[11px] uppercase tracking-[0.06em]">
                            {editingResponseId
                              ? t("editResponse")
                              : t("respondToReview")}
                          </Label>
                          <Textarea
                            id={`response-${review.id}`}
                            required
                            maxLength={3000}
                            rows={3}
                            className="rounded-none border-[#090a0c]/15 bg-[#f4f5f7] shadow-none focus-visible:border-[#0069d3] focus-visible:ring-0 dark:border-white/12 dark:bg-[#1a1d21] dark:focus-visible:border-[#388efa]"
                            value={responseText}
                            onChange={(event) =>
                              setResponseText(event.target.value)
                            }
                          />
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              className="h-9 rounded-none border border-[#090a0c] bg-[#090a0c] font-mono text-[11px] uppercase tracking-[0.06em] text-[#fafafa] hover:border-[#0069d3] hover:bg-[#0069d3] hover:text-white dark:border-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c] dark:hover:border-[#388efa] dark:hover:bg-[#388efa] dark:hover:text-[#fafafa]"
                              disabled={pending === `response-${review.id}`}
                            >
                              {t("saveResponse")}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-9 rounded-none font-mono text-[11px] uppercase tracking-[0.06em]"
                              onClick={() => {
                                setResponseReviewId(null);
                                setEditingResponseId(null);
                                setResponseText("");
                              }}
                            >
                              {tCommon("cancel")}
                            </Button>
                          </div>
                        </form>
                      ) : null}

                      <div className="mt-5 flex flex-wrap gap-2 border-t border-[#090a0c]/12 pt-4 dark:border-white/10">
                        {canViewReviewDetail && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
                            onClick={() => void viewDetail(review.id)}
                            disabled={pending === `detail-${review.id}`}
                          >
                            {pending === `detail-${review.id}` ? (
                              <Loader2
                                className="animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Eye aria-hidden="true" />
                            )}
                            {expandedId === review.id
                              ? t("hideDetail")
                              : t("viewDetail")}
                          </Button>
                        )}
                        {review.reviewerId === userId ? (
                          <>
                            {canUpdateReview && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
                                onClick={() => startEdit(review)}
                              >
                                <Pencil aria-hidden="true" /> {t("edit")}
                              </Button>
                            )}
                            {canDeleteReview && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-8 rounded-none font-mono text-[11px] uppercase tracking-[0.06em] text-destructive hover:text-destructive"
                                onClick={() => setDeleteReviewId(review.id)}
                              >
                                <Trash2 aria-hidden="true" /> {t("delete")}
                              </Button>
                            )}
                          </>
                        ) : null}
                        {review.revieweeId === userId &&
                        !review.response &&
                        canRespondReview ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
                            onClick={() => {
                              setResponseReviewId(review.id);
                              setEditingResponseId(null);
                              setResponseText("");
                            }}
                          >
                            <MessageSquareReply aria-hidden="true" />{" "}
                            {t("respond")}
                          </Button>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="rounded-none border border-dashed border-[#090a0c]/15 bg-[#f4f5f7] px-6 py-14 text-center dark:border-white/12 dark:bg-[#121416]">
                  <Star
                    className="mx-auto size-8 text-[#0069d3] dark:text-[#388efa]"
                    aria-hidden="true"
                  />
                  <p className="mt-3 font-medium text-[#090a0c] dark:text-[#f0f2f5]">
                    {t("noReviewsYet")}
                  </p>
                  <p className="mt-1 text-sm text-[#686c72] dark:text-[#9a9fa5]">
                    {t("noReviewsHint", {
                      name: counterpart ?? memberFallback,
                    })}
                  </p>
                </div>
              )}
            </section>
          </div>
        )
      ) : !contractsLoading && !contractsError && contracts.length ? (
        <div className="rounded-none border border-dashed border-[#090a0c]/15 bg-[#f4f5f7] px-6 py-16 text-center dark:border-white/12 dark:bg-[#121416]">
          <MessageSquareReply
            className="mx-auto size-9 text-[#0069d3] dark:text-[#388efa]"
            aria-hidden="true"
          />
          <p className="mt-3 font-medium text-[#090a0c] dark:text-[#f0f2f5]">
            {t("choosePrompt")}
          </p>
          <p className="mt-1 text-sm text-[#686c72] dark:text-[#9a9fa5]">
            {t("choosePromptHint")}
          </p>
        </div>
      ) : null}

      <AlertDialog
        open={deleteReviewId !== null}
        onOpenChange={(open) => {
          if (!open && !pending?.startsWith("delete-")) setDeleteReviewId(null);
        }}
      >
        <AlertDialogContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteReviewTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteReviewHint")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={pending?.startsWith("delete-")}
              className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
            >
              {tCommon("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              className="rounded-none bg-destructive font-mono text-[11px] uppercase tracking-[0.06em] text-white hover:bg-destructive/90"
              disabled={pending?.startsWith("delete-")}
              onClick={(event) => {
                event.preventDefault();
                void removeReview();
              }}
            >
              {pending?.startsWith("delete-") ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 aria-hidden="true" />
              )}
              {t("deleteReviewAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={deleteResponseReviewId !== null}
        onOpenChange={(open) => {
          if (!open && !pending?.startsWith("response-delete-")) {
            setDeleteResponseReviewId(null);
          }
        }}
      >
        <AlertDialogContent className="rounded-none border-[#090a0c]/15 bg-[#ffffff] dark:border-white/12 dark:bg-[#121416]">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteResponseTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteResponseHint")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={pending?.startsWith("response-delete-")}
              className="rounded-none border-[#090a0c]/15 font-mono text-[11px] uppercase tracking-[0.06em] dark:border-white/12"
            >
              {tCommon("cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              className="rounded-none bg-destructive font-mono text-[11px] uppercase tracking-[0.06em] text-white hover:bg-destructive/90"
              disabled={pending?.startsWith("response-delete-")}
              onClick={(event) => {
                event.preventDefault();
                const review = reviews.find(
                  (item) => item.id === deleteResponseReviewId,
                );
                if (review) void removeResponse(review);
              }}
            >
              {pending?.startsWith("response-delete-") ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 aria-hidden="true" />
              )}
              {t("deleteResponseAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
