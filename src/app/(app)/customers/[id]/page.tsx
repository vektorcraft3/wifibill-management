"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Pencil, Banknote, ReceiptText, MapPin, Phone, Calendar, Wifi, StickyNote, Printer } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { Avatar, EmptyState, StatusBadge } from "@/components/ui";
import { ContactActions } from "@/components/customers/ContactActions";
import { CustomerFormModal, type CustomerFormValues } from "@/components/customers/CustomerFormModal";
import { PaymentModal } from "@/components/customers/PaymentModal";
import { formatDate, formatDateTime, formatLocalizedNumber, formatMoney, periodLabel } from "@/lib/utils/format";

interface DetailData {
  customer: {
    _id: string; name: string; phone: string; phoneIntl: string; wifiId: string;
    address: string; ispUsername?: string; ispPassword?: string;
    monthlyCharge: number; status: string; dueDay: number;
    connectionDate: string; notes: string; areaName: string; areaNameBn: string;
    packageLabel: string; packageName: string; collectorName?: string; due: number;
    packageId?: string; areaId?: string; assignedCollectorId?: string; followUpStatus?: string;
  };
  bills: {
    _id: string; period: string; issueDate: string; dueDate: string; totalAmount: number;
    paidAmount: number; balance: number; status: string;
  }[];
  payments: {
    _id: string; receiptNo: string; amount: number; method: string; paidAt: string;
    reference: string; status: string;
  }[];
}

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const { t, locale } = useApp();
  const [data, setData] = useState<DetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/customers/${params.id}`, { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => { void load(); }, [load]);

  if (loading) return <div className="card p-12 text-center text-sm text-slate-400 animate-pulse">{t("common.loading")}</div>;
  if (!data) return <div className="card"><EmptyState title={t("table.noResults")} /></div>;

  const c = data.customer;
  const initial: CustomerFormValues = {
    _id: c._id,
    name: c.name,
    phone: c.phone,
    wifiId: c.wifiId,
    areaId: c.areaId || "",
    packageId: c.packageId || "",
    monthlyCharge: c.monthlyCharge,
    address: c.address,
    ispUsername: c.ispUsername || "",
    ispPassword: c.ispPassword || "",
    connectionDate: c.connectionDate ? String(c.connectionDate).slice(0, 10) : "",
    dueDay: c.dueDay,
    status: c.status,
    assignedCollectorId: c.assignedCollectorId || "",
    notes: c.notes || "",
  };

  return (
    <div className="space-y-6">
      <Link href="/customers" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700">
        <ArrowLeft className="h-4 w-4" /> {t("nav.customers")}
      </Link>

      <div className="card p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-5">
          <div className="flex items-start gap-4">
            <Avatar name={c.name} size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-xl font-bold text-slate-900">{c.name}</h2>
                <StatusBadge status={c.status} />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span className="font-mono font-semibold text-brand-700 bg-brand-50 px-2 py-0.5 rounded-md inline-flex items-center gap-1"><Wifi className="h-3 w-3" /> {c.wifiId}</span>
                <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" /> {c.phone}</span>
                <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {locale === "bn" ? c.areaNameBn || c.areaName : c.areaName}</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => setEditOpen(true)} className="btn-secondary"><Pencil className="h-4 w-4" /> {t("action.edit")}</button>
            <button onClick={() => setPayOpen(true)} className="btn-primary"><Banknote className="h-4 w-4" /> {t("action.recordPayment")}</button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-5 border-t border-slate-100">
          {[
            { label: t("customer.currentBalance"), value: formatMoney(c.due, locale), tone: c.due > 0 ? "text-red-600" : "text-emerald-600" },
            { label: t("table.monthlyBill"), value: formatMoney(c.monthlyCharge, locale), tone: "text-slate-900" },
            { label: t("customer.package"), value: c.packageLabel, tone: "text-slate-900" },
            { label: t("customer.connectionDate"), value: formatDate(c.connectionDate, locale), tone: "text-slate-900" },
          ].map((item) => (
            <div key={item.label}>
              <div className="text-xs text-slate-400">{item.label}</div>
              <div className={`text-base sm:text-lg font-bold mt-1 ${item.tone}`}>{item.value}</div>
            </div>
          ))}
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5 text-xs text-slate-500">
            <div className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-slate-400" /> {c.address}</div>
            <div className="flex items-center gap-2"><Calendar className="h-3.5 w-3.5 text-slate-400" /> {t("customer.dueDay")}: {formatLocalizedNumber(c.dueDay, locale)}</div>
            {c.ispUsername && <div className="flex items-center gap-2"><Wifi className="h-3.5 w-3.5 text-slate-400" /> {t("customer.ispUsername")}: {c.ispUsername}</div>}
            {c.ispPassword && <div className="flex items-center gap-2"><Wifi className="h-3.5 w-3.5 text-slate-400" /> {t("customer.ispPassword")}: {c.ispPassword}</div>}
            {c.notes && <div className="flex items-center gap-2"><StickyNote className="h-3.5 w-3.5 text-slate-400" /> {c.notes}</div>}
          </div>
          <ContactActions
            customerId={c._id} name={c.name} phoneIntl={c.phoneIntl} due={c.due}
            onPay={() => setPayOpen(true)} showDetails={false}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <section className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
            <ReceiptText className="h-4 w-4 text-brand-600" /> <h3 className="font-bold text-slate-900">{t("customer.billHistory")}</h3>
          </div>
          <div className="table-scroll overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
                <tr><th className="px-5 py-2.5">{t("table.period")}</th><th className="px-4 py-2.5">{t("table.dueDate")}</th><th className="px-4 py-2.5">{t("table.amount")}</th><th className="px-4 py-2.5">{t("table.dueAmount")}</th><th className="px-5 py-2.5">{t("table.status")}</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.bills.map((b) => (
                  <tr key={b._id}>
                    <td className="px-5 py-3 font-medium">{periodLabel(b.period, locale)}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDate(b.dueDate, locale)}</td>
                    <td className="px-4 py-3">{formatMoney(b.totalAmount, locale)}</td>
                    <td className="px-4 py-3 font-semibold text-red-600">{formatMoney(b.balance, locale)}</td>
                    <td className="px-5 py-3"><StatusBadge status={b.status} /></td>
                  </tr>
                ))}
                {data.bills.length === 0 && <tr><td colSpan={5}><EmptyState title={t("customer.noBills")} /></td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
            <Banknote className="h-4 w-4 text-emerald-600" /> <h3 className="font-bold text-slate-900">{t("customer.paymentHistory")}</h3>
          </div>
          <div className="table-scroll overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
                <tr><th className="px-5 py-2.5">{t("table.receipt")}</th><th className="px-4 py-2.5">{t("table.date")}</th><th className="px-4 py-2.5">{t("table.method")}</th><th className="px-4 py-2.5">{t("table.amount")}</th><th className="px-5 py-2.5 text-right"></th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.payments.map((p) => (
                  <tr key={p._id}>
                    <td className="px-5 py-3 font-mono text-xs text-brand-700">{p.receiptNo}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(p.paidAt, locale)}</td>
                    <td className="px-4 py-3">{t(`method.${p.method}` as "method.cash")}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-600">{formatMoney(p.amount, locale)}</td>
                    <td className="px-5 py-3 text-right">
                      <Link href={`/payments/${p._id}/receipt`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-800">
                        <Printer className="h-3.5 w-3.5" /> {t("payments.receipt")}
                      </Link>
                    </td>
                  </tr>
                ))}
                {data.payments.length === 0 && <tr><td colSpan={5}><EmptyState title={t("customer.noPayments")} /></td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <CustomerFormModal open={editOpen} onClose={() => setEditOpen(false)} initial={initial} onSaved={load} />
      <PaymentModal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        customer={{ _id: c._id, name: c.name, wifiId: c.wifiId, phoneIntl: c.phoneIntl, due: c.due }}
        onSaved={load}
      />
    </div>
  );
}
