"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import DashboardSidebar from "./DashboardSidebar";
import { useApi } from "../../lib/api";

type Skill = { id: string; name: string; normalized: string };
type CandidateSkill = { id: string; skillId: string; source: string; proficiency: string | null; yearsExperience: number | null; skill: Skill | null };
type SkillAssessment = { id: string; skillId: string | null; score: number | null; proficiency: string | null; source: string; evidence: string | null; assessedAt: string; skill: Skill | null };
type Gap = { targetRole: string; sourceJobCount: number; matchedCount: number; missingCount: number; coveragePercent: number | null; message: string | null; requirements: Array<{ id: string; name: string; importance: number | null; matched: boolean; selfAssessed: boolean; jobs: number; source: "structured" | "mentioned" }> };

export default function SkillGapAnalysis() {
  const api = useApi();
  const cache = useQueryClient();
  const [skillSearch, setSkillSearch] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [assessmentSkillId, setAssessmentSkillId] = useState("");
  const [assessmentScore, setAssessmentScore] = useState("");
  const [assessmentProficiency, setAssessmentProficiency] = useState("");
  const [assessmentEvidence, setAssessmentEvidence] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const skills = useQuery({ queryKey: ["skills", skillSearch], queryFn: () => api<Skill[]>(`/api/v1/skills${skillSearch.trim() ? `?q=${encodeURIComponent(skillSearch.trim())}` : ""}`) });
  const mine = useQuery<CandidateSkill[]>({ queryKey: ["my-skills"], queryFn: () => api<CandidateSkill[]>("/api/v1/skills/me") });
  const assessments = useQuery<SkillAssessment[]>({ queryKey: ["skill-assessments"], queryFn: () => api<SkillAssessment[]>("/api/v1/skills/assessments") });
  useEffect(() => {
    if (!hydrated && mine.data) {
      setSelected(mine.data.filter((item) => item.source === "declared").map((item) => item.skillId));
      setHydrated(true);
    }
  }, [hydrated, mine.data]);
  const gaps = useQuery({ queryKey: ["skill-gaps", targetRole], queryFn: () => api<Gap>(`/api/v1/skills/gaps?targetRole=${encodeURIComponent(targetRole.trim())}`), enabled: Boolean(targetRole.trim()), retry: false });
  const save = useMutation({
    mutationFn: () => api<CandidateSkill[]>("/api/v1/skills/me", { method: "PUT", body: JSON.stringify({ skills: selected.map((skillId) => ({ skillId })) }) }),
    onSuccess: async () => { await cache.invalidateQueries({ queryKey: ["my-skills"] }); await cache.invalidateQueries({ queryKey: ["skill-gaps"] }); },
  });
  const assess = useMutation({
    mutationFn: () => api<SkillAssessment>("/api/v1/skills/assessments", { method: "POST", body: JSON.stringify({
      skillId: assessmentSkillId,
      ...(assessmentScore.trim() ? { score: Number(assessmentScore) } : {}),
      ...(assessmentProficiency ? { proficiency: assessmentProficiency } : {}),
      ...(assessmentEvidence.trim() ? { evidence: assessmentEvidence.trim() } : {}),
    }) }),
    onSuccess: async () => {
      setAssessmentScore(""); setAssessmentProficiency(""); setAssessmentEvidence("");
      await cache.invalidateQueries({ queryKey: ["skill-assessments"] });
      await cache.invalidateQueries({ queryKey: ["my-skills"] });
    },
  });
  const skillNames = useMemo(() => new Map((skills.data ?? []).map((skill) => [skill.id, skill.name])), [skills.data]);

  return <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] md:flex-row"><DashboardSidebar activeItem="skill-gap-analysis" /><main className="min-w-0 flex-1 px-4 py-7 sm:px-7"><div className="mx-auto max-w-5xl">
    <p className="text-xs text-[#64748B]">Career workspace / Skill gap analysis</p><h1 className="mt-2 text-2xl font-semibold text-[#172554]">Your skills and role gaps</h1><p className="mt-2 text-sm text-[#64748B]">Add skills to your profile or record a self-assessment, then compare your evidence with verified listing requirements and skill mentions.</p>
    <section className="mt-6 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-semibold text-[#172554]">My skills</h2><p className="mt-1 text-xs text-[#64748B]">Only skills you declare are edited here. Extracted or assessed evidence remains intact.</p></div><div className="flex items-center gap-3">{save.isSuccess && <span role="status" className="text-xs text-emerald-700">Skills saved</span>}<button onClick={() => save.mutate()} disabled={save.isPending || mine.isLoading} className="rounded-lg bg-[#4F45E5] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{save.isPending ? "Saving…" : "Save skills"}</button></div></div>
      <label className="mt-4 block"><span className="sr-only">Search available skills</span><input value={skillSearch} onChange={(event) => setSkillSearch(event.target.value)} placeholder="Search the skill catalogue" className="h-11 w-full rounded-lg border border-[#D9E1EC] px-3 text-sm outline-none focus:border-[#818CFD]" /></label>
      {skills.isLoading ? <p className="mt-3 text-sm text-[#64748B]">Loading skills…</p> : skills.isError ? <p role="alert" className="mt-3 text-sm text-red-700">Could not load the skill catalogue.</p> : skills.data?.length ? <div className="mt-3 flex flex-wrap gap-2">{skills.data.map((skill) => { const active = selected.includes(skill.id); return <button key={skill.id} type="button" aria-pressed={active} onClick={() => setSelected((current) => active ? current.filter((id) => id !== skill.id) : [...current, skill.id])} className={`rounded-full border px-3 py-1.5 text-xs font-medium ${active ? "border-[#4F45E5] bg-[#EEF2FF] text-[#4338CA]" : "border-[#CBD5E1] bg-white text-[#475569]"}`}>{active ? "✓ " : "+ "}{skill.name}</button>; })}</div> : <p className="mt-3 rounded-lg bg-[#F8FAFC] p-4 text-sm text-[#64748B]">The canonical skill catalogue is empty. Once skills are added to the shared taxonomy, you can add them here.</p>}
      {mine.isError && <p role="alert" className="mt-3 text-sm text-red-700">Could not load your saved skills.</p>}{save.isError && <p role="alert" className="mt-3 text-sm text-red-700">{save.error.message || "Could not save your skills. Please retry."}</p>}
      {selected.length > 0 && <p className="mt-3 text-xs text-[#64748B]">Selected: {selected.map((id) => skillNames.get(id) ?? mine.data?.find((item) => item.skillId === id)?.skill?.name ?? "Skill").join(", ")}</p>}
    </section>
    <section className="mt-5 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-[#172554]">Skill self-assessments</h2>
      <p className="mt-1 text-xs leading-5 text-[#64748B]">Record your own proficiency and evidence. These entries are clearly marked as self-reported and are not independent verification.</p>
      <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); assess.mutate(); }}>
        <label className="text-xs font-medium text-[#475569]">Skill<select required value={assessmentSkillId} onChange={(event) => setAssessmentSkillId(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-[#D9E1EC] bg-white px-3 text-sm"><option value="">Choose a skill</option>{skills.data?.map((skill) => <option key={skill.id} value={skill.id}>{skill.name}</option>)}</select></label>
        <label className="text-xs font-medium text-[#475569]">Proficiency<select value={assessmentProficiency} onChange={(event) => setAssessmentProficiency(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-[#D9E1EC] bg-white px-3 text-sm"><option value="">Not specified</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option><option value="expert">Expert</option></select></label>
        <label className="text-xs font-medium text-[#475569] sm:col-span-2">Confidence score (optional)<input type="number" min="0" max="100" value={assessmentScore} onChange={(event) => setAssessmentScore(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-[#D9E1EC] px-3 text-sm" /><span className="mt-1 block text-[10px] font-normal text-[#94A3B8]">A personal reflection score from 0 to 100, not a test result.</span></label>
        <label className="text-xs font-medium text-[#475569] sm:col-span-2">Evidence or examples (optional)<textarea maxLength={2000} value={assessmentEvidence} onChange={(event) => setAssessmentEvidence(event.target.value)} rows={3} className="mt-1.5 w-full rounded-lg border border-[#D9E1EC] p-3 text-sm font-normal" placeholder="Describe a project, task, or situation where you used this skill." /></label>
        <div className="flex items-center justify-between gap-3 sm:col-span-2">{assess.isError ? <p role="alert" className="text-xs text-red-700">{assess.error.message || "Could not save your assessment."}</p> : <span /> }<button disabled={!assessmentSkillId || assess.isPending || skills.isLoading} className="rounded-lg bg-[#4F45E5] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{assess.isPending ? "Saving…" : "Save self-assessment"}</button></div>
      </form>
      {assessments.isError ? <p role="alert" className="mt-4 text-xs text-red-700">Could not load your assessments.</p> : assessments.data?.length ? <ul className="mt-5 divide-y divide-[#E2E8F0]">{assessments.data.map((item) => <li key={item.id} className="flex flex-wrap items-start justify-between gap-2 py-3"><div><p className="text-sm font-medium text-[#334155]">{item.skill?.name ?? "Removed skill"}</p><p className="mt-1 text-xs text-[#64748B]">Candidate self-assessment{item.proficiency ? ` · ${item.proficiency}` : ""}{item.score !== null ? ` · ${item.score}/100 personal score` : ""}</p>{item.evidence && <p className="mt-1 max-w-2xl whitespace-pre-wrap text-xs leading-5 text-[#64748B]">{item.evidence}</p>}</div><time className="text-[10px] text-[#94A3B8]">{new Date(item.assessedAt).toLocaleDateString()}</time></li>)}</ul> : !assessments.isLoading ? <p className="mt-4 text-xs text-[#64748B]">No self-assessments recorded yet.</p> : null}
    </section>
    <section className="mt-5 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm"><h2 className="text-base font-semibold text-[#172554]">Compare with a target role</h2><form className="mt-3 flex flex-col gap-3 sm:flex-row" onSubmit={(event) => { event.preventDefault(); void gaps.refetch(); }}><input value={targetRole} onChange={(event) => setTargetRole(event.target.value)} maxLength={160} placeholder="e.g. Frontend Engineer" className="h-11 min-w-0 flex-1 rounded-lg border border-[#D9E1EC] px-3 text-sm outline-none focus:border-[#818CFD]" /><button disabled={!targetRole.trim() || gaps.isFetching} className="rounded-lg border border-[#C7D2FE] px-4 py-2.5 text-sm font-semibold text-[#4F45E5] disabled:opacity-50">{gaps.isFetching ? "Comparing…" : "Compare skills"}</button></form>
      {gaps.isError && <p role="alert" className="mt-4 text-sm text-red-700">Could not compare skills with job requirements.</p>}
      {gaps.data && <div className="mt-4"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs text-[#64748B]">Signals from {gaps.data.sourceJobCount} active listing{gaps.data.sourceJobCount === 1 ? "" : "s"}</p><p className="mt-1 text-lg font-semibold text-[#172554]">{gaps.data.coveragePercent === null ? "No skill signals found yet" : `${gaps.data.coveragePercent}% of listed skills have profile evidence`}</p></div>{gaps.data.coveragePercent !== null && <p className="text-xs text-[#64748B]">{gaps.data.matchedCount} with evidence · {gaps.data.missingCount} without profile evidence</p>}</div>
        {gaps.data.message ? <p className="mt-3 rounded-lg bg-[#F8FAFC] p-4 text-sm text-[#64748B]">{gaps.data.message}</p> : <ul className="mt-4 divide-y divide-[#E2E8F0]">{gaps.data.requirements.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><span className="text-sm font-medium text-[#334155]">{item.name}<span className="ml-2 text-xs font-normal text-[#94A3B8]">· {item.source === "structured" ? "structured requirement" : "mentioned in listing"} · {item.jobs} listing{item.jobs === 1 ? "" : "s"}{item.selfAssessed ? " · self-assessed" : ""}</span></span><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.matched ? "bg-[#DCFCE7] text-[#166534]" : "bg-[#FFF7ED] text-[#9A3412]"}`}>{item.matched ? "Evidence on profile" : "No profile evidence"}</span></li>)}</ul>}
        <Link href={`/dashboard/career-roadmap?targetRole=${encodeURIComponent(gaps.data.targetRole)}`} className="mt-4 inline-flex rounded-lg bg-[#EEF2FF] px-3 py-2 text-xs font-semibold text-[#4F46E5] hover:bg-[#E0E7FF]">Build a roadmap for {gaps.data.targetRole}</Link>
        <p className="mt-3 text-[11px] text-[#94A3B8]">A skill mention is evidence that the listing discusses that skill; it is not treated as an employer requirement.</p>
      </div>}
    </section>
  </div></main></div>;
}
