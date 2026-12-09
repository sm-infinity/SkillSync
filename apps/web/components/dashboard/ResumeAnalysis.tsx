"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import DashboardSidebar from "./DashboardSidebar";
import { useApi } from "../../lib/api";

type Resume = { id: string; title: string; status: string; currentVersion: { processingStatus: string; uploadedAt: string; originalName: string } | null };
type LlmRouting = { provider: string; model: string };
type LlmConfig = { resumeQuality: LlmRouting[]; resumeProfileExtraction: LlmRouting[] };
type Processing = { resumeId: string; resumeStatus: string; processingStatus: string; job: { status: string; attempts: number; errorCode: string | null; startedAt: string | null; completedAt: string | null } | null };
type QualityResult = {
  overallScore: number;
  summary: string;
  dimensions: Array<{ name: string; score: number; rationale: string; evidence: string | null }>;
  sections: Array<{ name: string; status: string; evidence: string | null }>;
  strengths: string[];
  improvements: Array<{ priority: string; issue: string; recommendation: string; evidence: string | null }>;
  roleAlignmentSummary: string;
};
type Extraction = { resumeId: string; status: string; profileExtractionConsentGranted: boolean; analysis: { analysisVersion: string; overallScore: number | null; result: QualityResult } | null; sections: Array<{ id: string; pageNumber: number | null; content: string; provenance: unknown }>; entities: Array<{ id: string; entityType: string; value: string; verified: boolean; confidence: number | null; provenance: unknown }>; skills: Array<{ skill: { name: string } | null; confidence: number | null; evidence: string | null }> };
const button = "rounded-lg bg-[#4F45E5] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#4338CA] disabled:opacity-50";
function entityEditorValue(entity: Extraction["entities"][number], edit?: string) {
  if (edit !== undefined) return edit;
  if (entity.entityType === "experience" || entity.entityType === "education") {
    try { return JSON.stringify(JSON.parse(entity.value), null, 2); } catch { return entity.value; }
  }
  return entity.value;
}
function entityEvidence(entity: Extraction["entities"][number]) {
  if (!entity.provenance || typeof entity.provenance !== "object") return null;
  const evidence = (entity.provenance as { evidence?: unknown }).evidence;
  return typeof evidence === "string" ? evidence : null;
}
function providersLabel(routes: LlmRouting[] | undefined) {
  const names = [...new Set((routes ?? []).map((route) => route.provider))].map((provider) => provider === "openai" ? "OpenAI" : provider === "gemini" ? "Google Gemini" : provider === "anthropic" ? "Anthropic" : "OpenRouter");
  return names.length ? names.join(", ") : "none currently configured";
}

