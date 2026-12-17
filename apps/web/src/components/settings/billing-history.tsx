"use client";

import { useState, useEffect, useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CreditCard,
  FileText,
  Calendar,
  Package,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { apiFetch } from "@markless/shared/src/lib/http/client";
import { formatAppCurrency, formatAppDateTime } from "@/lib/formatters";
import { cn } from "@markless/shared/src/lib/utils";

interface BillingOrder {
  id: string;
  productName: string;
  orderNumber: string;
  status: string;
  amount: string;
  currency: string;
  paidAt: string | Date | null;
  createdAt: string | Date | null;
}

interface BillingHistoryDict {
  title: string;
  description: string;
  noRecords: string;
  upgradeMessage: string;
  retry: string;
  loading: string;
  loadFailed: string;
  status: {
    pending: string;
    paid: string;
    failed: string;
    cancelled: string;
    refunded: string;
  };
}

interface BillingHistoryProps {
  dict: BillingHistoryDict;
  locale: string;
  embedded?: boolean;
}

function getStatusIcon(status: string) {
  switch (status) {
    case "paid":
      return <CheckCircle className="size-4 text-emerald-500" />;
    case "pending":
      return <Clock className="size-4 text-amber-500" />;
    case "failed":
      return <XCircle className="size-4 text-red-500" />;
    case "cancelled":
      return <AlertCircle className="size-4 text-muted-foreground" />;
    case "refunded":
      return <RefreshCw className="size-4 text-primary" />;
    default:
      return <Clock className="size-4 text-muted-foreground" />;
  }
}

function getStatusBadgeVariant(status: string) {
  switch (status) {
    case "paid":
      return "default" as const;
    case "pending":
      return "secondary" as const;
    case "failed":
      return "destructive" as const;
    case "cancelled":
      return "outline" as const;
    case "refunded":
      return "secondary" as const;
    default:
      return "secondary" as const;
  }
}

export function BillingHistory({ dict, locale, embedded = false }: BillingHistoryProps) {
  const [orders, setOrders] = useState<BillingOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchBillingHistory = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await apiFetch("/api/orders?limit=50");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || dict.loadFailed);
      }

      setOrders(data.data.orders || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : dict.loadFailed);
    } finally {
      setLoading(false);
    }
  }, [dict.loadFailed]);

  useEffect(() => {
    fetchBillingHistory();
  }, [fetchBillingHistory]);

  const getStatusText = (status: string) => {
    switch (status) {
      case "pending":
        return dict.status.pending;
      case "paid":
        return dict.status.paid;
      case "failed":
        return dict.status.failed;
      case "cancelled":
        return dict.status.cancelled;
      case "refunded":
        return dict.status.refunded;
      default:
        return status;
    }
  };

  const formatDate = (date: string | Date | null) => {
    if (!date) return "-";
    return formatAppDateTime(date, locale);
  };

  const formatAmount = (amount: string, currency: string) => {
    const numAmount = parseFloat(amount);
    return formatAppCurrency(numAmount, currency || "USD", locale);
  };

  const shellClass = cn(
    "overflow-hidden rounded-xl border border-border bg-card shadow-sm",
    !embedded && "p-6",
  );

  if (loading) {
    return (
      <div className={shellClass}>
        <div className="flex items-center justify-center py-10">
          <Clock className="mr-2 size-6 animate-spin text-muted-foreground" />
          <span className="text-muted-foreground">{dict.loading}</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={shellClass}>
        <div className="py-10 text-center">
          <p className="mb-4 text-destructive">{error}</p>
          <Button type="button" onClick={fetchBillingHistory}>
            {dict.retry}
          </Button>
        </div>
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className={shellClass}>
        <div className="py-12 text-center">
          <FileText className="mx-auto mb-4 size-12 text-muted-foreground" />
          <p className="text-muted-foreground">{dict.noRecords}</p>
          <p className="mt-1 text-sm text-muted-foreground/80">{dict.upgradeMessage}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={shellClass}>
      <div className="divide-y divide-border">
        {orders.map((order) => (
          <div
            key={order.id}
            className="p-4 transition-colors hover:bg-muted/30 sm:p-5"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-primary">
                  <CreditCard className="size-5" aria-hidden />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <h4 className="font-semibold text-foreground">{order.productName}</h4>
                    <Badge
                      variant={getStatusBadgeVariant(order.status)}
                      className="flex items-center gap-1"
                    >
                      {getStatusIcon(order.status)}
                      {getStatusText(order.status)}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="size-3 shrink-0" aria-hidden />
                      {formatDate(order.paidAt || order.createdAt)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Package className="size-3 shrink-0" aria-hidden />
                      {order.orderNumber}
                    </span>
                  </div>
                </div>
              </div>

              <p className="shrink-0 text-lg font-semibold tabular-nums text-foreground">
                {formatAmount(order.amount, order.currency)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
