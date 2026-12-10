"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  Cake,
  CalendarClock,
  CalendarRange,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  Home,
  ImagePlus,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageCircleQuestion,
  MessagesSquare,
  Monitor,
  Network,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  Smartphone,
  Star,
  User,
  Users,
  Wallet,
  Wifi,
  X,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { OrgTree, type OrgPerson } from "@/components/org-tree";
import { Avatar, Card, Chip } from "@/components/ui";

type Mode = "live" | "sandbox";
type LayoutMode = "parallel" | "android-grid";
type SandboxScreen = "dashboard" | "login" | "attendance" | "requests" | "org" | "profile" | "notifications" | "sidebar" | "team";
type RoleKey = "employee" | "manager" | "admin" | "super_admin";

const ROLE_PILLS: { key: RoleKey; label: string }[] = [
  { key: "employee", label: "Employee" },
  { key: "manager", label: "Manager" },
  { key: "admin", label: "HR Admin" },
  { key: "super_admin", label: "Super Admin" },
];

const SANDBOX_OFFICES = [
  { id: "pune", name: "Pune HQ · Baner", lat: 18.559, lng: 73.7868, radius: 150 },
  { id: "mumbai", name: "Mumbai Studio · BKC", lat: 19.0653, lng: 72.8682, radius: 250 },
];

const LIVE_ROUTES = [
  { href: "/", label: "Home Dashboard" },
  { href: "/attendance", label: "Attendance" },
  { href: "/leave", label: "Requests · Leave" },
  { href: "/wfh", label: "Requests · WFH" },
  { href: "/expenses", label: "Requests · Expenses" },
  { href: "/notifications", label: "Notifications" },
  { href: "/me", label: "My Profile & Salary" },
  { href: "/badges", label: "Badges" },
  { href: "/team", label: "My Team" },
  { href: "/approvals", label: "Approvals" },
  { href: "/people", label: "People" },
  { href: "/org", label: "Org Chart" },
  { href: "/admin", label: "Admin" },
  { href: "/login", label: "Login" },
];

const SANDBOX_SCREENS: { key: SandboxScreen; label: string }[] = [
  { key: "dashboard", label: "Dashboard" },
  { key: "login", label: "Login" },
  { key: "attendance", label: "Attendance" },
  { key: "requests", label: "Requests" },
  { key: "notifications", label: "Notifications" },
  { key: "org", label: "Org Chart" },
  { key: "profile", label: "Profile & Salary" },
  { key: "sidebar", label: "Sidebar Drawer" },
  { key: "team", label: "Team & Approvals" },
];

const SAMPLE_ORG: OrgPerson[] = [
  { id: "1", full_name: "Nahush Kale", designation: "Founder & CEO", department: "Leadership", email: "nahush@venxr.com", phone: "+91 98220 10001", photo_url: null, manager_id: null },
  { id: "2", full_name: "Neha Joshi", designation: "Engineering Lead", department: "Engineering", email: "neha@venxr.com", phone: "+91 98220 10002", photo_url: null, manager_id: "1" },
  { id: "3", full_name: "Priya Deshmukh", designation: "People & HR", department: "Operations", email: "priya@venxr.com", phone: "+91 98220 10003", photo_url: null, manager_id: "1" },
  { id: "4", full_name: "Harshal Nimje", designation: "Product Engineer", department: "Engineering", email: "harshal@venxr.com", phone: "+91 98220 10004", photo_url: null, manager_id: "2" },
  { id: "5", full_name: "Rohan Sharma", designation: "Frontend Engineer", department: "Engineering", email: "rohan@venxr.com", phone: "+91 98220 10005", photo_url: null, manager_id: "2" },
  { id: "6", full_name: "Aarav Kulkarni", designation: "HR Coordinator", department: "Operations", email: "aarav@venxr.com", phone: "+91 98220 10006", photo_url: null, manager_id: "3" },
];

