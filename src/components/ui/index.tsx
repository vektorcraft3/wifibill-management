"use client";

import React, { useEffect, useState } from "react";
import { X, Inbox, CheckCircle2, AlertCircle, Globe, Loader2, AlertTriangle } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { cn, initials } from "@/lib/utils/format";
import type { TranslationKey } from "@/lib/i18n/dictionaries";

const STATUS_STYLES: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-700",
  activePaid: "bg-emerald-50 text-emerald-700",
  paid: "bg-emerald-50 text-emerald-700",
  posted: "bg-emerald-50 text-emerald-700",
  partial: "bg-amber-50 text-amber-700",
  due: "bg-amber-50 text-amber-700",
  unpaid: "bg-amber-50 text-amber-700",
  suspended: "bg-amber-50 text-amber-700",
  pending: "bg-sky-50 text-sky-700",
  draft: "bg-slate-100 text-slate-600",
  overdue: "bg-red-50 text-red-600",
  disconnected: "bg-slate-100 text-slate-600",
  void: "bg-slate-100 text-slate-500",
  reversed: "bg-red-50 text-red-600",
};

const STATUS_KEYS: Record<string, TranslationKey> = {
  active: "status.active",
  activePaid: "status.activePaid",
  paid: "status.paid",
  posted: "status.posted",
  partial: "status.partial",
  due: "status.due",
  unpaid: "status.unpaid",
  suspended: "status.suspended",
  pending: "status.pending",
  draft: "status.draft",
  overdue: "status.overdue",
  disconnected: "status.disconnected",
  void: "status.void",
  reversed: "status.reversed",
};

export function StatusBadge({ status }: { status: string }) {
  const { t } = useApp();
  const key = STATUS_KEYS[status];
  return (
    <span className={`badge ${STATUS_STYLES[status] || "bg-slate-100 text-slate-600"}`}>
      {key ? t(key) : status}
    </span>
  );
}

const AVATAR_TONES = [
  "bg-brand-100 text-brand-700",
  "bg-violet-100 text-violet-700",
  "bg-pink-100 text-pink-700",
  "bg-amber-100 text-amber-700",
  "bg-emerald-100 text-emerald-700",
  "bg-sky-100 text-sky-700",
];

export function Avatar({ name, index = 0, size = "md" }: { name: string; index?: number; size?: "sm" | "md" | "lg" }) {
  const className = size === "sm" ? "h-8 w-8 text-[11px]" : size === "lg" ? "h-12 w-12 text-sm" : "h-9 w-9 text-xs";
  return (
    <div className={`${className} ${AVATAR_TONES[index % AVATAR_TONES.length]} rounded-full grid place-items-center font-bold shrink-0`}>
      {initials(name)}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const { t } = useApp();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/45 p-3 sm:p-5 animate-fade-in" onMouseDown={onClose}>
      <div
        className={`bg-white rounded-2xl shadow-pop w-full ${wide ? "max-w-2xl" : "max-w-lg"} max-h-[92vh] flex flex-col animate-slide-up`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 sm:py-5 border-b border-slate-100 shrink-0">
          <div>
            <h3 className="font-bold text-base sm:text-lg text-slate-900">{title}</h3>
            {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} aria-label={t("action.close")} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto table-scroll">{children}</div>
      </div>
    </div>
  );
}

export function Spinner({ size = "sm", label }: { size?: "xs" | "sm" | "md" | "lg"; label?: string }) {
  const sizes = { xs: "h-3.5 w-3.5", sm: "h-4 w-4", md: "h-6 w-6", lg: "h-8 w-8" };
  return (
    <span className="inline-flex items-center gap-2" role="status" aria-live="polite">
      <Loader2 className={cn("animate-spin shrink-0", sizes[size])} />
      {label && <span>{label}</span>}
    </span>
  );
}

export function LoadingState({ label, className }: { label?: string; className?: string }) {
  const { t } = useApp();
  return (
    <div className={cn("flex items-center justify-center py-12 text-sm text-slate-400", className)}>
      <Spinner size="md" label={label || t("common.loading")} />
    </div>
  );
}

export function TableLoading({ colSpan, label }: { colSpan: number; label?: string }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-5">
        <LoadingState label={label} />
      </td>
    </tr>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  danger = true,
  busy = false,
  requireReason = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  requireReason?: boolean;
}) {
  const { t } = useApp();
  const [reason, setReason] = useState("");
  useEffect(() => { if (open) setReason(""); }, [open]);

  return (
    <Modal open={open} onClose={() => { if (!busy) onClose(); }} title={title}>
      <div className="p-5 sm:p-6 space-y-4">
        {description && <p className="text-sm text-slate-600 leading-6">{description}</p>}
        {requireReason && (
          <div>
            <label className="label">{t("confirm.reason")} *</label>
            <input required value={reason} onChange={(e) => setReason(e.target.value)} className="input mt-1.5" />
          </div>
        )}
        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
          <button type="button" onClick={onClose} disabled={busy} className="btn-secondary">{t("action.cancel")}</button>
          <button
            type="button"
            onClick={() => onConfirm(reason.trim())}
            disabled={busy || (requireReason && !reason.trim())}
            className={cn(
              "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 disabled:cursor-not-allowed",
              danger ? "bg-red-600 hover:bg-red-700" : "bg-brand-600 hover:bg-brand-700"
            )}
          >
            {busy && <Spinner size="xs" />}
            <AlertTriangle className="h-4 w-4" />
            {confirmLabel || t("action.confirm")}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function EmptyState({ title, subtitle, icon }: { title: string; subtitle?: string; icon?: React.ReactNode }) {
  return (
    <div className="py-14 px-6 text-center">
      <div className="mx-auto h-12 w-12 rounded-2xl bg-brand-50 text-brand-600 grid place-items-center mb-3">
        {icon || <Inbox className="h-6 w-6" />}
      </div>
      <div className="text-sm font-semibold text-slate-800">{title}</div>
      {subtitle && <div className="text-xs text-slate-400 mt-1">{subtitle}</div>}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">{title}</h2>
        {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale } = useApp();
  return (
    <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5" aria-label="Language">
      <Globe className="h-3.5 w-3.5 text-slate-400 mx-1.5 hidden sm:block" />
      {(["bn", "en"] as const).map((l) => (
        <button
          key={l}
          onClick={() => setLocale(l)}
          className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
            locale === l ? "bg-brand-600 text-white shadow-sm" : "text-slate-500 hover:text-slate-800"
          }`}
        >
          {compact ? (l === "bn" ? "বাং" : "EN") : l === "bn" ? "বাংলা" : "English"}
        </button>
      ))}
    </div>
  );
}

export function ToastStack() {
  const { toasts, dismissToast } = useApp();
  return (
    <div className="fixed bottom-24 lg:bottom-6 right-4 z-[90] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] sm:w-auto">
      {toasts.map((item) => (
        <div
          key={item.id}
          onClick={() => dismissToast(item.id)}
          className={`flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-xl text-sm font-medium cursor-pointer animate-slide-up ${
            item.type === "error" ? "bg-red-600 text-white" : "bg-slate-900 text-white"
          }`}
        >
          {item.type === "error" ? <AlertCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />}
          <span>{item.message}</span>
        </div>
      ))}
    </div>
  );
}