export default function ResumeAnalysis() {
  const api = useApi();
  const cache = useQueryClient();
  const [selectedId, setSelectedId] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [profileConsentAccepted, setProfileConsentAccepted] = useState(false);
  const [entityEdits, setEntityEdits] = useState<Record<string, string>>({});
  const llmConfig = useQuery({ queryKey: ["llm-config"], queryFn: () => api<LlmConfig>("/api/v1/llm/config") });
  const resumes = useQuery({ queryKey: ["resumes"], queryFn: () => api<Resume[]>("/api/v1/resumes") });
  const selected = resumes.data?.find((resume) => resume.id === selectedId) ?? resumes.data?.[0];
  const processing = useQuery({
    queryKey: ["resume-processing", selected?.id],
    queryFn: () => api<Processing>(`/api/v1/resumes/${selected?.id}/processing-status`),
    enabled: Boolean(selected?.id),
    refetchInterval: (query) => ["queued", "processing"].includes(query.state.data?.processingStatus ?? "") ? 2_000 : false,
  });
  const extraction = useQuery({
    queryKey: ["resume-analysis", selected?.id],
    queryFn: () => api<Extraction>(`/api/v1/resumes/${selected?.id}/analysis`),
    enabled: Boolean(selected?.id && (selected.currentVersion?.processingStatus === "completed" || processing.data?.processingStatus === "completed")),
  });
  const analyze = useMutation({
    mutationFn: () => api<Processing>(`/api/v1/resumes/${selected?.id}/analyze`, { method: "POST" }),
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["resumes"] }),
        cache.invalidateQueries({ queryKey: ["resume-processing", selected?.id] }),
      ]);
    },
  });
  const extractProfile = useMutation({
    mutationFn: () => api(`/api/v1/resumes/${selected?.id}/profile-extraction`, { method: "POST", body: JSON.stringify({ consentAccepted: true }) }),
    onSuccess: async () => {
      setProfileConsentAccepted(false);
      setEntityEdits({});
      await cache.invalidateQueries({ queryKey: ["resume-analysis", selected?.id] });
    },
  });
  const confirmEntity = useMutation({
    mutationFn: ({ entityId, value }: { entityId: string; value: string }) => api(`/api/v1/resumes/${selected?.id}/entities/${entityId}/confirm`, { method: "POST", body: JSON.stringify({ value }) }),
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["resume-analysis", selected?.id] }),
        cache.invalidateQueries({ queryKey: ["profile"] }),
        cache.invalidateQueries({ queryKey: ["my-skills"] }),
        cache.invalidateQueries({ queryKey: ["dashboard-overview"] }),
      ]);
    },
  });
  const dismissEntity = useMutation({
    mutationFn: (entityId: string) => api(`/api/v1/resumes/${selected?.id}/entities/${entityId}`, { method: "DELETE" }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["resume-analysis", selected?.id] }),
  });
  const withdrawProfileExtraction = useMutation({
    mutationFn: () => api(`/api/v1/resumes/${selected?.id}/profile-extraction`, { method: "DELETE" }),
    onSuccess: async () => {
      setProfileConsentAccepted(false);
      setEntityEdits({});
      await cache.invalidateQueries({ queryKey: ["resume-analysis", selected?.id] });
    },
  });
  const quality = useMutation({
    mutationFn: () => api(`/api/v1/resumes/${selected?.id}/quality-analysis`, {
      method: "POST",
      body: JSON.stringify({ consentAccepted: true, ...(targetRole.trim() ? { targetRole: targetRole.trim() } : {}) }),
    }),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ["resume-analysis", selected?.id] });
      setConsentAccepted(false);
    },
  });
  const revokeQuality = useMutation({
    mutationFn: () => api<{ withdrawn: boolean }>(`/api/v1/resumes/${selected?.id}/quality-analysis`, { method: "DELETE" }),
    onSuccess: async () => {
      setConsentAccepted(false);
      await cache.invalidateQueries({ queryKey: ["resume-analysis", selected?.id] });
    },
  });

  return <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] md:flex-row"><DashboardSidebar activeItem="resume-analyzer" /><main className="min-w-0 flex-1 px-4 py-7 sm:px-7"><div className="mx-auto max-w-5xl">
    <p className="text-xs text-[#64748B]">Career workspace / Resume Analyzer</p><h1 className="mt-2 text-2xl font-semibold text-[#172554]">Resume analyzer</h1><p className="mt-2 text-sm text-[#64748B]">Extract and review text from a private PDF or DOCX resume. Processing runs in the background.</p>
    {resumes.isLoading ? <p className="mt-6 text-sm text-[#64748B]">Loading your resumes…</p> : resumes.isError ? <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-white p-5 text-sm text-red-700">Could not load your resumes. <button onClick={() => void resumes.refetch()} className="font-semibold underline">Try again</button></div> : !resumes.data?.length ? <section className="mt-6 rounded-xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center"><h2 className="text-base font-semibold text-[#172554]">Upload a resume to begin</h2><p className="mt-2 text-sm text-[#64748B]">Add a PDF or DOCX from your <a className="font-semibold text-[#4F45E5] underline" href="/dashboard/resume-library">resume library</a>. It will appear here after upload.</p></section> : <>
      <section className="mt-6 flex flex-wrap items-end gap-3 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm"><label className="grid min-w-[16rem] flex-1 gap-1.5 text-xs font-semibold text-[#475569]">Choose resume<select value={selected?.id ?? ""} onChange={(event) => setSelectedId(event.target.value)} className="h-11 rounded-lg border border-[#D9E1EC] bg-white px-3 text-sm font-normal text-[#172554]">{resumes.data.map((resume) => <option key={resume.id} value={resume.id}>{resume.title}</option>)}</select></label><button className={button} disabled={analyze.isPending || ["queued", "processing"].includes(processing.data?.processingStatus ?? "")} onClick={() => analyze.mutate()}>{analyze.isPending ? "Queuing…" : processing.data?.processingStatus === "completed" ? "Reprocess document" : "Extract resume text"}</button></section>
      {selected && <section className="mt-4 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-sm font-semibold text-[#172554]">{selected.title}</h2><p className="mt-1 text-xs capitalize text-[#64748B]">{processing.data?.processingStatus ?? selected.currentVersion?.processingStatus ?? selected.status}{processing.data?.job?.attempts ? ` · ${processing.data.job.attempts} attempt${processing.data.job.attempts === 1 ? "" : "s"}` : ""}</p></div>{processing.data?.processingStatus === "processing" && <span role="status" className="text-xs text-[#4F45E5]">Extracting document… this page updates automatically.</span>}</div>
        {processing.isError && <p role="alert" className="mt-3 text-sm text-red-700">Could not read processing status. <button className="underline" onClick={() => void processing.refetch()}>Retry</button></p>}
        {processing.data?.processingStatus === "failed" && <p role="alert" className="mt-3 rounded-lg bg-[#FEF2F2] p-3 text-sm text-red-700">Processing failed ({processing.data.job?.errorCode ?? "unknown error"}). You can retry extraction.</p>}
        {analyze.isError && <p role="alert" className="mt-3 text-sm text-red-700">Could not queue extraction. Check that Redis and the private processing service are running, then retry.</p>}
      </section>}
      {extraction.isLoading && <p className="mt-5 text-sm text-[#64748B]">Loading extracted text…</p>}
      {extraction.isError && !["queued", "processing", "pending"].includes(processing.data?.processingStatus ?? "") && <p className="mt-5 text-sm text-[#64748B]">No extracted pages are available yet.</p>}
      {extraction.data?.sections.length ? <section className="mt-5 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm"><h2 className="text-base font-semibold text-[#172554]">Extracted resume text</h2><p className="mt-1 text-xs text-[#64748B]">Review the extracted content for accuracy. Raw document text is not sent to an AI provider by this workflow.</p><div className="mt-4 space-y-4">{extraction.data.sections.map((section) => <article key={section.id} className="rounded-lg border border-[#E2E8F0] bg-[#FCFCFD] p-4"><h3 className="text-xs font-semibold text-[#64748B]">Page {section.pageNumber ?? "—"}</h3><pre className="mt-2 whitespace-pre-wrap break-words font-sans text-sm leading-6 text-[#334155]">{section.content}</pre></article>)}</div></section> : null}
      {processing.data?.processingStatus === "completed" && <section className="mt-5 rounded-xl border border-[#DDE3FF] bg-white p-5 shadow-sm"><h2 className="text-base font-semibold text-[#172554]">Extract profile details</h2><p className="mt-1 text-xs leading-5 text-[#64748B]">Optional AI extraction. With your consent, the extracted text is sent to the configured provider(s): {providersLabel(llmConfig.data?.resumeProfileExtraction)}. A configured fallback provider may also receive it. Each suggestion includes a source quote and stays separate from your profile until you confirm it.</p><label className="mt-3 flex items-start gap-2 text-xs leading-5 text-[#64748B]"><input type="checkbox" checked={profileConsentAccepted} onChange={(event) => setProfileConsentAccepted(event.target.checked)} className="mt-1 accent-[#4F45E5]" /><span>I consent to sending this resume’s extracted text to the configured provider(s) ({providersLabel(llmConfig.data?.resumeProfileExtraction)}) to identify profile details, skills, education, and work history for my review.</span></label><button disabled={!profileConsentAccepted || extractProfile.isPending} onClick={() => extractProfile.mutate()} className={`${button} mt-3`}>{extractProfile.isPending ? "Extracting profile…" : extraction.data?.entities.length ? "Refresh unconfirmed suggestions" : "Extract profile suggestions"}</button>{extractProfile.isError && <p role="alert" className="mt-3 text-xs text-red-700">Could not extract profile suggestions. Check AI provider setup and try again.</p>}{withdrawProfileExtraction.isError && <p role="alert" className="mt-3 text-xs text-red-700">Could not withdraw extraction consent.</p>}
        {extraction.data?.entities.length ? <><div className="mt-5 space-y-3">{extraction.data.entities.map((entity) => { const value = entityEditorValue(entity, entityEdits[entity.id]); const structured = entity.entityType === "experience" || entity.entityType === "education"; return <article key={entity.id} className="rounded-lg border border-[#E2E8F0] bg-[#FCFCFD] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-xs font-semibold capitalize text-[#334155]">{entity.entityType.replaceAll(".", " · ").replaceAll(/([A-Z])/g, " $1")}</h3><span className={`text-[10px] font-semibold ${entity.verified ? "text-[#15803D]" : "text-[#B45309]"}`}>{entity.verified ? "Confirmed" : "Needs review"}</span></div>{entityEvidence(entity) && <blockquote className="mt-2 border-l-2 border-[#C7D2FE] pl-2 text-xs italic text-[#64748B]">Source: “{entityEvidence(entity)}”</blockquote>}{structured ? <textarea aria-label={`Edit ${entity.entityType}`} disabled={entity.verified} value={value} onChange={(event) => setEntityEdits((current) => ({ ...current, [entity.id]: event.target.value }))} rows={Math.min(12, Math.max(5, value.split("\n").length))} className="mt-3 w-full rounded-lg border border-[#D9E1EC] p-3 font-mono text-xs leading-5 text-[#334155] disabled:bg-[#F1F5F9]" /> : <input aria-label={`Edit ${entity.entityType}`} disabled={entity.verified} value={value} onChange={(event) => setEntityEdits((current) => ({ ...current, [entity.id]: event.target.value }))} className="mt-3 h-10 w-full rounded-lg border border-[#D9E1EC] px-3 text-sm text-[#334155] disabled:bg-[#F1F5F9]" />}{!entity.verified && <div className="mt-3 flex gap-2"><button disabled={confirmEntity.isPending} onClick={() => confirmEntity.mutate({ entityId: entity.id, value })} className="rounded-lg bg-[#15803D] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Confirm and save</button><button disabled={dismissEntity.isPending} onClick={() => dismissEntity.mutate(entity.id)} className="rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs font-semibold text-[#64748B] disabled:opacity-50">Dismiss</button></div>}</article>; })}</div></> : <p className="mt-4 text-xs text-[#64748B]">No profile suggestions have been extracted for this resume.</p>}
        {extraction.data?.profileExtractionConsentGranted && <button onClick={() => withdrawProfileExtraction.mutate()} disabled={withdrawProfileExtraction.isPending} className="mt-4 rounded-lg border border-[#FECACA] px-3 py-2 text-xs font-semibold text-[#B91C1C] disabled:opacity-50">{withdrawProfileExtraction.isPending ? "Withdrawing…" : "Withdraw consent and delete unconfirmed suggestions"}</button>}
        {(confirmEntity.isError || dismissEntity.isError) && <p role="alert" className="mt-3 text-xs text-red-700">Could not update this suggestion. Skill names must match the SkillSync catalog; correct the item and retry.</p>}
      </section>}
      {processing.data?.processingStatus === "completed" && <section className="mt-5 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm"><h2 className="text-base font-semibold text-[#172554]">AI resume feedback</h2><p className="mt-1 text-xs leading-5 text-[#64748B]">Optional. If you continue, the extracted resume text is sent to the configured provider(s): {providersLabel(llmConfig.data?.resumeQuality)}. A configured fallback provider may also receive it. The score reflects SkillSync’s published criteria; it is not an ATS score or hiring prediction.</p><label className="mt-4 block text-xs font-medium text-[#475569]">Target role (optional)<input value={targetRole} onChange={(event) => setTargetRole(event.target.value)} maxLength={160} placeholder="e.g. Product Designer" className="mt-1.5 h-10 w-full rounded-lg border border-[#D9E1EC] px-3 text-sm font-normal outline-none focus:border-[#818CFD]" /></label><label className="mt-4 flex items-start gap-2 text-xs leading-5 text-[#64748B]"><input type="checkbox" checked={consentAccepted} onChange={(event) => setConsentAccepted(event.target.checked)} className="mt-1 accent-[#4F45E5]" /><span>I consent to sending this resume’s extracted text to the configured provider(s) ({providersLabel(llmConfig.data?.resumeQuality)}) to generate coaching feedback. SkillSync will store the resulting analysis in my account.</span></label><button disabled={!consentAccepted || quality.isPending} onClick={() => quality.mutate()} className={`${button} mt-4`}>{quality.isPending ? "Generating feedback…" : extraction.data?.analysis ? "Generate updated feedback" : "Generate AI feedback"}</button>{quality.isError && <p role="alert" className="mt-3 text-sm text-red-700">Could not generate feedback. Please retry or continue using the extracted text.</p>}
        {revokeQuality.isError && <p role="alert" className="mt-3 text-sm text-red-700">Could not remove the analysis or withdraw its consent.</p>}
        {extraction.data?.analysis?.result && <div className="mt-6 border-t border-[#E2E8F0] pt-5"><p className="mb-3 text-xs leading-5 text-[#64748B]">The 0–100 score equally weights section completeness, measurable impact, clarity and target-role alignment. Each dimension is scored from 0 (no evidence) to 100 (strong evidence). It is not an ATS score.</p><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">SkillSync editorial score</p><p className="mt-1 text-3xl font-semibold text-[#172554]">{extraction.data.analysis.result.overallScore}<span className="text-base font-normal text-[#64748B]">/100</span></p></div><p className="max-w-2xl text-sm leading-6 text-[#475569]">{extraction.data.analysis.result.summary}</p></div><div className="mt-5 grid gap-3 sm:grid-cols-2">{extraction.data.analysis.result.dimensions.map((dimension) => <article key={dimension.name} className="rounded-lg bg-[#F8FAFC] p-4"><div className="flex justify-between gap-2"><h3 className="text-sm font-semibold capitalize text-[#334155]">{dimension.name.replaceAll(/([A-Z])/g, " $1")}</h3><span className="text-sm font-semibold text-[#4F45E5]">{dimension.score}/100</span></div><p className="mt-2 text-xs leading-5 text-[#64748B]">{dimension.rationale}</p>{dimension.evidence && <blockquote className="mt-2 border-l-2 border-[#C7D2FE] pl-2 text-xs italic text-[#64748B]">“{dimension.evidence}”</blockquote>}</article>)}</div><h3 className="mt-5 text-sm font-semibold text-[#172554]">Section coverage</h3><ul className="mt-2 grid gap-2 sm:grid-cols-2">{extraction.data.analysis.result.sections.map((item) => <li key={item.name} className="flex items-center justify-between rounded-lg border border-[#E2E8F0] px-3 py-2"><span className="text-xs capitalize text-[#334155]">{item.name}</span><span className="text-xs capitalize text-[#64748B]">{item.status}</span></li>)}</ul>{extraction.data.analysis.result.strengths.length > 0 && <div className="mt-5"><h3 className="text-sm font-semibold text-[#166534]">Strengths</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[#475569]">{extraction.data.analysis.result.strengths.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}{extraction.data.analysis.result.improvements.length > 0 && <div className="mt-5"><h3 className="text-sm font-semibold text-[#9A3412]">Suggested improvements</h3><div className="mt-2 space-y-2">{extraction.data.analysis.result.improvements.map((item, index) => <article key={index} className="rounded-lg border border-[#FED7AA] bg-[#FFFBF5] p-3"><p className="text-xs font-semibold capitalize text-[#9A3412]">{item.priority} priority · {item.issue}</p><p className="mt-1 text-sm leading-5 text-[#475569]">{item.recommendation}</p>{item.evidence && <p className="mt-1 text-xs italic text-[#64748B]">Evidence: “{item.evidence}”</p>}</article>)}</div></div>}<p className="mt-4 text-[11px] leading-5 text-[#94A3B8]">{extraction.data.analysis.result.roleAlignmentSummary} This feedback is generated and may be imperfect; verify it against your own experience.</p><button onClick={() => revokeQuality.mutate()} disabled={revokeQuality.isPending} className="mt-4 rounded-lg border border-[#FECACA] px-3 py-2 text-xs font-semibold text-[#B91C1C] disabled:opacity-50">{revokeQuality.isPending ? "Removing…" : "Remove feedback and withdraw consent for this resume"}</button></div>}
      </section>}
    </>}
  </div></main></div>;
}
