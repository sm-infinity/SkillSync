"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useApi } from "../../lib/api";

type Education = {
  id: string;
  institution: string;
  degree: string | null;
  fieldOfStudy: string | null;
  location: string | null;
  startDate: string | null;
  endDate: string | null;
  graduationYear: number | null;
  grade: string | null;
  isCurrent: boolean;
  description: string | null;
};

const input = "mt-1.5 h-10 w-full rounded-lg border border-[#D9E1EC] bg-white px-3 text-sm text-[#172554] outline-none focus:border-[#818CF8]";
const secondary = "rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC] disabled:opacity-50";
const optional = (value: FormDataEntryValue | null) => String(value ?? "").trim() || null;

export default function ProfileEducation() {
  const api = useApi();
  const cache = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const query = useQuery({ queryKey: ["profile-education"], queryFn: () => api<Education[]>("/api/v1/education") });
  const save = useMutation({
    mutationFn: ({ id, fields }: { id?: string; fields: Record<string, unknown> }) => api<Education>(id ? `/api/v1/education/${id}` : "/api/v1/education", { method: id ? "PATCH" : "POST", body: JSON.stringify(fields) }),
    onSuccess: async () => { setEditingId(null); setError(""); await cache.invalidateQueries({ queryKey: ["profile-education"] }); await cache.invalidateQueries({ queryKey: ["onboarding"] }); await cache.invalidateQueries({ queryKey: ["dashboard-overview"] }); },
    onError: (cause) => setError(cause instanceof Error ? cause.message : "Could not save education."),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api(`/api/v1/education/${id}`, { method: "DELETE" }),
    onSuccess: async () => { setError(""); await cache.invalidateQueries({ queryKey: ["profile-education"] }); await cache.invalidateQueries({ queryKey: ["onboarding"] }); await cache.invalidateQueries({ queryKey: ["dashboard-overview"] }); },
    onError: (cause) => setError(cause instanceof Error ? cause.message : "Could not delete this education record."),
  });

  function submit(event: FormEvent<HTMLFormElement>, id?: string) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const isCurrent = data.get("isCurrent") === "on";
    const yearValue = String(data.get("graduationYear") ?? "").trim();
    save.mutate({ id, fields: {
      institution: String(data.get("institution") ?? "").trim(),
      degree: optional(data.get("degree")),
      fieldOfStudy: optional(data.get("fieldOfStudy")),
      location: optional(data.get("location")),
      startDate: optional(data.get("startDate")),
      endDate: isCurrent ? null : optional(data.get("endDate")),
      graduationYear: yearValue ? Number(yearValue) : null,
      grade: optional(data.get("grade")),
      isCurrent,
      description: optional(data.get("description")),
    } });
  }

  const current = query.data?.find((item) => item.id === editingId);
  const editorOpen = editingId === "new" || Boolean(current);
  return <section className="mt-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-semibold text-[#172554]">Education</h2><p className="mt-1 text-xs text-[#64748B]">Manage your education history and current studies.</p></div><button type="button" onClick={() => setEditingId(editingId === "new" ? null : "new")} className={secondary}>Add education</button></header>
    {query.isLoading ? <p className="mt-4 text-sm text-[#64748B]">Loading education…</p> : query.isError ? <p role="alert" className="mt-4 text-sm text-red-700">Could not load education. <button type="button" onClick={() => void query.refetch()} className="font-semibold underline">Retry</button></p> : query.data?.length ? <ul className="mt-4 divide-y divide-[#E2E8F0]">{query.data.map((item) => <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 py-4"><div><p className="text-sm font-semibold text-[#172554]">{item.degree || "Education"}{item.fieldOfStudy ? ` · ${item.fieldOfStudy}` : ""}</p><p className="mt-1 text-xs text-[#64748B]">{item.institution}{item.location ? ` · ${item.location}` : ""}{item.graduationYear ? ` · ${item.graduationYear}` : ""}{item.isCurrent ? " · Current" : ""}</p>{item.grade && <p className="mt-1 text-xs text-[#64748B]">Grade: {item.grade}</p>}{item.description && <p className="mt-2 whitespace-pre-line text-xs leading-5 text-[#64748B]">{item.description}</p>}</div><div className="flex gap-2"><button type="button" onClick={() => setEditingId(editingId === item.id ? null : item.id)} className={secondary}>Edit</button><button type="button" disabled={remove.isPending} onClick={() => { if (window.confirm("Delete this education record from your profile?")) remove.mutate(item.id); }} className={secondary}>Delete</button></div></li>)}</ul> : <p className="mt-4 rounded-lg bg-[#F8FAFC] p-4 text-xs text-[#64748B]">No education added yet.</p>}
    {editorOpen && <form key={editingId} onSubmit={(event) => submit(event, editingId === "new" ? undefined : editingId ?? undefined)} className="mt-4 grid gap-3 rounded-xl border border-[#E2E8F0] bg-[#FCFCFF] p-4 sm:grid-cols-2">
      <label className="text-xs font-medium text-[#475569]">Institution<input name="institution" required maxLength={200} defaultValue={current?.institution ?? ""} className={input} /></label>
      <label className="text-xs font-medium text-[#475569]">Degree<input name="degree" maxLength={120} defaultValue={current?.degree ?? ""} className={input} /></label>
      <label className="text-xs font-medium text-[#475569]">Field of study<input name="fieldOfStudy" maxLength={160} defaultValue={current?.fieldOfStudy ?? ""} className={input} /></label>
      <label className="text-xs font-medium text-[#475569]">Location<input name="location" maxLength={160} defaultValue={current?.location ?? ""} className={input} /></label>
      <label className="text-xs font-medium text-[#475569]">Start date<input name="startDate" type="date" defaultValue={current?.startDate?.slice(0, 10) ?? ""} className={input} /></label>
      <label className="text-xs font-medium text-[#475569]">End date<input name="endDate" type="date" defaultValue={current?.endDate?.slice(0, 10) ?? ""} className={input} /></label>
      <label className="text-xs font-medium text-[#475569]">Graduation year<input name="graduationYear" type="number" min="1900" max="2200" defaultValue={current?.graduationYear ?? ""} className={input} /></label>
      <label className="text-xs font-medium text-[#475569]">Grade<input name="grade" maxLength={80} defaultValue={current?.grade ?? ""} className={input} /></label>
      <label className="flex items-center gap-2 text-xs text-[#475569] sm:col-span-2"><input type="checkbox" name="isCurrent" defaultChecked={current?.isCurrent ?? false} className="accent-[#4F46E5]" />I am currently studying here</label>
      <label className="text-xs font-medium text-[#475569] sm:col-span-2">Description<textarea name="description" maxLength={2000} defaultValue={current?.description ?? ""} className="mt-1.5 min-h-24 w-full rounded-lg border border-[#D9E1EC] bg-white px-3 py-2 text-sm text-[#172554] outline-none focus:border-[#818CF8]" /></label>
      <div className="flex gap-2 sm:col-span-2"><button disabled={save.isPending} className="rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{save.isPending ? "Saving…" : "Save education"}</button><button type="button" onClick={() => setEditingId(null)} className={secondary}>Cancel</button></div>
    </form>}
    {error && <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-white p-3 text-sm text-red-700">{error}</p>}
  </section>;
}
