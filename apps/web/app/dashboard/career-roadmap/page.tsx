"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import DashboardSidebar from "../../../components/dashboard/DashboardSidebar";
import { useApi } from "../../../lib/api";

type TaskStatus = "not_started" | "in_progress" | "completed" | "skipped";
type RoadmapTask = {
  id: string;
  title: string;
  description: string | null;
  estimatedHours: number | null;
  progress: { status: TaskStatus; completedAt: string | null } | null;
};
type RoadmapMilestone = {
  id: string;
  title: string;
  description: string | null;
  tasks: RoadmapTask[];
};
type Roadmap = {
  id: string;
  title: string;
  targetRole: string;
  version: number;
  status: string;
  milestones: RoadmapMilestone[];
};

export default function CareerRoadmapPage() {
  const api = useApi();
  const queryClient = useQueryClient();
  const [targetRole, setTargetRole] = useState("");
  const query = useQuery({
    queryKey: ["roadmaps"],
    queryFn: () => api<Roadmap[]>("/api/v1/roadmaps"),
  });
  const generate = useMutation({
    mutationFn: () => api<Roadmap>("/api/v1/roadmaps/generate", {
      method: "POST",
      body: JSON.stringify(targetRole.trim() ? { targetRole: targetRole.trim() } : {}),
    }),
    onSuccess: async () => {
      setTargetRole("");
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
            className="mt-7 flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:flex-row sm:items-end sm:p-6"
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
            <button
              type="submit"
              disabled={generate.isPending}
              className="h-11 shrink-0 rounded-lg bg-[#4F46E5] px-5 text-sm font-semibold text-white transition hover:bg-[#4338CA] disabled:cursor-wait disabled:opacity-60"
            >
              {generate.isPending ? "Building your plan…" : "Generate with AI"}
            </button>
            <p className="sr-only" aria-live="polite">
              {generate.isPending ? "Generating a roadmap" : generate.isSuccess ? "Roadmap saved" : ""}
            </p>
          </form>

          {(generate.isError || updateTask.isError) && (
            <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-white p-3 text-sm text-red-700">
              {generate.error?.message ?? updateTask.error?.message ?? "The change could not be saved."}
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

                    <div className="mt-5 grid gap-4 lg:grid-cols-2">
                      {roadmap.milestones.map((milestone, milestoneIndex) => (
                        <article key={milestone.id} className="rounded-xl border border-[#E2E8F0] bg-[#FCFCFF] p-4">
                          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#64748B]">Step {milestoneIndex + 1}</p>
                          <h3 className="mt-1 text-sm font-semibold text-[#172554]">{milestone.title}</h3>
                          {milestone.description && <p className="mt-2 text-xs leading-5 text-[#64748B]">{milestone.description}</p>}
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
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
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
