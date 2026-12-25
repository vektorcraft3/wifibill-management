"use client";

import React, { useState } from "react";
import * as XLSX from "xlsx";
import { Download, Upload } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { Modal } from "@/components/ui";

function downloadSample() {
  const rows = [
    {
      name: "Abdullah Rahman",
      phone: "01712000001",
      wifiId: "NB-2001",
      address: "House 12, Road 3, Mirpur 10, Dhaka",
      username: "abdullah@isp",
      password: "01712000001",
      area: "Mirpur",
      package: "15 Mbps",
      monthlyCharge: 500,
      dueDay: 10,
      status: "active",
      connectionDate: "2026-01-01",
      collector: "karim@netbill.local",
      notes: "Sample row - delete before upload",
    },
    {
      name: "Nusrat Jahan",
      phone: "01812000002",
      wifiId: "NB-2002",
      area: "Uttara",
      package: "20 Mbps",
      monthlyCharge: 1200,
      address: "House 5, Sector 7, Uttara, Dhaka",
      dueDay: 10,
      status: "active",
      connectionDate: "2026-01-01",
      collector: "",
      notes: "",
    },
  ];
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = [
    { wch: 20 }, { wch: 15 }, { wch: 10 }, { wch: 14 }, { wch: 12 }, { wch: 14 },
    { wch: 34 }, { wch: 8 }, { wch: 10 }, { wch: 14 }, { wch: 22 }, { wch: 28 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Customers");
  XLSX.writeFile(wb, "netbill-customers-sample.csv", { bookType: "csv" });
}

export function ImportCustomersModal({ open, onClose, onImported }: { open: boolean; onClose: () => void; onImported: () => void }) {
  const { t, toast, refreshMeta } = useApp();
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ created: number; failed: number; errors: { row: number; message: string }[] } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) { toast(t("import.noFile"), "error"); return; }
    setBusy(true);
    setResult(null);
    try {
      const data = await file.arrayBuffer();
      const wb = XLSX.read(data, { type: "array" });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
      const res = await fetch("/api/customers/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || t("toast.error"));
      setResult(payload);
      toast(t("import.result", { created: payload.created, failed: payload.failed }), payload.failed ? "error" : "success");
      if (payload.created > 0) { await refreshMeta(); onImported(); }
    } catch (err) {
      toast(err instanceof Error ? err.message : t("toast.error"), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={() => { setFile(null); setResult(null); onClose(); }} title={t("import.title")} subtitle={t("import.subtitle")}>
      <form onSubmit={submit} className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={downloadSample} className="btn-secondary">
            <Download className="h-4 w-4" /> {t("action.downloadSample")}
          </button>
        </div>

        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
          <label className="label block mb-2">{t("action.chooseFile")}</label>
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={(e) => { setFile(e.target.files?.[0] || null); setResult(null); }}
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brand-700 hover:file:bg-brand-100"
          />
          <p className="mt-2 text-xs text-slate-400">Required: name, phone. Optional: wifiId, address, username, password, area, package, monthlyCharge, dueDay, status, connectionDate, collector, notes</p>
        </div>

        {result && (
          <div className={`rounded-xl border px-4 py-3 text-sm ${result.failed ? "border-amber-200 bg-amber-50 text-amber-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
            <div className="font-semibold">{t("import.result", { created: result.created, failed: result.failed })}</div>
            {result.errors.length > 0 && (
              <div className="mt-2">
                <div className="font-medium mb-1">{t("import.failedRows")}</div>
                <ul className="list-disc pl-5 space-y-0.5 text-xs max-h-40 overflow-auto">
                  {result.errors.map((e, i) => <li key={i}>Row {e.row}: {e.message}</li>)}
                </ul>
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
          <button type="button" onClick={() => { setFile(null); setResult(null); onClose(); }} className="btn-secondary">{t("action.close")}</button>
          <button type="submit" disabled={busy || !file} className="btn-primary"><Upload className="h-4 w-4" /> {busy ? t("action.uploading") : t("action.importCsv")}</button>
        </div>
      </form>
    </Modal>
  );
}
