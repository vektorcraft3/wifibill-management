"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3, Banknote, Search, Users, ClockAlert, Plus, Download, ReceiptText, ArrowRight, MessageCircle } from "lucide-react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { useApp } from "@/components/providers/AppProvider";
import { Avatar, EmptyState, PageHeader, StatusBadge } from "@/components/ui";
import { ContactActions } from "@/components/customers/ContactActions";
import { CustomerFormModal } from "@/components/customers/CustomerFormModal";
import { PaymentModal } from "@/components/customers/PaymentModal";
import { cn, formatDateTime, formatLocalizedNumber, formatMoney, periodLabel } from "@/lib/utils/format";
import { formatPhoneDisplay, whatsappHref } from "@/lib/utils/phone";

interface DashboardData {
  kpis: {
    totalCustomers: number; activeCustomers: number; newThisMonth: number;
    billedThisMonth: number; invoicesGenerated: number; collectedThisMonth: number;
    collectionRate: number; totalOutstanding: number; overdueCustomers: number;
  };
  collectionTrend: { period: string; amount: number }[];
  paymentStatus: { paid: number; partial: number; unpaid: number; paidPct: number; partialPct: number; unpaidPct: number };
  recentCustomers: {
    _id: string; name: string; phone: string; phoneIntl: string; wifiId: string;
    monthlyCharge: number; status: string; areaName: string; areaNameBn: string;
    packageLabel: string; due: number; lastPaymentAt: string | null;
  }[];
  overdueFollowUp: {
    billId: string; customerId: string; name: string; wifiId: string; phoneIntl: string;
    due: number; daysOverdue: number;
  }[];
  recentPayments: {
    _id: string; receiptNo: string; customerName: string; wifiId: string;
    amount: number; method: string; paidAt: string;
  }[];
}

