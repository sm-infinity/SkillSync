"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useApi } from "../../lib/api";

type Experience = {
  id: string;
  company: string;
  title: string;
  location: string | null;
  employmentType: string | null;
  startDate: string | null;
  endDate: string | null;
  isCurrent: boolean;
  description: string | null;
};
type Project = {
  id: string;
  name: string;
  role: string | null;
  projectUrl: string | null;
  repositoryUrl: string | null;
  startDate: string | null;
  endDate: string | null;
  technologies: string[];
  description: string | null;
};
const fieldClass = "mt-1.5 h-10 w-full rounded-lg border border-[#D9E1EC] bg-white px-3 text-sm text-[#172554] outline-none focus:border-[#818CF8]";
const areaClass = "mt-1.5 min-h-24 w-full rounded-lg border border-[#D9E1EC] bg-white px-3 py-2 text-sm text-[#172554] outline-none focus:border-[#818CF8]";
const secondaryButton = "rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC] disabled:opacity-50";

function optional(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  return text || null;
}

function safeHttpUrl(value: string | null): value is string {
  if (!value) return false;
  try {
    const protocol = new URL(value).protocol;
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

function DateFields({ startDate, endDate }: { startDate?: string | null; endDate?: string | null }) {
  return <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-medium text-[#475569]">Start date<input name="startDate" type="date" defaultValue={startDate?.slice(0, 10) ?? ""} className={fieldClass} /></label><label className="text-xs font-medium text-[#475569]">End date<input name="endDate" type="date" defaultValue={endDate?.slice(0, 10) ?? ""} className={fieldClass} /></label></div>;
}

export default function ProfileCareerHistory() {
  const api = useApi();
  const cache = useQueryClient();
  const [editingExperience, setEditingExperience] = useState<string | null>(null);
  const [editingProject, setEditingProject] = useState<string | null>(null);
  const [error, setError] = useState("");
  const experience = useQuery({ queryKey: ["profile-experience"], queryFn: () => api<Experience[]>("/api/v1/experience") });
  const projects = useQuery({ queryKey: ["profile-projects"], queryFn: () => api<Project[]>("/api/v1/projects") });

  const saveExperience = useMutation({
    mutationFn: ({ id, fields }: { id?: string; fields: Record<string, unknown> }) => api<Experience>(id ? `/api/v1/experience/${id}` : "/api/v1/experience", { method: id ? "PATCH" : "POST", body: JSON.stringify(fields) }),
    onSuccess: async () => { setEditingExperience(null); setError(""); await cache.invalidateQueries({ queryKey: ["profile-experience"] }); },
    onError: (cause) => setError(cause instanceof Error ? cause.message : "Could not save work history."),
  });
  const removeExperience = useMutation({
    mutationFn: (id: string) => api(`/api/v1/experience/${id}`, { method: "DELETE" }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["profile-experience"] }),
    onError: (cause) => setError(cause instanceof Error ? cause.message : "Could not delete this work entry."),
  });
  const saveProject = useMutation({
    mutationFn: ({ id, fields }: { id?: string; fields: Record<string, unknown> }) => api<Project>(id ? `/api/v1/projects/${id}` : "/api/v1/projects", { method: id ? "PATCH" : "POST", body: JSON.stringify(fields) }),
    onSuccess: async () => { setEditingProject(null); setError(""); await cache.invalidateQueries({ queryKey: ["profile-projects"] }); },
    onError: (cause) => setError(cause instanceof Error ? cause.message : "Could not save this project."),
  });
  const removeProject = useMutation({
    mutationFn: (id: string) => api(`/api/v1/projects/${id}`, { method: "DELETE" }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["profile-projects"] }),
    onError: (cause) => setError(cause instanceof Error ? cause.message : "Could not delete this project."),
  });

  function submitExperience(event: FormEvent<HTMLFormElement>, id?: string) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const isCurrent = data.get("isCurrent") === "on";
    saveExperience.mutate({ id, fields: {
      company: String(data.get("company") ?? "").trim(),
      title: String(data.get("title") ?? "").trim(),
      location: optional(data.get("location")),
      employmentType: optional(data.get("employmentType")),
      startDate: optional(data.get("startDate")),
      endDate: isCurrent ? null : optional(data.get("endDate")),
      isCurrent,
      description: optional(data.get("description")),
    } });
  }

  function submitProject(event: FormEvent<HTMLFormElement>, id?: string) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    saveProject.mutate({ id, fields: {
      name: String(data.get("name") ?? "").trim(),
      role: optional(data.get("role")),
      projectUrl: optional(data.get("projectUrl")),
      repositoryUrl: optional(data.get("repositoryUrl")),
      startDate: optional(data.get("startDate")),
      endDate: optional(data.get("endDate")),
      technologies: String(data.get("technologies") ?? "").split(",").map((item) => item.trim()).filter(Boolean),
      description: optional(data.get("description")),
    } });
  }

  function confirmDelete(kind: "experience" | "project", id: string) {
    if (!window.confirm(`Delete this ${kind} entry from your profile?`)) return;
    if (kind === "experience") removeExperience.mutate(id);
    else removeProject.mutate(id);
  }

  return <div className="mt-5 space-y-5">
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-semibold text-[#172554]">Work experience</h2><p className="mt-1 text-xs text-[#64748B]">Add roles that help personalize job matches and interview practice.</p></div><button type="button" onClick={() => setEditingExperience(editingExperience === "new" ? null : "new")} className={secondaryButton}>Add experience</button></header>
      {experience.isLoading ? <p className="mt-4 text-sm text-[#64748B]">Loading work history…</p> : experience.isError ? <p role="alert" className="mt-4 text-sm text-red-700">Could not load work history. <button type="button" onClick={() => void experience.refetch()} className="font-semibold underline">Retry</button></p> : experience.data?.length ? <ul className="mt-4 divide-y divide-[#E2E8F0]">{experience.data.map((item) => <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 py-4"><div className="min-w-0"><p className="text-sm font-semibold text-[#172554]">{item.title} · {item.company}</p><p className="mt-1 text-xs text-[#64748B]">{item.location || "Location not specified"}{item.employmentType ? ` · ${item.employmentType.replaceAll("_", " ")}` : ""}{item.startDate ? ` · ${item.startDate.slice(0, 7)}` : ""}{item.isCurrent ? " – Present" : item.endDate ? ` – ${item.endDate.slice(0, 7)}` : ""}</p>{item.description && <p className="mt-2 whitespace-pre-line text-xs leading-5 text-[#64748B]">{item.description}</p>}</div><div className="flex gap-2"><button type="button" onClick={() => setEditingExperience(editingExperience === item.id ? null : item.id)} className={secondaryButton}>Edit</button><button type="button" disabled={removeExperience.isPending} onClick={() => confirmDelete("experience", item.id)} className={secondaryButton}>Delete</button></div></li>)}</ul> : <p className="mt-4 rounded-lg bg-[#F8FAFC] p-4 text-xs text-[#64748B]">No work experience added yet.</p>}
      {(editingExperience === "new" || experience.data?.some((item) => item.id === editingExperience)) && <form key={editingExperience} onSubmit={(event) => submitExperience(event, editingExperience === "new" ? undefined : editingExperience ?? undefined)} className="mt-4 grid gap-3 rounded-xl border border-[#E2E8F0] bg-[#FCFCFF] p-4 sm:grid-cols-2">
        {(() => { const current = experience.data?.find((item) => item.id === editingExperience); return <>
          <label className="text-xs font-medium text-[#475569]">Company<input name="company" required maxLength={200} defaultValue={current?.company ?? ""} className={fieldClass} /></label>
          <label className="text-xs font-medium text-[#475569]">Job title<input name="title" required maxLength={160} defaultValue={current?.title ?? ""} className={fieldClass} /></label>
          <label className="text-xs font-medium text-[#475569]">Location<input name="location" maxLength={160} defaultValue={current?.location ?? ""} className={fieldClass} /></label>
          <label className="text-xs font-medium text-[#475569]">Employment type<select name="employmentType" defaultValue={current?.employmentType ?? ""} className={fieldClass}><option value="">Not specified</option><option value="full_time">Full-time</option><option value="part_time">Part-time</option><option value="contract">Contract</option><option value="internship">Internship</option><option value="temporary">Temporary</option></select></label>
          <div className="sm:col-span-2"><DateFields startDate={current?.startDate} endDate={current?.endDate} /></div>
          <label className="flex items-center gap-2 text-xs text-[#475569] sm:col-span-2"><input type="checkbox" name="isCurrent" defaultChecked={current?.isCurrent ?? false} className="accent-[#4F46E5]" />I currently work here</label>
          <label className="text-xs font-medium text-[#475569] sm:col-span-2">Description<textarea name="description" maxLength={5000} defaultValue={current?.description ?? ""} className={areaClass} /></label>
        </>; })()}
        <div className="flex gap-2 sm:col-span-2"><button disabled={saveExperience.isPending} className="rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{saveExperience.isPending ? "Saving…" : "Save experience"}</button><button type="button" onClick={() => setEditingExperience(null)} className={secondaryButton}>Cancel</button></div>
      </form>}
    </section>

    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-semibold text-[#172554]">Projects</h2><p className="mt-1 text-xs text-[#64748B]">Showcase your work and the technologies you have used.</p></div><button type="button" onClick={() => setEditingProject(editingProject === "new" ? null : "new")} className={secondaryButton}>Add project</button></header>
      {projects.isLoading ? <p className="mt-4 text-sm text-[#64748B]">Loading projects…</p> : projects.isError ? <p role="alert" className="mt-4 text-sm text-red-700">Could not load projects. <button type="button" onClick={() => void projects.refetch()} className="font-semibold underline">Retry</button></p> : projects.data?.length ? <ul className="mt-4 divide-y divide-[#E2E8F0]">{projects.data.map((item) => <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 py-4"><div className="min-w-0"><p className="text-sm font-semibold text-[#172554]">{item.name}{item.role ? ` · ${item.role}` : ""}</p>{item.technologies.length > 0 && <p className="mt-1 text-xs text-[#64748B]">{item.technologies.join(" · ")}</p>}{item.description && <p className="mt-2 whitespace-pre-line text-xs leading-5 text-[#64748B]">{item.description}</p>}<div className="mt-2 flex flex-wrap gap-3">{safeHttpUrl(item.projectUrl) && <a href={item.projectUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-[#4F46E5]">Project ↗</a>}{safeHttpUrl(item.repositoryUrl) && <a href={item.repositoryUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-[#4F46E5]">Repository ↗</a>}</div></div><div className="flex gap-2"><button type="button" onClick={() => setEditingProject(editingProject === item.id ? null : item.id)} className={secondaryButton}>Edit</button><button type="button" disabled={removeProject.isPending} onClick={() => confirmDelete("project", item.id)} className={secondaryButton}>Delete</button></div></li>)}</ul> : <p className="mt-4 rounded-lg bg-[#F8FAFC] p-4 text-xs text-[#64748B]">No projects added yet.</p>}
      {(editingProject === "new" || projects.data?.some((item) => item.id === editingProject)) && <form key={editingProject} onSubmit={(event) => submitProject(event, editingProject === "new" ? undefined : editingProject ?? undefined)} className="mt-4 grid gap-3 rounded-xl border border-[#E2E8F0] bg-[#FCFCFF] p-4 sm:grid-cols-2">
        {(() => { const current = projects.data?.find((item) => item.id === editingProject); return <>
          <label className="text-xs font-medium text-[#475569]">Project name<input name="name" required maxLength={200} defaultValue={current?.name ?? ""} className={fieldClass} /></label>
          <label className="text-xs font-medium text-[#475569]">Your role<input name="role" maxLength={160} defaultValue={current?.role ?? ""} className={fieldClass} /></label>
          <label className="text-xs font-medium text-[#475569]">Project URL<input name="projectUrl" type="url" maxLength={2048} defaultValue={current?.projectUrl ?? ""} className={fieldClass} /></label>
          <label className="text-xs font-medium text-[#475569]">Repository URL<input name="repositoryUrl" type="url" maxLength={2048} defaultValue={current?.repositoryUrl ?? ""} className={fieldClass} /></label>
          <div className="sm:col-span-2"><DateFields startDate={current?.startDate} endDate={current?.endDate} /></div>
          <label className="text-xs font-medium text-[#475569] sm:col-span-2">Technologies <span className="font-normal">(comma separated)</span><input name="technologies" maxLength={2000} defaultValue={current?.technologies.join(", ") ?? ""} className={fieldClass} /></label>
          <label className="text-xs font-medium text-[#475569] sm:col-span-2">Description<textarea name="description" maxLength={5000} defaultValue={current?.description ?? ""} className={areaClass} /></label>
        </>; })()}
        <div className="flex gap-2 sm:col-span-2"><button disabled={saveProject.isPending} className="rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{saveProject.isPending ? "Saving…" : "Save project"}</button><button type="button" onClick={() => setEditingProject(null)} className={secondaryButton}>Cancel</button></div>
      </form>}
    </section>
    {error && <p role="alert" className="rounded-lg border border-red-200 bg-white p-3 text-sm text-red-700">{error}</p>}
  </div>;
}