export function PreviewStudio() {
  const [mode, setMode] = useState<Mode>("live");
  const [layout, setLayout] = useState<LayoutMode>("parallel");
  const [route, setRoute] = useState("/");
  const [screen, setScreen] = useState<SandboxScreen>("dashboard");
  const [role, setRole] = useState<RoleKey>("manager");
  const [reloadKey, setReloadKey] = useState(0);

  return (
    <div className="min-h-dvh bg-[#eef2fb] text-graphite">
      {/* Studio Control Bar */}
      <header className="sticky top-0 z-30 border-b border-lavender bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex size-9 items-center justify-center rounded-full bg-arctic text-navy ring-1 ring-lavender transition-colors hover:bg-lavender"
              title="Back to app"
            >
              <ArrowLeft className="size-4" strokeWidth={2.2} />
            </Link>
            <Logo size={24} />
            <span className="hidden rounded-full bg-lavender/80 px-3 py-1 text-[11px] font-bold text-navy sm:inline-flex">
              Parallel Preview
            </span>
          </div>

          {/* Mode + Layout Switchers */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-full bg-arctic p-1 ring-1 ring-lavender">
              <button
                type="button"
                onClick={() => setMode("live")}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  mode === "live" ? "bg-navy text-white" : "text-navy/75 hover:text-navy"
                }`}
              >
                Live App (Your Edits)
              </button>
              <button
                type="button"
                onClick={() => setMode("sandbox")}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  mode === "sandbox" ? "bg-navy text-white" : "text-navy/75 hover:text-navy"
                }`}
              >
                No-Login Sandbox
              </button>
            </div>

            <div className="flex rounded-full bg-arctic p-1 ring-1 ring-lavender">
              <button
                type="button"
                onClick={() => setLayout("parallel")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                  layout === "parallel" ? "bg-navy text-white" : "text-navy/75 hover:text-navy"
                }`}
              >
                <Monitor className="size-3.5" strokeWidth={2} />
                <Smartphone className="size-3.5" strokeWidth={2} />
                Parallel
              </button>
              <button
                type="button"
                onClick={() => setLayout("android-grid")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                  layout === "android-grid" ? "bg-navy text-white" : "text-navy/75 hover:text-navy"
                }`}
              >
                <Smartphone className="size-3.5" strokeWidth={2} />
                Android Grid
              </button>
            </div>

            {mode === "live" && (
              <button
                type="button"
                onClick={() => setReloadKey((k) => k + 1)}
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-bold text-navy ring-1 ring-periwinkle transition-colors hover:bg-arctic"
              >
                <RefreshCw className="size-3.5" strokeWidth={2} /> Reload
              </button>
            )}
          </div>
        </div>

        {/* Sub-bar: Route picker or Sandbox screen picker */}
        <div className="border-t border-lavender/70 bg-arctic/70 px-4 py-2 sm:px-6">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2">
            {mode === "live" ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {LIVE_ROUTES.map((r) => (
                  <button
                    key={r.href}
                    type="button"
                    onClick={() => setRoute(r.href)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      route === r.href
                        ? "bg-navy text-white"
                        : "bg-white text-navy/80 ring-1 ring-lavender hover:bg-lavender/50"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                {SANDBOX_SCREENS.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setScreen(s.key)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      screen === s.key
                        ? "bg-navy text-white"
                        : "bg-white text-navy/80 ring-1 ring-lavender hover:bg-lavender/50"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}

            {mode === "sandbox" && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-navy/55">Role:</span>
                {ROLE_PILLS.map((rk) => (
                  <button
                    key={rk.key}
                    type="button"
                    onClick={() => setRole(rk.key)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      role === rk.key ? "bg-sky text-navy" : "bg-white text-graphite/70 ring-1 ring-lavender"
                    }`}
                  >
                    {rk.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Studio Canvas */}
      <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
        {mode === "live" ? (
          layout === "parallel" ? (
            <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-12">
              {/* Parallel Desktop Frame */}
              <div className="xl:col-span-8">
                <FrameLabel icon={Monitor} title={`Desktop · ${route}`} subtitle="1280 × 820 live route" />
                <div className="overflow-hidden rounded-[1.5rem] border border-periwinkle/80 bg-white shadow-venxr-lg">
                  <div className="flex h-9 items-center gap-2 border-b border-lavender bg-arctic px-4">
                    <span className="size-2.5 rounded-full bg-coral/80" />
                    <span className="size-2.5 rounded-full bg-amber/80" />
                    <span className="size-2.5 rounded-full bg-emerald/80" />
                    <span className="ml-3 rounded-full bg-white px-3 py-0.5 text-[11px] font-medium text-graphite/65 ring-1 ring-lavender">
                      {route}
                    </span>
                  </div>
                  <iframe
                    key={`desktop-${route}-${reloadKey}`}
                    src={route}
                    title={`Desktop preview of ${route}`}
                    className="h-[780px] w-full bg-arctic"
                  />
                </div>
              </div>

              {/* Parallel Android Phone Frame */}
              <div className="flex flex-col items-center xl:col-span-4">
                <FrameLabel icon={Smartphone} title={`Android · ${route}`} subtitle="390 × 844 live route" centered />
                <AndroidFrame urlLabel={route}>
                  <iframe
                    key={`android-${route}-${reloadKey}`}
                    src={route}
                    title={`Android preview of ${route}`}
                    className="h-full w-full bg-arctic"
                  />
                </AndroidFrame>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 justify-items-center gap-8 md:grid-cols-2 xl:grid-cols-3">
              {["/", "/attendance", "/leave", "/wfh", "/expenses", "/login"].map((r) => (
                <div key={r} className="flex flex-col items-center">
                  <FrameLabel icon={Smartphone} title={LIVE_ROUTES.find((x) => x.href === r)?.label ?? r} subtitle={r} centered />
                  <AndroidFrame urlLabel={r}>
                    <iframe
                      key={`grid-${r}-${reloadKey}`}
                      src={r}
                      title={`Android preview of ${r}`}
                      className="h-full w-full bg-arctic"
                    />
                  </AndroidFrame>
                </div>
              ))}
            </div>
          )
        ) : layout === "parallel" ? (
          <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-12">
            <div className="xl:col-span-8">
              <FrameLabel icon={Monitor} title={`Desktop Sandbox · ${screen}`} subtitle="Interactive component preview (no login required)" />
              <div className="overflow-hidden rounded-[1.5rem] border border-periwinkle/80 bg-arctic shadow-venxr-lg">
                <div className="flex h-9 items-center gap-2 border-b border-lavender bg-white px-4">
                  <span className="size-2.5 rounded-full bg-coral/80" />
                  <span className="size-2.5 rounded-full bg-amber/80" />
                  <span className="size-2.5 rounded-full bg-emerald/80" />
                  <span className="ml-3 rounded-full bg-arctic px-3 py-0.5 text-[11px] font-medium text-graphite/65 ring-1 ring-lavender">
                    sandbox://{screen}
                  </span>
                </div>
                <div className="min-h-[760px] p-6">
                  <SandboxView screen={screen} viewport="desktop" role={role} />
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center xl:col-span-4">
              <FrameLabel icon={Smartphone} title={`Android Sandbox · ${screen}`} subtitle="390 × 844 phone frame" centered />
              <AndroidFrame>
                <div className="h-full overflow-y-auto bg-arctic">
                  <SandboxView screen={screen} viewport="mobile" role={role} />
                </div>
              </AndroidFrame>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 justify-items-center gap-8 md:grid-cols-2 xl:grid-cols-3">
            {SANDBOX_SCREENS.map((s) => (
              <div key={s.key} className="flex flex-col items-center">
                <FrameLabel icon={Smartphone} title={s.label} subtitle="Android · 390 × 844" centered />
                <AndroidFrame>
                  <div className="h-full overflow-y-auto bg-arctic">
                    <SandboxView screen={s.key} viewport="mobile" role={role} />
                  </div>
                </AndroidFrame>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function FrameLabel({
  icon: Icon,
  title,
  subtitle,
  centered = false,
}: {
  icon: typeof Monitor;
  title: string;
  subtitle: string;
  centered?: boolean;
}) {
  return (
    <div className={`mb-3 flex items-center gap-2 ${centered ? "justify-center text-center" : ""}`}>
      <span className="flex size-7 items-center justify-center rounded-lg bg-white text-navy ring-1 ring-lavender">
        <Icon className="size-4" strokeWidth={2} />
      </span>
      <div>
        <p className="font-heading text-xs font-bold text-navy">{title}</p>
        <p className="text-[11px] text-graphite/60">{subtitle}</p>
      </div>
    </div>
  );
}

function AndroidFrame({ children, urlLabel }: { children: React.ReactNode; urlLabel?: string }) {
  return (
    <div className="relative flex h-[844px] w-[390px] max-w-full flex-col overflow-hidden rounded-[2.75rem] border-[8px] border-[#0e1033] bg-arctic shadow-[0_24px_60px_-15px_rgba(5,5,69,0.35)] ring-1 ring-navy/20">
      {/* Android Status Bar */}
      <div className="relative z-20 flex h-8 shrink-0 items-center justify-between bg-navy px-6 text-[11px] font-semibold text-white">
        <span>9:41</span>
        <span className="absolute left-1/2 top-2 size-3 -translate-x-1/2 rounded-full bg-[#02021e] ring-1 ring-white/15" aria-hidden />
        <span className="flex items-center gap-1.5">
          {urlLabel && <span className="hidden text-[10px] text-sky/80 sm:inline">{urlLabel}</span>}
          <Wifi className="size-3.5" strokeWidth={2.2} />
          <span className="inline-flex h-2.5 w-4 items-center rounded-[2px] border border-white/80 p-[1px]">
            <span className="h-full w-3 bg-white" />
          </span>
        </span>
      </div>

      {/* Screen Viewport */}
      <div className="relative flex-1 overflow-hidden">{children}</div>

      {/* Android Gesture Bar */}
      <div className="flex h-5 shrink-0 items-center justify-center bg-navy/95">
        <span className="h-1 w-28 rounded-full bg-white/55" aria-hidden />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Interactive No-Login Sandbox Views (100% Venxr Appendix A Theme)           */
/* -------------------------------------------------------------------------- */

function SandboxView({ screen, viewport, role }: { screen: SandboxScreen; viewport: "mobile" | "desktop"; role: RoleKey }) {
  const [checkedIn, setCheckedIn] = useState(true);
  const [reqTab, setReqTab] = useState<"leave" | "wfh" | "expense">("expense");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [salaryWindowDemo, setSalaryWindowDemo] = useState<"locked" | "open">("locked");
  const [officeIdx, setOfficeIdx] = useState(0);
  const [demoRadius, setDemoRadius] = useState(150);

  if (screen === "login") {
    return (
      <div className="relative flex min-h-full flex-col justify-center overflow-hidden bg-[linear-gradient(125deg,#fbfcff_0%,#f1f4fe_48%,#e1e8ff_100%)] p-5">
        <div
          className="pointer-events-none absolute -right-12 top-[45%] z-0 size-60 -translate-y-1/2 bg-[#b9c8fb]/55 sm:right-4 sm:top-1/2 sm:size-72"
          style={{
            WebkitMaskImage: "url('/brand/venxr-mark-lg.png')",
            maskImage: "url('/brand/venxr-mark-lg.png')",
            WebkitMaskSize: "contain",
            maskSize: "contain",
            WebkitMaskRepeat: "no-repeat",
            maskRepeat: "no-repeat",
            WebkitMaskPosition: "center",
            maskPosition: "center",
          }}
        />
        <svg viewBox="0 0 1440 240" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full">
          <path d="M0,150 C260,210 640,215 980,120 C1180,64 1330,42 1440,56 L1440,240 L0,240 Z" fill="#cfdafe" fillOpacity="0.6" />
          <path d="M0,185 C300,245 720,230 1070,138 C1240,94 1365,86 1440,96 L1440,240 L0,240 Z" fill="#8cc9fc" />
        </svg>
        <div className="relative z-10 max-w-sm">
          <div className="flex items-center gap-2">
            <Image src="/brand/venxr-mark.png" alt="" width={28} height={28} />
            <span className="font-heading text-2xl font-bold text-navy">venxr</span>
          </div>
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-lavender/85 px-3 py-1 text-[11px] font-semibold text-navy">
            <Users className="size-3" /> HR Platform
          </span>
          <h2 className="mt-3 font-heading text-2xl font-bold text-navy">Sign in</h2>
          <p className="mt-1 text-xs text-graphite/75">Use your Venxr work email and password.</p>
          <div className="mt-4 flex flex-col gap-3 rounded-[1.5rem] bg-white p-5 shadow-venxr">
            <div className="flex flex-col gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-navy">
                <Mail className="size-3.5" /> Work email
              </span>
              <div className="flex h-10 items-center rounded-full border border-periwinkle bg-[#f2f4fb] px-4 text-xs text-graphite/60">
                name@venxr.com
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-navy">
                <Lock className="size-3.5" /> Password
              </span>
              <div className="flex h-10 items-center justify-between rounded-full border border-periwinkle bg-[#f2f4fb] px-4 text-xs text-graphite/60">
                <span>••••••••</span>
                <Eye className="size-3.5 text-navy/70" />
              </div>
            </div>
            <button
              type="button"
              className="relative flex h-10 w-full items-center justify-center rounded-full bg-navy text-xs font-bold text-white"
            >
              Sign in <ArrowRight className="absolute right-4 size-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (screen === "sidebar") {
    const items = [
      { label: "Badges", icon: Award },
      { label: "Documents", icon: FileText },
      { label: "Org chart", icon: Network },
      { label: "Appraisal", icon: Star },
      { label: "Chats", icon: MessagesSquare },
    ];
    const more = [
      { label: "People directory", icon: Search },
      role !== "employee" && { label: "My team", icon: Users },
      role !== "employee" && { label: "Approvals", icon: CheckCircle2 },
      (role === "admin" || role === "super_admin") && { label: "Admin console", icon: Settings },
      role === "super_admin" && { label: "Office geofences (Map)", icon: MapPin },
    ].filter(Boolean) as { label: string; icon: typeof Users }[];

    return (
      <div className="flex h-full bg-navy/25">
        <div className="flex h-full w-72 flex-col bg-white shadow-2xl">
          <div className="flex h-14 items-center justify-between px-5">
            <Logo size={24} />
            <X className="size-5 text-navy" />
          </div>
          <div className="flex-1 px-3 py-2">
            <ul className="flex flex-col gap-0.5">
              {items.map((it) => (
                <li key={it.label} className="flex h-11 items-center gap-3.5 rounded-2xl px-3.5 text-sm text-graphite">
                  <it.icon className="size-5 text-navy" strokeWidth={1.85} />
                  <span>{it.label}</span>
                </li>
              ))}
            </ul>
            <p className="mb-1.5 mt-5 px-3.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-graphite/55">More</p>
            <ul className="flex flex-col gap-0.5">
              {more.map((it) => (
                <li key={it.label} className="flex h-11 items-center gap-3.5 rounded-2xl px-3.5 text-sm text-graphite">
                  <it.icon className="size-5 text-navy" strokeWidth={1.85} />
                  <span>{it.label}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="border-t border-lavender p-3">
            <div className="flex h-11 items-center gap-3.5 px-3.5 text-sm text-graphite">
              <LogOut className="size-5 text-navy" strokeWidth={1.85} />
              <span>Sign out</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (screen === "requests") {
    return (
      <div className="flex min-h-full flex-col justify-between pb-16">
        <div>
          <div className="bg-navy px-4 pb-10 pt-3 text-white">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Menu className="size-5" />
                <Avatar name="Harshal Nimje" size={34} bg="bg-sky" />
                <span className="font-heading text-lg font-bold">New request</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="flex size-8 items-center justify-center rounded-full bg-white/12">
                  <Users className="size-4" />
                </span>
                <span className="flex size-8 items-center justify-center rounded-full bg-white/12">
                  <Bell className="size-4" />
                </span>
              </div>
            </div>
          </div>

          <div className="px-4">
            <div className="-mt-6 grid grid-cols-3 gap-1 rounded-full bg-white p-1.5 shadow-venxr ring-1 ring-lavender">
              {(["leave", "wfh", "expense"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setReqTab(t)}
                  className={`rounded-full py-2 text-xs font-bold capitalize ${
                    reqTab === t ? "bg-navy text-white" : "text-navy"
                  }`}
                >
                  {t === "wfh" ? "WFH" : t}
                </button>
              ))}
            </div>

            <Card className="mt-4 p-4">
              {reqTab === "expense" ? (
                <div className="flex flex-col gap-3">
                  <p className="text-xs font-bold text-navy">Category</p>
                  <div className="flex h-11 items-center justify-between rounded-2xl border border-lavender bg-arctic/60 px-3.5 text-xs">
                    <span>Travel & cab</span>
                    <ChevronRight className="size-4 rotate-90 text-navy/60" />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <p className="mb-1 text-xs font-bold text-navy">Amount</p>
                      <div className="flex h-11 items-center rounded-2xl border border-lavender bg-arctic/60 px-3.5 text-xs font-bold text-navy">
                        ₹ 1,250
                      </div>
                    </div>
                    <div>
                      <p className="mb-1 text-xs font-bold text-navy">Date</p>
                      <div className="flex h-11 items-center rounded-2xl border border-lavender bg-arctic/60 px-3.5 text-xs">
                        10 Dec 2026
                      </div>
                    </div>
                  </div>
                  <p className="text-xs font-bold text-navy">Receipts</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="flex flex-col items-center gap-1.5 rounded-2xl bg-lavender/65 py-3 text-[11px] font-bold text-navy">
                      <span className="flex size-8 items-center justify-center rounded-full bg-navy text-white">
                        <Camera className="size-3.5" />
                      </span>
                      Take photo
                    </div>
                    <div className="flex flex-col items-center gap-1.5 rounded-2xl bg-lavender/65 py-3 text-[11px] font-bold text-navy">
                      <span className="flex size-8 items-center justify-center rounded-full bg-navy text-white">
                        <ImagePlus className="size-3.5" />
                      </span>
                      Upload gallery
                    </div>
                  </div>
                  <button type="button" className="mt-1 h-11 w-full rounded-full bg-navy text-xs font-bold text-white">
                    Send for approval
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <p className="text-xs font-bold text-navy">{reqTab === "leave" ? "Casual Leave · 11.5 left" : "WFH · 2 / 4 used"}</p>
                  <div className="grid grid-cols-3 gap-1 rounded-full bg-arctic p-1 ring-1 ring-lavender">
                    <span className="rounded-full bg-navy py-1.5 text-center text-[11px] font-bold text-white">Full day</span>
                    <span className="py-1.5 text-center text-[11px] font-bold text-navy/70">1st half</span>
                    <span className="py-1.5 text-center text-[11px] font-bold text-navy/70">2nd half</span>
                  </div>
                  <div className="flex h-11 items-center rounded-2xl border border-lavender bg-arctic/60 px-3.5 text-xs text-graphite/70">
                    14 Dec 2026 – 15 Dec 2026
                  </div>
                  <button type="button" className="h-11 w-full rounded-full bg-navy text-xs font-bold text-white">
                    Send for approval
                  </button>
                </div>
              )}
            </Card>
          </div>
        </div>
        {viewport === "mobile" && <SandboxBottomNav active="requests" />}
      </div>
    );
  }

  if (screen === "attendance") {
    return (
      <div className="flex min-h-full flex-col justify-between pb-16">
        <div>
          <div className="rounded-b-[2rem] bg-navy px-4 pb-20 pt-3 text-white">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Menu className="size-5" />
                <span className="font-heading text-lg font-bold">Attendance</span>
              </div>
              <Bell className="size-4" />
            </div>
          </div>
          <div className="relative z-10 -mt-16 flex flex-col gap-3 px-4">
            {/* Option 1: Weekly & Monthly Attendance Summary card + compact Check In/Out pill */}
            <div className="rounded-[1.75rem] bg-[linear-gradient(135deg,#050545_0%,#152175_58%,#2b52c5_100%)] p-4 text-white shadow-lg">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold">
                  <MapPin className={`size-3 ${checkedIn ? "text-emerald" : "text-amber"}`} />
                  {checkedIn ? "Inside Pune office · 4h 32m" : "Not checked in · 0m"}
                </span>
                <button
                  type="button"
                  onClick={() => setCheckedIn((v) => !v)}
                  className="inline-flex h-8 items-center gap-1 rounded-full bg-white px-3 text-[11px] font-bold text-navy shadow-sm"
                >
                  <Clock className="size-3" />
                  {checkedIn ? "Check Out" : "Check In"}
                </button>
              </div>
              <div className="mt-3 rounded-xl bg-white/10 p-3 ring-1 ring-white/15">
                <div className="flex items-baseline justify-between text-[10px]">
                  <span className="font-semibold uppercase tracking-wider text-sky">This week&apos;s hours</span>
                  <span className="font-semibold tabular-nums text-white/90">{checkedIn ? "34h 20m" : "29h 48m"} / 45h</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div className="h-full rounded-full bg-[linear-gradient(90deg,#83C2F8,#04CA95)]" style={{ width: checkedIn ? "76%" : "66%" }} />
                </div>
              </div>
              <p className="mt-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-white/65">December summary</p>
              <div className="grid grid-cols-4 gap-1.5 text-center">
                <div className="rounded-xl bg-white/12 py-2">
                  <p className="font-heading text-sm font-bold leading-none">8</p>
                  <p className="mt-1 text-[10px] text-white/75">Present</p>
                </div>
                <div className="rounded-xl bg-white/12 py-2">
                  <p className="font-heading text-sm font-bold leading-none text-sky">2</p>
                  <p className="mt-1 text-[10px] text-white/75">WFH</p>
                </div>
                <div className="rounded-xl bg-white/12 py-2">
                  <p className="font-heading text-sm font-bold leading-none text-emerald">88%</p>
                  <p className="mt-1 text-[10px] text-white/75">On-time</p>
                </div>
                <div className="rounded-xl bg-white/12 py-2">
                  <p className="font-heading text-sm font-bold leading-none text-coral">1</p>
                  <p className="mt-1 text-[10px] text-white/75">Missed</p>
                </div>
              </div>
            </div>
            {role !== "super_admin" && (
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-lavender bg-white px-3.5 py-2.5 shadow-sm">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-xl bg-amber/15 text-navy">
                    <CalendarClock className="size-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-navy">Attendance regularisation</p>
                    <p className="text-[10px] text-graphite/60">Fix missed check-in/out or late mark</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-navy px-2.5 py-1 text-[10px] font-semibold text-white">
                  Request
                  <ChevronRight className="size-3" />
                </span>
              </div>
            )}
            <Card className="p-4">
              <p className="mb-2 text-sm font-bold text-navy">Last 14 days</p>
              <div className="divide-y divide-lavender/70 text-xs">
                {[
                  { d: "Wed, 9 Dec", h: "8:54", pct: 98 },
                  { d: "Tue, 8 Dec", h: "9:05", pct: 100 },
                  { d: "Mon, 7 Dec", h: "0:00", missed: true },
                ].map((r) => (
                  <div key={r.d} className="flex items-center justify-between py-2.5">
                    <div>
                      <span className="font-medium text-graphite">{r.d}</span>
                      <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-lavender">
                        <div className={`h-full rounded-full ${r.missed ? "w-4 bg-coral" : "bg-navy"}`} style={r.missed ? undefined : { width: `${r.pct}%` }} />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {r.missed && <Chip tone="danger">Missed</Chip>}
                      <span className="font-heading font-bold text-navy">{r.h}</span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {role === "super_admin" && (() => {
              const off = SANDBOX_OFFICES[officeIdx] ?? SANDBOX_OFFICES[0];
              const d = 0.004;
              const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${off.lng - d},${off.lat - d},${off.lng + d},${off.lat + d}&layer=mapnik&marker=${off.lat},${off.lng}`;
              return (
                <Card className="flex flex-col gap-3 border border-navy/20 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-navy/60">Super Admin setup</p>
                      <p className="text-sm font-bold text-navy">Location-based attendance</p>
                    </div>
                    <span className="rounded-full bg-navy px-2.5 py-1 text-[10px] font-bold text-white">+ Add office</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SANDBOX_OFFICES.map((o, idx) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => {
                          setOfficeIdx(idx);
                          setDemoRadius(o.radius);
                        }}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                          officeIdx === idx ? "bg-navy text-white" : "bg-arctic text-navy ring-1 ring-lavender"
                        }`}
                      >
                        <MapPin className="size-3" />
                        {o.name} · {officeIdx === idx ? demoRadius : o.radius}m
                      </button>
                    ))}
                  </div>
                  <div className="relative overflow-hidden rounded-xl border border-periwinkle bg-arctic">
                    <iframe title="Sandbox office map" src={mapUrl} className="h-36 w-full border-0" />
                    <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-navy/90 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                      {off.name} · {demoRadius} m radius
                    </span>
                  </div>
                  <div className="rounded-xl bg-arctic p-2.5 ring-1 ring-lavender">
                    <div className="flex items-center justify-between text-[11px] font-bold text-navy">
                      <span>Geofence radius</span>
                      <span>{demoRadius} m</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={500}
                      step={25}
                      value={demoRadius}
                      onChange={(e) => setDemoRadius(Number(e.target.value))}
                      className="mt-1 w-full accent-navy"
                    />
                  </div>
                </Card>
              );
            })()}

            {role === "admin" && (
              <Card className="flex items-center justify-between gap-2 p-3.5 text-xs">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-navy/60">HR Attendance Controls</p>
                  <p className="font-bold text-navy">Team attendance &amp; CSV · 2 offices (view-only)</p>
                </div>
                <span className="rounded-full bg-lavender px-3 py-1 text-[10px] font-bold text-navy">Export CSV</span>
              </Card>
            )}

            {role === "manager" && (
              <Card className="flex items-center justify-between gap-2 p-3.5 text-xs">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-navy/60">Manager View</p>
                  <p className="font-bold text-navy">12 checked in today · 2 fix requests waiting</p>
                </div>
                <span className="rounded-full bg-navy px-3 py-1 text-[10px] font-bold text-white">Approvals</span>
              </Card>
            )}
          </div>
        </div>
        {viewport === "mobile" && <SandboxBottomNav active="attendance" />}
      </div>
    );
  }

  if (screen === "org") {
    return (
      <div className="flex min-h-full flex-col gap-3 p-4">
        <h2 className="font-heading text-xl font-bold text-navy">Org chart</h2>
        <OrgTree people={SAMPLE_ORG} meId="4" />
      </div>
    );
  }

  if (screen === "notifications") {
    const items = [
      {
        title: 'Neha Joshi has a question about your Casual leave on 14–15 Dec: "Can you share who is covering client calls?"',
        time: "10m ago",
        chip: "Reply needed",
        tone: "warning" as const,
        Icon: MessageCircleQuestion,
        iconCls: "bg-amber/20 text-navy",
        unread: true,
      },
      {
        title: "Today is Priya Deshmukh's birthday — send your wishes!",
        time: "8:00 AM",
        chip: "Birthday",
        tone: "badge" as const,
        Icon: Cake,
        iconCls: "bg-coral/15 text-coral",
        unread: true,
      },
      {
        title: "Your payslip for December 2026 is ready (visible 25th–5th)",
        time: "Yesterday",
        chip: "Payroll",
        tone: "success" as const,
        Icon: Wallet,
        iconCls: "bg-navy/10 text-navy",
        unread: true,
      },
      {
        title: "Missed check-out on 10 Dec — submit an attendance regularisation",
        time: "Yesterday",
        chip: "Regularise",
        tone: "danger" as const,
        Icon: CalendarClock,
        iconCls: "bg-coral/15 text-[#a3202a]",
        unread: false,
      },
      {
        title: "Neha Joshi approved your ₹1,250 claim",
        time: "9 Dec",
        chip: "Expense",
        tone: "success" as const,
        Icon: Receipt,
        iconCls: "bg-emerald/15 text-emerald",
        unread: false,
      },
      {
        title: "Nahush Kale gave you the Client hero badge",
        time: "8 Dec",
        chip: "Badge",
        tone: "badge" as const,
        Icon: Award,
        iconCls: "bg-lilac/30 text-navy",
        unread: false,
      },
    ];
    return (
      <div className="flex min-h-full flex-col gap-3 p-4">
        <h2 className="font-heading text-xl font-bold text-navy">Notifications</h2>
        <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
          {["All · 6", "Leave & Questions · 1", "Birthdays & Badges · 2", "Salary & Attendance · 2"].map((lbl, idx) => (
            <span key={lbl} className={`rounded-full px-2.5 py-1 ${idx === 0 ? "bg-navy text-white" : "bg-white text-navy ring-1 ring-lavender"}`}>
              {lbl}
            </span>
          ))}
        </div>
        <Card className="p-3">
          <ul className="divide-y divide-lavender/75">
            {items.map((it) => (
              <li key={it.title} className="flex items-start gap-2.5 py-2.5 text-xs">
                <span className={`relative flex size-8 shrink-0 items-center justify-center rounded-xl ${it.iconCls}`}>
                  <it.Icon className="size-4" />
                  {it.unread && <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-navy ring-2 ring-white" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`leading-snug ${it.unread ? "font-semibold text-navy" : "text-graphite/80"}`}>{it.title}</p>
                  <div className="mt-1 flex items-center gap-2 text-[10px] text-graphite/55">
                    <span>{it.time}</span>
                    <Chip tone={it.tone}>{it.chip}</Chip>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    );
  }

  if (screen === "profile") {
    const isSuperAdmin = role === "super_admin";
    const isHr = role === "admin" || isSuperAdmin;
    const windowOpen = salaryWindowDemo === "open";
    const canSeeSalary = isHr || windowOpen;

    return (
      <div className="flex min-h-full flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-xl font-bold text-navy">
            {isSuperAdmin ? "Super Admin Profile" : isHr ? "HR Admin Profile" : role === "manager" ? "Manager Profile" : "My profile"}
          </h2>
          <div className="inline-flex rounded-full bg-lavender/70 p-0.5 text-[10px] font-bold">
            <button
              type="button"
              onClick={() => setSalaryWindowDemo("locked")}
              className={`rounded-full px-2.5 py-1 ${salaryWindowDemo === "locked" ? "bg-navy text-white" : "text-navy"}`}
            >
              11th Dec (6–24)
            </button>
            <button
              type="button"
              onClick={() => setSalaryWindowDemo("open")}
              className={`rounded-full px-2.5 py-1 ${salaryWindowDemo === "open" ? "bg-navy text-white" : "text-navy"}`}
            >
              28th Dec (25–5)
            </button>
          </div>
        </div>

        <Card className="flex items-center gap-3 p-4">
          <Avatar name={isHr ? "Rohan Sharma" : "Harshal Nimje"} size={44} bg="bg-periwinkle" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-navy">{isHr ? "Rohan Sharma" : "Harshal Nimje"}</p>
            <p className="text-xs text-graphite/65">
              {isSuperAdmin
                ? "Viewing any profile · Full company, office & role authority"
                : isHr
                  ? "Viewing any profile · HR people, policy & payroll controls"
                  : role === "manager"
                    ? "Engineering Lead · Direct-report team & approvals"
                    : "Product Engineer · Engineering"}
            </p>
          </div>
          <Chip tone={isSuperAdmin ? "badge" : isHr ? "success" : role === "manager" ? "warning" : "neutral"}>
            {isSuperAdmin ? "Super-admin" : isHr ? "Admin (HR)" : role === "manager" ? "Manager" : "Employee"}
          </Chip>
        </Card>

        {isSuperAdmin && (
          <Card className="border-0 bg-gradient-to-br from-navy via-[#121f6e] to-[#2347b8] p-3.5 text-white">
            <p className="text-[10px] font-bold uppercase tracking-wider text-sky">Super Admin Authority</p>
            <p className="mt-0.5 text-xs font-bold">Offices on map · Role assignment · Feature flags · All HR</p>
            <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[10px] font-semibold">
              <span className="rounded-xl bg-white/12 px-2.5 py-1.5">Office geofences (2)</span>
              <span className="rounded-xl bg-white/12 px-2.5 py-1.5">Assign HR roles</span>
              <span className="rounded-xl bg-white/12 px-2.5 py-1.5">Feature rollouts</span>
              <span className="rounded-xl bg-white/12 px-2.5 py-1.5">Leave &amp; WFH policy</span>
            </div>
          </Card>
        )}

        {!isSuperAdmin && isHr && (
          <Card className="border border-periwinkle bg-white p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-navy/60">HR Admin Workspace</p>
            <p className="mt-0.5 text-xs font-bold text-navy">Onboarding · Leave quotas · Payroll · Fallback approvals</p>
            <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[10px] font-semibold text-navy">
              <span className="rounded-xl bg-arctic px-2.5 py-1.5 ring-1 ring-lavender">Employees &amp; CSV</span>
              <span className="rounded-xl bg-arctic px-2.5 py-1.5 ring-1 ring-lavender">Leave &amp; WFH limit</span>
              <span className="rounded-xl bg-arctic px-2.5 py-1.5 ring-1 ring-lavender">Any employee salary</span>
              <span className="rounded-xl bg-arctic px-2.5 py-1.5 ring-1 ring-lavender">Attendance CSV</span>
            </div>
          </Card>
        )}

        {role === "manager" && (
          <Card className="border border-lavender bg-white p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-navy/60">Manager Workspace</p>
            <p className="mt-0.5 text-xs font-bold text-navy">Team attendance · Leave/WFH approvals · Badges</p>
          </Card>
        )}

        {!canSeeSalary ? (
          <Card className="flex flex-col gap-2.5 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-xl bg-lavender text-navy">
                  <Lock className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-navy">Salary &amp; payslips</p>
                  <p className="text-[11px] text-graphite/60">Available between 25th and 5th (IST)</p>
                </div>
              </div>
              <Chip tone="neutral">Opens 25th – 5th</Chip>
            </div>
            <p className="rounded-xl bg-arctic px-3 py-2.5 text-[11px] text-graphite/70 ring-1 ring-lavender">
              Today is day 11. Employees can view salary &amp; payslips only from the <strong>25th through the 5th</strong>. Switch date to <strong>28th Dec</strong> or switch Role to <strong>Admin / HR</strong> above.
            </p>
          </Card>
        ) : (
          <Card className="flex flex-col gap-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-xl bg-navy text-white">
                  <Wallet className="size-4" />
                </span>
                <p className="text-sm font-bold text-navy">Salary &amp; payslips</p>
              </div>
              <Chip tone={windowOpen ? "success" : "badge"}>
                {windowOpen ? "Window open (25th–5th)" : "HR / Admin access"}
              </Chip>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-navy to-[#12257a] p-3.5 text-white">
              <div className="flex items-baseline justify-between text-[10px]">
                <span className="font-semibold uppercase tracking-wider text-sky">Monthly take-home</span>
                <span className="text-white/75">CTC ₹95,000</span>
              </div>
              <p className="mt-0.5 text-xl font-bold">₹91,200</p>
              <div className="mt-2.5 grid grid-cols-4 gap-1.5 border-t border-white/15 pt-2 text-[10px]">
                <div><span className="text-white/65">Basic</span><p className="font-semibold">₹50,000</p></div>
                <div><span className="text-white/65">HRA</span><p className="font-semibold">₹25,000</p></div>
                <div><span className="text-white/65">Allow</span><p className="font-semibold">₹20,000</p></div>
                <div><span className="text-white/65">Deduct</span><p className="font-semibold text-coral">-₹3,800</p></div>
              </div>
            </div>

            {isHr && (
              <div className="flex gap-2">
                <span className="rounded-full bg-lavender px-3 py-1 text-[10px] font-bold text-navy">Update salary</span>
                <span className="rounded-full bg-lavender px-3 py-1 text-[10px] font-bold text-navy">+ Add payslip</span>
              </div>
            )}

            <div className="flex items-center justify-between rounded-xl border border-lavender px-3 py-2 text-xs">
              <div>
                <p className="font-bold text-navy">November 2026</p>
                <p className="text-[10px] text-graphite/60">Paid 2026-11-30</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-navy">₹91,200</span>
                <span className="rounded-full bg-lavender px-2.5 py-1 text-[10px] font-semibold text-navy">View</span>
              </div>
            </div>
          </Card>
        )}
      </div>
    );
  }

  if (screen === "team") {
    return (
      <div className="flex min-h-full flex-col gap-3 p-4">
        <h2 className="font-heading text-xl font-bold text-navy">My team</h2>
        <div className="grid grid-cols-5 gap-1.5">
          {[
            ["In", 12],
            ["WFH", 3],
            ["Leave", 2],
            ["Not in", 1],
            ["Out", 4],
          ].map(([lbl, n]) => (
            <div key={lbl} className="rounded-2xl bg-white py-2 text-center ring-1 ring-lavender">
              <p className="font-heading text-lg font-bold text-navy">{n}</p>
              <p className="text-[10px] text-graphite/65">{lbl}</p>
            </div>
          ))}
        </div>
        <Card className="p-3.5">
          <ul className="divide-y divide-lavender/75 text-xs">
            {[
              { name: "Priya Deshmukh", time: "9:18 AM – now", status: "In office", tone: "success" as const },
              { name: "Rohan Sharma", time: "9:42 AM – now", status: "WFH", tone: "badge" as const },
              { name: "Aarav Kulkarni", time: "Sick leave", status: "Leave", tone: "warning" as const },
            ].map((p) => (
              <li key={p.name} className="flex items-center gap-2.5 py-2.5">
                <Avatar name={p.name} size={32} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-navy">{p.name}</p>
                  <p className="text-[11px] text-graphite/60">{p.time}</p>
                </div>
                <Chip tone={p.tone} dot>
                  {p.status}
                </Chip>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    );
  }

  // Default: Dashboard Sandbox (exact match to User Reference Screen)
  return (
    <div className="flex min-h-full flex-col justify-between pb-16">
      <div>
        <div className="rounded-b-[2rem] bg-navy px-4 pb-24 pt-3 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Menu className="size-5" />
              <Image src="/brand/venxr-mark-white.png" alt="" width={22} height={22} />
              <span className="font-heading text-lg font-bold">venxr</span>
              <span className="text-xs text-white/80">People</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="relative">
                <Bell className="size-4" />
                <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-coral" />
              </span>
              <span className="flex size-7 items-center justify-center rounded-full bg-white text-navy">
                <User className="size-3.5" />
              </span>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <Avatar name="Harshal Nimje" size={44} bg="bg-periwinkle" />
            <div>
              <p className="font-heading text-lg font-bold text-white">Hi, Harshal</p>
              <p className="text-xs text-white/80">Product Engineer</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 -mt-20 flex flex-col gap-3 px-4">
          <SandboxCheckInCard checkedIn={checkedIn} onToggle={() => setCheckedIn((v) => !v)} />

          <div className="flex items-center justify-between rounded-[1.5rem] bg-white px-4 py-3.5 shadow-venxr ring-1 ring-lavender">
            <span className="font-heading text-sm font-bold text-navy">Leave balance</span>
            <div className="flex divide-x divide-lavender text-center">
              {[
                ["11.5", "Casual"],
                ["6", "Sick"],
              ].map(([n, l]) => (
                <div key={l} className="px-3">
                  <p className="font-heading text-base font-bold text-navy">{n}</p>
                  <p className="text-[10px] text-graphite/65">{l}</p>
                </div>
              ))}
            </div>
          </div>

          <SandboxCalendarCard selectedDay={selectedDay} onSelect={setSelectedDay} />
        </div>
      </div>

      {viewport === "mobile" && <SandboxBottomNav active="home" />}
    </div>
  );
}

const SANDBOX_DAYS: Record<string, { hours: string; session: string; status?: string; wfh?: boolean; leave?: string; expense?: string; birthday?: string; meeting?: string }> = {
  "9": { hours: "8h 54m", session: "9:15 AM – 6:09 PM · Pune office", expense: "Meals · ₹480 (Approved)" },
  "10": { hours: "4h 32m", session: "9:18 AM – now · Pune office", expense: "Travel & cab · ₹1,250 (Submitted)", birthday: "Priya Deshmukh", meeting: "1:1 Sync with Neha · 4:00 PM" },
  "11": { hours: "0m", session: "Approved leave", leave: "Sick leave (Approved)" },
  "14": { hours: "8h 10m", session: "9:30 AM – 5:40 PM · WFH", wfh: true, meeting: "Sprint Planning · 11:00 AM" },
  "15": { hours: "0m", session: "Requested half day", leave: "Casual leave · 1st half (Pending)" },
};

function SandboxCalendarCard({ selectedDay, onSelect }: { selectedDay: string | null; onSelect: (d: string | null) => void }) {
  const info = selectedDay ? SANDBOX_DAYS[selectedDay] : undefined;
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-heading text-sm font-bold text-navy">December 2026</span>
        <span className="flex flex-wrap gap-2 text-[10px] text-graphite/70">
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-periwinkle" /> Leave
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-lilac" /> WFH
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-amber" /> Pending
          </span>
        </span>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-y-1 text-center text-xs">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <span key={i} className="text-[10px] text-graphite/50">
            {d}
          </span>
        ))}
        {["", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "20"].map((d, i) => {
          if (!d) return <span key={i} />;
          const s = SANDBOX_DAYS[d];
          const isToday = d === "10";
          const isSel = d === selectedDay;
          return (
            <button
              key={i}
              type="button"
              onClick={() => onSelect(isSel ? null : d)}
              className="flex flex-col items-center py-0.5"
            >
              <span
                className={`flex size-6 items-center justify-center rounded-full text-[11px] transition-all ${
                  isToday
                    ? "bg-navy font-bold text-white"
                    : d === "11"
                      ? "bg-lavender font-bold text-navy"
                      : d === "14"
                        ? "bg-lilac/35 font-bold text-navy"
                        : d === "15"
                          ? "bg-amber/25 font-bold text-navy"
                          : "text-graphite hover:bg-arctic"
                } ${isSel ? "ring-2 ring-navy" : ""}`}
              >
                {d}
              </span>
              <span className="mt-0.5 flex h-1 gap-0.5">
                {s && s.hours !== "0m" && <span className="size-1 rounded-full bg-emerald" />}
                {s?.expense && <span className="size-1 rounded-full bg-navy" />}
              </span>
            </button>
          );
        })}
      </div>

      {selectedDay && (
        <div className="mt-3 rounded-2xl bg-arctic/85 p-3 ring-1 ring-lavender text-[11px]">
          <div className="flex items-center justify-between border-b border-lavender/75 pb-2">
            <span className="font-heading font-bold text-navy">{selectedDay} Dec 2026</span>
            <div className="flex items-center gap-2">
              <span className="font-bold text-navy tabular-nums">{info?.hours ?? "0m"}</span>
              <button
                type="button"
                aria-label="Close summary"
                onClick={() => onSelect(null)}
                className="flex size-5 items-center justify-center rounded-full bg-white text-navy/70 ring-1 ring-lavender hover:text-navy"
              >
                <X className="size-3" />
              </button>
            </div>
          </div>
          <div className="mt-2 space-y-1.5 text-graphite/80">
            <p className="flex items-center gap-1.5">
              <Clock className="size-3 text-emerald" /> {info?.session ?? "No check-in recorded"}
            </p>
            {info?.leave && <p className="font-semibold text-navy">• {info.leave}</p>}
            {info?.wfh && <p className="font-semibold text-navy">• Approved WFH</p>}
            <p className="flex items-center gap-1.5">
              <Receipt className="size-3 text-navy" /> {info?.expense ?? "No expenses claimed"}
            </p>
            <p className="flex items-center gap-1.5">
              <Cake className="size-3 text-coral" /> {info?.birthday ? `${info.birthday}'s birthday` : "No birthdays"}
            </p>
            <p className="flex items-center gap-1.5">
              <Users className="size-3 text-navy" /> {info?.meeting ?? "No manager meetings"}
            </p>
          </div>
        </div>
      )}
    </Card>
  );
}

function SandboxCheckInCard({ checkedIn, onToggle }: { checkedIn: boolean; onToggle: () => void }) {
  const pct = checkedIn ? 50 : 0;
  const r = 40;
  const c = 2 * Math.PI * r;
  return (
    <div className="rounded-[1.75rem] bg-[linear-gradient(135deg,#252ba3_0%,#4768de_52%,#83c2f8_100%)] p-4 text-white shadow-lg">
      <div className="flex items-center justify-between text-[11px]">
        <span className="inline-flex items-center gap-1 rounded-full bg-white/18 px-2.5 py-1 font-semibold">
          <MapPin className={`size-3 ${checkedIn ? "text-emerald" : "text-amber"}`} />
          {checkedIn ? "Inside Pune office" : "Not checked in"}
        </span>
        <span className="text-white/90">Thu, Dec 10, 2026</span>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <div className="relative size-20 shrink-0">
          <svg viewBox="0 0 100 100" className="size-full -rotate-90">
            <circle cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeWidth="10" className="text-white/25" />
            <circle
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke="currentColor"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={c * (1 - pct / 100)}
              className="text-white"
            />
          </svg>
          <span className="absolute inset-0 flex flex-col items-center justify-center leading-tight">
            <span className="font-heading text-lg font-bold">{pct}%</span>
            <span className="text-[9px] text-white/85">of day</span>
          </span>
        </div>
        <div className="h-12 w-px bg-white/25" />
        <div>
          <p className="font-heading text-2xl font-bold leading-none">{checkedIn ? "4h 32m" : "0m"}</p>
          <p className="mt-1 text-xs text-white/90">of 9h working</p>
          {checkedIn && <p className="text-[11px] text-white/80">Ends by 6:30 PM</p>}
        </div>
      </div>
      <button
        type="button"
        onClick={onToggle}
        className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white font-heading text-sm font-bold text-navy shadow-sm transition-transform active:scale-[0.98]"
      >
        {checkedIn ? (
          <>
            <LogOut className="size-4" /> Check Out
          </>
        ) : (
          <>
            <Clock className="size-4" /> Check In
          </>
        )}
      </button>
    </div>
  );
}

function SandboxBottomNav({ active }: { active: "home" | "attendance" | "requests" }) {
  const navRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const lastY = useRef(0);

  useEffect(() => {
    const scroller = navRef.current?.closest(".overflow-y-auto");
    if (!scroller) return;
    lastY.current = scroller.scrollTop;
    const onScroll = () => {
      const y = scroller.scrollTop;
      if (y < 16) {
        setVisible(true);
        lastY.current = y;
        return;
      }
      const delta = y - lastY.current;
      if (Math.abs(delta) < 6) return;
      setVisible(delta < 0);
      lastY.current = y;
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", onScroll);
  }, []);

  const tabs = [
    { key: "home", label: "Home", icon: Home },
    { key: "attendance", label: "Attendance", icon: Clock },
    { key: "requests", label: "Requests", icon: CalendarRange },
  ] as const;

  return (
    <div
      ref={navRef}
      className={`sticky bottom-0 z-20 rounded-t-[1.5rem] bg-navy px-3 py-2 text-white transition-transform duration-300 ease-out ${
        visible ? "translate-y-0" : "pointer-events-none translate-y-[120%]"
      }`}
    >
      <div className="grid grid-cols-3 gap-1.5">
        {tabs.map((t) => (
          <div
            key={t.key}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-[11px] ${
              active === t.key ? "bg-sky font-heading font-bold text-navy" : "text-white/85"
            }`}
          >
            <t.icon className="size-4" strokeWidth={2} />
            <span>{t.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
