"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import DashboardSidebar from "./DashboardSidebar";
import { useApi } from "../../lib/api";

type SavedJob = {
  savedAt: string;
  available: boolean;
  job: { id: string; title: string; companyName: string | null; description: string; location: string | null; country: string | null; arrangement: string; employmentType: string | null; applicationUrl: string };
};

export default function SavedJobs() {
  const api = useApi();
  const cache = useQueryClient();
  const query = useQuery({ queryKey: ["saved-jobs"], queryFn: () => api<SavedJob[]>("/api/v1/saved-jobs") });
  const remove = useMutation({ mutationFn: (jobId: string) => api(`/api/v1/jobs/${jobId}/save`, { method: "DELETE" }), onSuccess: () => cache.invalidateQueries({ queryKey: ["saved-jobs"] }) });
  const track = useMutation({ mutationFn: (job: SavedJob["job"]) => api("/api/v1/applications", { method: "POST", body: JSON.stringify({ companyName: job.companyName ?? "Employer not listed", jobTitle: job.title, applicationUrl: job.applicationUrl, jobId: job.id, status: "interested" }) }), onSuccess: () => cache.invalidateQueries({ queryKey: ["applications"] }) });

  return <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] md:flex-row"><DashboardSidebar activeItem="saved-jobs" /><main className="min-w-0 flex-1 px-4 py-7 sm:px-7"><div className="mx-auto max-w-5xl">
    <p className="text-xs text-[#64748B]">Career workspace / Saved jobs</p><h1 className="mt-2 text-2xl font-semibold text-[#172554]">Saved opportunities</h1><p className="mt-2 text-sm text-[#64748B]">Roles you save are kept with your account.</p>
    {query.isLoading ? <p className="mt-8 text-sm text-[#64748B]">Loading saved jobs…</p> : query.isError ? <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-white p-5 text-sm text-red-700">Could not load saved jobs. <button onClick={() => void query.refetch()} className="font-semibold underline">Try again</button></div> : query.data?.length ? <div className="mt-5 space-y-3">{query.data.map(({ job, savedAt, available }) => <article key={job.id} className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="text-base font-semibold text-[#172554]">{job.title}</h2><p className="mt-1 text-sm text-[#64748B]">{job.companyName ?? "Employer not listed"} · {job.location || job.country || "Location not specified"} · {job.arrangement.replaceAll("_", " ")}{job.employmentType ? ` · ${job.employmentType.replaceAll("_", " ")}` : ""}</p><p className="mt-2 text-[11px] text-[#94A3B8]">Saved {new Date(savedAt).toLocaleDateString()}</p>{!available && <p className="mt-2 text-xs font-medium text-amber-700">This listing is no longer verified as active.</p>}</div><div className="flex flex-wrap gap-2"><button disabled={!available || track.isPending} onClick={() => track.mutate(job)} className="rounded-lg bg-[#4F45E5] px-3 py-2 text-xs font-semibold text-white hover:bg-[#4338CA] disabled:opacity-60">Track application</button><button disabled={remove.isPending} onClick={() => remove.mutate(job.id)} className="rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC]">Remove</button></div></div><p className="mt-4 line-clamp-2 text-sm leading-6 text-[#475569]">{job.description}</p>{available ? <a href={job.applicationUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs font-semibold text-[#4F45E5]">View application ↗</a> : <span className="mt-3 inline-block text-xs text-[#64748B]">Application link hidden until reverified.</span>}</article>)}</div> : <section className="mt-6 rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center"><h2 className="text-base font-semibold text-[#172554]">No saved jobs yet</h2><p className="mt-2 text-sm text-[#64748B]">Save a role from Job Finder to keep it here.</p></section>}
    {(track.isError || remove.isError) && <p role="alert" className="mt-4 text-sm text-red-700">That change could not be saved. Please try again.</p>}
  </div></main></div>;
}
