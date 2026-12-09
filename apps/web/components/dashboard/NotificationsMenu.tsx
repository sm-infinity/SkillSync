"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useApi } from "../../lib/api";

type NotificationItem = {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};
type NotificationData = { items: NotificationItem[]; unreadCount: number };

function destination(type: string) {
  if (type.startsWith("resume_")) return "/dashboard/resume-library";
  if (type === "interview_report_ready") return "/dashboard/interview-history";
  if (type === "roadmap_ready") return "/dashboard/career-roadmap";
  return "/dashboard";
}

export default function NotificationsMenu() {
  const api = useApi();
  const cache = useQueryClient();
  const [open, setOpen] = useState(false);
  const query = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api<NotificationData>("/api/v1/notifications?limit=20"),
    refetchInterval: 60_000,
  });
  const markRead = useMutation({
    mutationFn: (id: string) => api(`/api/v1/notifications/${id}/read`, { method: "POST" }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["notifications"] }),
  });
  const markAllRead = useMutation({
    mutationFn: () => api("/api/v1/notifications/read-all", { method: "POST" }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["notifications"] }),
  });

  return <div className="relative">
    <button
      type="button"
      aria-label={query.data?.unreadCount ? `Notifications, ${query.data.unreadCount} unread` : "Notifications"}
      aria-expanded={open}
      onClick={() => setOpen((current) => !current)}
      className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#475569] shadow-sm hover:bg-[#F8FAFC]"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-[18px] w-[18px]" stroke="currentColor" strokeWidth="1.7"><path strokeLinecap="round" strokeLinejoin="round" d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
      {!!query.data?.unreadCount && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#4F46E5] px-1 text-[10px] font-bold text-white">{query.data.unreadCount > 9 ? "9+" : query.data.unreadCount}</span>}
    </button>
    {open && <section aria-label="Notifications" className="absolute right-0 z-30 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xl">
      <header className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3"><h2 className="text-sm font-semibold text-[#172554]">Notifications</h2><button type="button" disabled={!query.data?.unreadCount || markAllRead.isPending} onClick={() => markAllRead.mutate()} className="text-[11px] font-semibold text-[#4F46E5] disabled:text-[#94A3B8]">Mark all read</button></header>
      {query.isLoading ? <p className="p-4 text-xs text-[#64748B]">Loading notifications…</p> : query.isError ? <p role="alert" className="p-4 text-xs text-red-700">Could not load notifications.</p> : query.data?.items.length ? <ul className="max-h-[min(65vh,28rem)] divide-y divide-[#F1F5F9] overflow-y-auto">{query.data.items.map((item) => <li key={item.id} className={`relative px-4 py-3 ${item.readAt ? "bg-white" : "bg-[#F5F7FF]"}`}>
        <Link href={destination(item.type)} onClick={() => { if (!item.readAt) markRead.mutate(item.id); setOpen(false); }} className="block pr-2 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#818CF8]"><p className="text-xs font-semibold text-[#172554]">{item.title}</p><p className="mt-1 text-xs leading-5 text-[#64748B]">{item.body}</p><time dateTime={item.createdAt} className="mt-1.5 block text-[10px] text-[#94A3B8]">{new Date(item.createdAt).toLocaleString()}</time></Link>
      </li>)}</ul> : <p className="p-5 text-center text-xs text-[#64748B]">You’re all caught up. New activity will appear here.</p>}
    </section>}
  </div>;
}
