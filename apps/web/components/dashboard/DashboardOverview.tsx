"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useUser } from "@clerk/nextjs";
import DashboardSidebar from "./DashboardSidebar";
import NotificationsMenu from "./NotificationsMenu";
import { useApi } from "../../lib/api";

type ProfileData = {
  profile: { fullName: string | null; profileCompletion: number; onboardingCompleted: boolean } | null;
  preference: { preferredRoles: string[] } | null;
  education: unknown[];
  metrics: {
    resumesReady: number;
    savedJobs: number;
    applications: number;
    applicationStatusCounts: Record<string, number>;
    interviewSessions: number;
    completedInterviews: number;
    skillsOnProfile: number;
    activeRoadmaps: number;
    roadmapProgress: { completed: number; total: number; percent: number | null };
  };
};

const areas = [
  { title: "Resume intelligence", description: "Upload and analyze a resume to get evidence based insights.", href: "/dashboard/resume-library", action: "Open resume library" },
  { title: "Find opportunities", description: "Browse verified opportunities as they become available.", href: "/dashboard/job-finder", action: "Explore jobs" },
  { title: "Interview practice", description: "Your interview sessions and reports will appear here.", href: "/dashboard/ai-interviews", action: "View interview practice" },
  { title: "Career roadmap", description: "Review your active plan, reschedule milestones, and track completed activities.", href: "/dashboard/career-roadmap", action: "Open your roadmap" },
];

export default function DashboardOverview() {
  const api = useApi();
  const { user } = useUser();
  const query = useQuery({ queryKey: ["dashboard-overview"], queryFn: () => api<ProfileData>("/api/v1/dashboard/overview") });
  const profile = query.data?.profile;
  const firstName = profile?.fullName?.trim().split(/\s+/)[0] || user?.firstName || "there";

  return <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]"><div className="mx-auto flex min-h-screen max-w-[1600px] flex-col md:flex-row"><DashboardSidebar activeItem="dashboard" /><main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8"><div className="mx-auto max-w-6xl">
    <header className="mb-7 flex items-center justify-between"><div><p className="text-xs font-medium text-[#64748B]">Career workspace</p><h1 className="mt-1 text-xl font-semibold tracking-tight text-[#172554]">Dashboard</h1></div><div className="flex items-center gap-2"><NotificationsMenu /><Link href="/dashboard/profile" className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EEF2FF] text-xs font-bold text-[#4F46E5]" aria-label="Open profile">{user?.firstName?.[0] ?? "P"}{user?.lastName?.[0] ?? ""}</Link></div></header>
    <section className="flex flex-col gap-5 rounded-2xl border border-[#E0E7FF] bg-gradient-to-br from-[#EEF2FF] via-white to-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-7"><div><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#4F46E5]">Your career at a glance</p><h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#172554] sm:text-[28px]">Welcome, {firstName}</h2><p className="mt-1 text-sm text-[#64748B]">Your workspace will fill with insights as you add your profile and career data.</p></div><Link href={profile?.onboardingCompleted ? "/dashboard/profile" : "/details"} className="inline-flex w-fit rounded-lg bg-[#4F46E5] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#4338CA]">{profile?.onboardingCompleted ? "Update profile" : "Complete profile"}</Link></section>
    <section aria-label="Career profile" className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-3">{[
      { label: "Profile completion", value: query.isLoading ? "…" : profile ? `${profile.profileCompletion}%` : "0%", detail: "Based on your profile" },
      { label: "Resumes ready", value: query.isLoading ? "…" : String(query.data?.metrics.resumesReady ?? 0), detail: "Processed resumes" },
      { label: "Saved opportunities", value: query.isLoading ? "…" : String(query.data?.metrics.savedJobs ?? 0), detail: "Saved jobs" },
      { label: "Applications", value: query.isLoading ? "…" : String(query.data?.metrics.applications ?? 0), detail: "Tracked applications" },
      { label: "Skills on profile", value: query.isLoading ? "…" : String(query.data?.metrics.skillsOnProfile ?? 0), detail: "Declared, extracted, or self-assessed" },
      { label: "Interview sessions", value: query.isLoading ? "…" : String(query.data?.metrics.interviewSessions ?? 0), detail: query.data ? `${query.data.metrics.completedInterviews} completed` : "Your practice history" },
      { label: "Roadmap progress", value: query.isLoading ? "…" : `${query.data?.metrics.roadmapProgress.completed ?? 0}/${query.data?.metrics.roadmapProgress.total ?? 0}`, detail: query.data?.metrics.roadmapProgress.percent == null ? "No active roadmap tasks" : `${query.data.metrics.roadmapProgress.percent}% of active plan tasks complete` },
    ].map((metric) => <article key={metric.label} className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm sm:p-5"><p className="text-xs font-medium text-[#64748B]">{metric.label}</p><p className="mt-2 text-2xl font-semibold tracking-tight text-[#172554]">{metric.value}</p><p className="mt-2 text-[11px] text-[#64748B]">{metric.detail}</p></article>)}</section>
    {query.isError && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-white p-3 text-sm text-red-700">We couldn’t load your profile. <button className="font-semibold underline" onClick={() => void query.refetch()}>Try again</button></p>}
    <div className="mt-5 grid gap-4 md:grid-cols-3">{areas.map((area) => <article key={area.title} className="flex flex-col rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm"><h2 className="text-sm font-semibold text-[#172554]">{area.title}</h2><p className="mt-2 flex-1 text-xs leading-5 text-[#64748B]">{area.description}</p><Link href={area.href} className="mt-5 text-xs font-semibold text-[#4F46E5] hover:text-[#3730A3]">{area.action} →</Link></article>)}</div>
    {query.data && <section className="mt-5 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-sm font-semibold text-[#172554]">Application pipeline</h2><p className="mt-1 text-xs text-[#64748B]">Current stages from your tracked applications.</p></div><Link href="/dashboard/application-tracker" className="text-xs font-semibold text-[#4F46E5]">Open tracker →</Link></div>{query.data.metrics.applications ? <div className="mt-4 flex flex-wrap gap-2">{Object.entries(query.data.metrics.applicationStatusCounts).filter(([, count]) => count > 0).map(([status, count]) => <span key={status} className="rounded-full bg-[#F1F5F9] px-3 py-1.5 text-xs capitalize text-[#475569]">{status.replaceAll("_", " ")} <strong className="ml-1 text-[#172554]">{count}</strong></span>)}</div> : <p className="mt-4 text-xs text-[#64748B]">No applications tracked yet. Counts will appear here as you add them.</p>}</section>}
    {query.data?.preference?.preferredRoles?.length ? <section className="mt-5 rounded-xl border border-[#E2E8F0] bg-white p-5"><h2 className="text-sm font-semibold text-[#172554]">Target roles</h2><div className="mt-3 flex flex-wrap gap-2">{query.data.preference.preferredRoles.map((role) => <span key={role} className="rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-medium text-[#4F46E5]">{role}</span>)}</div></section> : null}
  </div></main></div></div>;
}
