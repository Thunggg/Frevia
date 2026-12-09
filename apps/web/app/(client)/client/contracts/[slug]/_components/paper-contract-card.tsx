"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Download, FileText, CheckCircle2, Clock } from "@/components/icons";
import { Button } from "@repo/ui/components/shadcn/button";
import { useActionPermission } from "@/hooks/use-action-permission";
import type { ContractDetailType, SharedFileType } from "@shared/types";

interface PaperContractCardProps {
  contract: ContractDetailType;
  pdfFile?: SharedFileType | null;
  onViewFullTerms?: () => void;
}

export function PaperContractCard({
  contract,
  pdfFile,
  onViewFullTerms,
}: PaperContractCardProps) {
  const tRole = useTranslations("roleName");
  const t = useTranslations("contractWorkspace.paper");
  const format = useFormatter();

  const formatDate = (date: string | Date | null | undefined): string => {
    if (!date) return "—";
    const d = new Date(date);
    return format.dateTime(d, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const clientName =
    contract.client?.profile?.displayName ||
    contract.client?.email ||
    tRole("CLIENT");

  const freelancerName =
    contract.freelancer?.profile?.displayName ||
    contract.freelancer?.email ||
    tRole("FREELANCER");

  const totalAmount = Number(contract.totalAmount) || 0;
  const clientFee =
    Number(contract.clientPlatformFee) ||
    Number(contract.platformFee) ||
    Math.round(totalAmount * 0.03 * 100) / 100;

  const { can } = useActionPermission();
  const canExportPdf = can("GET", "/api/contracts/:id/pdf");

  // Real or simulated download link for PDF
  const downloadUrl = canExportPdf
    ? pdfFile?.fileUrl || `/api/contracts/${contract.id}/pdf`
    : null;

  return (
    <div className="relative rounded-none border border-[#090a0c]/15 bg-[#ffffff] p-6 font-serif text-[#090a0c] dark:border-white/12 dark:bg-[#121416] dark:text-[#f0f2f5]">
      {/* Paper aesthetic top stripe & header */}
      <div className="border-b border-[#090a0c]/12 pb-4 text-center dark:border-white/10">
        <span className="block font-mono text-[10px] font-medium uppercase tracking-widest text-[#686c72] dark:text-[#9a9fa5]">
          {t("serviceAgreementEyebrow")}
        </span>
        <h4 className="mt-1 font-sans text-base font-bold uppercase tracking-wide text-[#090a0c] dark:text-[#f0f2f5]">
          {t("electronicAgreementTitle")}
        </h4>
        <div className="mt-1 flex items-center justify-center gap-2 font-mono text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
          <span>
            {t("contractIdPrefix", {
              code: contract.slug || `CTR-${contract.id}`,
            })}
          </span>
          <span>•</span>
          <span>{t("datePrefix", { date: formatDate(contract.createdAt) })}</span>
        </div>
      </div>

      {/* Contract Core Meta in Paper Table style */}
      <div className="my-4 space-y-3 font-sans text-xs">
        {/* Project Title */}
        <div className="border-b border-[#090a0c]/10 pb-2 dark:border-white/10">
          <span className="block text-[11px] text-[#686c72] dark:text-[#9a9fa5]">
            {t("scopeOfWork")}
          </span>
          <p className="line-clamp-2 font-semibold text-[#090a0c] dark:text-[#f0f2f5]">
            {contract.job?.title || t("defaultProjectTitle")}
          </p>
        </div>

        {/* 2 Parties */}
        <div className="grid grid-cols-2 gap-3 border-b border-[#090a0c]/10 pb-2 dark:border-white/10">
          <div>
            <span className="block font-mono text-[10px] font-medium uppercase tracking-wider text-[#686c72] dark:text-[#9a9fa5]">
              {t("partyAClient")}
            </span>
            <p className="mt-0.5 font-bold text-[#090a0c] dark:text-[#f0f2f5]">{clientName}</p>
            <span className="font-mono text-[10px] text-[#686c72] dark:text-[#9a9fa5]">ID #{contract.clientId}</span>
          </div>

          <div>
            <span className="block font-mono text-[10px] font-medium uppercase tracking-wider text-[#686c72] dark:text-[#9a9fa5]">
              {t("partyBFreelancer")}
            </span>
            <p className="mt-0.5 font-bold text-[#090a0c] dark:text-[#f0f2f5]">{freelancerName}</p>
            <span className="font-mono text-[10px] text-[#686c72] dark:text-[#9a9fa5]">ID #{contract.freelancerId}</span>
          </div>
        </div>

        {/* Financial info */}
        <div className="grid grid-cols-2 gap-3 border-b border-[#090a0c]/10 pb-2 dark:border-white/10">
          <div>
            <span className="block font-mono text-[10px] font-medium uppercase tracking-wider text-[#686c72] dark:text-[#9a9fa5]">
              {t("totalContractValue")}
            </span>
            <p className="font-mono text-sm font-bold text-[#090a0c] dark:text-[#f0f2f5]">
              ${totalAmount.toLocaleString("en-US", { minimumFractionDigits: 2 })} USD
            </p>
          </div>
          <div>
            <span className="block font-mono text-[10px] font-medium uppercase tracking-wider text-[#686c72] dark:text-[#9a9fa5]">
              {t("platformFeesShort")}
            </span>
            <p className="font-mono text-xs font-semibold text-[#4b5563] dark:text-[#c7ccd2]">
              {t("clientHoldNote", {
                amount: `$${clientFee.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
              })}
            </p>
          </div>
        </div>

        {/* Execution & Signature Stamps */}
        <div className="pt-2">
          <span className="mb-2 block font-mono text-[10px] font-medium uppercase tracking-wider text-[#686c72] dark:text-[#9a9fa5]">
            {t("signaturesVerification")}
          </span>
          <div className="grid grid-cols-2 gap-2 text-center">
            {/* Client Signature Box */}
            <div className="flex min-h-[70px] flex-col items-center justify-center rounded-none border border-dashed border-[#090a0c]/20 bg-[#f4f5f7]/60 p-2.5 dark:border-white/20 dark:bg-[#1a1d21]/60">
              <span className="mb-1 text-[10px] text-[#686c72] dark:text-[#9a9fa5]">
                {t("partyAShort")}
              </span>
              {contract.signedByClient ? (
                <div className="flex flex-col items-center text-emerald-700 dark:text-emerald-400">
                  <span className="inline-flex items-center gap-1 rounded-none border border-emerald-600/40 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold dark:bg-emerald-950/40">
                    <CheckCircle2 className="size-3" /> {t("stampSigned")}
                  </span>
                  <span className="mt-0.5 font-mono text-[9px] text-[#686c72] dark:text-[#9a9fa5]">
                    {formatDate(contract.signedAt || contract.createdAt)}
                  </span>
                </div>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-none border border-[#090a0c]/12 bg-[#ffffff] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#686c72] dark:border-white/10 dark:bg-[#121416] dark:text-[#9a9fa5]">
                  <Clock className="size-3" /> {t("stampPending")}
                </span>
              )}
            </div>

            {/* Freelancer Signature Box */}
            <div className="flex min-h-[70px] flex-col items-center justify-center rounded-none border border-dashed border-[#090a0c]/20 bg-[#f4f5f7]/60 p-2.5 dark:border-white/20 dark:bg-[#1a1d21]/60">
              <span className="mb-1 text-[10px] text-[#686c72] dark:text-[#9a9fa5]">
                {t("partyBShort")}
              </span>
              {contract.signedByFreelancer ? (
                <div className="flex flex-col items-center text-emerald-700 dark:text-emerald-400">
                  <span className="inline-flex items-center gap-1 rounded-none border border-emerald-600/40 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold dark:bg-emerald-950/40">
                    <CheckCircle2 className="size-3" /> {t("stampSigned")}
                  </span>
                  <span className="mt-0.5 font-mono text-[9px] text-[#686c72] dark:text-[#9a9fa5]">
                    {formatDate(contract.signedAt || contract.createdAt)}
                  </span>
                </div>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-none border border-[#090a0c]/12 bg-[#ffffff] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#686c72] dark:border-white/10 dark:bg-[#121416] dark:text-[#9a9fa5]">
                  <Clock className="size-3" /> {t("stampPending")}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Paper Footer Action: Download or View Agreement */}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#090a0c]/12 pt-3 font-sans dark:border-white/10">
        {downloadUrl ? (
          <a
            href={downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            download
            className="inline-flex h-8 flex-1 items-center justify-center rounded-none border border-[#090a0c]/15 bg-transparent px-3 font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#090a0c] transition-colors hover:bg-[#f4f5f7] dark:border-white/15 dark:text-[#f0f2f5] dark:hover:bg-[#1a1d21]"
          >
            <Download className="mr-1.5 size-3.5" />
            {t("downloadPdfContract")}
          </a>
        ) : (
          <Button
            size="sm"
            onClick={onViewFullTerms}
            variant="outline"
            className="h-8 flex-1 cursor-pointer rounded-none border-[#090a0c]/15 bg-transparent font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#090a0c] hover:bg-[#f4f5f7] dark:border-white/15 dark:text-[#f0f2f5] dark:hover:bg-[#1a1d21]"
          >
            <FileText className="mr-1.5 size-3.5" />
            {t("viewTermsConditions")}
          </Button>
        )}

        {onViewFullTerms && downloadUrl && (
          <Button
            size="sm"
            onClick={onViewFullTerms}
            variant="ghost"
            className="h-8 cursor-pointer rounded-none px-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#686c72] hover:text-[#090a0c] dark:text-[#9a9fa5] dark:hover:text-[#f0f2f5]"
          >
            {t("details")}
          </Button>
        )}
      </div>
    </div>
  );
}
