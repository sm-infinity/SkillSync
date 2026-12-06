"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, type FormEvent } from "react";
import { useApi } from "../../lib/api";
import DashboardSidebar from "./DashboardSidebar";

type ApplicationEvent = { id: string; fromStatus: string | null; toStatus: string; note: string | null; occurredAt: string };
type ApplicationNote = { id: string; body: string; createdAt: string };
type Application = {
  id: string;
  companyName: string;
  jobTitle: string;
  applicationUrl: string | null;
  status: string;
  appliedAt: string | null;
  nextStepAt: string | null;
  updatedAt: string;
  events: ApplicationEvent[];
  notes: ApplicationNote[];
};

const statuses = ["interested", "saved", "applied", "assessment", "interview", "offer", "rejected", "withdrawn"];
const inputClass = "h-10 rounded-lg border border-[#D9E1EC] bg-white px-3 text-sm outline-none focus:border-[#818CF8] focus:ring-2 focus:ring-[#EEF2FF]";
const formatDate = (value: string) => new Date(value).toLocaleDateString();
const dateValue = (value: string | null) => value ? new Date(value).toISOString().slice(0, 10) : "";

export default function ApplicationTracker() {
  const api = useApi();
  const cache = useQueryClient();
  const createForm = useRef<HTMLFormElement>(null);
  const query = useQuery({ queryKey: ["applications"], queryFn: () => api<Application[]>("/api/v1/applications") });
  const invalidate = () => cache.invalidateQueries({ queryKey: ["applications"] });
  const create = useMutation({
    mutationFn: (body: object) => api("/api/v1/applications", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => { createForm.current?.reset(); void invalidate(); },
  });
  const update = useMutation({
    mutationFn: ({ id, ...fields }: { id: string; status?: string; appliedAt?: string | null }) => api(`/api/v1/applications/${id}`, { method: "PATCH", body: JSON.stringify(fields) }),
    onSuccess: invalidate,
  });
  const remove = useMutation({ mutationFn: (id: string) => api(`/api/v1/applications/${id}`, { method: "DELETE" }), onSuccess: invalidate });
  const addNote = useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) => api(`/api/v1/applications/${id}/notes`, { method: "POST", body: JSON.stringify({ body }) }),
    onSuccess: invalidate,
  });
  const deleteNote = useMutation({
    mutationFn: ({ id, noteId }: { id: string; noteId: string }) => api(`/api/v1/applications/${id}/notes/${noteId}`, { method: "DELETE" }),
    onSuccess: invalidate,
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    create.mutate({
      companyName: String(fields.get("companyName")).trim(),
      jobTitle: String(fields.get("jobTitle")).trim(),
      applicationUrl: String(fields.get("applicationUrl") ?? "").trim() || null,
      status: String(fields.get("status")),
      appliedAt: String(fields.get("appliedAt") ?? "") || null,
      nextStepAt: String(fields.get("nextStepAt") ?? "") || null,
    });
  }

  return <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] md:flex-row">
    <DashboardSidebar activeItem="application-tracker" />
    <main className="min-w-0 flex-1 px-4 py-7 sm:px-7"><div className="mx-auto max-w-5xl">
      <p className="text-xs text-[#64748B]">Career workspace / Application tracker</p>
      <h1 className="mt-2 text-2xl font-semibold text-[#172554]">Application tracker</h1>
      <p className="mt-2 text-sm text-[#64748B]">Keep application dates, next steps, notes, and status changes together.</p>

      <form ref={createForm} onSubmit={submit} className="mt-6 grid gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        <input name="companyName" required maxLength={200} placeholder="Company" className={inputClass} />
        <input name="jobTitle" required maxLength={200} placeholder="Role title" className={inputClass} />
        <input name="applicationUrl" type="url" placeholder="Application link (optional)" className={inputClass} />
        <label className="text-[10px] text-[#64748B]">Applied on<input name="appliedAt" type="date" className={`${inputClass} mt-1 w-full`} /></label>
        <label className="text-[10px] text-[#64748B]">Next step<input name="nextStepAt" type="date" className={`${inputClass} mt-1 w-full`} /></label>
        <select name="status" defaultValue="applied" className={inputClass}>{statuses.map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select>
        <button disabled={create.isPending} className="rounded-lg bg-[#4F45E5] px-4 text-xs font-semibold text-white hover:bg-[#4338CA] disabled:opacity-60">{create.isPending ? "Adding…" : "Add application"}</button>
      </form>
      {create.isError && <p role="alert" className="mt-3 text-sm text-red-700">Could not add the application. Check the details and retry.</p>}

      {query.isLoading ? <p className="mt-8 text-sm text-[#64748B]">Loading applications…</p> : query.isError ? <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-white p-5 text-sm text-red-700">Could not load applications. <button onClick={() => void query.refetch()} className="font-semibold underline">Try again</button></div> : query.data?.length ? <div className="mt-5 space-y-4">{query.data.map((application) => <article key={application.id} className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><h2 className="text-sm font-semibold text-[#172554]">{application.companyName} · {application.jobTitle}</h2>
            <p className="mt-1 text-xs text-[#64748B]">{application.appliedAt ? `Applied ${formatDate(application.appliedAt)}` : "Application date not set"}{application.nextStepAt ? ` · Next step ${formatDate(application.nextStepAt)}` : ""}</p>
            {application.applicationUrl && <a href={application.applicationUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs text-[#4F45E5]">Application link ↗</a>}
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-[10px] text-[#64748B]">Status<select aria-label={`Status for ${application.jobTitle}`} value={application.status} onChange={(event) => update.mutate({ id: application.id, status: event.target.value })} className={`${inputClass} mt-1 capitalize`}>{statuses.map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select></label>
            <label className="text-[10px] text-[#64748B]">Applied date<input aria-label={`Applied date for ${application.jobTitle}`} type="date" value={dateValue(application.appliedAt)} onChange={(event) => update.mutate({ id: application.id, appliedAt: event.target.value || null })} className={`${inputClass} mt-1`} /></label>
            <button disabled={remove.isPending} onClick={() => remove.mutate(application.id)} aria-label={`Delete ${application.jobTitle} application`} className="h-10 rounded-lg border border-[#FECACA] px-3 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2]">Delete</button>
          </div>
        </div>

        <div className="mt-5 grid gap-5 border-t border-[#E2E8F0] pt-4 md:grid-cols-2">
          <section><h3 className="text-xs font-semibold text-[#334155]">Activity</h3>{application.events.length ? <ol className="mt-2 space-y-2">{application.events.map((entry) => <li key={entry.id} className="border-l-2 border-[#C7D2FE] pl-3 text-xs text-[#64748B]"><span className="font-medium capitalize text-[#334155]">{entry.fromStatus ? `${entry.fromStatus.replaceAll("_", " ")} → ` : "Created as "}{entry.toStatus.replaceAll("_", " ")}</span><span className="ml-2">{formatDate(entry.occurredAt)}</span>{entry.note && <p className="mt-1">{entry.note}</p>}</li>)}</ol> : <p className="mt-2 text-xs text-[#64748B]">No status changes recorded yet.</p>}</section>
          <section><h3 className="text-xs font-semibold text-[#334155]">Notes</h3>
            <form className="mt-2 flex gap-2" onSubmit={(event) => { event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); const body = String(data.get("body") ?? "").trim(); if (body) addNote.mutate({ id: application.id, body }, { onSuccess: () => form.reset() }); }}>
              <input name="body" required maxLength={5000} placeholder="Add a recruiter call note…" aria-label={`New note for ${application.jobTitle}`} className={`${inputClass} min-w-0 flex-1`} />
              <button disabled={addNote.isPending} className="rounded-lg border border-[#CBD5E1] px-3 text-xs font-semibold text-[#334155] disabled:opacity-60">Add note</button>
            </form>
            {application.notes.length ? <ul className="mt-3 space-y-2">{application.notes.map((note) => <li key={note.id} className="flex items-start justify-between gap-3 rounded-lg bg-[#F8FAFC] p-3 text-xs text-[#475569]"><div><p className="whitespace-pre-wrap">{note.body}</p><time className="mt-1 block text-[10px] text-[#94A3B8]">{formatDate(note.createdAt)}</time></div><button aria-label={`Delete note for ${application.jobTitle}`} onClick={() => deleteNote.mutate({ id: application.id, noteId: note.id })} className="text-[#B91C1C] hover:underline">Delete</button></li>)}</ul> : <p className="mt-2 text-xs text-[#64748B]">No notes yet.</p>}
          </section>
        </div>
      </article>)}</div> : <section className="mt-6 rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center"><h2 className="text-base font-semibold text-[#172554]">No applications tracked</h2><p className="mt-2 text-sm text-[#64748B]">Add your first application above to start tracking progress.</p></section>}
      {(update.isError || remove.isError || addNote.isError || deleteNote.isError) && <p role="alert" className="mt-4 text-sm text-red-700">That application update failed. Please retry.</p>}
    </div></main>
  </div>;
}
