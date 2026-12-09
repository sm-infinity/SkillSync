"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Room, RoomEvent, Track } from "livekit-client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useApi } from "../../lib/api";
import DashboardSidebar from "./DashboardSidebar";

type Question = { id: string; sequence: number; prompt: string; category: string | null; competency: string | null; responses: Array<{ answerText: string | null }> };
type Interview = {
  id: string; targetRole: string; type: string; difficulty: string; status: string; createdAt: string;
  voiceTranscriptConsent?: boolean;
  questionCount?: number; questions?: Question[];
  transcripts?: Array<{ id: string; speaker: string; content: string; sequence: number }>;
  report?: { overallScore: number | null; summary: string; strengths: string[]; improvements: string[] } | null;
};
type LlmRouting = { provider: string; model: string };
type LlmConfig = { interviewQuestions: LlmRouting[]; interviewEvaluation: LlmRouting[] };

const fieldClass = "h-11 rounded-lg border border-[#D9E1EC] bg-white px-3 text-sm outline-none focus:border-[#818CF8] focus:ring-2 focus:ring-[#EEF2FF]";
const buttonClass = "rounded-lg bg-[#4F45E5] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#4338CA] disabled:cursor-not-allowed disabled:opacity-50";
const label = (value: string) => value.replaceAll("_", " ");

