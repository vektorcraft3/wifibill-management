"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Plus, Search, RotateCcw, ChevronLeft, ChevronRight, Users, Archive, Pencil, Upload } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { Avatar, ConfirmDialog, EmptyState, LoadingState, PageHeader, StatusBadge, TableLoading } from "@/components/ui";
import { CustomerFormModal, type CustomerFormValues } from "@/components/customers/CustomerFormModal";
import { PaymentModal } from "@/components/customers/PaymentModal";
import { ContactActions } from "@/components/customers/ContactActions";
import { ImportCustomersModal } from "@/components/customers/ImportCustomersModal";
import { cn, formatDate, formatLocalizedNumber, formatMoney } from "@/lib/utils/format";
import { formatPhoneDisplay } from "@/lib/utils/phone";

interface CustomerRow {
  _id: string; name: string; phone: string; phoneIntl: string; wifiId: string;
  address: string; ispUsername: string; ispPassword: string;
  monthlyCharge: number; status: string; dueDay: number;
  connectionDate: string; notes: string; areaId: string; areaName: string; areaNameBn: string;
  packageId: string | null; packageLabel: string; collectorName: string;
  assignedCollectorId: string | null;
  due: number; overdue: number; lastPaymentAt: string | null;
}

function CustomersContent() {
  const searchParams = useSearchParams();
  const { t, locale, meta, toast, refreshMeta } = useApp();
  const [q, setQ] = useState(searchParams.get("q") || "");
  const [areaId, setAreaId] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<CustomerRow[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editCustomer, setEditCustomer] = useState<CustomerFormValues | null>(null);
  const [payCustomer, setPayCustomer] = useState<CustomerRow | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<CustomerRow | null>(null);
  const [archiving, setArchiving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "12" });
      if (q.trim()) params.set("q", q.trim());
      if (areaId) params.set("areaId", areaId);
      if (status) params.set("status", status);
      const res = await fetch(`/api/customers?${params.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
        setTotal(data.total || 0);
        setPages(data.pages || 1);
      }
    } finally {
      setLoading(false);
    }
  }, [page, q, areaId, status]);

  useEffect(() => {
    const timer = setTimeout(() => { void load(); }, 200);
    return () => clearTimeout(timer);
  }, [load]);

  function resetFilters() {
    setQ(""); setAreaId(""); setStatus(""); setPage(1);
  }

  async function archive() {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      const res = await fetch(`/api/customers/${archiveTarget._id}`, { method: "DELETE" });
      if (res.ok) {
        toast(t("customer.updated"));
        setArchiveTarget(null);
        await refreshMeta();
        void load();
      } else {
        const d = await res.json();
        toast(d.error || t("toast.error"), "error");
      }
    } finally {
      setArchiving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("customer.title")}
        subtitle={t("customer.subtitle")}
        actions={
          <div className="flex gap-2">
            <button onClick={() => setImportOpen(true)} className="btn-secondary"><Upload className="h-4 w-4" /> {t("action.importCsv")}</button>
            <button onClick={() => setAddOpen(true)} className="btn-primary"><Plus className="h-4 w-4" /> {t("action.addCustomer")}</button>
          </div>
        }
      />

      <section className="card overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col lg:flex-row gap-2.5 border-b border-slate-100">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder={t("filter.searchCustomer")} className="input pl-9" />
          </div>
          <select value={areaId} onChange={(e) => { setAreaId(e.target.value); setPage(1); }} className="input lg:w-44">
            <option value="">{t("filter.allAreas")}</option>
            {(meta?.areas || []).map((a) => <option key={a._id} value={a._id}>{locale === "bn" ? a.nameBn || a.name : a.name}</option>)}
          </select>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="input lg:w-40">
            <option value="">{t("filter.allStatus")}</option>
            {(["active", "suspended", "disconnected", "pending"] as const).map((s) => (
              <option key={s} value={s}>{t(`status.${s}` as "status.active")}</option>
            ))}
          </select>
          <button onClick={resetFilters} className="btn-secondary shrink-0"><RotateCcw className="h-4 w-4" /> <span className="hidden sm:inline">{t("filter.reset")}</span></button>
        </div>

        <div className="table-scroll overflow-x-auto">
          <table className="w-full min-w-[980px] text-left">
            <thead className="bg-slate-50 border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-5 py-3 font-semibold">{t("table.customer")}</th>
                <th className="px-4 py-3 font-semibold">{t("table.wifiId")}</th>
                <th className="px-4 py-3 font-semibold">{t("table.areaPackage")}</th>
                <th className="px-4 py-3 font-semibold">{t("table.monthlyBill")}</th>
                <th className="px-4 py-3 font-semibold">{t("table.dueAmount")}</th>
                <th className="px-4 py-3 font-semibold">{t("table.status")}</th>
                <th className="px-4 py-3 font-semibold">{t("table.date")}</th>
                <th className="px-5 py-3 font-semibold text-right">{t("table.quickActions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {items.map((c, i) => (
                <tr key={c._id} className="hover:bg-slate-50/70 transition">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <Avatar name={c.name} index={i} />
                      <div>
                        <Link href={`/customers/${c._id}`} className="font-semibold text-slate-800 hover:text-brand-700">{c.name}</Link>
                        <div className="text-xs text-slate-400">{formatPhoneDisplay(c.phoneIntl)}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-brand-700 font-semibold">{c.wifiId}</td>
                  <td className="px-4 py-3.5">
                    <div>{locale === "bn" ? c.areaNameBn || c.areaName : c.areaName}</div>
                    <div className="text-xs text-slate-400">{c.packageLabel}</div>
                  </td>
                  <td className="px-4 py-3.5">{formatMoney(c.monthlyCharge, locale)}</td>
                  <td className={cn("px-4 py-3.5 font-semibold", c.due > 0 ? "text-red-600" : "text-slate-700")}>{formatMoney(c.due, locale)}</td>
                  <td className="px-4 py-3.5"><StatusBadge status={c.status} /></td>
                  <td className="px-4 py-3.5 text-xs text-slate-500">{c.lastPaymentAt ? formatDate(c.lastPaymentAt, locale) : "—"}</td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-end gap-1">
                      <ContactActions
                         customerId={c._id} name={c.name} phoneIntl={c.phoneIntl} due={c.due}
                        onPay={() => setPayCustomer(c)}
                      />
                      <button onClick={() => setEditCustomer({
                        _id: c._id, name: c.name, phone: c.phone, wifiId: c.wifiId,
                        areaId: c.areaId, packageId: c.packageId || "", monthlyCharge: c.monthlyCharge,
                        address: c.address, ispUsername: c.ispUsername || "", ispPassword: c.ispPassword || "",
                        connectionDate: c.connectionDate, dueDay: c.dueDay,
                        status: c.status, assignedCollectorId: c.assignedCollectorId || "", notes: c.notes,
                      })} title={t("action.edit")} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-slate-100 text-slate-500">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => setArchiveTarget(c)} disabled={archiving} title={t("action.archive")} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600 disabled:opacity-50">
                        <Archive className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {loading && <TableLoading colSpan={8} />}
              {!loading && items.length === 0 && (
                <tr><td colSpan={8}><EmptyState icon={<Users className="h-6 w-6" />} title={t("table.noResults")} subtitle={t("table.noResultsSub")} /></td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <span>{t("table.showing")} {formatLocalizedNumber(items.length, locale)} {t("table.of")} {formatLocalizedNumber(total, locale)} {t("table.customers")}</span>
          <div className="flex items-center gap-1">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn-secondary px-2.5 py-1.5 text-xs"><ChevronLeft className="h-3.5 w-3.5" /> {t("action.previous")}</button>
            <span className="px-3 font-semibold text-slate-700">{formatLocalizedNumber(page, locale)} / {formatLocalizedNumber(pages, locale)}</span>
            <button disabled={page >= pages} onClick={() => setPage((p) => p + 1)} className="btn-secondary px-2.5 py-1.5 text-xs">{t("action.next")} <ChevronRight className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      </section>

      <CustomerFormModal open={addOpen} onClose={() => setAddOpen(false)} onSaved={load} />
      <CustomerFormModal open={!!editCustomer} onClose={() => setEditCustomer(null)} initial={editCustomer} onSaved={load} />
      <PaymentModal open={!!payCustomer} onClose={() => setPayCustomer(null)} customer={payCustomer} onSaved={load} />
      <ImportCustomersModal open={importOpen} onClose={() => setImportOpen(false)} onImported={load} />
      <ConfirmDialog
        open={!!archiveTarget}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => void archive()}
        title={t("confirm.title")}
        description={`${t("confirm.archiveCustomer")} ${archiveTarget ? `(${archiveTarget.name} — ${archiveTarget.wifiId})` : ""}`}
        confirmLabel={t("action.archive")}
        busy={archiving}
      />
    </div>
  );
}

export default function CustomersPage() {
  return (
    <Suspense fallback={<div className="card"><LoadingState /></div>}>
      <CustomersContent />
    </Suspense>
  );
}
