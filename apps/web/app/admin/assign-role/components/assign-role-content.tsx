"use client";

import { useAllPermissions } from "@/hooks/use-permission";
import { useRole, useRoles, useSetRolePermissions } from "@/hooks/use-role";
import { useActionPermission } from "@/hooks/use-action-permission";
import { ApiFail } from "@/lib/http";
import {
  getAllFeatureGroups,
  getPermissionFeatureGroup,
  getPermissionScope,
  isAssignableAdminPermission,
  SCOPE_DEFINITIONS,
  type FeatureGroupDefinition,
} from "@/lib/permission-scopes";
import { getPermissionDisplayName } from "@/lib/permission-utils";
import { Badge } from "@repo/ui/components/shadcn/badge";
import { Button } from "@repo/ui/components/shadcn/button";
import { Checkbox } from "@repo/ui/components/shadcn/checkbox";
import { Input } from "@repo/ui/components/shadcn/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/shadcn/select";
import { Skeleton } from "@repo/ui/components/shadcn/skeleton";
import { toastError, toastSuccess } from "@repo/ui/components/shadcn/toast";
import { HttpMethod, RoleName, type PermissionListItemType } from "@shared/types";
import {
  CheckCheck,
  Loader2,
  Search,
  Shield,
  X,
  XSquare,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AdminListPageSkeleton } from "../../_components/admin-skeletons";
import {
  HttpMethodBadge,
  getMethodDotColor,
} from "../../components/http-method-badge";

const HTTP_METHODS = Object.values(HttpMethod);
const NON_ASSIGNABLE_ROLE_NAMES = new Set([
  RoleName.ADMIN.toUpperCase(),
  RoleName.CLIENT.toUpperCase(),
  RoleName.FREELANCER.toUpperCase(),
]);