export default function DashboardPage() {
  const { t, locale, meta, user } = useApp();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [customerModal, setCustomerModal] = useState(false);
  const [paymentModal, setPaymentModal] = useState(false);
  const [payCustomer, setPayCustomer] = useState<{ _id: string; name: string; wifiId: string; phoneIntl: string; due: number } | null>(null);
  const [search, setSearch] = useState("");
  const [area, setArea] = useState("");
  const [status, setStatus] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? t("greeting.morning") : hour < 17 ? t("greeting.afternoon") : t("greeting.evening");
  const userName = user?.name || "";

  const kpis = data ? [
    {
      label: t("kpi.totalCustomers"),
      value: formatLocalizedNumber(data.kpis.totalCustomers, locale),
      sub: <><span className="text-emerald-600 font-semibold">+{formatLocalizedNumber(data.kpis.newThisMonth, locale)}</span><span className="text-slate-400 ml-1">{t("kpi.vsLastMonth")}</span></>,
      icon: Users,
      tone: "bg-brand-50 text-brand-600",
    },
    {
      label: t("kpi.billedThisMonth"),
      value: formatMoney(data.kpis.billedThisMonth, locale),
      sub: <span className="text-slate-400">{formatLocalizedNumber(data.kpis.invoicesGenerated, locale)} {t("kpi.invoicesGenerated")}</span>,
      icon: ReceiptText,
      tone: "bg-violet-50 text-violet-600",
    },
    {
      label: t("kpi.collectedThisMonth"),
      value: formatMoney(data.kpis.collectedThisMonth, locale),
      sub: <><span className="text-emerald-600 font-semibold">{formatLocalizedNumber(data.kpis.collectionRate, locale)}%</span><span className="text-slate-400 ml-1">{t("kpi.collectionRate")}</span></>,
      icon: Banknote,
      tone: "bg-emerald-50 text-emerald-600",
    },
    {
      label: t("kpi.totalOutstanding"),
      value: formatMoney(data.kpis.totalOutstanding, locale),
      sub: <><span className="text-red-600 font-semibold">{formatLocalizedNumber(data.kpis.overdueCustomers, locale)} {t("status.overdue")}</span><span className="text-slate-400 ml-1">{t("kpi.needFollowUp")}</span></>,
      icon: ClockAlert,
      tone: "bg-red-50 text-red-600",
    },
  ] : [];

  const filteredCustomers = (data?.recentCustomers || []).filter((c) => {
    const q = search.trim().toLowerCase();
    const matchQ = !q || [c.name, c.wifiId, c.phone].some((v) => String(v).toLowerCase().includes(q));
    const selectedArea = meta?.areas.find((a) => a._id === area)?.name;
    const matchArea = !area || c.areaName === selectedArea;
    const derivedStatus = c.due > 0 ? (c.status === "overdue" ? "Overdue" : "Due") : "Active";
    const matchStatus = !status || derivedStatus === status;
    return matchQ && matchArea && matchStatus;
  });

  const donut = data?.paymentStatus;
  const gradient = donut
    ? `conic-gradient(#1d5fe5 0 ${donut.paidPct}%, #f59e0b ${donut.paidPct}% ${donut.paidPct + donut.partialPct}%, #e2e8f0 ${donut.paidPct + donut.partialPct}% 100%)`
    : "conic-gradient(#1d5fe5 0 80%, #f59e0b 80% 93%, #e2e8f0 93% 100%)";

  return (
    <div className="space-y-6 sm:space-y-7">
      <PageHeader
        title={userName ? `${greeting}, ${userName}${locale === "bn" ? " 🌿" : ""}` : greeting}
        subtitle={t("greeting.subtitle")}
        actions={
          <>
            <button onClick={() => window.open("/api/reports/export", "_blank")} className="btn-secondary">
              <Download className="h-4 w-4" /> <span className="hidden sm:inline">{t("action.export")}</span>
            </button>
            <button onClick={() => { setPayCustomer(null); setPaymentModal(true); }} className="btn-secondary border-brand-200 text-brand-700 hover:bg-brand-50">
              <Banknote className="h-4 w-4" /> <span className="hidden sm:inline">{t("action.recordPayment")}</span>
            </button>
            <button onClick={() => setCustomerModal(true)} className="btn-primary">
              <Plus className="h-4 w-4" /> {t("action.addCustomer")}
            </button>
          </>
        }
      />

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {loading
          ? Array.from({ length: 4 }).map((_, i) => <div key={i} className="card p-5 h-[132px] animate-pulse bg-slate-100/60" />)
          : kpis.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div key={kpi.label} className="card p-5 transition hover:border-brand-200">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm text-slate-500">{kpi.label}</span>
                    <span className={`w-9 h-9 rounded-xl grid place-items-center shrink-0 ${kpi.tone}`}><Icon className="h-[18px] w-[18px]" /></span>
                  </div>
                  <div className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">{kpi.value}</div>
                  <div className="mt-2 text-xs">{kpi.sub}</div>
                </div>
              );
            })}
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 card p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-900">{t("chart.collectionOverview")}</h3>
              <p className="text-xs text-slate-400 mt-1">{t("chart.last6Months")}</p>
            </div>
            <span className="text-xs font-medium text-brand-700 bg-brand-50 rounded-lg px-2.5 py-1.5">
              {data ? formatMoney(data.collectionTrend[data.collectionTrend.length - 1]?.amount || 0, locale) : "—"}
            </span>
          </div>
          <div className="mt-6 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.collectionTrend || []} margin={{ top: 4, right: 4, left: 4, bottom: 0 }} barCategoryGap="28%">
                <XAxis
                  dataKey="period"
                  tickFormatter={(v) => periodLabel(String(v), locale)}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                />
                <Tooltip
                  cursor={{ fill: "#f1f5f9", radius: 8 }}
                  formatter={(value) => [formatMoney(Number(value), locale), t("chart.collected")]}
                  labelFormatter={(l) => periodLabel(String(l), locale)}
                  contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", boxShadow: "0 8px 30px rgba(15,23,42,.08)", fontSize: 12 }}
                />
                <Bar dataKey="amount" radius={[8, 8, 0, 0]} maxBarSize={48}>
                  {(data?.collectionTrend || []).map((entry, index) => (
                    <Cell key={entry.period} fill={index === (data?.collectionTrend.length || 0) - 1 ? "#1d5fe5" : "#bfd7ff"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-between mt-4 pt-3 border-t border-slate-100 text-xs text-slate-400">
            <span>{t("chart.monthlyTrend")}</span>
            <span className="text-brand-600 font-semibold">
              {data?.collectionTrend.length ? `${periodLabel(data.collectionTrend[data.collectionTrend.length - 1].period, locale)}: ${formatMoney(data.collectionTrend[data.collectionTrend.length - 1].amount, locale)}` : "—"}
            </span>
          </div>
        </div>

        <div className="card p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900">{t("chart.paymentStatus")}</h3>
              <p className="text-xs text-slate-400 mt-1">{t("chart.currentCycle")}</p>
            </div>
            <BarChart3 className="h-4 w-4 text-slate-400" />
          </div>
          <div className="flex justify-center my-6">
            <div className="w-40 h-40 rounded-full grid place-items-center" style={{ background: gradient }}>
              <div className="w-28 h-28 bg-white rounded-full grid place-items-center text-center">
                <div>
                  <div className="text-2xl font-bold text-slate-900">{formatLocalizedNumber(donut?.paidPct ?? 0, locale)}%</div>
                  <div className="text-[10px] text-slate-400">{t("chart.collected")}</div>
                </div>
              </div>
            </div>
          </div>
          <div className="space-y-3 text-sm">
            {[
              { key: "paid", color: "bg-brand-600", count: donut?.paid || 0, pct: donut?.paidPct || 0 },
              { key: "partial", color: "bg-amber-400", count: donut?.partial || 0, pct: donut?.partialPct || 0 },
              { key: "unpaid", color: "bg-slate-200", count: donut?.unpaid || 0, pct: donut?.unpaidPct || 0 },
            ].map((row) => (
              <div key={row.key} className="flex justify-between">
                <span className="flex items-center gap-2 text-slate-600"><i className={`w-2.5 h-2.5 rounded-full ${row.color}`} />{t(`chart.${row.key}` as "chart.paid")}</span>
                <span className="font-semibold">{formatLocalizedNumber(row.count, locale)} <span className="text-slate-400 font-normal">· {formatLocalizedNumber(row.pct, locale)}%</span></span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-slate-900 text-lg">{t("dashboard.recentCustomers")}</h3>
            <p className="text-xs text-slate-400 mt-0.5">{t("dashboard.recentCustomersSub")}</p>
          </div>
          <button onClick={() => setCustomerModal(true)} className="text-sm font-semibold text-brand-600 hover:text-brand-800 inline-flex items-center gap-1">
            <Plus className="h-4 w-4" /> {t("action.addCustomer")}
          </button>
        </div>
        <div className="px-5 sm:px-6 pb-4 flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("filter.searchCustomer")} className="input pl-9" />
          </div>
          <select value={area} onChange={(e) => setArea(e.target.value)} className="input sm:w-44">
            <option value="">{t("filter.allAreas")}</option>
            {(meta?.areas || []).map((a) => <option key={a._id} value={a._id}>{locale === "bn" ? a.nameBn || a.name : a.name}</option>)}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="input sm:w-40">
            <option value="">{t("filter.allStatus")}</option>
            <option value="Active">{t("status.active")}</option>
            <option value="Due">{t("status.due")}</option>
            <option value="Overdue">{t("status.overdue")}</option>
          </select>
        </div>
        <div className="table-scroll overflow-x-auto">
          <table className="w-full min-w-[860px] text-left">
            <thead className="bg-slate-50 border-y border-slate-100 text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-6 py-3 font-semibold">{t("table.customer")}</th>
                <th className="px-4 py-3 font-semibold">{t("table.wifiId")}</th>
                <th className="px-4 py-3 font-semibold">{t("table.areaPackage")}</th>
                <th className="px-4 py-3 font-semibold">{t("table.monthlyBill")}</th>
                <th className="px-4 py-3 font-semibold">{t("table.dueAmount")}</th>
                <th className="px-4 py-3 font-semibold">{t("table.status")}</th>
                <th className="px-5 py-3 font-semibold text-right">{t("table.quickActions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredCustomers.map((c, i) => (
                <tr key={c._id} className="hover:bg-slate-50/70 transition">
                  <td className="px-6 py-3.5">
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
                  <td className="px-4 py-3.5"><StatusBadge status={c.due > 0 ? (c.status === "overdue" ? "overdue" : "due") : "activePaid"} /></td>
                  <td className="px-5 py-3.5">
                    <ContactActions
                       customerId={c._id} name={c.name} phoneIntl={c.phoneIntl} due={c.due}
                      onPay={() => { setPayCustomer(c); setPaymentModal(true); }}
                    />
                  </td>
                </tr>
              ))}
              {!loading && filteredCustomers.length === 0 && (
                <tr><td colSpan={7}><EmptyState title={t("table.noResults")} subtitle={t("table.noResultsSub")} /></td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="px-5 sm:px-6 py-3.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
          <span>{t("table.showing")} {formatLocalizedNumber(filteredCustomers.length, locale)} {t("table.customers")}</span>
          <Link href="/customers" className="text-brand-600 font-semibold inline-flex items-center gap-1">{t("action.viewAll")} <ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div><h3 className="font-bold text-slate-900">{t("dashboard.overdueFollowUp")}</h3><p className="text-xs text-slate-400 mt-0.5">{t("dashboard.overdueSub")}</p></div>
            <Link href="/due" className="text-sm text-brand-600 font-semibold">{t("action.viewAll")} →</Link>
          </div>
          <div className="mt-5 space-y-4">
            {(data?.overdueFollowUp || []).map((o, i) => (
              <div key={o.billId} className="flex items-center gap-3">
                <Avatar name={o.name} index={i + 2} size="sm" />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-slate-800 truncate">{o.name}</div>
                  <div className="text-xs text-slate-400">{o.wifiId} · {formatLocalizedNumber(o.daysOverdue, locale)} {t("daysOverdue")}</div>
                </div>
                <div className="text-sm font-bold text-red-600 whitespace-nowrap">{formatMoney(o.due, locale)}</div>
                <a href={whatsappHref(o.phoneIntl)} target="_blank" rel="noopener noreferrer" className="text-green-600 hover:text-green-700 p-1" title={t("action.whatsapp")}>
                  <MessageCircle className="h-5 w-5" />
                </a>
              </div>
            ))}
            {!loading && (data?.overdueFollowUp.length || 0) === 0 && <EmptyState title={t("due.noDue")} />}
          </div>
        </div>

        <div className="card p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div><h3 className="font-bold text-slate-900">{t("dashboard.recentPayments")}</h3><p className="text-xs text-slate-400 mt-0.5">{t("dashboard.recentPaymentsSub")}</p></div>
            <Link href="/payments" className="text-sm text-brand-600 font-semibold">{t("action.viewAll")} →</Link>
          </div>
          <div className="mt-5 space-y-4">
            {(data?.recentPayments || []).map((p) => (
              <div key={p._id} className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 grid place-items-center shrink-0"><Banknote className="h-4 w-4" /></div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-slate-800 truncate">{p.customerName}</div>
                  <div className="text-xs text-slate-400">{p.wifiId} · {t(`method.${p.method}` as "method.cash")} · {formatDateTime(p.paidAt, locale)}</div>
                </div>
                <div className="text-sm font-bold text-emerald-600 whitespace-nowrap">+ {formatMoney(p.amount, locale)}</div>
              </div>
            ))}
            {!loading && (data?.recentPayments.length || 0) === 0 && <EmptyState title={t("table.noResults")} />}
          </div>
        </div>
      </section>

      <footer className="text-center text-xs text-slate-400 pb-2">{t("app.name")} · {t("app.subtitle")}</footer>

      <CustomerFormModal open={customerModal} onClose={() => setCustomerModal(false)} onSaved={load} />
      <PaymentModal open={paymentModal} onClose={() => setPaymentModal(false)} customer={payCustomer} onSaved={load} />
    </div>
  );
}
