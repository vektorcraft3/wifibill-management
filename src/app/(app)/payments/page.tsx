"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Banknote, Search, RotateCcw, Printer, Plus, Undo2 } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { ConfirmDialog, EmptyState, PageHeader, TableLoading } from "@/components/ui";
import { PaymentModal } from "@/components/customers/PaymentModal";
import { formatDateTime, formatLocalizedNumber, formatMoney } from "@/lib/utils/format";

interface PaymentRow {
  _id: string; receiptNo: string; customerNameSnapshot: string; wifiIdSnapshot: string;
  amount: number; method: string; reference: string; paidAt: string; note: string; status: string;
}

export default function PaymentsPage() {
  const { t, locale, user, toast, refreshMeta } = useApp();
  const [q, setQ] = useState("");
  const [method, setMethod] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [items, setItems] = useState<PaymentRow[]>([]);
  const [summary, setSummary] = useState({ total: 0, count: 0 });
  const [loading, setLoading] = useState(true);
  const [payOpen, setPayOpen] = useState(false);
  const [reverseTarget, setReverseTarget] = useState<PaymentRow | null>(null);
  const [reversing, setReversing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (q.trim()) params.set("q", q.trim());
      if (method) params.set("method", method);
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const res = await fetch(`/api/payments?${params.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setItems(d.items || []);
        setSummary(d.summary || { total: 0, count: 0 });
      }
    } finally {
      setLoading(false);
    }
  }, [q, method, from, to]);

  useEffect(() => { void load(); }, [load]);

  async function reverse(reason: string) {
    if (!reverseTarget) return;
    setReversing(true);
    try {
      const res = await fetch(`/api/payments/${reverseTarget._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reverse", reason }),
      });
      const d = await res.json();
      if (res.ok) {
        toast(t("toast.success"));
        setReverseTarget(null);
        await refreshMeta();
        void load();
      } else toast(d.error || t("toast.error"), "error");
    } finally {
      setReversing(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("payments.title")}
        subtitle={t("payments.subtitle")}
        actions={<button onClick={() => setPayOpen(true)} className="btn-primary"><Plus className="h-4 w-4" /> {t("action.recordPayment")}</button>}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="card p-5">
          <div className="text-sm text-slate-500">{t("payments.totalCollected")}</div>
          <div className="text-2xl sm:text-3xl font-bold text-emerald-600 mt-2">{formatMoney(summary.total, locale)}</div>
          <div className="text-xs text-slate-400 mt-1">{formatLocalizedNumber(summary.count, locale)} {t("payments.count")}</div>
        </div>
        <div className="card p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm text-slate-500">{t("payments.receipt")}</div>
            <div className="text-xs text-slate-400 mt-1">{t("payments.subtitle")}</div>
          </div>
          <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 grid place-items-center"><Banknote className="h-6 w-6" /></div>
        </div>
      </div>

      <section className="card overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col lg:flex-row gap-2.5 border-b border-slate-100">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("filter.searchCustomer")} className="input pl-9" />
          </div>
          <select value={method} onChange={(e) => setMethod(e.target.value)} className="input lg:w-40">
            <option value="">{t("filter.allMethods")}</option>
            {(["cash", "bkash", "nagad", "rocket", "bank", "other"] as const).map((m) => <option key={m} value={m}>{t(`method.${m}` as "method.cash")}</option>)}
          </select>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="input lg:w-40" />
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="input lg:w-40" />
          <button onClick={() => { setQ(""); setMethod(""); setFrom(""); setTo(""); }} className="btn-secondary shrink-0"><RotateCcw className="h-4 w-4" /></button>
        </div>
        <div className="table-scroll overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-5 py-3">{t("table.receipt")}</th>
                <th className="px-4 py-3">{t("table.customer")}</th>
                <th className="px-4 py-3">{t("table.date")}</th>
                <th className="px-4 py-3">{t("table.method")}</th>
                <th className="px-4 py-3">{t("table.amount")}</th>
                <th className="px-5 py-3 text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((p) => (
                <tr key={p._id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-mono text-xs text-brand-700 font-semibold">{p.receiptNo}</td>
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-slate-800">{p.customerNameSnapshot}</div>
                    <div className="text-xs text-slate-400 font-mono">{p.wifiIdSnapshot}</div>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-500">{formatDateTime(p.paidAt, locale)}</td>
                  <td className="px-4 py-3.5">{t(`method.${p.method}` as "method.cash")}</td>
                  <td className="px-4 py-3.5 font-bold text-emerald-600">{formatMoney(p.amount, locale)}</td>
                  <td className="px-5 py-3.5">
                    <div className="flex justify-end gap-1.5">
                      <Link href={`/payments/${p._id}/receipt`} className="btn-ghost text-brand-700 hover:bg-brand-50" title={t("payments.receipt")}>
                        <Printer className="h-4 w-4" />
                      </Link>
                      {user?.permissions.includes("payments.reverse") && p.status === "posted" && (
                        <button onClick={() => setReverseTarget(p)} disabled={reversing} className="btn-ghost hover:text-red-600 hover:bg-red-50 disabled:opacity-50" title="Reverse">
                          <Undo2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {loading && <TableLoading colSpan={6} />}
              {!loading && items.length === 0 && <tr><td colSpan={6}><EmptyState icon={<Banknote className="h-6 w-6" />} title={t("table.noResults")} subtitle={t("table.noResultsSub")} /></td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <PaymentModal open={payOpen} onClose={() => setPayOpen(false)} onSaved={load} />
      <ConfirmDialog
        open={!!reverseTarget}
        onClose={() => setReverseTarget(null)}
        onConfirm={(reason) => void reverse(reason)}
        title={t("confirm.title")}
        description={`${t("confirm.reversePayment")} ${reverseTarget ? `(${reverseTarget.receiptNo} — ${formatMoney(reverseTarget.amount, locale)})` : ""}`}
        confirmLabel="Reverse"
        requireReason
        busy={reversing}
      />
    </div>
  );
}
