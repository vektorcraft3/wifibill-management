"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Wifi, Menu, X, Search, Bell, LogOut, Sparkles, ChevronRight,
  LayoutDashboard, Users, ClockAlert, Wallet, MoreHorizontal,
  ReceiptText, BarChart3, ShieldCheck, Settings, Globe,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { LanguageToggle, Spinner, ToastStack } from "@/components/ui";
import { WORKSPACE_NAV, ADMIN_NAV, pageTitleKey } from "@/components/layout/nav-config";
import { cn, formatLocalizedNumber } from "@/lib/utils/format";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t, locale, user, setUser, meta } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [navigating, setNavigating] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => { setNavigating(false); }, [pathname]);

  const startNav = () => {
    setNavigating(true);
    window.setTimeout(() => setNavigating(false), 8000);
  };

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const navItem = (item: (typeof WORKSPACE_NAV)[number], mobile = false) => {
    const active = pathname === item.href || pathname.startsWith(item.href + "/");
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => { startNav(); setSidebarOpen(false); setMoreOpen(false); }}
        className={cn(
          "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition",
          active
            ? "bg-brand-50 text-brand-700 font-semibold"
            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
          mobile && "justify-center flex-col gap-1 py-2 px-1 text-[10px] rounded-xl"
        )}
      >
        <Icon className={cn(mobile ? "h-5 w-5" : "h-[18px] w-[18px]", active ? "text-brand-600" : "text-slate-400")} />
        <span className={mobile ? "leading-tight" : ""}>{t(item.key)}</span>
        {!mobile && item.href === "/customers" && meta && (
          <span className="ml-auto text-xs text-slate-400">{formatLocalizedNumber(meta.customerCount, locale)}</span>
        )}
        {!mobile && item.href === "/due" && meta && meta.overdueCount > 0 && (
          <span className="ml-auto rounded-full bg-red-100 text-red-600 px-2 py-0.5 text-xs font-semibold">
            {formatLocalizedNumber(meta.overdueCount, locale)}
          </span>
        )}
      </Link>
    );
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-20 flex items-center gap-3 px-6 border-b border-slate-100 shrink-0">
        <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white grid place-items-center shadow-md shadow-brand-200">
          <Wifi className="h-5 w-5" strokeWidth={2.2} />
        </div>
        <div>
          <div className="font-bold text-lg tracking-tight text-slate-900 leading-tight">{t("app.name")}</div>
          <div className="text-[11px] text-slate-400">{t("app.subtitle")}</div>
        </div>
        <button onClick={() => setSidebarOpen(false)} className="ml-auto lg:hidden text-slate-400 p-1">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto table-scroll py-4">
        <div className="px-6 pb-2 text-[10px] font-bold tracking-[.14em] text-slate-400 uppercase">{t("nav.workspace")}</div>
        <nav className="px-3 space-y-1">{WORKSPACE_NAV.map((item) => navItem(item))}</nav>
        <div className="px-6 pt-6 pb-2 text-[10px] font-bold tracking-[.14em] text-slate-400 uppercase">{t("nav.administration")}</div>
        <nav className="px-3 space-y-1">{ADMIN_NAV.map((item) => navItem(item))}</nav>
      </div>

      <div className="p-4 shrink-0 border-t border-slate-100">
        <div className="rounded-2xl bg-brand-50 p-4 border border-brand-100/80">
          <div className="flex items-center gap-2 text-brand-800 font-semibold text-sm">
            <Sparkles className="h-4 w-4 text-brand-600" /> {t("dashboard.tipTitle")}
          </div>
          <p className="text-xs text-brand-700/80 mt-2 leading-5">{t("dashboard.tipText")}</p>
          <Link href="/due" onClick={() => { startNav(); setSidebarOpen(false); }} className="text-xs font-semibold text-brand-700 inline-flex items-center gap-1 mt-3 hover:text-brand-900">
            {t("dashboard.tipLink")} <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="flex items-center gap-3 px-2 pt-4">
          <div className="h-9 w-9 rounded-full bg-brand-100 text-brand-700 grid place-items-center text-xs font-bold shrink-0">
            {(user?.name || "A").split(" ").map((s) => s[0]).slice(0, 2).join("")}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-800 truncate">{user?.name}</div>
            <div className="text-xs text-slate-400 truncate">{locale === "bn" ? user?.roles[0]?.nameBn : user?.roles[0]?.name}</div>
          </div>
          <button onClick={logout} disabled={loggingOut} title={t("nav.logout")} className="ml-auto p-2 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50">
            {loggingOut ? <Spinner size="sm" /> : <LogOut className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex">
      {navigating && <div className="fixed top-0 left-0 right-0 h-0.5 z-[100] bg-brand-500 animate-pulse" />}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 transition-transform duration-200 lg:translate-x-0 lg:static lg:flex lg:flex-col",
        sidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        {sidebarContent}
      </aside>
      {sidebarOpen && (
        <div onClick={() => setSidebarOpen(false)} className="fixed inset-0 z-40 bg-slate-900/35 lg:hidden" />
      )}

      <main className="flex-1 min-w-0 pb-20 lg:pb-0">
        <header className="h-20 bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-30 flex items-center justify-between px-4 sm:px-7 lg:px-9 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-slate-100 text-slate-600" aria-label="Menu">
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="text-[11px] text-slate-400 hidden sm:block">{t("header.workspace")}</div>
              <h1 className="font-bold text-lg sm:text-xl text-slate-900 truncate flex items-center gap-2">
                {t(pageTitleKey(pathname))}
                {navigating && <Spinner size="xs" />}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startNav();
                router.push(`/customers?q=${encodeURIComponent(search)}`);
              }}
              className="hidden md:flex items-center gap-2 text-sm text-slate-500 border border-slate-200 rounded-xl px-3 py-2 bg-slate-50/60 w-56 xl:w-64"
            >
              <Search className="h-4 w-4 text-slate-400 shrink-0" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("header.search")}
                className="bg-transparent outline-none w-full text-sm placeholder:text-slate-400"
              />
            </form>
            <Link href="/due" onClick={startNav} className="relative p-2 text-slate-500 hover:bg-slate-100 rounded-lg" aria-label={t("header.notifications")}>
              <Bell className="h-[18px] w-[18px]" />
              {!!meta?.overdueCount && <span className="absolute top-1 right-1 h-2 w-2 bg-red-500 rounded-full" />}
            </Link>
            <LanguageToggle compact />
            <div className="hidden sm:block h-8 border-l border-slate-200" />
            <div className="hidden sm:flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-brand-100 text-brand-700 grid place-items-center text-xs font-bold">
                {(user?.name || "A").split(" ").map((s) => s[0]).slice(0, 2).join("")}
              </div>
              <span className="text-sm font-medium text-slate-700 max-w-[100px] truncate">{user?.name?.split(" ")[0]}</span>
            </div>
          </div>
        </header>

        <div className="p-4 sm:p-7 lg:p-9 max-w-[1600px] mx-auto space-y-6 sm:space-y-7">
          {children}
        </div>
      </main>

      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 shadow-[0_-4px_20px_rgba(15,23,42,.04)] pb-safe">
        <div className="grid grid-cols-5 items-center h-16 px-1">
          {[
            { href: "/dashboard", key: "nav.dashboard" as const, icon: LayoutDashboard },
            { href: "/customers", key: "nav.customers" as const, icon: Users },
            { href: "/due", key: "nav.due" as const, icon: ClockAlert, badge: meta?.overdueCount },
            { href: "/payments", key: "nav.payments" as const, icon: Wallet },
          ].map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={startNav}
                className={cn("relative flex flex-col items-center justify-center gap-1 h-full text-[10px] font-medium transition", active ? "text-brand-600" : "text-slate-400")}
              >
                {active && <span className="absolute top-0 h-0.5 w-10 rounded-full bg-brand-600" />}
                <Icon className="h-5 w-5" strokeWidth={active ? 2.3 : 1.9} />
                <span className="leading-none">{t(item.key)}</span>
                {!!item.badge && (
                  <span className="absolute top-2 right-[22%] h-4 min-w-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-bold grid place-items-center">
                    {item.badge > 99 ? "99+" : formatLocalizedNumber(item.badge, locale)}
                  </span>
                )}
              </Link>
            );
          })}
          <button
            onClick={() => setMoreOpen(true)}
            className={cn("relative flex flex-col items-center justify-center gap-1 h-full text-[10px] font-medium transition", moreOpen ? "text-brand-600" : "text-slate-400")}
          >
            <MoreHorizontal className="h-5 w-5" />
            <span className="leading-none">{t("nav.more")}</span>
          </button>
        </div>
      </nav>

      {moreOpen && (
        <div className="lg:hidden fixed inset-0 z-[60] bg-slate-900/40 animate-fade-in" onClick={() => setMoreOpen(false)}>
          <div className="absolute bottom-0 inset-x-0 bg-white rounded-t-3xl shadow-pop pb-safe animate-slide-up" onClick={(e) => e.stopPropagation()}>
            <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mt-3" />
            <div className="px-5 pt-4 pb-6">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">{t("nav.more")}</div>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { href: "/billing", key: "nav.billing" as const, icon: ReceiptText },
                  { href: "/reports", key: "nav.reports" as const, icon: BarChart3 },
                  { href: "/staff", key: "nav.staff" as const, icon: ShieldCheck },
                  { href: "/settings", key: "nav.settings" as const, icon: Settings },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => { startNav(); setMoreOpen(false); }}
                      className="flex items-center gap-3 rounded-xl border border-slate-200 p-3.5 text-sm font-medium text-slate-700 hover:bg-brand-50 hover:border-brand-200 hover:text-brand-700"
                    >
                      <Icon className="h-5 w-5 text-brand-600" /> {t(item.key)}
                    </Link>
                  );
                })}
              </div>
              <div className="flex items-center justify-between gap-3 mt-5 pt-4 border-t border-slate-100">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Globe className="h-4 w-4" /> {locale === "bn" ? "ভাষা" : "Language"}
                </div>
                <LanguageToggle />
              </div>
              <button onClick={logout} disabled={loggingOut} className="mt-3 w-full flex items-center justify-center gap-2 rounded-xl border border-red-100 bg-red-50 py-2.5 text-sm font-semibold text-red-600 disabled:opacity-50">
                {loggingOut ? <Spinner size="sm" /> : <LogOut className="h-4 w-4" />} {t("nav.logout")}
              </button>
            </div>
          </div>
        </div>
      )}

      <ToastStack />
    </div>
  );
}
