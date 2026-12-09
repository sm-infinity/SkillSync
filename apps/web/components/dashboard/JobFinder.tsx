"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import DashboardSidebar from "./DashboardSidebar";
import { useApi } from "../../lib/api";

type Job = {
  id: string;
  title: string;
  companyName: string | null;
  description: string;
  location: string | null;
  country: string | null;
  arrangement: string;
  employmentType: string | null;
  seniority: string | null;
  applicationUrl: string;
  lastVerifiedAt: string | null;
  salaryMin: number | string | null;
  salaryMax: number | string | null;
  salaryCurrency: string | null;
  sourceName: string | null;
};
type JobDetail = Job & { skills: Array<{ required: boolean; importance: number | null; name: string }> };
type JobMatch = { algorithmVersion: string; score: number | null; reasons: string[]; matchedSkills: string[]; missingSkills?: string[]; components?: { skillSource: "structured_requirements" | "description_mentions" | "unavailable" }; message: string | null };
type CompanyRecommendations = {
  algorithmVersion: string;
  message: string | null;
  companies: Array<{
    companyId: string;
    companyName: string;
    relevanceScore: number;
    relevantJobCount: number;
    matchedSkills: string[];
    reasons: string[];
    jobs: Array<{ id: string; title: string; location: string | null; applicationUrl: string }>;
  }>;
};
const readable = (value: string | null | undefined) => value ? value.replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase()) : "";
const inputClass = "h-11 w-full rounded-lg border border-[#D9E1EC] bg-white px-3 text-sm text-[#475569] outline-none focus:border-[#818CF8] focus:ring-2 focus:ring-[#EEF2FF]";

