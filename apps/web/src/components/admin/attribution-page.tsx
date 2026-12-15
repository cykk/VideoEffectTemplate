"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAdminResource } from "@/components/admin/use-admin-resource";

type AttributionReport = {
  days: number; registered: number; attributed: number; pending: number; unattributed: number; coveragePercent: number;
  firstSources: { source: string; medium: string; total: number }[];
  lastSources: { source: string; medium: string; total: number }[];
  signupMethods: { method: string | null; total: number }[];
  devices: { device: string | null; total: number }[];
};

function Breakdown({ title, rows, label }: { title: string; rows: { total: number; [key: string]: string | number | null }[]; label: string }) {
  return <section className="rounded-xl border border-studio-border bg-studio-card p-5">
    <h2 className="mb-4 text-lg font-semibold text-neutral-100">{title}</h2>
    <div className="space-y-2">
      {rows.length ? rows.map((row, index) => <div key={`${row[label]}-${index}`} className="flex justify-between gap-3 border-b border-studio-border/70 py-2 text-sm last:border-0">
        <span className="truncate text-neutral-300">{row[label] || "Unknown"}{row.medium ? ` · ${row.medium}` : ""}</span>
        <span className="font-medium text-neutral-100">{row.total}</span>
      </div>) : <p className="text-sm text-neutral-400">No registrations in this period.</p>}
    </div>
  </section>;
}

export function AdminAttributionPage() {
  const [days, setDays] = useState(30);
  const { data, loading, error, reload } = useAdminResource<AttributionReport>(`/api/admin/attribution?days=${days}`);
  return <section className="space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-2xl font-semibold text-neutral-100">User Attribution</h1>
        <p className="mt-1 text-sm text-neutral-400">Signup sources and attribution coverage.</p></div>
      <select aria-label="Report period" value={days} onChange={(event) => setDays(Number(event.target.value))} className="rounded-lg border border-studio-border bg-studio-card px-3 py-2 text-sm text-neutral-100">
        <option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option><option value={365}>Last 365 days</option>
      </select>
    </header>
    {loading ? <div className="flex min-h-48 items-center justify-center text-neutral-300"><Loader2 className="mr-2 h-4 w-4 animate-spin" />Loading attribution report...</div>
      : error || !data ? <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-5 text-sm text-red-300">{error ?? "Failed to load report"}<Button className="ml-3" size="sm" variant="outline" onClick={() => void reload()}>Retry</Button></div>
        : <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {[["Registrations", data.registered], ["Attributed", data.attributed], ["Coverage", `${data.coveragePercent}%`], ["Unattributed", data.unattributed], ["Pending", data.pending]].map(([label, value]) => <div key={String(label)} className="rounded-xl border border-studio-border bg-studio-card p-5"><p className="text-sm text-neutral-400">{label}</p><p className="mt-2 text-2xl font-semibold text-neutral-100">{value}</p></div>)}
          </div>
          <div className="grid gap-5 xl:grid-cols-2">
            <Breakdown title="First touch sources" rows={data.firstSources} label="source" />
            <Breakdown title="Last non-direct sources" rows={data.lastSources} label="source" />
            <Breakdown title="Signup methods" rows={data.signupMethods as { total: number; [key: string]: string | number | null }[]} label="method" />
            <Breakdown title="Registration devices" rows={data.devices as { total: number; [key: string]: string | number | null }[]} label="device" />
          </div>
        </>}
  </section>;
}
