"use client";

import { useCallback } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { NotificationItemType } from "@shared/types";
import { translateBackendMessage } from "@/i18n/backend-message";
import { isLocale } from "@/i18n/config";

/**
 * Các loại thông báo đã có câu chữ trong namespace `notificationText`.
 *
 * Danh sách này phải khớp với từ điển `i18n/messages/{en,vi}.json`;
 * script `check-i18n` sẽ báo lỗi nếu hai bên lệch nhau.
 */
export const TRANSLATABLE_NOTIFICATION_TYPES = [
  "MESSAGE_NEW",
  "POST_COMMENT",
  "POST_LIKE",
  "NEW_FOLLOWER",
  "PROPOSAL_NEW",
  "PROPOSAL_ACCEPTED",
  "CONTRACT_CREATED",
  "PAYMENT_RELEASED",
  "DISPUTE_OPENED",
  "MILESTONE_COMPLETED",
  "TASK_OVERDUE",
  "JOB_ALERT",
  "REVIEW_RECEIVED",
  "REVIEW_RESPONSE_RECEIVED",
] as const;

/**
 * Các biến thể chi tiết (theo `data.kind` hoặc đối chiếu nội dung backend đã lưu)
 * để dịch chính xác từng tình huống của thông báo hệ thống, hợp đồng, cột mốc,
 * thanh toán và tranh chấp.
 */
export const TRANSLATABLE_NOTIFICATION_KINDS = [
  "PROFILE_SUPERSEDED",
  "PROFILE_APPROVED",
  "PROFILE_REJECTED",
  "FORUM_POST_APPROVED",
  "FORUM_POST_REJECTED",
  "IDENTITY_APPROVED",
  "IDENTITY_REJECTED",
  "PROPOSAL_ACCEPTED_OFFER",
  "CONTRACT_ACTIVATED",
  "CONTRACT_SIGNED_BY_CLIENT",
  "CONTRACT_OFFER_DECLINED",
  "CONTRACT_EXPIRED",
  "CONTRACT_CANCELLED_BY_CLIENT",
  "CONTRACT_CANCELLED_BY_FREELANCER",
  "CONTRACT_AND_JOB_COMPLETED_CLIENT",
  "CONTRACT_AND_JOB_COMPLETED_FREELANCER",
  "ALL_MILESTONES_SETTLED",
  "CONTRACT_COMPLETED",
  "MILESTONE_WORK_STARTED",
  "MILESTONE_SUBMITTED",
  "MILESTONE_REVISIONS_REQUESTED",
  "MILESTONE_APPROVED",
  "MILESTONE_AUTO_APPROVED",
  "MILESTONE_FUNDED",
  "MILESTONE_PAYMENT_RELEASED_FREELANCER",
  "MILESTONE_PAYMENT_RELEASED_CLIENT",
  "MILESTONE_PAYMENT_AUTO_RELEASED",
  "MILESTONE_ESCROW_REFUNDED",
  "MILESTONE_OVERDUE_CLIENT_FUNDED",
  "MILESTONE_OVERDUE_CLIENT",
  "MILESTONE_OVERDUE_FREELANCER_FUNDED",
  "MILESTONE_OVERDUE_FREELANCER",
  "MILESTONE_ESCROW_REFUNDED_FREELANCER_LATE",
  "MILESTONE_ESCROW_REFUNDED_FREELANCER_OVERDUE",
  "DISPUTE_OPENED_MILESTONE",
  "DISPUTE_PROPOSAL_ACCEPTED",
  "DISPUTE_PROPOSAL_DECLINED",
  "DISPUTE_WITHDRAWN",
  "DISPUTE_ESCALATED",
  "DISPUTE_RESOLVED_EXPERT",
  "JOB_EXPIRED_CLIENT",
  "JOB_EXPIRED_FREELANCER",
  "JOB_UPDATED",
  "DEMO_PROFILE_UPDATED",
  "DEMO_CONTRACT_READY",
  "DEMO_ACCOUNT_READY",
] as const;

