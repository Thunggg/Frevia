"use client";

import { useFormatter, useTranslations } from "next-intl";
import {
  CheckCircle2,
  Clock,
  FileText,
  Lock,
  Play,
  RotateCcw,
} from "lucide-react";
import type {
  ContractDetailType,
  GetSubmissionResponseType,
  MilestoneType,
} from "@shared/types";

interface MilestoneActivityTimelineProps {
  contract: ContractDetailType;
  milestone: MilestoneType;
  submissions: GetSubmissionResponseType[];
  isFreelancer?: boolean;
}

interface ActivityEvent {
  id: string;
  type:
    | "created"
    | "funded"
    | "started"
    | "submitted"
    | "changes_requested"
    | "approved"
    | "disputed";
  title: string;
  description?: string;
  timestamp?: string | Date | null;
  actor?: string;
}

export function MilestoneActivityTimeline({
  contract,
  milestone,
  submissions,
}: MilestoneActivityTimelineProps) {
  const format = useFormatter();
  const t = useTranslations("milestoneWorkspace.activity");
  const tOverview = useTranslations("milestoneWorkspace.overview");

  const clientName =
    contract.client?.profile?.displayName ||
    contract.client?.email?.split("@")[0] ||
    tOverview("clientRole");

  const freelancerName =
    contract.freelancer?.profile?.displayName ||
    contract.freelancer?.email?.split("@")[0] ||
    tOverview("freelancerRole");

  const formatDate = (date: string | Date | null | undefined): string => {
    if (!date) return "";
    const d = new Date(date);
    return format.dateTime(d, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  };

  // Compile timeline events in reverse chronological order (newest first)
  const events: ActivityEvent[] = [];

  // Completed / Approved
  if (milestone.status === "COMPLETED" && milestone.completedAt) {
    events.push({
      id: "completed",
      type: "approved",
      title: t("acceptedReleased"),
      description: t("acceptedReleasedDesc", {
        name: clientName,
        amount: `$${Number(milestone.amount).toFixed(2)}`,
      }),
      timestamp: milestone.completedAt,
      actor: clientName,
    });
  }

  // Submissions & Revision Requests (newest first)
  submissions.forEach((sub, idx) => {
    const attemptNumber = submissions.length - idx;

    if (sub.status === "APPROVED" && sub.reviewedAt && milestone.status !== "COMPLETED") {
      events.push({
        id: `approved-${sub.id}`,
        type: "approved",
        title: t("deliverablesApproved"),
        description: t("deliverablesApprovedDesc", { name: clientName }),
        timestamp: sub.reviewedAt,
        actor: clientName,
      });
    }

    if (sub.status === "CHANGES_REQUESTED" && sub.reviewedAt) {
      events.push({
        id: `changes-${sub.id}`,
        type: "changes_requested",
        title: t("correctionRequested"),
        description:
          sub.changeRequestMessage || t("revisionsRequiredFallback"),
        timestamp: sub.reviewedAt,
        actor: clientName,
      });
    }

    events.push({
      id: `sub-${sub.id}`,
      type: "submitted",
      title: t("deliverablesSubmitted"),
      description: sub.message
        ? t("attemptWithMessage", {
            number: attemptNumber,
            message: `${sub.message.slice(0, 70)}${sub.message.length > 70 ? "..." : ""}`,
          })
        : t("attemptSubmittedBy", {
            number: attemptNumber,
            name: freelancerName,
          }),
      timestamp: sub.submittedAt,
      actor: freelancerName,
    });
  });

  // Started Work
  if (
    milestone.status === "IN_PROGRESS" ||
    milestone.status === "SUBMITTED" ||
    milestone.status === "CHANGES_REQUESTED" ||
    milestone.status === "COMPLETED"
  ) {
    events.push({
      id: "started",
      type: "started",
      title: t("workInProgress"),
      description: t("workInProgressDesc", { name: freelancerName }),
      timestamp: milestone.updatedAt,
      actor: freelancerName,
    });
  }

  // Escrow Funded
  if (
    milestone.paymentStatus === "FUNDED" ||
    milestone.paymentStatus === "RELEASED"
  ) {
    events.push({
      id: "funded",
      type: "funded",
      title: t("escrowFunded"),
      description: t("escrowFundedDesc", {
        amount: `$${Number(milestone.amount).toFixed(2)}`,
      }),
      timestamp: milestone.updatedAt,
      actor: clientName,
    });
  }

  // Milestone Created
  events.push({
    id: "created",
    type: "created",
    title: t("milestoneCreated"),
    description: t("milestoneCreatedDesc", {
      amount: `$${Number(milestone.amount).toFixed(2)}`,
    }),
    timestamp: milestone.createdAt,
    actor: clientName,
  });

  // Icons: Clean transparent square markers with colored stroke
  const getEventIcon = (type: ActivityEvent["type"]) => {
    switch (type) {
      case "approved":
        return (
          <div className="flex size-5 items-center justify-center rounded-none border border-[#090a0c]/15 bg-[#ffffff] text-emerald-600 dark:border-white/15 dark:bg-[#121416] dark:text-emerald-400">
            <CheckCircle2 className="size-3" />
          </div>
        );
      case "submitted":
        return (
          <div className="flex size-5 items-center justify-center rounded-none border border-[#090a0c]/15 bg-[#ffffff] text-[#0069D3] dark:border-white/15 dark:bg-[#121416] dark:text-[#388efa]">
            <FileText className="size-3" />
          </div>
        );
      case "changes_requested":
        return (
          <div className="flex size-5 items-center justify-center rounded-none border border-[#090a0c]/15 bg-[#ffffff] text-amber-600 dark:border-white/15 dark:bg-[#121416] dark:text-amber-400">
            <RotateCcw className="size-2.5" />
          </div>
        );
      case "started":
        return (
          <div className="flex size-5 items-center justify-center rounded-none border border-[#090a0c]/15 bg-[#ffffff] text-[#090a0c] dark:border-white/15 dark:bg-[#121416] dark:text-[#f0f2f5]">
            <Play className="size-2.5" />
          </div>
        );
      case "funded":
        return (
          <div className="flex size-5 items-center justify-center rounded-none border border-[#090a0c]/15 bg-[#ffffff] text-emerald-600 dark:border-white/15 dark:bg-[#121416] dark:text-emerald-400">
            <Lock className="size-2.5" />
          </div>
        );
      default:
        return (
          <div className="flex size-5 items-center justify-center rounded-none border border-[#090a0c]/15 bg-[#ffffff] text-[#686c72] dark:border-white/15 dark:bg-[#121416] dark:text-[#9a9fa5]">
            <Clock className="size-2.5" />
          </div>
        );
    }
  };

  return (
    <div className="space-y-3 pt-1 font-sans">
      <div className="border-b border-[#090a0c]/12 pb-2 dark:border-white/10">
        <h3 className="text-xs font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
          {t("heading")}
        </h3>
        <p className="text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
          {t("subheading")}
        </p>
      </div>

      <div className="relative space-y-3.5 pt-1 pl-1">
        {/* Continuous vertical timeline connector line */}
        <div className="absolute top-2 bottom-2 left-[13px] w-[1px] bg-[#090a0c]/12 dark:bg-white/10" />

        {events.map((event) => (
          <div key={event.id} className="relative flex items-start gap-2.5 text-xs">
            {/* Event Icon badge */}
            <div className="relative z-10 shrink-0">
              {getEventIcon(event.type)}
            </div>

            {/* Event Content */}
            <div className="space-y-0.5 min-w-0 flex-1 pt-0.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium text-foreground truncate">
                  {event.title}
                </span>
                {event.timestamp && (
                  <span className="text-[10px] text-muted-foreground shrink-0 font-mono">
                    {formatDate(event.timestamp)}
                  </span>
                )}
              </div>

              {event.description && (
                <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                  {event.description}
                </p>
              )}

              {event.actor && (
                <p className="text-[10px] text-muted-foreground/75">
                  {t("byActor", { actor: event.actor })}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
