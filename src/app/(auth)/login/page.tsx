"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Wifi, ShieldCheck, BarChart3, Smartphone, ArrowRight, Loader2 } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { LanguageToggle } from "@/components/ui";

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <LoginContent />
    </Suspense>
  );
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, locale, setUser } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const nextPath = searchParams.get("next");
  const redirectTo = nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/dashboard";

  async function signIn(endpoint: string, body?: unknown) {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("login.error"));
      setUser(data.user);
      router.push(redirectTo);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("login.error"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white">
      <div className="relative hidden lg:flex lg:w-[52%] flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-900 via-brand-700 to-brand-600 p-12 text-white">
        <div className="absolute -top-32 -right-24 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-40 -left-20 h-[28rem] w-[28rem] rounded-full bg-brand-400/20 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-white/15 backdrop-blur border border-white/20 grid place-items-center">
            <Wifi className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xl font-bold tracking-tight">{t("app.name")}</div>
            <div className="text-xs text-white/70">{t("app.subtitle")}</div>
          </div>
        </div>

        <div className="relative max-w-lg space-y-6">
          <h1 className="text-4xl font-bold leading-tight tracking-tight">{t("login.title")}</h1>
          <p className="text-base text-white/80">{t("login.subtitle")}</p>
          <div className="space-y-3 pt-2">
            {[
              { icon: ShieldCheck, bn: "গ্রাহক ও WiFi আইডি সুরক্ষিত ব্যবস্থাপনা", en: "Secure customer & WiFi ID management" },
              { icon: BarChart3, bn: "মাসিক বিল, আদায় ও বাকির সঠিক হিসাব", en: "Accurate billing, collection & due ledger" },
              { icon: Smartphone, bn: "মোবাইলে দ্রুত কালেকশন ও ফলোআপ", en: "Fast mobile collection & follow-up" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.en} className="flex items-center gap-3 rounded-xl bg-white/10 backdrop-blur px-4 py-3 border border-white/10">
                  <Icon className="h-5 w-5 text-white/90 shrink-0" />
                  <span className="text-sm text-white/90">{locale === "bn" ? item.bn : item.en}</span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="relative text-xs text-white/50">© {new Date().getFullYear()} NetBill ISP · Dhaka, Bangladesh</div>
      </div>

      <div className="flex-1 flex flex-col p-5 sm:p-10">
        <div className="flex items-center justify-between">
          <div className="flex lg:hidden items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-brand-600 text-white grid place-items-center shadow-sm">
              <Wifi className="h-5 w-5" />
            </div>
            <div className="font-bold text-lg text-slate-900">{t("app.name")}</div>
          </div>
          <div className="ml-auto"><LanguageToggle /></div>
        </div>

        <div className="flex-1 flex items-center justify-center py-10">
          <div className="w-full max-w-md">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">{t("login.title")}</h2>
            <p className="text-sm text-slate-500 mt-2">{t("login.subtitle")}</p>

            <form
              onSubmit={(e) => { e.preventDefault(); void signIn("/api/auth/login", { email, password }); }}
              className="mt-8 space-y-4"
            >
              <div>
                <label className="label">{t("login.email")}</label>
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input mt-1.5" autoComplete="username" />
              </div>
              <div>
                <label className="label">{t("login.password")}</label>
                <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="input mt-1.5" autoComplete="current-password" />
              </div>
              {error && <div className="rounded-xl bg-red-50 border border-red-100 px-3.5 py-2.5 text-sm text-red-600">{error}</div>}
              <button type="submit" disabled={loading} className="btn-primary w-full py-3">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {t("login.submit")} <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-200" /></div>
              <div className="relative flex justify-center"><span className="bg-white px-3 text-xs text-slate-400">Demo</span></div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
