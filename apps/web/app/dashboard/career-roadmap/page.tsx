"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import DashboardSidebar from "../../../components/dashboard/DashboardSidebar";
import { useApi } from "../../../lib/api";

type TaskStatus = "not_started" | "in_progress" | "completed" | "skipped";
type RoadmapTask = {
  id: string;
  title: string;
  description: string | null;
  estimatedHours: number | null;
  resourceUrl: string | null;
  progress: { status: TaskStatus; completedAt: string | null } | null;
};
type RoadmapMilestone = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  tasks: RoadmapTask[];
};
type Roadmap = {
  id: string;
  title: string;
  targetRole: string;
  version: number;
  status: string;
  milestones: RoadmapMilestone[];
  recommendations: { id: string; reason: string; available: boolean; job: { title: string; companyName: string | null; applicationUrl: string } | null }[];
};
type InterviewSummary = { status: string; report: { id: string } | null };

export default function CareerRoadmapPage() {
  const api = useApi();
  const queryClient = useQueryClient();
  const [targetRole, setTargetRole] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [includeInterviewFeedback, setIncludeInterviewFeedback] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingMilestoneId, setEditingMilestoneId] = useState<string | null>(null);
  const [addingTaskMilestoneId, setAddingTaskMilestoneId] = useState<string | null>(null);
  useEffect(() => {
    const role = new URLSearchParams(window.location.search).get("targetRole")?.trim().slice(0, 160);
    if (role) setTargetRole(role);
  }, []);
  const llmConfig = useQuery({
    queryKey: ["llm-config"],
    queryFn: () => api<{ roadmap: { provider: string; model: string }[] }>("/api/v1/llm/config"),
  });
  const interviews = useQuery({
    queryKey: ["interviews"],
    queryFn: () => api<InterviewSummary[]>("/api/v1/interviews"),
  });
  const hasInterviewReport = interviews.data?.some((interview) => interview.status === "completed" && interview.report) ?? false;
  const roadmapProviders = llmConfig.data?.roadmap.map(({ provider, model }) => `${provider} (${model})`).join(", ") ?? "";
  const query = useQuery({
    queryKey: ["roadmaps"],
    queryFn: () => api<Roadmap[]>("/api/v1/roadmaps"),
  });
  const generate = useMutation({
    mutationFn: () => api<Roadmap>("/api/v1/roadmaps/generate", {
      method: "POST",
      body: JSON.stringify({ ...(targetRole.trim() ? { targetRole: targetRole.trim() } : {}), consentAccepted, includeInterviewFeedback }),
    }),
    onSuccess: async () => {
      setTargetRole("");
      setConsentAccepted(false);
      setIncludeInterviewFeedback(false);
      await queryClient.invalidateQueries({ queryKey: ["roadmaps"] });
    },
  });
  const updateTask = useMutation({
    mutationFn: ({ roadmapId, taskId, status }: { roadmapId: string; taskId: string; status: TaskStatus }) =>
      api(`/api/v1/roadmaps/${roadmapId}/tasks/${taskId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["roadmaps"] }),
  });
  const editTask = useMutation({
    mutationFn: ({ roadmapId, taskId, fields }: { roadmapId: string; taskId: string; fields: { title: string; description: string | null; estimatedHours: number | null; resourceUrl: string | null } }) =>
      api(`/api/v1/roadmaps/${roadmapId}/tasks/${taskId}/details`, { method: "PATCH", body: JSON.stringify(fields) }),
    onSuccess: async () => { setEditingTaskId(null); await queryClient.invalidateQueries({ queryKey: ["roadmaps"] }); },
  });
  const updateMilestone = useMutation({
    mutationFn: ({ roadmapId, milestoneId, fields }: { roadmapId: string; milestoneId: string; fields: { title: string; description: string | null; dueDate: string | null } }) =>
      api(`/api/v1/roadmaps/${roadmapId}/milestones/${milestoneId}`, { method: "PATCH", body: JSON.stringify(fields) }),
    onSuccess: async () => { setEditingMilestoneId(null); await queryClient.invalidateQueries({ queryKey: ["roadmaps"] }); },
  });
  const addTask = useMutation({
    mutationFn: ({ roadmapId, milestoneId, fields }: { roadmapId: string; milestoneId: string; fields: { title: string; description: string | null; estimatedHours: number | null; resourceUrl: string | null } }) =>
      api(`/api/v1/roadmaps/${roadmapId}/milestones/${milestoneId}/tasks`, { method: "POST", body: JSON.stringify(fields) }),
    onSuccess: async () => { setAddingTaskMilestoneId(null); await queryClient.invalidateQueries({ queryKey: ["roadmaps"] }); },
  });
  const safeResourceUrl = (value: string | null) => {
    if (!value) return null;
    try { const url = new URL(value); return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null; }
    catch { return null; }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] md:flex-row">
      <DashboardSidebar activeItem="career-roadmap" />
      <main className="min-w-0 flex-1 px-5 py-8 sm:px-8">
        <div className="mx-auto max-w-5xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#4F46E5]">Career workspace</p>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">Career roadmap</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#475569]">
            Build a practical plan for your next role. Each generated version stays in your history, so your progress is preserved.
          </p>

          <form
            className="mt-7 flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6"
            onSubmit={(event) => { event.preventDefault(); generate.mutate(); }}
          >
            <label className="flex-1 text-xs font-semibold text-[#334155]">
              Target role <span className="font-normal text-[#64748B]">(optional if saved in your profile)</span>
              <input
                value={targetRole}
                onChange={(event) => setTargetRole(event.target.value)}
                maxLength={160}
                placeholder="e.g. Frontend Engineer"
                className="mt-2 h-11 w-full rounded-lg border border-[#CBD5E1] px-3 text-sm font-normal text-[#0F172A] outline-none placeholder:text-[#94A3B8] focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15"
              />
            </label>
            <label className="flex items-start gap-2 text-xs leading-5 text-[#64748B]">
              <input type="checkbox" required checked={consentAccepted} onChange={(event) => setConsentAccepted(event.target.checked)} className="mt-1 accent-[#4F46E5]" />
              <span>I agree to send my target role, career stage, experience level, skills saved to my profile, and interests to {roadmapProviders || "the configured roadmap provider"} to generate this plan. A configured fallback provider may also receive this information if the primary provider is unavailable. The roadmap is AI-generated guidance, not a hiring prediction.</span>
            </label>
            {hasInterviewReport && <label className="flex items-start gap-2 text-xs leading-5 text-[#64748B]">
              <input type="checkbox" checked={includeInterviewFeedback} onChange={(event) => setIncludeInterviewFeedback(event.target.checked)} className="mt-1 accent-[#4F46E5]" />
              <span>Use my latest completed interview rubric scores to add practice activities. My answers and scores stay in my SkillSync account and are not sent to the roadmap AI provider.</span>
            </label>}
            {interviews.isError && <p className="text-xs text-[#64748B]">Interview feedback could not be loaded. You can still generate a roadmap without interview practice activities.</p>}
            {llmConfig.isError && <p role="alert" className="text-xs text-red-700">Could not load the AI provider details. Retry before generating a roadmap.</p>}
            {!llmConfig.isLoading && !llmConfig.isError && !roadmapProviders && <p role="alert" className="text-xs text-amber-700">No structured-output provider is configured for roadmap generation.</p>}
            <button
              type="submit"
              disabled={generate.isPending || !consentAccepted || !roadmapProviders || llmConfig.isLoading || llmConfig.isError}
              className="h-11 self-end rounded-lg bg-[#4F46E5] px-5 text-sm font-semibold text-white transition hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {generate.isPending ? "Building your plan…" : "Generate with AI"}
            </button>
            <p className="sr-only" aria-live="polite">
              {generate.isPending ? "Generating a roadmap" : generate.isSuccess ? "Roadmap saved" : ""}
            </p>
          </form>

          {(generate.isError || updateTask.isError || editTask.isError || updateMilestone.isError || addTask.isError) && (
            <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-white p-3 text-sm text-red-700">
              {generate.error?.message ?? updateTask.error?.message ?? editTask.error?.message ?? updateMilestone.error?.message ?? addTask.error?.message ?? "The change could not be saved."}
            </p>
          )}
          {query.isError && (
            <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-white p-3 text-sm text-red-700">
              We couldn’t load your roadmaps. <button className="font-semibold underline" onClick={() => void query.refetch()}>Try again</button>
            </p>
          )}

          {query.isLoading ? (
            <p className="mt-7 rounded-xl border border-[#E2E8F0] bg-white p-6 text-sm text-[#64748B]">Loading your roadmap history…</p>
          ) : query.data?.length ? (
            <div className="mt-7 space-y-5">
              {query.data.map((roadmap) => {
                const tasks = roadmap.milestones.flatMap((milestone) => milestone.tasks);
                const completed = tasks.filter((task) => task.progress?.status === "completed").length;
                return (
                  <section key={roadmap.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-7">
                    <header className="flex flex-col gap-3 border-b border-[#E2E8F0] pb-5 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#4F46E5]">Version {roadmap.version} · {roadmap.targetRole}</p>
                        <h2 className="mt-2 text-lg font-semibold text-[#172554]">{roadmap.title}</h2>
                        <p className="mt-1 text-xs text-[#64748B]">{completed} of {tasks.length} tasks complete</p>
                      </div>
                      {roadmap.status === "active" && <span className="w-fit rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-semibold text-emerald-700">Active</span>}
                    </header>

                    {roadmap.recommendations.length > 0 && <section className="mt-5 rounded-xl border border-[#E2E8F0] bg-[#FCFCFF] p-4"><h3 className="text-sm font-semibold text-[#172554]">Related verified opportunities</h3><ul className="mt-2 divide-y divide-[#E2E8F0]">{roadmap.recommendations.map((recommendation) => <li key={recommendation.id} className="py-2.5">{recommendation.job ? <><p className="text-xs font-semibold text-[#334155]">{recommendation.job.title}{recommendation.job.companyName ? ` · ${recommendation.job.companyName}` : ""}</p><p className="mt-1 text-[11px] text-[#64748B]">{recommendation.available ? recommendation.reason : "This listing is no longer verified as active."}</p>{recommendation.available && <a href={recommendation.job.applicationUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs font-semibold text-[#4F46E5]">View listing ↗</a>}</> : <p className="text-xs text-[#64748B]">The listing is no longer available.</p>}</li>)}</ul></section>}

                    <div className="mt-5 grid gap-4 lg:grid-cols-2">
                      {roadmap.milestones.map((milestone, milestoneIndex) => (
                        <article key={milestone.id} className="rounded-xl border border-[#E2E8F0] bg-[#FCFCFF] p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#64748B]">Step {milestoneIndex + 1}</p>
                              <h3 className="mt-1 text-sm font-semibold text-[#172554]">{milestone.title}</h3>
                              {milestone.description && <p className="mt-2 text-xs leading-5 text-[#64748B]">{milestone.description}</p>}
                              {milestone.dueDate && <p className="mt-2 text-[10px] text-[#64748B]">Target date: {new Date(milestone.dueDate).toLocaleDateString()}</p>}
                            </div>
                            <button type="button" onClick={() => setEditingMilestoneId(editingMilestoneId === milestone.id ? null : milestone.id)} className="shrink-0 text-[11px] font-semibold text-[#4F46E5]">Edit schedule</button>
                          </div>
                          {editingMilestoneId === milestone.id && <form className="mt-3 grid gap-2 rounded-lg border border-[#E2E8F0] bg-white p-3" onSubmit={(event) => {
                            event.preventDefault();
                            const data = new FormData(event.currentTarget);
                            updateMilestone.mutate({ roadmapId: roadmap.id, milestoneId: milestone.id, fields: {
                              title: String(data.get("title") ?? "").trim(),
                              description: String(data.get("description") ?? "").trim() || null,
                              dueDate: String(data.get("dueDate") ?? "") || null,
                            } });
                          }}>
                            <label className="text-[10px] font-medium text-[#64748B]">Milestone title<input required name="title" maxLength={160} defaultValue={milestone.title} className="mt-1 h-9 w-full rounded border border-[#CBD5E1] px-2 text-xs text-[#0F172A]" /></label>
                            <label className="text-[10px] font-medium text-[#64748B]">Description<textarea name="description" maxLength={800} defaultValue={milestone.description ?? ""} className="mt-1 min-h-16 w-full rounded border border-[#CBD5E1] p-2 text-xs text-[#0F172A]" /></label>
                            <label className="text-[10px] font-medium text-[#64748B]">Reschedule to<input type="date" name="dueDate" defaultValue={milestone.dueDate?.slice(0, 10) ?? ""} className="mt-1 h-9 w-full rounded border border-[#CBD5E1] px-2 text-xs text-[#0F172A]" /></label>
                            <div className="flex justify-end gap-2"><button type="button" onClick={() => setEditingMilestoneId(null)} className="rounded px-3 py-1.5 text-[11px] font-semibold text-[#64748B]">Cancel</button><button disabled={updateMilestone.isPending} className="rounded bg-[#4F46E5] px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-60">Save</button></div>
                          </form>}
                          <ul className="mt-4 space-y-3">
                            {milestone.tasks.map((task) => {
                              const done = task.progress?.status === "completed";
                              return (
                                <li key={task.id} className="flex gap-3 border-t border-[#E2E8F0] pt-3">
                                  <button
                                    type="button"
                                    aria-label={done ? `Reopen ${task.title}` : `Complete ${task.title}`}
                                    disabled={updateTask.isPending}
                                    onClick={() => updateTask.mutate({ roadmapId: roadmap.id, taskId: task.id, status: done ? "not_started" : "completed" })}
                                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs ${done ? "border-emerald-600 bg-emerald-600 text-white" : "border-[#CBD5E1] bg-white text-transparent"}`}
                                  >✓</button>
                                  <div className="min-w-0">
                                    <p className={`text-xs font-semibold ${done ? "text-[#64748B] line-through" : "text-[#334155]"}`}>{task.title}</p>
                                    {task.description && <p className="mt-1 text-xs leading-5 text-[#64748B]">{task.description}</p>}
                                    {task.estimatedHours != null && <p className="mt-1 text-[10px] text-[#94A3B8]">About {task.estimatedHours} hours</p>}
                                    {safeResourceUrl(task.resourceUrl) && <a href={safeResourceUrl(task.resourceUrl)!} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[10px] font-semibold text-[#4F46E5]">Open learning resource ↗</a>}
                                    <button type="button" onClick={() => setEditingTaskId(editingTaskId === task.id ? null : task.id)} className="mt-1 text-[10px] font-semibold text-[#4F46E5]">Edit activity</button>
                                    {editingTaskId === task.id && <form className="mt-2 grid gap-2 rounded-lg border border-[#E2E8F0] bg-white p-3" onSubmit={(event) => {
                                      event.preventDefault();
                                      const data = new FormData(event.currentTarget);
                                      const hours = String(data.get("estimatedHours") ?? "").trim();
                                      const resourceUrl = String(data.get("resourceUrl") ?? "").trim();
                                      editTask.mutate({ roadmapId: roadmap.id, taskId: task.id, fields: {
                                        title: String(data.get("title") ?? "").trim(),
                                        description: String(data.get("description") ?? "").trim() || null,
                                        estimatedHours: hours ? Number(hours) : null,
                                        resourceUrl: resourceUrl || null,
                                      } });
                                    }}>
                                      <label className="text-[10px] font-medium text-[#64748B]">Activity<input required name="title" maxLength={160} defaultValue={task.title} className="mt-1 h-9 w-full rounded border border-[#CBD5E1] px-2 text-xs text-[#0F172A]" /></label>
                                      <label className="text-[10px] font-medium text-[#64748B]">Details<textarea name="description" maxLength={800} defaultValue={task.description ?? ""} className="mt-1 min-h-14 w-full rounded border border-[#CBD5E1] p-2 text-xs text-[#0F172A]" /></label>
                                      <label className="text-[10px] font-medium text-[#64748B]">Estimated hours<input type="number" name="estimatedHours" min="0.5" max="100" step="0.5" defaultValue={task.estimatedHours ?? ""} className="mt-1 h-9 w-full rounded border border-[#CBD5E1] px-2 text-xs text-[#0F172A]" /></label>
                                      <label className="text-[10px] font-medium text-[#64748B]">Learning resource URL (optional)<input type="url" name="resourceUrl" maxLength={2048} defaultValue={task.resourceUrl ?? ""} placeholder="https://developer.mozilla.org/…" className="mt-1 h-9 w-full rounded border border-[#CBD5E1] px-2 text-xs text-[#0F172A]" /><span className="mt-1 block font-normal">SkillSync does not verify candidate-added links.</span></label>
                                      <div className="flex justify-end gap-2"><button type="button" onClick={() => setEditingTaskId(null)} className="rounded px-3 py-1.5 text-[11px] font-semibold text-[#64748B]">Cancel</button><button disabled={editTask.isPending} className="rounded bg-[#4F46E5] px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-60">Save</button></div>
                                    </form>}
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                          <button type="button" onClick={() => setAddingTaskMilestoneId(addingTaskMilestoneId === milestone.id ? null : milestone.id)} className="mt-4 text-xs font-semibold text-[#4F46E5]">+ Add activity</button>
                          {addingTaskMilestoneId === milestone.id && <form className="mt-2 grid gap-2 rounded-lg border border-[#E2E8F0] bg-white p-3" onSubmit={(event) => {
                            event.preventDefault();
                            const data = new FormData(event.currentTarget);
                            const hours = String(data.get("estimatedHours") ?? "").trim();
                            const resourceUrl = String(data.get("resourceUrl") ?? "").trim();
                            addTask.mutate({ roadmapId: roadmap.id, milestoneId: milestone.id, fields: {
                              title: String(data.get("title") ?? "").trim(),
                              description: String(data.get("description") ?? "").trim() || null,
                              estimatedHours: hours ? Number(hours) : null,
                              resourceUrl: resourceUrl || null,
                            } });
                          }}>
                            <label className="text-[10px] font-medium text-[#64748B]">Activity<input required name="title" maxLength={160} placeholder="e.g. Build a portfolio project" className="mt-1 h-9 w-full rounded border border-[#CBD5E1] px-2 text-xs text-[#0F172A]" /></label>
                            <label className="text-[10px] font-medium text-[#64748B]">Details<textarea name="description" maxLength={800} className="mt-1 min-h-14 w-full rounded border border-[#CBD5E1] p-2 text-xs text-[#0F172A]" /></label>
                            <label className="text-[10px] font-medium text-[#64748B]">Estimated hours<input type="number" name="estimatedHours" min="0.5" max="100" step="0.5" className="mt-1 h-9 w-full rounded border border-[#CBD5E1] px-2 text-xs text-[#0F172A]" /></label>
                            <label className="text-[10px] font-medium text-[#64748B]">Learning resource URL (optional)<input type="url" name="resourceUrl" maxLength={2048} placeholder="https://developer.mozilla.org/…" className="mt-1 h-9 w-full rounded border border-[#CBD5E1] px-2 text-xs text-[#0F172A]" /><span className="mt-1 block font-normal">SkillSync does not verify candidate-added links.</span></label>
                            <div className="flex justify-end gap-2"><button type="button" onClick={() => setAddingTaskMilestoneId(null)} className="rounded px-3 py-1.5 text-[11px] font-semibold text-[#64748B]">Cancel</button><button disabled={addTask.isPending} className="rounded bg-[#4F46E5] px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-60">Add activity</button></div>
                          </form>}
                        </article>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : !query.isError ? (
            <section className="mt-7 rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-7 text-center">
              <h2 className="text-sm font-semibold text-[#172554]">No roadmap yet</h2>
              <p className="mt-2 text-xs leading-5 text-[#64748B]">Choose a target role to create your first plan. Your profile interests and declared skills will guide the recommendations.</p>
            </section>
          ) : null}
        </div>
      </main>
    </div>
  );
}
