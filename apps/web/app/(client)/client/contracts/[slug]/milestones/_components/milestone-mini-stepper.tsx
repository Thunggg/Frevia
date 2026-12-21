"use client";

import { useTranslations } from "next-intl";
import { Check, FileText, Lock, Play, Upload } from "lucide-react";
import type { MilestoneType } from "@shared/types";

interface MilestoneMiniStepperProps {
  milestone: MilestoneType;
}

export function MilestoneMiniStepper({ milestone }: MilestoneMiniStepperProps) {
  const t = useTranslations("milestoneWorkspace.stepper");
  const isFunded =
    milestone.paymentStatus === "FUNDED" ||
    milestone.paymentStatus === "RELEASED";

  const isStarted =
    milestone.status === "IN_PROGRESS" ||
    milestone.status === "SUBMITTED" ||
    milestone.status === "CHANGES_REQUESTED" ||
    milestone.status === "COMPLETED";

  const isSubmitted =
    milestone.status === "SUBMITTED" ||
    milestone.status === "CHANGES_REQUESTED" ||
    milestone.status === "COMPLETED";

  const isCompleted = milestone.status === "COMPLETED";

  const steps = [
    { id: 1, label: t("created"), completed: true, icon: FileText },
    { id: 2, label: t("funded"), completed: isFunded, icon: Lock },
    { id: 3, label: t("inProgress"), completed: isStarted, icon: Play },
    { id: 4, label: t("submitted"), completed: isSubmitted, icon: Upload },
    { id: 5, label: t("released"), completed: isCompleted, icon: Check },
  ];

  return (
    <div
      className="inline-flex items-center"
      title={t("progressTitle", { status: milestone.status })}
    >
      {steps.map((step, idx) => {
        const Icon = step.icon;
        const isLast = idx === steps.length - 1;
        const nextStepCompleted = !isLast && Boolean(steps[idx + 1]?.completed);

        return (
          <div key={step.id} className="flex items-center">
            {/* Step node */}
            <div
              className={`flex size-6 shrink-0 items-center justify-center rounded-none transition-all ${
                step.completed
                  ? "bg-[#090a0c] text-[#fafafa] dark:bg-[#fafafa] dark:text-[#090a0c]"
                  : "bg-[#f4f5f7] text-[#686c72] dark:bg-[#1a1d21] dark:text-[#9a9fa5]"
              }`}
              title={step.label}
            >
              <Icon className="size-3 stroke-[2.2]" />
            </div>

            {/* Connecting line */}
            {!isLast && (
              <div
                className={`h-[2px] w-4 transition-colors sm:w-6 ${
                  nextStepCompleted
                    ? "bg-[#090a0c] dark:bg-[#fafafa]"
                    : "bg-[#090a0c]/15 dark:bg-white/15"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
