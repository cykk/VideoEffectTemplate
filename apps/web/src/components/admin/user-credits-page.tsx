"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import type { AdminUserCreditsDetailResponse } from "@markless/shared/src/lib/credits/admin-user-credits";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { useAdminResource } from "@/components/admin/use-admin-resource";

function parsePageParam(value: string | null): number {
  const parsed = Number.parseInt(value ?? "1", 10);
  return Number.isNaN(parsed) || parsed < 1 ? 1 : parsed;
}

function formatTransactionType(type: string): string {
  return type.replace(/_/g, " ");
}

function formatDescription(description: string | null, type: string): string {
  if (description?.trim()) {
    return description.trim();
  }
  return formatTransactionType(type);
}

function buildCreditsHref(userId: string, page: number): string {
  return `/admin/users/${encodeURIComponent(userId)}/credits?page=${page}`;
}

export function AdminUserCreditsPage() {
  const params = useParams<{ userId: string }>();
  const searchParams = useSearchParams();
  const userId = params.userId;
  const currentPage = parsePageParam(searchParams.get("page"));

  const { data, loading, error, reload } = useAdminResource<AdminUserCreditsDetailResponse>(
    `/api/admin/users/${encodeURIComponent(userId)}/credits?page=${currentPage}`
  );

  const formatNumber = (value: number) => value.toLocaleString();
  const pagination = data?.pagination;

  return (
    <section className="space-y-6">
      <header className="space-y-3">
        <Button asChild variant="ghost" size="sm" className="-ml-2 h-8 px-2 text-neutral-300">
          <Link href="/admin/users">
            <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Users
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-semibold">Credit history</h1>
          {data?.user.email ? (
            <p className="mt-1 text-sm text-neutral-300">{data.user.email}</p>
          ) : null}
        </div>
      </header>

      {loading ? (
        <div className="flex min-h-[220px] items-center justify-center rounded-xl border border-studio-border bg-studio-card shadow-sm">
          <div className="flex items-center gap-3 text-sm text-neutral-300">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
            Loading credit history...
          </div>
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-5">
          <p className="text-sm text-red-300">{error}</p>
          <Button className="mt-4" variant="outline" onClick={() => void reload()}>
            Retry
          </Button>
        </div>
      ) : data ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <div className="rounded-xl border border-studio-border bg-studio-card p-4 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">
                Remaining
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-neutral-50">
                {formatNumber(data.balance.total)}
              </p>
            </div>
            <div className="rounded-xl border border-studio-border bg-studio-card p-4 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">Plan</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-neutral-50">
                {formatNumber(data.balance.subscription)}
              </p>
            </div>
            <div className="rounded-xl border border-studio-border bg-studio-card p-4 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">Pack</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-neutral-50">
                {formatNumber(data.balance.purchased)}
              </p>
            </div>
            <div className="rounded-xl border border-studio-border bg-studio-card p-4 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">Bonus</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-neutral-50">
                {formatNumber(data.balance.bonus)}
              </p>
            </div>
            <div className="rounded-xl border border-studio-border bg-studio-card p-4 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">
                Total earned
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-neutral-50">
                {formatNumber(data.balance.totalEarned)}
              </p>
            </div>
            <div className="rounded-xl border border-studio-border bg-studio-card p-4 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">
                Total spent
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-neutral-50">
                {formatNumber(data.balance.totalSpent)}
              </p>
            </div>
          </div>

          <p className="text-xs text-neutral-400">
            Transaction list reflects recorded credit_transactions entries.
          </p>

          <div className="overflow-hidden rounded-xl border border-studio-border bg-studio-card shadow-sm">
            <Table>
              <TableHeader className="bg-studio-elevated">
                <TableRow className="border-studio-border hover:bg-white/[0.06]">
                  <TableHead>Time</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Balance after</TableHead>
                  <TableHead>Reference</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.transactions.length === 0 ? (
                  <TableRow className="border-studio-border hover:bg-white/[0.06]">
                    <TableCell colSpan={6} className="text-neutral-400">
                      No credit transactions yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  data.transactions.map((row) => {
                    const isCredit = row.amount > 0;
                    return (
                      <TableRow key={row.id} className="border-studio-border hover:bg-white/[0.06]">
                        <TableCell className="whitespace-nowrap text-neutral-200">
                          {new Date(row.createdAt).toLocaleString()}
                        </TableCell>
                        <TableCell className="capitalize text-neutral-200">
                          {formatTransactionType(row.type)}
                        </TableCell>
                        <TableCell className="max-w-[16rem] truncate text-neutral-200">
                          {formatDescription(row.description, row.type)}
                        </TableCell>
                        <TableCell
                          className={`text-right tabular-nums font-medium ${
                            isCredit ? "text-emerald-700" : "text-amber-700"
                          }`}
                        >
                          {isCredit ? "+" : ""}
                          {formatNumber(row.amount)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-neutral-200">
                          {formatNumber(row.balanceAfter)}
                        </TableCell>
                        <TableCell className="text-neutral-200">
                          {row.referencePublicId ? (
                            <span className="font-mono text-xs text-neutral-300">
                              Job {row.referencePublicId}
                            </span>
                          ) : row.orderId ? (
                            <span className="font-mono text-xs text-neutral-300" title={row.orderId}>
                              Order {row.orderId.slice(0, 8)}…
                            </span>
                          ) : row.subscriptionId ? (
                            <span className="font-mono text-xs text-neutral-300" title={row.subscriptionId}>
                              Sub {row.subscriptionId.slice(0, 8)}…
                            </span>
                          ) : (
                            "-"
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {pagination && pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between rounded-xl border border-studio-border bg-studio-card px-4 py-3 shadow-sm">
              <div className="text-sm text-neutral-300">
                Page {pagination.currentPage} of {pagination.totalPages} (
                {pagination.totalCount.toLocaleString()} transactions)
              </div>
              <div className="flex items-center gap-2">
                {pagination.hasPrev ? (
                  <Button asChild variant="outline">
                    <Link href={buildCreditsHref(userId, pagination.currentPage - 1)}>Previous</Link>
                  </Button>
                ) : (
                  <Button variant="outline" disabled>
                    Previous
                  </Button>
                )}
                {pagination.hasNext ? (
                  <Button asChild variant="outline">
                    <Link href={buildCreditsHref(userId, pagination.currentPage + 1)}>Next</Link>
                  </Button>
                ) : (
                  <Button variant="outline" disabled>
                    Next
                  </Button>
                )}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
