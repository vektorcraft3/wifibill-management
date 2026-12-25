"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Settings2, KeyRound, AlertTriangle } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { ConfirmDialog, LoadingState, Modal, PageHeader, Spinner } from "@/components/ui";
import { formatMoney } from "@/lib/utils/format";

interface PackageItem { _id: string; name: string; speedLabel: string; monthlyPrice: number; isActive: boolean }
interface AreaItem { _id: string; name: string; nameBn: string; code: string; isActive: boolean }
interface SettingsData {
  settings: {
    businessName?: string; businessPhone?: string; businessAddress?: string;
    graceDays?: number; receiptPrefix?: string; templates?: { bn: string; en: string };
  };
  packages: PackageItem[];
  areas: AreaItem[];
}

export default function SettingsPage() {
  const { t, locale, toast, refreshMeta, user } = useApp();
  const [data, setData] = useState<SettingsData | null>(null);
  const [business, setBusiness] = useState({
    businessName: "", businessPhone: "", businessAddress: "", graceDays: 5, receiptPrefix: "RCP",
    templates: { bn: "", en: "" },
  });
  const [pkg, setPkg] = useState({ name: "", speedLabel: "", monthlyPrice: "" });
  const [area, setArea] = useState({ name: "", nameBn: "", code: "" });
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [savingPw, setSavingPw] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetPassword, setResetPassword] = useState("");
  const [resetWord, setResetWord] = useState("");
  const [resetting, setResetting] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/settings", { cache: "no-store" });
    if (res.ok) {
      const d: SettingsData = await res.json();
      setData(d);
      setBusiness({
        businessName: d.settings.businessName || "",
        businessPhone: d.settings.businessPhone || "",
        businessAddress: d.settings.businessAddress || "",
        graceDays: d.settings.graceDays ?? 5,
        receiptPrefix: d.settings.receiptPrefix || "RCP",
        templates: {
          bn: d.settings.templates?.bn || "",
          en: d.settings.templates?.en || "",
        },
      });
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function saveGeneral(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "general", ...business }),
      });
      if (!res.ok) throw new Error();
      toast(t("settings.saved"));
      await refreshMeta();
    } catch {
      toast(t("toast.error"), "error");
    } finally {
      setSaving(false);
    }
  }

  async function post(action: string, payload: Record<string, unknown>) {
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...payload }),
    });
    if (res.ok) {
      toast(t("settings.saved"));
      await refreshMeta();
      void load();
    } else {
      const d = await res.json();
      toast(d.error || t("toast.error"), "error");
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (pw.newPassword !== pw.confirm) { toast(t("settings.passwordMismatch"), "error"); return; }
    setSavingPw(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "changePassword", currentPassword: pw.currentPassword, newPassword: pw.newPassword }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast(t("settings.passwordChanged"));
      setPw({ currentPassword: "", newPassword: "", confirm: "" });
    } catch (err) {
      toast(err instanceof Error ? err.message : t("toast.error"), "error");
    } finally {
      setSavingPw(false);
    }
  }

  async function resetAllData(e: React.FormEvent) {
    e.preventDefault();
    if (resetWord !== "RESET") { toast(t("settings.resetWordMismatch"), "error"); return; }
    setResetting(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resetAllData", password: resetPassword, confirm: resetWord }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast(t("settings.resetSuccess"));
      setResetOpen(false);
      setResetPassword("");
      setResetWord("");
      await refreshMeta();
      void load();
    } catch (err) {
      toast(err instanceof Error ? err.message : t("toast.error"), "error");
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t("settings.title")} subtitle={t("settings.subtitle")} />

      <form onSubmit={saveGeneral} className="card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 text-brand-700 font-bold"><Settings2 className="h-4 w-4" /> {t("settings.business")}</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="label">{t("settings.businessName")}</label>
            <input value={business.businessName} onChange={(e) => setBusiness({ ...business, businessName: e.target.value })} className="input mt-1.5" />
          </div>
          <div>
            <label className="label">{t("settings.businessPhone")}</label>
            <input value={business.businessPhone} onChange={(e) => setBusiness({ ...business, businessPhone: e.target.value })} className="input mt-1.5" />
          </div>
          <div>
            <label className="label">{t("settings.graceDays")}</label>
            <input type="number" min="0" value={business.graceDays} onChange={(e) => setBusiness({ ...business, graceDays: Number(e.target.value) })} className="input mt-1.5" />
          </div>
          <div>
            <label className="label">{t("table.receipt")} Prefix</label>
            <input value={business.receiptPrefix} onChange={(e) => setBusiness({ ...business, receiptPrefix: e.target.value.toUpperCase() })} className="input mt-1.5 font-mono" />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="label">{t("settings.businessAddress")}</label>
            <input value={business.businessAddress} onChange={(e) => setBusiness({ ...business, businessAddress: e.target.value })} className="input mt-1.5" />
          </div>
          <div className="sm:col-span-2">
            <label className="label">{t("settings.templates")} (বাংলা)</label>
            <textarea rows={2} value={business.templates.bn} onChange={(e) => setBusiness({ ...business, templates: { ...business.templates, bn: e.target.value } })} className="input mt-1.5 resize-none" />
          </div>
          <div className="sm:col-span-2">
            <label className="label">{t("settings.templates")} (English)</label>
            <textarea rows={2} value={business.templates.en} onChange={(e) => setBusiness({ ...business, templates: { ...business.templates, en: e.target.value } })} className="input mt-1.5 resize-none" />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary">{saving ? t("common.loading") : t("common.saveChanges")}</button>
        </div>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 font-bold text-slate-900">{t("settings.packages")}</div>
          <div className="p-4 space-y-2">
            {(data?.packages || []).filter((p) => p.isActive).map((p) => (
              <div key={p._id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5 text-sm">
                <div><div className="font-semibold text-slate-800">{p.name}</div><div className="text-xs text-slate-400">{p.speedLabel}</div></div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-brand-700">{formatMoney(p.monthlyPrice, locale)}</span>
                  <button onClick={() => void post("deletePackage", { id: p._id })} className="p-1 text-slate-400 hover:text-red-600"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            ))}
            <form onSubmit={(e) => { e.preventDefault(); void post("addPackage", pkg).then(() => setPkg({ name: "", speedLabel: "", monthlyPrice: "" })); }} className="grid grid-cols-4 gap-2 pt-2">
              <input required placeholder={t("app.name")} value={pkg.name} onChange={(e) => setPkg({ ...pkg, name: e.target.value })} className="input col-span-2" />
              <input required placeholder={t("settings.speed")} value={pkg.speedLabel} onChange={(e) => setPkg({ ...pkg, speedLabel: e.target.value })} className="input" />
              <input required type="number" min="0" placeholder={t("settings.price")} value={pkg.monthlyPrice} onChange={(e) => setPkg({ ...pkg, monthlyPrice: e.target.value })} className="input" />
              <button type="submit" className="btn-primary col-span-4 py-2 text-xs"><Plus className="h-3.5 w-3.5" /> {t("action.add")} {t("settings.packages")}</button>
            </form>
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 font-bold text-slate-900">{t("settings.areas")}</div>
          <div className="p-4 space-y-2">
            {(data?.areas || []).filter((a) => a.isActive).map((a) => (
              <div key={a._id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5 text-sm">
                <div><div className="font-semibold text-slate-800">{locale === "bn" ? a.nameBn || a.name : a.name}</div><div className="text-xs text-slate-400">{a.name}</div></div>
                <div className="flex items-center gap-2">
                  <span className="badge bg-brand-50 text-brand-700 font-mono">{a.code}</span>
                  <button onClick={() => void post("deleteArea", { id: a._id })} className="p-1 text-slate-400 hover:text-red-600"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            ))}
            <form onSubmit={(e) => { e.preventDefault(); void post("addArea", area).then(() => setArea({ name: "", nameBn: "", code: "" })); }} className="grid grid-cols-4 gap-2 pt-2">
              <input required placeholder="Mirpur" value={area.name} onChange={(e) => setArea({ ...area, name: e.target.value })} className="input" />
              <input placeholder="মিরপুর" value={area.nameBn} onChange={(e) => setArea({ ...area, nameBn: e.target.value })} className="input" />
              <input required placeholder="MIR" value={area.code} onChange={(e) => setArea({ ...area, code: e.target.value.toUpperCase() })} className="input" />
              <button type="submit" className="btn-primary py-2 text-xs"><Plus className="h-3.5 w-3.5" /> {t("action.add")}</button>
            </form>
          </div>
        </section>
      </div>

      <form onSubmit={changePassword} className="card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 text-brand-700 font-bold"><KeyRound className="h-4 w-4" /> {t("settings.changePassword")}</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="label">{t("settings.currentPassword")}</label>
            <input type="password" required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} className="input mt-1.5" />
          </div>
          <div>
            <label className="label">{t("settings.newPassword")}</label>
            <input type="password" required minLength={6} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} className="input mt-1.5" />
          </div>
          <div>
            <label className="label">{t("settings.confirmPassword")}</label>
            <input type="password" required minLength={6} value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} className="input mt-1.5" />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={savingPw} className="btn-primary">{savingPw ? t("common.loading") : t("settings.changePassword")}</button>
        </div>
      </form>

      {user?.isSuperAdmin && (
        <section className="card border-red-200 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4 flex-col sm:flex-row">
            <div>
              <div className="flex items-center gap-2 text-red-700 font-bold"><AlertTriangle className="h-4 w-4" /> {t("settings.resetAllData")}</div>
              <p className="text-sm text-slate-500 mt-2 max-w-2xl">{t("settings.resetAllDataDesc")}</p>
            </div>
            <button onClick={() => setResetOpen(true)} className="btn-secondary border-red-200 text-red-700 hover:bg-red-50 shrink-0">{t("settings.resetAllData")}</button>
          </div>
        </section>
      )}

      <Modal open={resetOpen} onClose={() => { setResetOpen(false); setResetPassword(""); setResetWord(""); }} title={t("settings.resetAllData")} subtitle={t("settings.resetAllDataDesc")}>
        <form onSubmit={resetAllData} className="p-5 sm:p-6 space-y-4">
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {t("settings.resetAllDataDesc")}
          </div>
          <div>
            <label className="label">{t("settings.resetConfirm")}</label>
            <input type="password" required value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} className="input mt-1.5" />
          </div>
          <div>
            <label className="label">{t("settings.resetType")}</label>
            <input required value={resetWord} onChange={(e) => setResetWord(e.target.value)} placeholder="RESET" className="input mt-1.5 font-mono" />
          </div>
          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => { setResetOpen(false); setResetPassword(""); setResetWord(""); }} className="btn-secondary">{t("action.cancel")}</button>
            <button type="submit" disabled={resetting || resetWord !== "RESET"} className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">{resetting ? t("common.loading") : t("settings.resetAllData")}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