type NotificationSource = Pick<
  NotificationItemType,
  "type" | "title" | "message" | "data"
>;

/** Tên người gây ra thông báo, mỗi loại lưu dưới một khoá khác nhau. */
const NAME_PARAM_KEYS = [
  "followerName",
  "reviewerName",
  "responderName",
  "senderName",
  "commenterName",
  "likerName",
] as const;

/**
 * Một số thông báo có thêm vế câu chỉ xuất hiện khi backend gửi kèm dữ liệu
 * bổ sung — ví dụ lý do từ chối hồ sơ hoặc từ chối hợp đồng.
 */
const CONDITIONAL_MESSAGE_KEYS: Record<string, { param: string; key: string }> =
  {
    PROFILE_REJECTED: { param: "reviewNotes", key: "messageWithReason" },
    IDENTITY_REJECTED: { param: "reviewNotes", key: "messageWithReason" },
    CONTRACT_OFFER_DECLINED: { param: "reason", key: "messageWithReason" },
  };

function toPayload(data: unknown): Record<string, unknown> {
  return data && typeof data === "object"
    ? (data as Record<string, unknown>)
    : {};
}

function readText(payload: Record<string, unknown>, key: string): string {
  const value = payload[key];
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return "";
}

function includesKey(keys: readonly string[], value: string): boolean {
  return keys.includes(value);
}

interface ResolvedNotificationMatch {
  key: string | null;
  extracted: Record<string, string>;
}

function group(match: RegExpMatchArray, index: number): string {
  return (match[index] ?? "").trim();
}

/**
 * Đối chiếu các thông báo đã lưu trong DB theo chuỗi title/message tiếng Anh
 * để bản địa hoá được cả thông báo cũ lẫn thông báo chưa gắn `data.kind`.
 */