export default function AIInterviewCenter({ mode = "practice" }: { mode?: "practice" | "history" }) {
  const api = useApi();
  const cache = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [answer, setAnswer] = useState("");
  const [voiceRoom, setVoiceRoom] = useState<Room | null>(null);
  const [voiceState, setVoiceState] = useState<"idle" | "connecting" | "connected" | "error">("idle");
  const [needsAudioGesture, setNeedsAudioGesture] = useState(false);
  const audioContainer = useRef<HTMLDivElement>(null);
  const remoteAudioElements = useRef(new Set<HTMLMediaElement>());
  const list = useQuery({ queryKey: ["interviews"], queryFn: () => api<Interview[]>("/api/v1/interviews") });
  const llmConfig = useQuery({ queryKey: ["llm-config"], queryFn: () => api<LlmConfig>("/api/v1/llm/config") });
  const detail = useQuery({ queryKey: ["interview", activeId], queryFn: () => api<Interview>(`/api/v1/interviews/${activeId}`), enabled: Boolean(activeId), refetchInterval: voiceState === "connected" ? 2_000 : false });
  const refresh = () => Promise.all([cache.invalidateQueries({ queryKey: ["interviews"] }), cache.invalidateQueries({ queryKey: ["interview", activeId] })]);
  const create = useMutation({ mutationFn: (body: object) => api<Interview>("/api/v1/interviews", { method: "POST", body: JSON.stringify(body) }), onSuccess: async (session) => { setActiveId(session.id); await refresh(); } });
  const start = useMutation({ mutationFn: () => api<Interview>(`/api/v1/interviews/${activeId}/start`, { method: "POST" }), onSuccess: refresh });
  const submitAnswer = useMutation({ mutationFn: ({ questionId, answerText }: { questionId: string; answerText: string }) => api(`/api/v1/interviews/${activeId}/questions/${questionId}/answer`, { method: "POST", body: JSON.stringify({ answerText }) }), onSuccess: async () => { setAnswer(""); await refresh(); } });
  const complete = useMutation({ mutationFn: () => api<Interview>(`/api/v1/interviews/${activeId}/complete`, { method: "POST" }), onSuccess: async () => { await leaveVoice(); await refresh(); } });
  const abandon = useMutation({ mutationFn: () => api(`/api/v1/interviews/${activeId}/abandon`, { method: "POST" }), onSuccess: async () => { await leaveVoice(); setActiveId(null); await refresh(); } });
  const deleteSession = useMutation({ mutationFn: (sessionId: string) => api(`/api/v1/interviews/${sessionId}`, { method: "DELETE" }), onSuccess: async () => { setActiveId(null); await refresh(); } });
  function clearRemoteAudio() {
    for (const element of remoteAudioElements.current) element.remove();
    remoteAudioElements.current.clear();
    audioContainer.current?.replaceChildren();
  }

  useEffect(() => () => {
    for (const element of remoteAudioElements.current) element.remove();
    remoteAudioElements.current.clear();
    void voiceRoom?.disconnect();
  }, [voiceRoom]);

  async function joinVoice() {
    if (!activeId) return;
    setVoiceState("connecting");
    setNeedsAudioGesture(false);
    let room: Room | null = null;
    try {
      const connection = await api<{ serverUrl: string; participantToken: string }>(`/api/v1/interviews/${activeId}/voice`, { method: "POST" });
      room = new Room();
      room.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind !== Track.Kind.Audio) return;
        const element = track.attach();
        element.autoplay = true;
        element.setAttribute("aria-label", "Interviewer's voice");
        audioContainer.current?.appendChild(element);
        remoteAudioElements.current.add(element);
      });
      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        for (const element of track.detach()) {
          element.remove();
          remoteAudioElements.current.delete(element);
        }
      });
      room.on(RoomEvent.Disconnected, () => {
        setVoiceRoom(null);
        setVoiceState("error");
        clearRemoteAudio();
      });
      await room.connect(connection.serverUrl, connection.participantToken);
      await room.localParticipant.setMicrophoneEnabled(true);
      setVoiceRoom(room);
      setVoiceState("connected");
      try {
        await room.startAudio();
      } catch {
        // Keep the session connected and let the candidate retry playback from the page.
      }
      setNeedsAudioGesture(!room.canPlaybackAudio);
    } catch {
      await room?.disconnect();
      clearRemoteAudio();
      setVoiceState("error");
    }
  }

  async function leaveVoice() {
    await voiceRoom?.disconnect();
    clearRemoteAudio();
    setVoiceRoom(null);
    setVoiceState("idle");
    setNeedsAudioGesture(false);
  }

  async function enableInterviewerAudio() {
    if (!voiceRoom) return;
    try {
      await voiceRoom.startAudio();
      setNeedsAudioGesture(!voiceRoom.canPlaybackAudio);
    } catch {
      setNeedsAudioGesture(true);
    }
  }

  function createSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const focus = String(fields.get("focusAreas") ?? "").split(",").map((item) => item.trim()).filter(Boolean);
    create.mutate({ targetRole: String(fields.get("targetRole")).trim(), type: String(fields.get("type")), difficulty: String(fields.get("difficulty")), questionCount: Number(fields.get("questionCount")), timeLimit: fields.get("timeLimit") ? Number(fields.get("timeLimit")) : null, focusAreas: focus, consentAccepted: fields.get("consent") === "on", voiceTranscriptConsent: fields.get("voiceTranscriptConsent") === "on" });
  }

  const session = detail.data;
  const questions = session?.questions ?? [];
  const currentQuestion = questions.find((question) => !question.responses.some((response) => response.answerText?.trim()));
  const interviewProviders = [...new Set([...(llmConfig.data?.interviewQuestions ?? []), ...(llmConfig.data?.interviewEvaluation ?? [])].map((route) => route.provider))];
  const interviewProviderLabel = interviewProviders.length ? interviewProviders.map((provider) => provider === "openai" ? "OpenAI" : provider === "gemini" ? "Google Gemini" : provider === "anthropic" ? "Anthropic" : "OpenRouter").join(", ") : "none currently configured";
  const error = create.error || start.error || submitAnswer.error || complete.error || abandon.error || deleteSession.error;

  return <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] md:flex-row">
    <DashboardSidebar activeItem={mode === "history" ? "interview-history" : "ai-interviews"} />
    <main className="min-w-0 flex-1 px-4 py-7 sm:px-7"><div className="mx-auto max-w-5xl">
      <p className="text-xs text-[#64748B]">Career workspace / {mode === "history" ? "Interview history" : "AI interviews"}</p>
      <h1 className="mt-2 text-2xl font-semibold capitalize text-[#172554]">{mode === "history" ? "Interview history" : "AI interview practice"}</h1>
      <p className="mt-2 text-sm text-[#64748B]">{mode === "history" ? "Review completed practice sessions and their coaching feedback." : "Practice role-specific questions and get evidence-based coaching feedback."}</p>

      {mode === "practice" && !activeId && <form onSubmit={createSession} className="mt-6 grid gap-4 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:grid-cols-2">
        <label className="grid gap-1.5 text-xs font-medium text-[#475569] sm:col-span-2">Target role<input name="targetRole" required maxLength={160} placeholder="e.g. Frontend Engineer" className={fieldClass} /></label>
        <label className="grid gap-1.5 text-xs font-medium capitalize text-[#475569]">Interview type<select name="type" className={`${fieldClass} capitalize`}>{["mixed", "behavioral", "technical", "system_design"].map((value) => <option key={value} value={value}>{label(value)}</option>)}</select></label>
        <label className="grid gap-1.5 text-xs font-medium capitalize text-[#475569]">Difficulty<select name="difficulty" className={`${fieldClass} capitalize`}>{["beginner", "intermediate", "advanced"].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
        <label className="grid gap-1.5 text-xs font-medium text-[#475569]">Questions<select name="questionCount" className={fieldClass}>{[5, 7, 10].map((value) => <option key={value} value={value}>{value} questions</option>)}</select></label>
        <label className="grid gap-1.5 text-xs font-medium text-[#475569]">Time limit<select name="timeLimit" className={fieldClass}><option value="">No time limit</option><option value="15">15 minutes</option><option value="30">30 minutes</option><option value="45">45 minutes</option></select></label>
        <label className="grid gap-1.5 text-xs font-medium text-[#475569] sm:col-span-2">Focus areas <span className="font-normal">(optional, comma separated)</span><input name="focusAreas" maxLength={800} placeholder="problem solving, communication" className={fieldClass} /></label>
        <label className="flex items-start gap-2 text-xs leading-5 text-[#64748B] sm:col-span-2"><input name="consent" type="checkbox" required className="mt-1 accent-[#4F45E5]" /><span>I agree to process my selected role and skill context with the configured provider(s) ({interviewProviderLabel}) to generate questions and feedback. If a fallback provider is configured, it may also receive this data when the primary provider is unavailable. Voice audio is processed in real time through LiveKit Inference and Gemini Live. Written answers are saved in my account.</span></label>
        <label className="flex items-start gap-2 text-xs leading-5 text-[#64748B] sm:col-span-2"><input name="voiceTranscriptConsent" type="checkbox" className="mt-1 accent-[#4F45E5]" /><span>Optional: I also consent to SkillSync saving my spoken interview transcript and sending it to the configured provider(s) ({interviewProviderLabel}) for feedback. If I leave this unchecked, SkillSync will not receive or save a transcript for this session.</span></label>
        <button disabled={create.isPending} className={`${buttonClass} sm:col-span-2 sm:justify-self-start`}>{create.isPending ? "Preparing questions…" : "Create practice session"}</button>
      </form>}

      {activeId && <section className="mt-6 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
        {detail.isLoading ? <p className="text-sm text-[#64748B]">Loading interview…</p> : detail.isError ? <p role="alert" className="text-sm text-red-700">Could not load this interview.</p> : session && <>
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs capitalize text-[#64748B]">{label(session.type)} · {session.difficulty} · {questions.length} questions</p><h2 className="mt-1 text-lg font-semibold text-[#172554]">{session.targetRole}</h2></div><button onClick={() => setActiveId(null)} className="text-sm font-medium text-[#4F45E5]">Back to sessions</button></div>
          {session.status === "ready" && <div className="mt-6 rounded-lg bg-[#F8FAFC] p-4"><p className="text-sm text-[#475569]">Your questions are ready. Start when you’re comfortable. You can leave at any time.</p><button onClick={() => start.mutate()} disabled={start.isPending} className={`${buttonClass} mt-4`}>{start.isPending ? "Starting…" : "Start interview"}</button></div>}
          {session.status === "in_progress" && <div className="mt-5 rounded-lg border border-[#E0E7FF] bg-[#F8FAFF] p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-sm font-semibold text-[#172554]">Voice interviewer</h3><p className="mt-1 text-xs text-[#64748B]">Talk through the prepared questions with the LiveKit voice agent. {session.voiceTranscriptConsent ? "Your spoken transcript is saved and included in feedback." : "Spoken transcripts are not sent to or saved by SkillSync for this session."}</p></div>{voiceState === "connected" ? <button onClick={() => void leaveVoice()} className="rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs font-semibold text-[#334155]">Leave voice</button> : <button onClick={() => void joinVoice()} disabled={voiceState === "connecting"} className={buttonClass}>{voiceState === "connecting" ? "Connecting…" : voiceState === "error" ? "Try voice again" : "Join voice interview"}</button>}</div>{voiceState === "connected" && <p className="mt-3 text-xs font-medium text-[#166534]" role="status">Connected. Allow microphone access and speak naturally.</p>}{session.voiceTranscriptConsent && session.transcripts?.some((entry) => entry.sequence >= 1_000 && entry.speaker === "candidate") && <button onClick={() => complete.mutate()} disabled={complete.isPending} className={`${buttonClass} mt-4`}>{complete.isPending ? "Evaluating spoken answers…" : "Finish voice interview and get feedback"}</button>}{needsAudioGesture && <p className="mt-3 text-xs text-amber-800">Your browser blocked audio playback. <button type="button" onClick={() => void enableInterviewerAudio()} className="font-semibold underline">Enable interviewer audio</button></p>}{voiceState === "error" && <p className="mt-3 text-xs text-red-700" role="alert">The voice interviewer disconnected or is unavailable. Rejoin the session or continue with written practice.</p>}<div ref={audioContainer} className="sr-only" aria-live="off" /></div>}
          {session.status === "in_progress" && currentQuestion && <form onSubmit={(event) => { event.preventDefault(); submitAnswer.mutate({ questionId: currentQuestion.id, answerText: answer.trim() }); }} className="mt-6">
            <p className="text-xs font-medium text-[#64748B]">Question {currentQuestion.sequence} of {questions.length}{currentQuestion.competency ? ` · ${currentQuestion.competency}` : ""}</p><h3 className="mt-2 text-base font-semibold leading-7 text-[#172554]">{currentQuestion.prompt}</h3>
            <textarea value={answer} onChange={(event) => setAnswer(event.target.value)} required maxLength={10_000} rows={7} placeholder="Write your response…" className="mt-4 w-full rounded-lg border border-[#D9E1EC] p-3 text-sm leading-6 outline-none focus:border-[#818CF8] focus:ring-2 focus:ring-[#EEF2FF]" />
            <button disabled={submitAnswer.isPending || !answer.trim()} className={`${buttonClass} mt-3`}>{submitAnswer.isPending ? "Saving…" : "Save answer and continue"}</button>
          </form>}
          {session.status === "in_progress" && !currentQuestion && <div className="mt-6 rounded-lg bg-[#F8FAFC] p-4"><p className="text-sm text-[#475569]">You answered all questions. Generate your feedback report when you’re ready.</p><button onClick={() => complete.mutate()} disabled={complete.isPending} className={`${buttonClass} mt-4`}>{complete.isPending ? "Evaluating answers…" : "Finish and get feedback"}</button></div>}
          {session.status === "completed" && session.transcripts?.length ? <section className="mt-6 border-t border-[#E2E8F0] pt-5"><h3 className="font-semibold text-[#172554]">Interview transcript</h3><div className="mt-3 space-y-3">{[...session.transcripts].sort((a, b) => a.sequence - b.sequence).map((entry) => <article key={entry.id} className="rounded-lg bg-[#F8FAFC] p-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">{entry.speaker === "interviewer" ? "Interviewer" : "You"}</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#334155]">{entry.content}</p></article>)}</div><p className="mt-3 text-xs text-[#64748B]">{session.voiceTranscriptConsent ? "The transcript includes saved voice conversation and written responses." : "This transcript includes written responses. Voice transcripts were not saved."}</p></section> : null}
          {session.report && <div className="mt-6 space-y-4 border-t border-[#E2E8F0] pt-5"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-[#172554]">Your coaching report</h3><p className="rounded-full bg-[#EEF2FF] px-3 py-1 text-sm font-semibold text-[#4338CA]">Score {session.report.overallScore ?? "—"}/100</p></div><p className="text-sm leading-6 text-[#475569]">{session.report.summary}</p><div className="grid gap-4 sm:grid-cols-2"><div><h4 className="text-sm font-semibold text-[#166534]">Strengths</h4><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[#475569]">{session.report.strengths.map((item, index) => <li key={index}>{item}</li>)}</ul></div><div><h4 className="text-sm font-semibold text-[#9A3412]">Areas to improve</h4><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[#475569]">{session.report.improvements.map((item, index) => <li key={index}>{item}</li>)}</ul></div></div><p className="text-xs text-[#64748B]">This is coaching feedback based on your written answers{session.voiceTranscriptConsent ? " and consented spoken answers" : ""}, not a hiring decision.</p></div>}
          {["ready", "in_progress"].includes(session.status) && <button onClick={() => abandon.mutate()} className="mt-5 text-xs font-medium text-[#B91C1C]">End this session</button>}
        </>}
      </section>}

      {error && <p role="alert" className="mt-4 text-sm text-red-700">{error.message || "The request could not be completed. Please retry."}</p>}
      {mode === "history" || !activeId ? <section className="mt-7"><h2 className="text-base font-semibold text-[#172554]">{mode === "history" ? "Your sessions" : "Recent sessions"}</h2>
        {list.isLoading ? <p className="mt-4 text-sm text-[#64748B]">Loading sessions…</p> : list.isError ? <p role="alert" className="mt-4 text-sm text-red-700">Could not load interview sessions. <button onClick={() => void list.refetch()} className="underline">Try again</button></p> : list.data?.length ? <div className="mt-3 space-y-3">{list.data.map((item) => <article key={item.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-sm"><div><h3 className="text-sm font-semibold capitalize text-[#172554]">{item.targetRole} <span className="font-normal text-[#64748B]">· {label(item.type)}</span></h3><p className="mt-1 text-xs capitalize text-[#64748B]">{new Date(item.createdAt).toLocaleDateString()} · {label(item.status)} · {item.questionCount ?? 0} questions{item.report?.overallScore != null ? ` · score ${item.report.overallScore}/100` : ""}</p></div><div className="flex items-center gap-2"><button onClick={() => setActiveId(item.id)} className="rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]">{item.status === "completed" ? "View report" : "Continue"}</button>{item.status !== "in_progress" && <button type="button" disabled={deleteSession.isPending} onClick={() => { if (window.confirm("Delete this interview session, its saved answers, transcript, and report? This cannot be undone.")) deleteSession.mutate(item.id); }} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">Delete</button>}</div></article>)}</div> : <div className="mt-4 rounded-xl border border-dashed border-[#CBD5E1] bg-white p-6 text-center text-sm text-[#64748B]">No interview sessions yet. Create one to begin practicing.</div>}
      </section> : null}
    </div></main>
  </div>;
}
