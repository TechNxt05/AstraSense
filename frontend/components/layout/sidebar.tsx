"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Radar,
  X,
} from "lucide-react";
import { NAV_ITEMS, type NavItem } from "@/lib/navigation";

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

function SidebarSection({
  title,
  items,
  pathname,
  collapsed,
  onNavigate,
}: {
  title: string;
  items: NavItem[];
  pathname: string;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <div className="space-y-1">
      {!collapsed && (
        <div className="px-3 pb-1 pt-3 text-xs font-medium text-slate-500">
          {title}
        </div>
      )}
      {items.map((item) => {
        const Icon = item.icon;
        const isActive =
          item.href === "/"
            ? pathname === "/"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.id}
            href={item.href}
            onClick={onNavigate}
            title={collapsed ? item.label : undefined}
            className={`group relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
              isActive
                ? "border border-cyan-400/30 bg-cyan-400/10 text-cyan-200"
                : "border border-transparent text-slate-300 hover:border-space-700 hover:bg-space-850 hover:text-white"
            } ${collapsed ? "justify-center px-2" : ""}`}
          >
            <Icon
              className={`h-4 w-4 shrink-0 ${
                isActive
                  ? "text-cyan-400"
                  : "text-slate-400 group-hover:text-cyan-300"
              }`}
            />
            {!collapsed && (
              <span className="flex-1 truncate font-medium">{item.label}</span>
            )}
            {!collapsed && item.status === "Experimental" && (
              <span className="rounded border border-cyan-400/30 bg-cyan-400/10 px-1.5 py-0.5 font-mono text-[9px] uppercase text-cyan-300">
                EXP
              </span>
            )}
            {collapsed && (
              <span className="pointer-events-none absolute left-full z-50 ml-2 hidden whitespace-nowrap rounded border border-space-700 bg-space-900 px-2.5 py-1 text-xs font-medium text-slate-100 shadow-lg group-hover:block">
                {item.label}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();
  const coreItems = NAV_ITEMS.filter((i) => i.section === "core");
  const moduleItems = NAV_ITEMS.filter((i) => i.section === "modules");
  const platformItems = NAV_ITEMS.filter((i) => i.section === "platform");

  const content = (
    <div className="flex h-full flex-col border-r border-space-700/80 bg-space-900/95 backdrop-blur">
      {/* Brand header */}
      <div
        className={`flex h-14 items-center border-b border-space-700/80 px-3 ${
          collapsed ? "justify-center" : "justify-between"
        }`}
      >
        <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-cyan-400/40 bg-cyan-400/10 text-cyan-300">
            <Radar className="h-4 w-4" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="font-display text-sm font-bold tracking-wider text-white">
                ASTRA-SENSE
              </div>
              <div className="truncate text-xs text-slate-400">
                Predictions, graded
              </div>
            </div>
          )}
        </Link>

        {/* Mobile close */}
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded p-1 text-slate-400 hover:bg-space-800 hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Desktop collapse */}
        {!collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            className="hidden rounded border border-space-700 bg-space-850 p-1 text-slate-400 hover:border-space-600 hover:text-white lg:inline-flex"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {collapsed && (
        <div className="hidden justify-center border-b border-space-700/80 py-2 lg:flex">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            className="rounded border border-space-700 bg-space-850 p-1 text-slate-400 hover:border-space-600 hover:text-white"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 space-y-2 overflow-y-auto px-2.5 py-3">
        <SidebarSection
          title="Forecast"
          items={coreItems}
          pathname={pathname}
          collapsed={collapsed}
          onNavigate={onCloseMobile}
        />
        <SidebarSection
          title="Streams"
          items={moduleItems}
          pathname={pathname}
          collapsed={collapsed}
          onNavigate={onCloseMobile}
        />
        <SidebarSection
          title="Trust and lab"
          items={platformItems}
          pathname={pathname}
          collapsed={collapsed}
          onNavigate={onCloseMobile}
        />
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 lg:block ${
          collapsed ? "w-16" : "w-64"
        }`}
      >
        {content}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-72 max-w-[85vw]">{content}</aside>
        </div>
      )}
    </>
  );
}