function matchLegacyEnglishNotification(
  notification: NotificationSource,
  payload: Record<string, unknown>,
): ResolvedNotificationMatch | null {
  const title = (notification.title ?? "").trim();
  const msg = (notification.message ?? "").trim();

  if (notification.type === "PROPOSAL_ACCEPTED") {
    const m = msg.match(
      /^You have been offered a contract for (.+?)\. Once the initial deposit/i,
    );
    if (m) {
      return {
        key: "PROPOSAL_ACCEPTED_OFFER",
        extracted: { jobTitle: readText(payload, "jobTitle") || group(m, 1) },
      };
    }
  }

  const simpleContractTitlePatterns: ReadonlyArray<{
    title: string;
    key: string;
    pattern: RegExp;
  }> = [
    {
      title: "Contract activated",
      key: "CONTRACT_ACTIVATED",
      pattern: /Contract #(\d+) is now active/i,
    },
    {
      title: "Contract signed by client",
      key: "CONTRACT_SIGNED_BY_CLIENT",
      pattern: /signed contract #(\d+)/i,
    },
    {
      title: "Contract expired",
      key: "CONTRACT_EXPIRED",
      pattern: /Contract #(\d+) expired/i,
    },
    {
      title: "Contract completed",
      key: "CONTRACT_COMPLETED",
      pattern: /contract #(\d+)/i,
    },
  ];
  for (const rule of simpleContractTitlePatterns) {
    if (title === rule.title) {
      const m = msg.match(rule.pattern);
      if (m) return { key: rule.key, extracted: { contractId: group(m, 1) } };
    }
  }

  if (title === "Contract offer declined") {
    const m = msg.match(
      /contract #(\d+)\.(?:\s*Reason:\s*(.+?))?(?:\s*Any payment authorization hold|$)/i,
    );
    if (m) {
      const reason = group(m, 2);
      return {
        key: "CONTRACT_OFFER_DECLINED",
        extracted: {
          contractId: group(m, 1),
          ...(reason ? { reason } : {}),
        },
      };
    }
  }

  if (title === "Contract cancelled") {
    const m = msg.match(
      /Contract #(\d+) has been cancelled by the (client|freelancer)/i,
    );
    if (m) {
      return {
        key:
          group(m, 2).toLowerCase() === "client"
            ? "CONTRACT_CANCELLED_BY_CLIENT"
            : "CONTRACT_CANCELLED_BY_FREELANCER",
        extracted: { contractId: group(m, 1) },
      };
    }
  }

  if (title === "Contract & Job completed") {
    const m = msg.match(/Contract #(\d+) has been marked as Completed/i);
    if (m) {
      return {
        key: /by the client/i.test(msg)
          ? "CONTRACT_AND_JOB_COMPLETED_FREELANCER"
          : "CONTRACT_AND_JOB_COMPLETED_CLIENT",
        extracted: { contractId: group(m, 1) },
      };
    }
  }

  if (title === "All milestones settled") {
    const m = msg.match(/contract #(\d+) \("([^"]+)"\)/i);
    if (m) {
      return {
        key: "ALL_MILESTONES_SETTLED",
        extracted: { contractId: group(m, 1), jobTitle: group(m, 2) },
      };
    }
  }

  const milestoneTitleOnlyPatterns: ReadonlyArray<{
    title: string;
    key: string;
    pattern: RegExp;
  }> = [
    {
      title: "Milestone work started",
      key: "MILESTONE_WORK_STARTED",
      pattern: /milestone "([^"]+)"/i,
    },
    {
      title: "Milestone submitted for review",
      key: "MILESTONE_SUBMITTED",
      pattern: /milestone "([^"]+)"/i,
    },
    {
      title: "Milestone deliverables approved",
      key: "MILESTONE_APPROVED",
      pattern: /milestone "([^"]+)"/i,
    },
    {
      title: "Milestone auto-approved & released",
      key: "MILESTONE_AUTO_APPROVED",
      pattern: /for "([^"]+)"/i,
    },
    {
      title: "Dispute proposal accepted",
      key: "DISPUTE_PROPOSAL_ACCEPTED",
      pattern: /milestone "([^"]+)"/i,
    },
    {
      title: "Dispute withdrawn",
      key: "DISPUTE_WITHDRAWN",
      pattern: /milestone "([^"]+)"/i,
    },
    {
      title: "Dispute escalated to Expert",
      key: "DISPUTE_ESCALATED",
      pattern: /milestone "([^"]+)"/i,
    },
  ];
  for (const rule of milestoneTitleOnlyPatterns) {
    if (title === rule.title) {
      const m = msg.match(rule.pattern);
      if (m) return { key: rule.key, extracted: { milestoneTitle: group(m, 1) } };
    }
  }

  if (title === "Revisions requested on milestone") {
    const m = msg.match(/milestone "([^"]+)"\.\s*Reason:\s*(.+)$/i);
    if (m) {
      return {
        key: "MILESTONE_REVISIONS_REQUESTED",
        extracted: { milestoneTitle: group(m, 1), reason: group(m, 2) },
      };
    }
  }

  if (title === "Milestone funded in escrow") {
    const m = msg.match(/deposited \$([0-9.,]+) into escrow for milestone "([^"]+)"/i);
    if (m) {
      return {
        key: "MILESTONE_FUNDED",
        extracted: { amount: group(m, 1), milestoneTitle: group(m, 2) },
      };
    }
  }

  if (title === "Milestone payment released") {
    const clientMatch = msg.match(
      /payment of \$([0-9.,]+) to the freelancer for milestone "([^"]+)"/i,
    );
    if (clientMatch) {
      return {
        key: "MILESTONE_PAYMENT_RELEASED_CLIENT",
        extracted: {
          amount: group(clientMatch, 1),
          milestoneTitle: group(clientMatch, 2),
        },
      };
    }
    const freelancerMatch = msg.match(
      /payment \(\$([0-9.,]+)\) for milestone "([^"]+)"/i,
    );
    if (freelancerMatch) {
      return {
        key: "MILESTONE_PAYMENT_RELEASED_FREELANCER",
        extracted: {
          amount: group(freelancerMatch, 1),
          milestoneTitle: group(freelancerMatch, 2),
        },
      };
    }
  }

  if (title === "Milestone payment auto-released") {
    const m = msg.match(/for "([^"]+)"\.\s*Escrow payment \(\$([0-9.,]+) net\)/i);
    if (m) {
      return {
        key: "MILESTONE_PAYMENT_AUTO_RELEASED",
        extracted: { milestoneTitle: group(m, 1), amount: group(m, 2) },
      };
    }
  }

  if (title === "Milestone escrow refunded") {
    const m = msg.match(/^\$([0-9.,]+) for milestone "([^"]+)"/i);
    if (m) {
      return {
        key: "MILESTONE_ESCROW_REFUNDED",
        extracted: { amount: group(m, 1), milestoneTitle: group(m, 2) },
      };
    }
  }

  if (title === "Milestone overdue") {
    const m = msg.match(/for "([^"]+)"/i);
    if (m) {
      return {
        key: /request a refund/i.test(msg)
          ? "MILESTONE_OVERDUE_CLIENT_FUNDED"
          : "MILESTONE_OVERDUE_CLIENT",
        extracted: { milestoneTitle: group(m, 1) },
      };
    }
  }

  if (title === "Milestone marked as Late") {
    const m = msg.match(/for "([^"]+)"/i);
    if (m) {
      return {
        key: /submit your deliverables/i.test(msg)
          ? "MILESTONE_OVERDUE_FREELANCER_FUNDED"
          : "MILESTONE_OVERDUE_FREELANCER",
        extracted: { milestoneTitle: group(m, 1) },
      };
    }
  }

  if (title === "Milestone escrow refunded to client") {
    const m = msg.match(/funds \(\$([0-9.,]+)\) for milestone "([^"]+)"/i);
    if (m) {
      return {
        key: /deadline passed without submission/i.test(msg)
          ? "MILESTONE_ESCROW_REFUNDED_FREELANCER_LATE"
          : "MILESTONE_ESCROW_REFUNDED_FREELANCER_OVERDUE",
        extracted: { amount: group(m, 1), milestoneTitle: group(m, 2) },
      };
    }
  }

  if (title === "Dispute opened on milestone") {
    const m = msg.match(/milestone "([^"]+)"\.\s*Reason:\s*(.+?)\.\s*Please review/i);
    if (m) {
      return {
        key: "DISPUTE_OPENED_MILESTONE",
        extracted: { milestoneTitle: group(m, 1), reason: group(m, 2) },
      };
    }
  }

  if (title === "Dispute proposal declined") {
    const m = msg.match(
      /milestone "([^"]+)" was declined\.\s*Reason:\s*(.+?)\.\s*You can escalate/i,
    );
    if (m) {
      return {
        key: "DISPUTE_PROPOSAL_DECLINED",
        extracted: { milestoneTitle: group(m, 1), reason: group(m, 2) },
      };
    }
  }

  if (title === "Dispute resolved by Frevia Expert") {
    const m = msg.match(
      /milestone "([^"]+)"\.\s*Final split:\s*\$([0-9.,]+) refunded to Client,\s*\$([0-9.,]+) released to Freelancer/i,
    );
    if (m) {
      return {
        key: "DISPUTE_RESOLVED_EXPERT",
        extracted: {
          milestoneTitle: group(m, 1),
          clientAmount: group(m, 2),
          freelancerAmount: group(m, 3),
        },
      };
    }
  }

  if (title === "Job expired") {
    const clientMatch = msg.match(/^Your job "([^"]+)" has expired/i);
    if (clientMatch) {
      return {
        key: "JOB_EXPIRED_CLIENT",
        extracted: { jobTitle: group(clientMatch, 1) },
      };
    }
    const freelancerMatch = msg.match(/^The job "([^"]+)" you applied to has expired/i);
    if (freelancerMatch) {
      return {
        key: "JOB_EXPIRED_FREELANCER",
        extracted: { jobTitle: group(freelancerMatch, 1) },
      };
    }
  }

  if (title === "Job updated") {
    const m = msg.match(/^The job "([^"]+)" you applied to has been updated/i);
    if (m) return { key: "JOB_UPDATED", extracted: { jobTitle: group(m, 1) } };
  }

  const profileDemo = msg.match(/^(.+?) added new skills and portfolio details\.$/i);
  if (profileDemo) {
    return {
      key: "DEMO_PROFILE_UPDATED",
      extracted: { name: group(profileDemo, 1) },
    };
  }

  if (msg === "Review the latest contract details before work begins.") {
    return { key: "DEMO_CONTRACT_READY", extracted: {} };
  }

  if (msg === "Your account is ready for the relationships and roles demo.") {
    return { key: "DEMO_ACCOUNT_READY", extracted: {} };
  }

  return null;
}

