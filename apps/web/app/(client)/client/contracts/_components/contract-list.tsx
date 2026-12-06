"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Search } from "@/components/icons";
import { EditorialPagination } from "@/components/editorial-pagination";
import { useActionPermission } from "@/hooks/use-action-permission";
import {
  contractApiRequest,
  extractContractData,
} from "@/apiRequests/contract";
import type {
  ContractDetailType,
  GetContractListResponseType,
} from "@shared/types";
import { type ContractStatus } from "./contract-status-badge";
import { ContractCard } from "./contract-card";
import { ContractEmptyState } from "./contract-empty-state";
import { ContractStatusTabs, type StatusTabItem } from "./contract-status-tabs";

const PAGE_SIZE = 12;
const SEARCH_FETCH_LIMIT = 50;

export interface ContractListProps {
  initialData?: GetContractListResponseType | null;
  basePath?: string;
}

export function ContractList({
  initialData,
  basePath = "/client",
}: ContractListProps) {
  const t = useTranslations("contracts");
  const tStatus = useTranslations("contractStatus");
  const format = useFormatter();
  const { can } = useActionPermission();
  const canViewContracts = can("GET", "/api/contracts");

  const [selectedTab, setSelectedTab] = useState<ContractStatus | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  const trimmedSearch = searchQuery.trim();
  const isSearchActive = trimmedSearch.length > 0;

  // Status Tabs Configuration
  const statusTabs: StatusTabItem[] = useMemo(
    () => [
      { label: t("tabAll"), value: "ALL" },
      { label: tStatus("ACTIVE"), value: "ACTIVE" },
      { label: t("tabPendingSign"), value: "PENDING_SIGN" },
      { label: tStatus("DISPUTED"), value: "DISPUTED" },
      { label: tStatus("COMPLETED"), value: "COMPLETED" },
      { label: tStatus("CANCELLED"), value: "CANCELLED" },
    ],
    [t, tStatus],
  );

  // Date Formatter
  const formatDate = (date: string | Date | null) =>
    date
      ? format.dateTime(new Date(date), {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
      : t("notAvailable");

  const requestPage = isSearchActive ? 1 : page;
  const requestLimit = isSearchActive ? SEARCH_FETCH_LIMIT : PAGE_SIZE;

  // Fetch Contracts Query
  const { data: contractListRes, isFetching } =
    useQuery<GetContractListResponseType>({
      queryKey: [
        "contracts-list",
        basePath,
        selectedTab,
        requestPage,
        requestLimit,
      ],
      enabled: canViewContracts,
      placeholderData: keepPreviousData,
      queryFn: () =>
        contractApiRequest
          .getContractList({
            status: selectedTab === "ALL" ? undefined : selectedTab,
            page: requestPage,
            limit: requestLimit,
          })
          .then(extractContractData),
      initialData:
        canViewContracts &&
        selectedTab === "ALL" &&
        requestPage === 1 &&
        requestLimit === PAGE_SIZE &&
        initialData
          ? initialData
          : undefined,
    });

  // Loaded Contracts
  const loadedContracts = useMemo(
    () =>
      canViewContracts
        ? (contractListRes?.data ?? initialData?.data ?? [])
        : [],
    [canViewContracts, contractListRes?.data, initialData?.data],
  );

  // Tab Badge Counts
  const counts = useMemo(() => {
    const result: Record<string, number> = {};
    const allSnapshot =
      selectedTab === "ALL" &&
      contractListRes &&
      contractListRes.totalItems <= loadedContracts.length
        ? loadedContracts
        : initialData && initialData.totalItems <= initialData.data.length
          ? initialData.data
          : null;

    if (allSnapshot) {
      result.ALL = allSnapshot.length;
      result.ACTIVE = allSnapshot.filter((c) => c.status === "ACTIVE").length;
      result.PENDING_SIGN = allSnapshot.filter(
        (c) => c.status === "PENDING_SIGN",
      ).length;
      result.DISPUTED = allSnapshot.filter(
        (c) => c.status === "DISPUTED",
      ).length;
      result.COMPLETED = allSnapshot.filter(
        (c) => c.status === "COMPLETED",
      ).length;
      result.CANCELLED = allSnapshot.filter(
        (c) => c.status === "CANCELLED",
      ).length;
    } else if (initialData) {
      result.ALL = initialData.totalItems;
    }

    if (contractListRes) {
      result[selectedTab] = contractListRes.totalItems;
    }

    return result;
  }, [contractListRes, initialData, loadedContracts, selectedTab]);

  // Filtered Contracts (when searching)
  const filteredContracts = useMemo(() => {
    let list = loadedContracts;

    if (selectedTab !== "ALL") {
      list = list.filter((c) => c.status === selectedTab);
    }

    if (!isSearchActive) {
      return list;
    }

    const q = trimmedSearch.toLowerCase();

    return list.filter(
      (c: ContractDetailType) =>
        c.job?.title?.toLowerCase().includes(q) ||
        c.freelancer?.profile?.displayName?.toLowerCase().includes(q) ||
        c.client?.profile?.displayName?.toLowerCase().includes(q) ||
        String(c.id).includes(q) ||
        (c.slug && c.slug.toLowerCase().includes(q)),
    );
  }, [loadedContracts, selectedTab, isSearchActive, trimmedSearch]);

  const totalResults = isSearchActive
    ? filteredContracts.length
    : (contractListRes?.totalItems ?? initialData?.totalItems ?? 0);
  const totalPages = isSearchActive
    ? Math.max(1, Math.ceil(filteredContracts.length / PAGE_SIZE))
    : (contractListRes?.totalPages ?? initialData?.totalPages ?? 1);
  const currentPage = Math.min(
    isSearchActive ? page : (contractListRes?.page ?? page),
    totalPages,
  );
  const visibleContracts = useMemo(
    () =>
      isSearchActive
        ? filteredContracts.slice(
            (currentPage - 1) * PAGE_SIZE,
            currentPage * PAGE_SIZE,
          )
        : filteredContracts,
    [isSearchActive, filteredContracts, currentPage],
  );

  const handleSelectTab = (tab: ContractStatus | "ALL") => {
    if (tab === selectedTab) return;
    setSelectedTab(tab);
    setPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setPage(1);
  };

  if (!canViewContracts) {
    return (
      <div className="flex flex-col items-center justify-center rounded-none border border-dashed border-[#090a0c]/15 bg-[#f4f5f7] px-6 py-14 text-center font-sans dark:border-white/12 dark:bg-[#121416]">
        <p className="text-sm font-medium text-[#686c72] dark:text-[#9a9fa5]">
          {t("emptyList")}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 font-sans">
      {/* Control Bar: Tabs & Search */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <ContractStatusTabs
          tabs={statusTabs}
          selectedTab={selectedTab}
          onSelectTab={handleSelectTab}
          counts={counts}
        />

        <div className="flex items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[#686c72] dark:text-[#9a9fa5]" />
            <input
              type="text"
              placeholder={t("searchPlaceholder")}
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="
                h-9 w-full rounded-none
                border border-[#090a0c]/15 bg-[#f4f5f7] py-1
                pr-3 pl-8 text-xs
                text-[#090a0c]
                placeholder:text-[#686c72]
                focus:border-[#0069d3] focus:outline-none
                dark:border-white/12 dark:bg-[#1a1d21]
                dark:text-[#f0f2f5] dark:placeholder:text-[#9a9fa5]
                dark:focus:border-[#388efa]
              "
            />
          </div>
        </div>
      </div>

      {/* Contract Cards Grid or Empty State */}
      {visibleContracts.length === 0 ? (
        <ContractEmptyState
          selectedTab={selectedTab}
          basePath={basePath}
          t={t}
          tStatus={tStatus}
        />
      ) : (
        <div
          className={`grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4 ${
            isFetching ? "opacity-70 transition-opacity" : ""
          }`}
        >
          {visibleContracts.map((contract, index) => (
            <ContractCard
              key={contract.id}
              contract={contract}
              basePath={basePath}
              formatDate={formatDate}
              t={t}
              tStatus={tStatus}
              index={index}
            />
          ))}
        </div>
      )}

      <EditorialPagination
        currentPage={currentPage}
        totalPages={totalPages}
        totalResults={totalResults}
        pageSize={PAGE_SIZE}
        onPageChange={(nextPage) => setPage(nextPage)}
        isLoading={isFetching}
      />
    </div>
  );
}

