"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { useAdminResource } from "@/components/admin/use-admin-resource";
import { formatSubscriptionBillingIntervalLabel } from "@markless/shared/src/lib/subscriptions/admin-plan-label";

type AdminUserSubscriptionSummary = {
  id: string;
  planLabel: string;
  status: string;
  provider: string;
  interval: string;
  currentPeriodEnd: string | Date | null;
};

type AdminUsersData = {
  rows: Array<{
    id: string;
    email: string;
    totalCredits: number;
    remainingCredits: number;
    spentCredits: number;
    createdAt: string | Date | null;
    subscription: AdminUserSubscriptionSummary | null;
  }>;
  pagination: {
    totalCount: number;
    totalPages: number;
    currentPage: number;
    pageSize: number;
    hasPrev: boolean;
    hasNext: boolean;
  };
};

export function AdminUsersPage() {
  const searchParams = useSearchParams();
  const pageParam = searchParams.get("page") ?? "1";
  const parsedPage = Number.parseInt(pageParam, 10);
  const currentPage = Number.isNaN(parsedPage) || parsedPage < 1 ? 1 : parsedPage;
  const { data, loading, error, reload } = useAdminResource<AdminUsersData>(
    `/api/admin/users?page=${currentPage}`
  );
  const rows = data?.rows ?? [];
  const pagination =
    data?.pagination ??
    ({
      totalCount: 0,
      totalPages: 1,
      currentPage,
      pageSize: 20,
      hasPrev: false,
      hasNext: false,
    } as AdminUsersData["pagination"]);

  const buildHref = (page: number) => `/admin/users?page=${page}`;
  const buildUserCreditsHref = (userId: string) =>
    `/admin/users/${encodeURIComponent(userId)}/credits`;
  const formatNumber = (value: number) => value.toLocaleString();

  const creditLinkClassName =
    "font-medium text-indigo-300 tabular-nums underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 rounded-sm";

  const formatBillingInterval = (interval: string | null | undefined) =>
    formatSubscriptionBillingIntervalLabel(interval) ?? interval ?? "-";

  const formatSubscriptionStatus = (status: string) => status.replace(/_/g, " ");

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Users</h1>
      </header>

      {loading ? (
        <div className="flex min-h-[220px] items-center justify-center rounded-xl border border-studio-border bg-studio-card shadow-sm">
          <div className="flex items-center gap-3 text-sm text-neutral-300">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
            Loading users...
          </div>
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-5">
          <p className="text-sm text-red-300">{error}</p>
          <Button className="mt-4" variant="outline" onClick={() => void reload()}>
            Retry
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-xl border border-studio-border bg-studio-card shadow-sm">
            <Table>
              <TableCaption className="text-neutral-400">
                Showing {rows.length} of {pagination.totalCount.toLocaleString()} users.
              </TableCaption>
              <TableHeader className="bg-studio-elevated">
                <TableRow className="border-studio-border hover:bg-white/[0.06]">
                  <TableHead>Email</TableHead>
                  <TableHead>Total Credits</TableHead>
                  <TableHead>Remaining Credits</TableHead>
                  <TableHead>Spent Credits</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Billing</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Registered At</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 ? (
                  <TableRow className="border-studio-border hover:bg-white/[0.06]">
                    <TableCell colSpan={8} className="text-neutral-400">
                      No users found.
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((user) => (
                    <TableRow key={user.id} className="border-studio-border hover:bg-white/[0.06]">
                      <TableCell className="font-medium text-neutral-50">{user.email}</TableCell>
                      <TableCell className="text-neutral-200">
                        <Link
                          href={buildUserCreditsHref(user.id)}
                          className={creditLinkClassName}
                          aria-label={`View credit history for ${user.email}`}
                        >
                          {formatNumber(user.totalCredits)}
                        </Link>
                      </TableCell>
                      <TableCell className="text-neutral-200">
                        <Link
                          href={buildUserCreditsHref(user.id)}
                          className={creditLinkClassName}
                          aria-label={`View credit history for ${user.email}`}
                        >
                          {formatNumber(user.remainingCredits)}
                        </Link>
                      </TableCell>
                      <TableCell className="text-neutral-200">{formatNumber(user.spentCredits)}</TableCell>
                      <TableCell className="font-medium text-neutral-50">
                        {user.subscription?.planLabel ?? "-"}
                      </TableCell>
                      <TableCell className="text-neutral-200">
                        {user.subscription
                          ? formatBillingInterval(user.subscription.interval)
                          : "-"}
                      </TableCell>
                      <TableCell className="capitalize text-neutral-200">
                        {user.subscription
                          ? formatSubscriptionStatus(user.subscription.status)
                          : "-"}
                      </TableCell>
                      <TableCell className="text-neutral-200">
                        {user.createdAt ? new Date(user.createdAt).toLocaleString() : "-"}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between rounded-xl border border-studio-border bg-studio-card px-4 py-3 shadow-sm">
              <div className="text-sm text-neutral-300">
                Page {pagination.currentPage} of {pagination.totalPages}
              </div>
              <div className="flex items-center gap-2">
                {pagination.hasPrev ? (
                  <Button asChild variant="outline">
                    <Link href={buildHref(pagination.currentPage - 1)}>Previous</Link>
                  </Button>
                ) : (
                  <Button variant="outline" disabled>
                    Previous
                  </Button>
                )}
                {pagination.hasNext ? (
                  <Button asChild variant="outline">
                    <Link href={buildHref(pagination.currentPage + 1)}>Next</Link>
                  </Button>
                ) : (
                  <Button variant="outline" disabled>
                    Next
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