/**
 * Suy ra khoá từ điển từ `data.kind`, chuỗi backend đã lưu, hoặc `NotificationType`.
 */
function resolveNotificationMatch(
  notification: NotificationSource,
  payload: Record<string, unknown>,
): ResolvedNotificationMatch {
  const kind = readText(payload, "kind");
  if (kind && includesKey(TRANSLATABLE_NOTIFICATION_KINDS, kind)) {
    return { key: kind, extracted: {} };
  }

  const legacyMatch = matchLegacyEnglishNotification(notification, payload);
  if (legacyMatch) {
    return legacyMatch;
  }

  if (includesKey(TRANSLATABLE_NOTIFICATION_TYPES, notification.type)) {
    return { key: notification.type, extracted: {} };
  }

  return { key: null, extracted: {} };
}

/**
 * Dịch tiêu đề và nội dung thông báo từ `type` + `data` (và mẫu câu backend đã lưu),
 * thay vì hiển thị nguyên văn tiếng Anh từ DB.
 */
export function useNotificationText() {
  const t = useTranslations("notificationText");
  const locale = useLocale();

  return useCallback(
    (notification: NotificationSource, fallbackTitle: string) => {
      const payload = toPayload(notification.data);
      const { key, extracted } = resolveNotificationMatch(notification, payload);
      if (!key) {
        return {
          title: notification.title ?? fallbackTitle,
          message: notification.message,
        };
      }

      const rawName =
        extracted.name ||
        NAME_PARAM_KEYS.map((paramKey) => readText(payload, paramKey)).find(
          (value) => value !== "",
        ) ||
        "";
      const reasonValue =
        extracted.reason ||
        readText(payload, "reason") ||
        readText(payload, "reviewNotes");

      const params = {
        name: isLocale(locale)
          ? (translateBackendMessage(rawName, locale) ?? rawName)
          : rawName,
        jobTitle: extracted.jobTitle || readText(payload, "jobTitle"),
        postTitle: readText(payload, "postTitle"),
        milestoneTitle:
          extracted.milestoneTitle || readText(payload, "milestoneTitle"),
        contractId: extracted.contractId || readText(payload, "contractId"),
        notes: readText(payload, "reviewNotes") || reasonValue,
        reviewNotes: readText(payload, "reviewNotes") || reasonValue,
        reason: reasonValue,
        amount: extracted.amount || readText(payload, "amount"),
        clientAmount: extracted.clientAmount || readText(payload, "clientAmount"),
        freelancerAmount:
          extracted.freelancerAmount || readText(payload, "freelancerAmount"),
        preview: notification.message ?? "",
      };

      const conditional = CONDITIONAL_MESSAGE_KEYS[key];
      const conditionalParamValue = conditional
        ? params[conditional.param as keyof typeof params]
        : "";
      const messageKey =
        conditional && String(conditionalParamValue ?? "").trim() !== ""
          ? `${key}.${conditional.key}`
          : `${key}.message`;

      return {
        title: t(`${key}.title`, params),
        message: t(messageKey, params),
      };
    },
    [t, locale],
  );
}
