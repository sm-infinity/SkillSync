"use client";

import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth, useClerk, useUser } from "@clerk/nextjs";
import DashboardSidebar, { type DashboardSection } from "./DashboardSidebar";
import { useApi } from "../../lib/api";

type AccountData = {
  profile: { fullName: string | null; phone: string | null; location: string | null; headline: string | null; careerStage: string | null; experienceLevel: string | null } | null;
  preference: { preferredRoles: string[]; preferredCountries: string[]; preferredCities: string[]; preferredWorkModes: string[]; preferredEmployment: string[]; interestedSkills: string[]; searchRegion: string | null } | null;
  education: { institution: string; degree: string | null; fieldOfStudy: string | null; graduationYear: number | null }[];
};

const inputClass = "mt-2 h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#172554] outline-none transition focus:border-[#818CF8] focus:ring-2 focus:ring-[#EEF2FF]";
const parseList = (value: FormDataEntryValue | FormDataEntryValue[] | null) => (Array.isArray(value) ? value.map(String) : String(value ?? "").split(",")).map((item) => item.trim()).filter(Boolean);

export default function ProfileSettings({ activeItem = "settings" }: { activeItem?: DashboardSection }) {
  const api = useApi();
  const client = useQueryClient();
  const { getToken } = useAuth();
  const { signOut } = useClerk();
  const { user } = useUser();
  const [status, setStatus] = useState("");
  const [privacyStatus, setPrivacyStatus] = useState("");
  const [deletionConfirmation, setDeletionConfirmation] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [saving, setSaving] = useState(false);
  const query = useQuery({ queryKey: ["profile"], queryFn: () => api<AccountData>("/api/v1/profile") });
  const data = query.data;
  const profile = data?.profile;
  const preference = data?.preference;
  const education = data?.education?.[0];
  const breadcrumb = activeItem === "profile" ? "Profile" : "Settings";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setSaving(true);
    setStatus("");
    try {
      await api("/api/v1/profile", { method: "PATCH", body: JSON.stringify({
        fullName: String(fields.get("fullName") ?? "").trim() || null,
        phone: String(fields.get("phone") ?? "").trim() || null,
        location: String(fields.get("location") ?? "").trim() || null,
        headline: String(fields.get("headline") ?? "").trim() || null,
        careerStage: String(fields.get("careerStage") ?? "").trim() || null,
        experienceLevel: String(fields.get("experienceLevel") ?? "").trim() || null,
      }) });
      const institution = String(fields.get("institution") ?? "").trim();
      await api("/api/v1/onboarding", { method: "PUT", body: JSON.stringify({
        ...(institution ? { education: { institution, degree: String(fields.get("degree") ?? "").trim() || null, fieldOfStudy: String(fields.get("fieldOfStudy") ?? "").trim() || null, graduationYear: fields.get("graduationYear") ? Number(fields.get("graduationYear")) : null } } : {}),
        preferences: {
          preferredRoles: parseList(fields.get("preferredRoles")), preferredCountries: parseList(fields.get("preferredCountries")), preferredCities: parseList(fields.get("preferredCities")), interestedSkills: parseList(fields.get("interestedSkills")),
          preferredWorkModes: parseList(fields.getAll("preferredWorkModes")), preferredEmployment: parseList(fields.getAll("preferredEmployment")), searchRegion: String(fields.get("searchRegion") ?? "").trim() || null,
        },
      }) });
      await client.invalidateQueries({ queryKey: ["profile"] });
      setStatus("Your profile was saved.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  }

  async function downloadData() {
    setPrivacyStatus("");
    try {
      const token = await getToken();
      const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
      const response = await fetch(new URL("/api/v1/privacy/export", baseUrl), {
        headers: token ? { authorization: `Bearer ${token}` } : {},
        cache: "no-store",
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null) as { error?: { message?: string } } | null;
        throw new Error(payload?.error?.message ?? "Could not prepare your data export.");
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = response.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "skillsync-data.json";
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1_000);
      setPrivacyStatus("Your data export has been downloaded.");
    } catch (error) {
      setPrivacyStatus(error instanceof Error ? error.message : "Could not prepare your data export.");
    }
  }

  async function deleteAccount() {
    if (deletionConfirmation !== "DELETE") return;
    setDeletingAccount(true);
    setPrivacyStatus("");
    try {
      await api<void>("/api/v1/privacy/account", {
        method: "DELETE",
        body: JSON.stringify({ confirmation: deletionConfirmation }),
      });
    } catch (error) {
      setPrivacyStatus(error instanceof Error ? error.message : "Could not delete your account. Please retry.");
      setDeletingAccount(false);
      return;
    }
    try {
      await signOut({ redirectUrl: "/" });
    } catch {
      setPrivacyStatus("Your account was deleted. Close this page to finish signing out.");
      setDeletingAccount(false);
    }
  }

  if (query.isLoading) return <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-[#64748B]">Loading your profile…</main>;
  if (query.isError) return <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F8FAFC] px-6"><p className="text-sm text-red-700">We couldn’t load your account details.</p><button onClick={() => void query.refetch()} className="rounded-lg bg-[#4F45E5] px-4 py-2 text-sm text-white">Try again</button></main>;

  return <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]"><div className="mx-auto flex min-h-screen max-w-[1600px] flex-col md:flex-row"><DashboardSidebar activeItem={activeItem} /><main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8"><div className="mx-auto max-w-5xl">
    <nav className="text-xs font-medium text-[#64748B]">Account <span className="mx-1.5 text-[#CBD5E1]">/</span><span className="text-[#4F46E5]">{breadcrumb}</span></nav>
    <header className="mt-5"><h1 className="text-2xl font-semibold tracking-tight text-[#172554] sm:text-3xl">Profile &amp; settings</h1><p className="mt-2 text-sm text-[#64748B]">Manage the information and preferences used to personalize SkillSync.</p></header>
    <form onSubmit={save} className="mt-7 space-y-5">
      <section id="profile-information" className="scroll-mt-6 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6"><h2 className="text-base font-semibold text-[#172554]">Profile information</h2><p className="mt-1 text-xs text-[#64748B]">Your sign-in email is managed securely by Clerk.</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="text-xs font-medium text-[#475569]">Full name<input name="fullName" defaultValue={profile?.fullName ?? user?.fullName ?? ""} className={inputClass} autoComplete="name" /></label><label className="text-xs font-medium text-[#475569]">Email<input type="email" value={user?.primaryEmailAddress?.emailAddress ?? ""} readOnly className={`${inputClass} bg-[#F8FAFC] text-[#64748B]`} /></label><label className="text-xs font-medium text-[#475569]">Phone<input name="phone" defaultValue={profile?.phone ?? ""} className={inputClass} autoComplete="tel" /></label><label className="text-xs font-medium text-[#475569]">Location<input name="location" defaultValue={profile?.location ?? ""} className={inputClass} autoComplete="address-level2" /></label><label className="text-xs font-medium text-[#475569]">Career stage<select name="careerStage" defaultValue={profile?.careerStage ?? ""} className={inputClass}><option value="">Choose a stage</option><option value="student">Student</option><option value="recent_graduate">Recent graduate</option><option value="working_professional">Working professional</option><option value="career_switcher">Career switcher</option></select></label><label className="text-xs font-medium text-[#475569]">Experience level<input name="experienceLevel" defaultValue={profile?.experienceLevel ?? ""} className={inputClass} placeholder="e.g. Entry-level" /></label><label className="text-xs font-medium text-[#475569] sm:col-span-2">Professional headline<input name="headline" defaultValue={profile?.headline ?? ""} className={inputClass} placeholder="e.g. Computer science graduate seeking backend roles" /></label></div>
      </section>
      <section id="career-preferences" className="scroll-mt-6 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6"><h2 className="text-base font-semibold text-[#172554]">Education &amp; career preferences</h2><p className="mt-1 text-xs text-[#64748B]">Use comma separated values for lists. Leave a field blank if it does not apply.</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="text-xs font-medium text-[#475569]">Institution<input name="institution" defaultValue={education?.institution ?? ""} className={inputClass} /></label><label className="text-xs font-medium text-[#475569]">Degree<input name="degree" defaultValue={education?.degree ?? ""} className={inputClass} /></label><label className="text-xs font-medium text-[#475569]">Field of study<input name="fieldOfStudy" defaultValue={education?.fieldOfStudy ?? ""} className={inputClass} /></label><label className="text-xs font-medium text-[#475569]">Graduation year<input name="graduationYear" type="number" min="1900" max="2200" defaultValue={education?.graduationYear ?? ""} className={inputClass} /></label><label className="text-xs font-medium text-[#475569]">Target roles<input name="preferredRoles" defaultValue={preference?.preferredRoles?.join(", ") ?? ""} className={inputClass} /></label><label className="text-xs font-medium text-[#475569]">Interested skills<input name="interestedSkills" defaultValue={preference?.interestedSkills?.join(", ") ?? ""} className={inputClass} /></label><label className="text-xs font-medium text-[#475569]">Preferred countries<input name="preferredCountries" defaultValue={preference?.preferredCountries?.join(", ") ?? ""} className={inputClass} /></label><label className="text-xs font-medium text-[#475569]">Preferred cities<input name="preferredCities" defaultValue={preference?.preferredCities?.join(", ") ?? ""} className={inputClass} /></label>
          <label className="text-xs font-medium text-[#475569]">Search region<select name="searchRegion" defaultValue={preference?.searchRegion ?? ""} className={inputClass}><option value="">Choose a region</option><option>India</option><option>International</option></select></label><label className="text-xs font-medium text-[#475569]">Work modes<select name="preferredWorkModes" multiple defaultValue={preference?.preferredWorkModes ?? []} className={`${inputClass} h-24`}><option value="remote">Remote</option><option value="hybrid">Hybrid</option><option value="onsite">On-site</option></select></label><label className="text-xs font-medium text-[#475569] sm:col-span-2">Employment types<select name="preferredEmployment" multiple defaultValue={preference?.preferredEmployment ?? []} className={`${inputClass} h-24`}><option value="full_time">Full-time</option><option value="part_time">Part-time</option><option value="contract">Contract</option><option value="internship">Internship</option><option value="temporary">Temporary</option></select><span className="mt-1 block text-[11px] text-[#94A3B8]">Use Ctrl or Command to select more than one.</span></label>
        </div>
      </section>
      <section id="notifications" className="scroll-mt-6 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6"><h2 className="text-base font-semibold text-[#172554]">Notifications</h2><p className="mt-2 text-sm text-[#64748B]">Notification preferences will be available when email alerts are connected.</p></section>
      <section id="privacy-data" className="scroll-mt-6 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6"><h2 className="text-base font-semibold text-[#172554]">Privacy &amp; data</h2><p className="mt-2 text-sm leading-6 text-[#64748B]">Download a copy of the profile and activity data stored in SkillSync, including temporary download links for your active resume files, or permanently remove your SkillSync account and stored resume files.</p><p className="mt-1 text-xs text-[#94A3B8]">Resume download links in the export expire after 15 minutes.</p><div className="mt-5 flex flex-wrap items-center gap-3"><button type="button" onClick={() => void downloadData()} className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#334155] transition-colors hover:bg-[#F8FAFC]">Download my data</button><p role="status" className="text-xs text-[#64748B]">{privacyStatus}</p></div><div className="mt-6 rounded-xl border border-red-200 bg-red-50/60 p-4"><h3 className="text-sm font-semibold text-red-900">Delete account and data</h3><p className="mt-1 max-w-3xl text-xs leading-5 text-red-800">This permanently removes your SkillSync profile, resumes and extracted data, saved jobs, applications, interviews, roadmaps, and associated account records. Your Clerk sign-in account will also be deleted. This cannot be undone.</p><div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"><label className="max-w-xs flex-1 text-xs font-medium text-red-900">Type DELETE to confirm<input value={deletionConfirmation} onChange={(event) => setDeletionConfirmation(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} autoComplete="off" className="mt-2 h-10 w-full rounded-lg border border-red-200 bg-white px-3 text-sm text-[#172554] outline-none focus:border-red-400" /></label><button type="button" disabled={deletingAccount || deletionConfirmation !== "DELETE"} onClick={() => void deleteAccount()} className="inline-flex min-h-10 items-center justify-center rounded-lg bg-red-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50">{deletingAccount ? "Deleting account…" : "Delete my account"}</button></div></div></section>
      <div className="flex flex-wrap items-center justify-between gap-3 pb-6"><p role="status" className="text-xs text-[#64748B]">{status}</p><button disabled={saving} className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#4F45E5] px-5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#4338CA] disabled:opacity-60">{saving ? "Saving…" : "Save changes"}</button></div>
    </form>
  </div></main></div></div>;
}
