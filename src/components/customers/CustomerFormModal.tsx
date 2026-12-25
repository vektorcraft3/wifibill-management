"use client";

import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";
import * as XLSX from "xlsx";
import { useApp } from "@/components/providers/AppProvider";
import { Modal } from "@/components/ui";

export interface CustomerFormValues {
  _id?: string;
  name: string;
  phone: string;
  alternatePhone?: string;
  wifiId: string;
  areaId: string;
  packageId: string;
  monthlyCharge: number | string;
  address: string;
  connectionDate?: string;
  dueDay: number | string;
  status: string;
  assignedCollectorId: string;
  ispUsername: string;
  ispPassword: string;
  notes: string;
}

export function CustomerFormModal({
  open,
  onClose,
  initial,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initial?: CustomerFormValues | null;
  onSaved?: () => void;
}) {
  const { t, locale, meta, refreshMeta, toast } = useApp();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<CustomerFormValues>({
    name: "", phone: "", alternatePhone: "", wifiId: "", areaId: "", packageId: "",
    monthlyCharge: "", address: "", connectionDate: "", dueDay: 10, status: "active",
    assignedCollectorId: "", ispUsername: "", ispPassword: "", notes: "",
  });

  useEffect(() => {
    if (!open) return;
    setForm(
      initial
        ? {
            name: initial.name,
            phone: initial.phone,
            alternatePhone: initial.alternatePhone || "",
            wifiId: initial.wifiId,
            areaId: initial.areaId,
            packageId: initial.packageId || "",
            monthlyCharge: initial.monthlyCharge,
            address: initial.address,
            connectionDate: initial.connectionDate ? String(initial.connectionDate).slice(0, 10) : "",
            dueDay: initial.dueDay ?? 10,
            status: initial.status,
            assignedCollectorId: initial.assignedCollectorId || "",
            ispUsername: initial.ispUsername || "",
            ispPassword: initial.ispPassword || "",
            notes: initial.notes || "",
          }
        : {
            name: "", phone: "", alternatePhone: "", wifiId: meta?.suggestedWifiId || "",
            areaId: "", packageId: "", monthlyCharge: "", address: "",
            connectionDate: new Date().toISOString().slice(0, 10), dueDay: 10, status: "active",
            assignedCollectorId: "", ispUsername: "", ispPassword: "", notes: "",
          }
    );
  }, [open, initial, meta]);

  const set = (key: keyof CustomerFormValues, value: string | number) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        wifiId: form.wifiId.toUpperCase().trim(),
        areaId: form.areaId || null,
        packageId: form.packageId || null,
        assignedCollectorId: form.assignedCollectorId || null,
        monthlyCharge: form.monthlyCharge === "" ? 0 : Number(form.monthlyCharge),
        dueDay: form.dueDay === "" ? 10 : Number(form.dueDay),
      };
      const res = await fetch(initial?._id ? `/api/customers/${initial._id}` : "/api/customers", {
        method: initial?._id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save customer");
      toast(initial?._id ? t("customer.updated") : t("customer.created"));
      await refreshMeta();
      onSaved?.();
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : t("toast.error"), "error");
    } finally {
      setSaving(false);
    }
  }

  function downloadSample() {
    const rows = [{
      name: "Abdullah Rahman", phone: "01712000001", wifiId: "NB-2001",
      address: "House 12, Road 3, Mirpur 10, Dhaka",
      ispUsername: "abdullah@isp", ispPassword: "01712000001",
      area: meta?.areas[0]?.name || "Mirpur",
      package: meta?.packages[0]?.speedLabel || "10 Mbps", monthlyCharge: meta?.packages[0]?.monthlyPrice || 800,
      dueDay: 10, status: "active",
      connectionDate: new Date().toISOString().slice(0, 10), collector: "", notes: "",
    }];
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Customers");
    XLSX.writeFile(wb, "netbill-customers-sample.csv", { bookType: "csv" });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial?._id ? t("customer.editTitle") : t("customer.newTitle")}
      subtitle={initial?._id ? undefined : t("customer.newSub")}
      wide
    >
      <form onSubmit={submit} className="p-5 sm:p-6">
        {!initial?._id && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-100 bg-brand-50/60 px-3 py-2.5">
            <p className="text-xs text-brand-800">{t("import.subtitle")}</p>
            <button type="button" onClick={downloadSample} className="btn-secondary py-1.5 px-3 text-xs">
              <Download className="h-3.5 w-3.5" /> {t("action.downloadSample")}
            </button>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label">{t("customer.fullName")} *</label>
            <input required value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Abdullah Rahman" className="input mt-1.5" />
          </div>
          <div>
            <label className="label">{t("customer.mobile")} *</label>
            <input required value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="01XXXXXXXXX" className="input mt-1.5" />
          </div>
          <div>
            <label className="label">{t("customer.wifiId")}</label>
            <div className="flex gap-2 mt-1.5">
              <input value={form.wifiId} onChange={(e) => set("wifiId", e.target.value.toUpperCase())} placeholder="NB-1285" className="input font-mono uppercase" />
              {!initial?._id && (
                <button type="button" onClick={() => set("wifiId", meta?.suggestedWifiId || "")} className="shrink-0 rounded-xl border border-brand-200 bg-brand-50 px-3 text-xs font-semibold text-brand-700 hover:bg-brand-100">
                  {t("action.suggestId")}
                </button>
              )}
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="label">{t("customer.address")}</label>
            <input value={form.address} onChange={(e) => set("address", e.target.value)} placeholder="House, road, area, city" className="input mt-1.5" />
          </div>
          <div>
            <label className="label">{t("customer.ispUsername")}</label>
            <input value={form.ispUsername} onChange={(e) => set("ispUsername", e.target.value)} placeholder="username@isp" className="input mt-1.5" />
          </div>
          <div>
            <label className="label">{t("customer.ispPassword")}</label>
            <input value={form.ispPassword} onChange={(e) => set("ispPassword", e.target.value)} placeholder="ISP password" className="input mt-1.5" />
          </div>
          <div>
            <label className="label">{t("customer.area")}</label>
            <select value={form.areaId} onChange={(e) => set("areaId", e.target.value)} className="input mt-1.5">
              <option value="">—</option>
              {meta?.areas.map((a) => (
                <option key={a._id} value={a._id}>{locale === "bn" ? a.nameBn || a.name : a.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">{t("customer.package")}</label>
            <select
              value={form.packageId}
              onChange={(e) => {
                const pkg = meta?.packages.find((p) => p._id === e.target.value);
                setForm((prev) => ({ ...prev, packageId: e.target.value, monthlyCharge: pkg?.monthlyPrice ?? prev.monthlyCharge }));
              }}
              className="input mt-1.5"
            >
              <option value="">—</option>
              {meta?.packages.map((p) => (
                <option key={p._id} value={p._id}>{p.speedLabel} — ৳ {p.monthlyPrice}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">{t("customer.monthlyCharge")}</label>
            <input type="number" min="0" value={form.monthlyCharge} onChange={(e) => set("monthlyCharge", e.target.value)} placeholder="800" className="input mt-1.5" />
          </div>
          <div>
            <label className="label">{t("customer.alternatePhone")}</label>
            <input value={form.alternatePhone || ""} onChange={(e) => set("alternatePhone", e.target.value)} placeholder="01XXXXXXXXX" className="input mt-1.5" />
          </div>
          <div>
            <label className="label">{t("customer.connectionDate")}</label>
            <input type="date" value={form.connectionDate} onChange={(e) => set("connectionDate", e.target.value)} className="input mt-1.5" />
          </div>
          <div>
            <label className="label">{t("customer.dueDay")}</label>
            <input type="number" min="1" max="28" value={form.dueDay} onChange={(e) => set("dueDay", e.target.value)} className="input mt-1.5" />
          </div>
          <div>
            <label className="label">{t("customer.status")}</label>
            <select value={form.status} onChange={(e) => set("status", e.target.value)} className="input mt-1.5">
              {(["active", "suspended", "disconnected", "pending"] as const).map((s) => (
                <option key={s} value={s}>{t(`status.${s}` as "status.active")}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">{t("customer.collector")}</label>
            <select value={form.assignedCollectorId} onChange={(e) => set("assignedCollectorId", e.target.value)} className="input mt-1.5">
              <option value="">—</option>
              {meta?.collectors.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label">{t("customer.notes")}</label>
            <textarea rows={2} value={form.notes} onChange={(e) => set("notes", e.target.value)} className="input mt-1.5 resize-none" />
          </div>
        </div>
        <div className="flex justify-end gap-2.5 mt-6 pt-4 border-t border-slate-100">
          <button type="button" onClick={onClose} className="btn-secondary">{t("action.cancel")}</button>
          <button type="submit" disabled={saving} className="btn-primary">{saving ? t("common.loading") : t("action.save")}</button>
        </div>
      </form>
    </Modal>
  );
}
