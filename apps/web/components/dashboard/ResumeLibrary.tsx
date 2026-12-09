"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useApi } from "../../lib/api";
import DashboardSidebar from "./DashboardSidebar";

type Resume = {
  id: string; title: string; status: string; createdAt: string;
  currentVersion: { originalName: string; fileSize: string; uploadedAt: string; processingStatus: string } | null;
};
const maxSize = 10 * 1024 * 1024;
const docxType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const button = "rounded-lg bg-[#4F45E5] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#4338CA] disabled:opacity-50";

export default function ResumeLibrary() {
  const api = useApi();
  const cache = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const list = useQuery({ queryKey: ["resumes"], queryFn: () => api<Resume[]>("/api/v1/resumes") });
  const upload = useMutation({
    mutationFn: async (selected: File) => {
      const mimeType = selected.type || (selected.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : docxType);
      const intent = await api<{ resumeId: string; versionId: string; uploadUrl: string; headers: Record<string, string> }>("/api/v1/resumes/upload-url", {
        method: "POST", body: JSON.stringify({ fileName: selected.name, mimeType, fileSize: selected.size }),
      });
      const result = await fetch(intent.uploadUrl, { method: "PUT", headers: intent.headers, body: selected });
      if (!result.ok) throw new Error("The storage service rejected the file upload");
      return api("/api/v1/resumes/confirm-upload", { method: "POST", body: JSON.stringify({ resumeId: intent.resumeId, versionId: intent.versionId }) });
    },
    onSuccess: async () => { setFile(null); setError(""); await cache.invalidateQueries({ queryKey: ["resumes"] }); },
    onError: () => setError("Upload failed. Check that your S3-compatible bucket and its browser CORS settings are ready, then retry."),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api(`/api/v1/resumes/${id}`, { method: "DELETE" }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["resumes"] }),
  });

  async function download(id: string) {
    try {
      const result = await api<{ downloadUrl: string }>(`/api/v1/resumes/${id}/download`);
      window.location.assign(result.downloadUrl);
    } catch {
      setError("Could not prepare the download. Please retry.");
    }
  }

  function selectFile(selected?: File) {
    if (!selected) return;
    const validType = /\.pdf$/i.test(selected.name) || /\.docx$/i.test(selected.name);
    if (!validType || selected.size > maxSize || selected.size < 1) {
      setError("Choose a PDF or DOCX file no larger than 10 MB.");
      setFile(null);
      return;
    }
    setError("");
    setFile(selected);
  }

  return <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] md:flex-row"><DashboardSidebar activeItem="resume-analyzer" /><main className="min-w-0 flex-1 px-4 py-7 sm:px-7"><div className="mx-auto max-w-5xl">
    <p className="text-xs text-[#64748B]">Career workspace / Resume library</p><h1 className="mt-2 text-2xl font-semibold text-[#172554]">Resume library</h1><p className="mt-2 text-sm text-[#64748B]">Upload private resume files and manage them from your account.</p>
    <section className="mt-6 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-sm font-semibold text-[#172554]">Add a resume</h2><p className="mt-1 text-xs text-[#64748B]">PDF or DOCX · Up to 10 MB · Stored in private object storage</p></div><input ref={inputRef} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" onChange={(event) => { selectFile(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} /><button onClick={() => inputRef.current?.click()} className="rounded-lg border border-[#CBD5E1] px-4 py-2.5 text-sm font-semibold text-[#334155]">Choose file</button></div>
      {file && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#F8FAFC] p-3"><p className="truncate text-sm text-[#334155]">{file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB</p><button disabled={upload.isPending} onClick={() => upload.mutate(file)} className={button}>{upload.isPending ? "Uploading…" : "Upload resume"}</button></div>}
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      {remove.isError && <p role="alert" className="mt-3 text-sm text-red-700">Could not delete this resume. Please retry.</p>}
    </section>
    <section className="mt-7"><h2 className="text-base font-semibold text-[#172554]">Your files</h2>
      {list.isLoading ? <p className="mt-4 text-sm text-[#64748B]">Loading resumes…</p> : list.isError ? <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-white p-5 text-sm text-red-700">Could not load your resume library. <button onClick={() => void list.refetch()} className="font-semibold underline">Try again</button></div> : list.data?.length ? <div className="mt-3 space-y-3">{list.data.map((resume) => <article key={resume.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm"><div className="min-w-0"><h3 className="truncate text-sm font-semibold text-[#172554]">{resume.title}</h3><p className="mt-1 text-xs capitalize text-[#64748B]">{resume.currentVersion ? `${(Number(resume.currentVersion.fileSize) / 1024 / 1024).toFixed(1)} MB · uploaded ${new Date(resume.currentVersion.uploadedAt).toLocaleDateString()} · ${resume.currentVersion.processingStatus}` : resume.status}</p></div><div className="flex gap-2"><button onClick={() => void download(resume.id)} className="rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs font-semibold text-[#334155]">Download</button><button disabled={remove.isPending} onClick={() => remove.mutate(resume.id)} className="rounded-lg border border-[#FECACA] px-3 py-2 text-xs font-semibold text-[#B91C1C]">Delete</button></div></article>)}</div> : <div className="mt-4 rounded-xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center"><h3 className="text-sm font-semibold text-[#172554]">No resumes uploaded</h3><p className="mt-2 text-sm text-[#64748B]">Add a PDF or DOCX to keep a private copy in your library.</p></div>}
    </section>
  </div></main></div>;
}