export function AssignRoleContent() {
  const t = useTranslations("adminAssignRole");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { can, isLoading: isPermissionLoading } = useActionPermission();
  const canViewRoles = can("GET", "/api/roles");
  const canViewRoleDetail = can("GET", "/api/roles/:id");
  const canViewPermissions = can("GET", "/api/permissions");
  const canAssign = can("PUT", "/api/roles/:id/permissions");
  const canAccessPage =
    canViewRoles && canViewRoleDetail && canViewPermissions;

  const roleIdParam = Number(searchParams.get("roleId"));
  const selectedRoleId =
    Number.isInteger(roleIdParam) && roleIdParam > 0 ? roleIdParam : null;

  // Lấy danh sách tất cả các role sau khi đã kiểm tra quyền truy cập
  const {
    data: roles = [],
    isLoading: isRolesLoading,
    isError: isRolesError,
  } = useRoles(!isPermissionLoading && canAccessPage);

  // Lấy thông tin chi tiết của role được chọn
  const {
    data: role,
    isLoading: isRoleLoading,
    isError: isRoleError,
  } = useRole(
    !isPermissionLoading && canAccessPage && selectedRoleId
      ? selectedRoleId
      : 0,
  );

  // Lấy danh sách tất cả các permission
  const {
    data,
    isLoading: isPermissionsLoading,
    isError: isPermissionsError,
  } = useAllPermissions(!isPermissionLoading && canAccessPage);

  // Cập nhật quyền của role
  const setRolePermissions = useSetRolePermissions();

  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [search, setSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState("all");
  const [featureGroupFilter, setFeatureGroupFilter] = useState("all");

  const assignableRoles = useMemo(
    () =>
      roles.filter(
        (item) =>
          !NON_ASSIGNABLE_ROLE_NAMES.has(item.name.trim().toUpperCase()),
      ),
    [roles],
  );

  const isSelectedRoleAssignable = useMemo(
    () =>
      Boolean(
        role &&
          !NON_ASSIGNABLE_ROLE_NAMES.has(role.name.trim().toUpperCase()),
      ),
    [role],
  );

  const permissions = useMemo(
    () =>
      (data?.permissions ?? []).filter((p) =>
        isAssignableAdminPermission(p, role?.name),
      ),
    [data?.permissions, role?.name],
  );

  const assignablePermissionIds = useMemo(
    () => new Set(permissions.map((p) => p.id)),
    [permissions],
  );

  useEffect(() => {
    if (role && selectedRoleId === role.id) {
      setSelectedIds(
        new Set(
          role.permissions
            .filter((p) => isAssignableAdminPermission(p, role.name))
            .map((p) => p.id),
        ),
      );
      setSearch("");
      setMethodFilter("all");
      setFeatureGroupFilter("all");
    }
  }, [role, selectedRoleId]);

  const adminPermissionCount = permissions.length;

  // Danh sách các Cụm chức năng thuộc Admin Portal (ẩn nhóm Disputes khi role không phải EXPERT)
  const availableGroups = useMemo(() => {
    return getAllFeatureGroups("ADMIN").filter(
      (g) =>
        g.key !== "ADMIN_DISPUTES" ||
        role?.name?.trim().toUpperCase() === RoleName.EXPERT,
    );
  }, [role?.name]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return permissions.filter((permission) => {
      const group = getPermissionFeatureGroup(permission);

      if (methodFilter !== "all" && permission.method !== methodFilter) {
        return false;
      }
      if (featureGroupFilter !== "all" && group.key !== featureGroupFilter) {
        return false;
      }
      if (!q) return true;

      const viName = getPermissionDisplayName(permission, "vi").toLowerCase();
      const enName = getPermissionDisplayName(permission, "en").toLowerCase();

      return (
        viName.includes(q) ||
        enName.includes(q) ||
        permission.name.toLowerCase().includes(q) ||
        permission.path.toLowerCase().includes(q) ||
        group.titleVi.toLowerCase().includes(q) ||
        group.titleEn.toLowerCase().includes(q) ||
        group.code.toLowerCase().includes(q) ||
        (permission.module?.toLowerCase().includes(q) ?? false) ||
        String(permission.id).includes(q)
      );
    });
  }, [permissions, search, methodFilter, featureGroupFilter]);

  const grouped = useMemo(() => {
    const map = new Map<
      string,
      { group: FeatureGroupDefinition; items: PermissionListItemType[] }
    >();

    for (const permission of filtered) {
      const group = getPermissionFeatureGroup(permission);
      const entry = map.get(group.key) ?? { group, items: [] };
      entry.items.push(permission);
      map.set(group.key, entry);
    }

    return Array.from(map.values()).sort(
      (a, b) => a.group.order - b.group.order,
    );
  }, [filtered]);

  const selectRole = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value && value !== "none") {
      params.set("roleId", value);
    } else {
      params.delete("roleId");
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const togglePermission = (id: number, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const toggleGroup = (
    items: PermissionListItemType[],
    checked: boolean,
  ) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const item of items) {
        if (checked) next.add(item.id);
        else next.delete(item.id);
      }
      return next;
    });
  };

  const selectAllFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const item of filtered) {
        next.add(item.id);
      }
      return next;
    });
  };

  const deselectAllFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const item of filtered) {
        next.delete(item.id);
      }
      return next;
    });
  };

  const handleSave = () => {
    if (!selectedRoleId) return;
    if (!canAssign) {
      toastError({ message: t("noPermissionToAssign") });
      return;
    }

    const validIds = Array.from(selectedIds).filter((id) =>
      assignablePermissionIds.has(id),
    );

    setRolePermissions.mutate(
      {
        id: selectedRoleId,
        body: { permissionIds: validIds },
      },
      {
        onSuccess: (updated) => {
          toastSuccess({
            message: t("savedToast", {
              name: updated.name,
              count: updated.permissions.length,
            }),
          });
          router.refresh();
        },
        onError: (error) => {
          if (error instanceof ApiFail) {
            toastError({ message: error.message });
          } else {
            toastError({ message: t("updateFailed") });
          }
        },
      },
    );
  };

  if (isPermissionLoading) {
    return <AdminListPageSkeleton />;
  }

  if (!canAccessPage) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {t("pageTitle")}
          </h1>
        </div>
        <div className="rounded-lg border bg-card p-12 text-center text-muted-foreground">
          {t("noPermissionToAssign")}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {t("pageTitle")}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {t("pageSubtitle")}
            {isSelectedRoleAssignable ? t("selectedCount", { count: selectedIds.size }) : null}
          </p>
        </div>
        {selectedRoleId && isSelectedRoleAssignable && canAssign && (
          <Button
            type="button"
            onClick={handleSave}
            disabled={
              isPermissionsLoading ||
              isPermissionsError ||
              isRoleLoading ||
              setRolePermissions.isPending
            }
            className="shadow-sm"
          >
            {setRolePermissions.isPending && (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            )}
            {t("savePermissions")}
          </Button>
        )}
      </div>

      {/* Role Picker */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl border bg-card shadow-xs">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
            {t("selectRole")}:
          </span>
          <Select
            value={
              selectedRoleId &&
              (!role || isSelectedRoleAssignable)
                ? String(selectedRoleId)
                : "none"
            }
            onValueChange={selectRole}
            disabled={isRolesLoading || isRolesError}
          >
            <SelectTrigger className="w-full sm:w-[280px] h-9 font-medium">
              <SelectValue placeholder={t("selectRole")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">{t("selectRole")}</SelectItem>
              {assignableRoles.map((item) => (
                <SelectItem key={item.id} value={String(item.id)}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selectedRoleId && isSelectedRoleAssignable && (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={selectAllFiltered}
              className="h-8 text-xs gap-1.5"
            >
              <CheckCheck className="size-3.5 text-emerald-600" />
              {t("selectAllInScope")} ({filtered.length})
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={deselectAllFiltered}
              className="h-8 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
            >
              <XSquare className="size-3.5 text-rose-500" />
              {t("deselectAllInScope")}
            </Button>
          </div>
        )}
      </div>

      {selectedRoleId && isSelectedRoleAssignable && (
        <div className="space-y-3">
          {/* Admin Scope Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/50 bg-muted/60 p-2 dark:bg-muted/30">
            <div className="flex items-center gap-2 px-2 py-1 text-xs font-semibold text-foreground">
              <Shield className="size-3.5 shrink-0 text-[#0069D3]" />
              <span>{t("scopeAdmin")}</span>
              <span className="rounded-full bg-[#0069D3]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#0069D3] dark:text-blue-300">
                {adminPermissionCount}
              </span>
            </div>
            {role?.name === RoleName.ADMIN && (
              <span className="px-2 text-xs text-muted-foreground">
                {t("rootAdminHint")}
              </span>
            )}
          </div>

          {/* Search & Filters */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("searchPermissions")}
                className="pl-9 pr-9 h-9"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={t("clearSearchLabel")}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <Select value={methodFilter} onValueChange={setMethodFilter}>
              <SelectTrigger className="w-full sm:w-[150px] h-9">
                <SelectValue placeholder={t("allMethods")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("allMethods")}</SelectItem>
                {HTTP_METHODS.map((method) => (
                  <SelectItem key={method} value={method}>
                    <div className="flex items-center gap-2">
                      <span
                        className={`size-2 rounded-full ${getMethodDotColor(method)}`}
                      />
                      <span>{method}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={featureGroupFilter}
              onValueChange={setFeatureGroupFilter}
            >
              <SelectTrigger className="w-full sm:w-[220px] h-9">
                <SelectValue placeholder={t("allModules")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("allModules")}</SelectItem>
                {availableGroups.map((group) => (
                  <SelectItem key={group.key} value={group.key}>
                    {locale === "vi" ? group.titleVi : group.titleEn}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {/* Main Content */}
      {isRolesError ? (
        <p className="text-sm text-muted-foreground py-12 text-center">
          {t("rolesLoadFailed")}
        </p>
      ) : !selectedRoleId ? (
        <div className="rounded-xl border bg-card/60 py-16 text-center text-sm text-muted-foreground">
          {t("chooseRolePrompt")}
        </div>
      ) : isRoleError ? (
        <p className="text-sm text-muted-foreground py-12 text-center">
          {t("roleLoadFailed")}
        </p>
      ) : role && !isSelectedRoleAssignable ? (
        <div className="rounded-xl border bg-card/60 py-16 text-center text-sm text-muted-foreground">
          {role.name.trim().toUpperCase() === RoleName.ADMIN.toUpperCase()
            ? t("rootAdminHint")
            : t("chooseRolePrompt")}
        </div>
      ) : (
        <div className="space-y-4">
          {isRoleLoading || isPermissionsLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-24 w-full rounded-xl" />
              ))}
            </div>
          ) : isPermissionsError ? (
            <p className="text-sm text-muted-foreground py-12 text-center">
              {t("permissionsLoadFailed")}
            </p>
          ) : grouped.length === 0 ? (
            <p className="text-sm text-muted-foreground py-12 text-center rounded-xl border bg-card">
              {t("noMatches")}
            </p>
          ) : (
            grouped.map(({ group, items }) => {
              const selectedCount = items.filter((item) =>
                selectedIds.has(item.id),
              ).length;
              const allSelected = selectedCount === items.length;
              const someSelected =
                selectedCount > 0 && selectedCount < items.length;

              const scopeDef = SCOPE_DEFINITIONS[group.scope];
              const groupTitle =
                locale === "vi" ? group.titleVi : group.titleEn;
              const groupDesc =
                locale === "vi" ? group.descriptionVi : group.descriptionEn;

              return (
                <div
                  key={group.key}
                  className="rounded-xl border bg-card p-4 space-y-3 shadow-xs hover:border-border transition-colors"
                >
                  {/* Group Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-border/50">
                    <div className="flex items-center gap-3">
                      <Checkbox
                        checked={
                          allSelected
                            ? true
                            : someSelected
                              ? "indeterminate"
                              : false
                        }
                        onCheckedChange={(checked) =>
                          toggleGroup(items, checked === true)
                        }
                        aria-label={t("selectAllModule", {
                          module: groupTitle,
                        })}
                      />
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge
                          variant="secondary"
                          className="font-mono text-xs font-semibold px-2 py-0.5"
                        >
                          {group.code}
                        </Badge>
                        <span className="text-sm font-semibold text-foreground">
                          {groupTitle}
                        </span>
                        <Badge
                          variant="outline"
                          className={`text-[10px] px-2 py-0.5 border ${scopeDef.badgeClass}`}
                        >
                          <span
                            className={`size-1.5 rounded-full mr-1.5 ${scopeDef.dotColor}`}
                          />
                          {locale === "vi"
                            ? scopeDef.labelVi
                            : scopeDef.labelEn}
                        </Badge>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-muted-foreground pl-7 sm:pl-0">
                      <span className="font-mono font-medium text-foreground/80">
                        {selectedCount}/{items.length}
                      </span>
                      <span>{t("selectedPermissionsLabel")}</span>
                    </div>
                  </div>

                  {groupDesc && (
                    <p className="text-xs text-muted-foreground pl-7 -mt-1">
                      {groupDesc}
                    </p>
                  )}

                  {/* Permissions List Grid */}
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-2 pt-1 pl-1">
                    {items.map((permission) => {
                      const displayName = getPermissionDisplayName(
                        permission,
                        locale,
                      );
                      const permScope = getPermissionScope(permission);
                      const permScopeDef = SCOPE_DEFINITIONS[permScope];
                      const isChecked = selectedIds.has(permission.id);

                      return (
                        <label
                          key={permission.id}
                          className={`flex items-start gap-3 rounded-lg p-2.5 cursor-pointer border transition-all ${
                            isChecked
                              ? "bg-primary/[0.03] border-primary/25 dark:bg-primary/[0.06] dark:border-primary/30"
                              : "bg-muted/20 border-border/40 hover:bg-muted/50 hover:border-border"
                          }`}
                        >
                          <Checkbox
                            checked={isChecked}
                            onCheckedChange={(checked) =>
                              togglePermission(permission.id, checked === true)
                            }
                            className="mt-0.5"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-sm font-medium text-foreground leading-snug">
                                {displayName}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <HttpMethodBadge
                                  method={permission.method}
                                  className="text-[10px] px-1.5 py-0 h-4"
                                />
                                <Badge
                                  variant="outline"
                                  className={`text-[9px] px-1.5 py-0 h-4 border ${permScopeDef.badgeClass}`}
                                >
                                  {locale === "vi"
                                    ? permScopeDef.labelVi
                                    : permScopeDef.labelEn}
                                </Badge>
                              </div>
                            </div>
                            <p className="text-[11px] text-muted-foreground font-mono truncate">
                              #{permission.id} · {permission.path}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