function JobCard({ job, saving, onSave }: { job: Job; saving: boolean; onSave: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const api = useApi();
  const detail = useQuery({
    queryKey: ["job-detail", job.id],
    queryFn: () => api<JobDetail>(`/api/v1/jobs/${job.id}`),
    enabled: expanded,
  });
  const match = useQuery({
    queryKey: ["job-match", job.id],
    queryFn: () => api<JobMatch>(`/api/v1/jobs/${job.id}/match`),
    enabled: expanded,
  });
  return <article className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="text-base font-semibold text-[#172554]">{job.title}</h2><p className="mt-1 text-sm text-[#475569]">{job.companyName ?? "Employer not listed"} · {job.location || job.country || "Location not specified"}{job.arrangement && job.arrangement !== "unknown" ? ` · ${readable(job.arrangement)}` : ""}{job.employmentType ? ` · ${readable(job.employmentType)}` : ""}</p><p className="mt-1 text-xs text-[#64748B]">{job.seniority || "Experience level not specified"}{job.salaryMin || job.salaryMax ? ` · ${job.salaryCurrency ?? ""} ${job.salaryMin ?? "—"}–${job.salaryMax ?? "—"}` : ""}</p></div><div className="flex gap-2"><button disabled={saving} onClick={onSave} className="rounded-lg border border-[#C7D2FE] px-3 py-2 text-xs font-semibold text-[#4F45E5] hover:bg-[#EEF2FF] disabled:opacity-60">Save job</button><button aria-expanded={expanded} onClick={() => setExpanded((value) => !value)} className="rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs font-semibold text-[#475569]">{expanded ? "Hide details" : "Details"}</button></div></div>
    <p className="mt-4 line-clamp-3 whitespace-pre-line text-sm leading-6 text-[#475569]">{job.description}</p>
    <div className="mt-4 flex items-center justify-between gap-3"><span className="text-[11px] text-[#94A3B8]">{job.sourceName ? `${job.sourceName} · ` : ""}{job.lastVerifiedAt ? `Verified ${new Date(job.lastVerifiedAt).toLocaleDateString()}` : ""}</span><a href={job.applicationUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-[#4F46E5] hover:text-[#3730A3]">{job.sourceName === "Remote OK" ? "View job on Remote OK" : "View application"} ↗</a></div>
    {expanded && (detail.isLoading ? <p className="mt-4 text-xs text-[#64748B]">Loading job details…</p> : detail.isError ? <p role="alert" className="mt-4 text-xs text-red-700">Could not load full details. <button onClick={() => void detail.refetch()} className="underline">Retry</button></p> : detail.data && <section className="mt-4 border-t border-[#E2E8F0] pt-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-xs font-semibold text-[#334155]">Full description</h3>{match.data?.score !== null && match.data?.score !== undefined ? <span className="text-[10px] text-[#4F45E5]">Profile overlap {match.data.score}/100</span> : null}</div><p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#475569]">{detail.data.description}</p>{detail.data.skills.length > 0 && <div className="mt-4"><h3 className="text-xs font-semibold text-[#334155]">Structured skills from this listing</h3><div className="mt-2 flex flex-wrap gap-2">{detail.data.skills.map((skill) => <span key={`${skill.name}-${skill.required}`} className="rounded-full bg-[#F1F5F9] px-3 py-1 text-xs text-[#475569]">{skill.name}{skill.required ? " · required" : " · preferred"}</span>)}</div></div>}{match.isLoading ? <p className="mt-3 text-xs text-[#64748B]">Calculating profile overlap…</p> : match.data?.reasons.length ? <><p className="mt-4 text-[11px] text-[#64748B]">Skill fit uses {match.data.components?.skillSource === "structured_requirements" ? "skills tagged as requirements in this listing" : match.data.components?.skillSource === "description_mentions" ? "skill mentions in the description; mentions are not treated as employer requirements" : "no current skill evidence"}.</p><ul className="mt-2 space-y-1 text-xs text-[#475569]">{match.data.reasons.map((reason) => <li key={reason}>• {reason}</li>)}</ul>{match.data.matchedSkills.length > 0 && <p className="mt-3 text-xs text-emerald-800">Matched skills: {match.data.matchedSkills.join(", ")}</p>}{match.data.missingSkills?.length ? <p className="mt-2 text-xs text-amber-800">Unmatched required skills: {match.data.missingSkills.join(", ")}</p> : null}</> : match.data?.message ? <p className="mt-3 text-xs text-[#64748B]">{match.data.message}</p> : match.isError ? <p className="mt-3 text-xs text-red-700">Could not calculate profile overlap.</p> : null}</section>)}
  </article>;
}

export default function JobFinder() {
  const api = useApi();
  const cache = useQueryClient();
  const [search, setSearch] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [company, setCompany] = useState("");
  const [location, setLocation] = useState("");
  const [arrangement, setArrangement] = useState("");
  const [employmentType, setEmploymentType] = useState("");
  const [entryLevel, setEntryLevel] = useState(false);
  const [salaryMin, setSalaryMin] = useState("");
  const [salaryMax, setSalaryMax] = useState("");
  useEffect(() => {
    const timeout = window.setTimeout(() => setSearchQuery(search.trim().length > 1 ? search.trim() : ""), 400);
    return () => window.clearTimeout(timeout);
  }, [search]);
  const jobs = useQuery({
    queryKey: ["jobs", searchQuery, company, location, arrangement, employmentType, entryLevel, salaryMin, salaryMax],
    queryFn: () => {
      const params = new URLSearchParams();
      if (searchQuery) params.set("q", searchQuery);
      if (company.trim()) params.set("company", company.trim());
      if (location.trim()) params.set("location", location.trim());
      if (arrangement) params.set("arrangement", arrangement);
      if (employmentType) params.set("employmentType", employmentType);
      if (entryLevel) params.set("entryLevel", "true");
      if (salaryMin) params.set("salaryMin", salaryMin);
      if (salaryMax) params.set("salaryMax", salaryMax);
      const query = params.toString();
      return api<Job[]>(`/api/v1/jobs${query ? `?${query}` : ""}`);
    },
  });
  const recommendations = useQuery({
    queryKey: ["recommended-companies"],
    queryFn: () => api<CompanyRecommendations>("/api/v1/companies/recommended"),
  });
  const saveMutation = useMutation({
    mutationFn: (id: string) => api(`/api/v1/jobs/${id}/save`, { method: "POST", body: "{}" }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["saved-jobs"] }),
  });

  return <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] md:flex-row">
    <DashboardSidebar activeItem="job-finder" />
    <main className="min-w-0 flex-1 px-4 py-7 sm:px-7"><div className="mx-auto max-w-5xl">
      <p className="text-xs text-[#64748B]">Career workspace / Job Finder</p>
      <h1 className="mt-2 text-2xl font-semibold text-[#172554]">Find opportunities</h1>
      <p className="mt-2 text-sm text-[#64748B]">Recently verified opportunities from connected job boards.</p>

      <section aria-label="Filter jobs" className="mt-6 grid gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-6">
        <label className="lg:col-span-2"><span className="sr-only">Search jobs</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search role or skills" className={inputClass} /></label>
        <label><span className="sr-only">Company</span><input value={company} onChange={(event) => setCompany(event.target.value)} placeholder="Company" className={inputClass} /></label>
        <label><span className="sr-only">Location</span><input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Location" className={inputClass} /></label>
        <label className="flex items-center gap-2 text-xs font-medium text-[#475569]"><input type="checkbox" checked={entryLevel} onChange={(event) => setEntryLevel(event.target.checked)} className="accent-[#4F45E5]" />Entry-level / graduate</label>
        <label><span className="sr-only">Work arrangement</span><select value={arrangement} onChange={(event) => setArrangement(event.target.value)} className={inputClass}><option value="">Any workplace</option><option value="remote">Remote</option><option value="hybrid">Hybrid</option><option value="onsite">On-site</option></select></label>
        <div className="flex gap-2"><label className="min-w-0 flex-1"><span className="sr-only">Employment type</span><select value={employmentType} onChange={(event) => setEmploymentType(event.target.value)} className={inputClass}><option value="">Any type</option><option value="full_time">Full-time</option><option value="part_time">Part-time</option><option value="contract">Contract</option><option value="internship">Internship</option><option value="temporary">Temporary</option></select></label><label className="w-24"><span className="sr-only">Minimum salary</span><input type="number" min="0" max="1000000000" value={salaryMin} onChange={(event) => setSalaryMin(event.target.value)} placeholder="Min pay" className={`${inputClass} px-2`} /></label><label className="w-24"><span className="sr-only">Maximum salary</span><input type="number" min="0" max="1000000000" value={salaryMax} onChange={(event) => setSalaryMax(event.target.value)} placeholder="Max pay" className={`${inputClass} px-2`} /></label></div>
      </section>
      <p className="mt-2 text-[10px] leading-4 text-[#64748B]">Entry-level results require an entry, junior, graduate or intern label in the source title or seniority, or a structured experience requirement of one year or less.</p>
      <p className="mt-2 text-[10px] leading-4 text-[#64748B]">Job search uses Google Gemini embeddings to find related roles. Your search text is sent to Google for semantic search; full-text search remains available if embeddings are unavailable.</p>

      <section className="mt-5 rounded-xl border border-[#DDE3FF] bg-white p-5 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-base font-semibold text-[#172554]">Companies matched to your profile</h2><p className="mt-1 text-xs leading-5 text-[#64748B]">Ranked from verified job listings, your target roles, confirmed skills, saved preferences, and completed interview focus areas.</p></div>{recommendations.data?.companies.length ? <span className="text-[10px] text-[#64748B]">Relevance method {recommendations.data.algorithmVersion}</span> : null}</div>
        {recommendations.isLoading ? <p className="mt-4 text-xs text-[#64748B]">Checking your profile against available companies…</p> : recommendations.isError ? <p role="alert" className="mt-4 text-xs text-red-700">Could not load company recommendations. <button onClick={() => void recommendations.refetch()} className="underline">Retry</button></p> : recommendations.data?.companies.length ? <><div className="mt-4 grid gap-3 lg:grid-cols-2">{recommendations.data.companies.map((company) => <article key={company.companyId} className="rounded-lg border border-[#E2E8F0] bg-[#FCFCFD] p-4"><div className="flex items-center justify-between gap-3"><h3 className="text-sm font-semibold text-[#172554]">{company.companyName}</h3><span className="text-[10px] font-medium text-[#4F45E5]">{company.relevanceScore}/100 profile relevance</span></div><p className="mt-1 text-[11px] text-[#64748B]">{company.relevantJobCount} relevant listing{company.relevantJobCount === 1 ? "" : "s"}</p>{company.reasons.length ? <ul className="mt-3 space-y-1 text-xs text-[#475569]">{company.reasons.map((reason) => <li key={reason}>• {reason}</li>)}</ul> : null}{company.jobs.length ? <ul className="mt-3 border-t border-[#E2E8F0] pt-2">{company.jobs.map((job) => <li key={job.id} className="flex items-center justify-between gap-3 py-1.5"><span className="text-xs text-[#334155]">{job.title}{job.location ? ` · ${job.location}` : ""}</span><a href={job.applicationUrl} target="_blank" rel="noreferrer" className="shrink-0 text-xs font-semibold text-[#4F45E5]">Apply ↗</a></li>)}</ul> : null}</article>)}</div><p className="mt-3 text-[10px] leading-4 text-[#94A3B8]">Scores are deterministic profile-overlap estimates, not hiring predictions. Weights: role 45%, listing mentions of confirmed skills/focus 35%, location 10%, work arrangement 5%, and employment type 5%; missing signals are excluded and remaining weights renormalized. Mentioned skills are not claimed as employer requirements.</p></> : <p className="mt-4 text-xs text-[#64748B]">{recommendations.data?.message ?? "No matching companies yet."}</p>}
      </section>

      {jobs.isLoading ? <p className="mt-8 text-sm text-[#64748B]">Loading opportunities…</p> : jobs.isError ? <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-white p-5 text-sm text-red-700">Could not load jobs. <button onClick={() => void jobs.refetch()} className="font-semibold underline">Try again</button></div> : jobs.data?.length ? <div className="mt-5 space-y-3">{jobs.data.map((job) => <JobCard key={job.id} job={job} saving={saveMutation.isPending} onSave={() => saveMutation.mutate(job.id)} />)}</div> : <section className="mt-6 rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center"><h2 className="text-base font-semibold text-[#172554]">No active jobs found</h2><p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#64748B]">Verified opportunities will appear here once a job board is configured, or when no listings match the current filters.</p></section>}
      {saveMutation.isError && <p role="alert" className="mt-4 text-sm text-red-700">Could not save this job. Please try again.</p>}
    </div></main>
  </div>;
}
