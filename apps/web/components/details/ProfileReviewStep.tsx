import OnboardingHeader from "./OnboardingHeader";
import OnboardingSidebar from "./OnboardingSidebar";
import type { OnboardingStepProps } from "./types";

const formatList = (items?: string[]) => items?.length ? items.join(" · ") : "Not provided";

export default function ProfileReviewStep({ onBack, onContinue, onSkip, onEditStep, draft }: OnboardingStepProps) {
  const stageLabels: Record<string, string> = { student: "Student", recent_graduate: "Recent graduate", working_professional: "Working professional", career_switcher: "Career switcher" };
  const preferences = draft?.preferences;
  const education = draft?.education;
  const rows = [
    { title: "Career stage", value: stageLabels[draft?.profile?.careerStage ?? ""] ?? "Not provided", step: 0 },
    { title: "Career goals", value: formatList(preferences?.preferredRoles), step: 2 },
    { title: "Skills", value: formatList(preferences?.interestedSkills), step: 2 },
    { title: "Experience level", value: draft?.profile?.experienceLevel ?? "Not provided", step: 2 },
    { title: "Education", value: [education?.degree, education?.fieldOfStudy, education?.institution].filter(Boolean).join(" · ") || "Not provided", step: 1 },
    { title: "Graduation year", value: education?.graduationYear?.toString() ?? "Not provided", step: 1 },
    { title: "Search region", value: preferences?.searchRegion ?? "Not provided", step: 3 },
    { title: "Countries", value: formatList(preferences?.preferredCountries), step: 3 },
    { title: "Cities", value: formatList(preferences?.preferredCities), step: 3 },
    { title: "Work modes", value: formatList(preferences?.preferredWorkModes?.map((mode) => ({ remote: "Remote", hybrid: "Hybrid", onsite: "On-site" }[mode] ?? mode))), step: 3 },
    { title: "Employment", value: formatList(preferences?.preferredEmployment?.map((kind) => kind.replaceAll("_", " "))), step: 3 },
  ];
  return <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_right,rgba(99,102,241,0.07),transparent_34rem)] bg-[#F8FAFC] text-[#0F172A]"><OnboardingHeader activeStep={6} onSkip={onSkip} /><div className="mx-auto grid min-h-[calc(100vh-68px)] max-w-[1600px] lg:grid-cols-[292px_minmax(0,1fr)]"><OnboardingSidebar activeStep={6} /><main className="flex min-h-[calc(100vh-68px)] min-w-0 flex-col px-5 py-8 sm:px-8 sm:py-10 lg:px-12 xl:px-16"><div className="mx-auto flex w-full max-w-[1000px] flex-1 flex-col"><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#4F45E5]">Final check / 06</p><h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#172554]">Review your profile</h1><p className="mt-2 text-sm leading-6 text-[#64748B]">Check the information you entered before completing setup. You can change it later.</p><div className="mt-8 divide-y divide-[#E2E8F0] rounded-2xl border border-[#E2E8F0] bg-white px-5 shadow-sm">{rows.map((row) => <div key={row.title} className="flex items-start justify-between gap-4 py-4"><div><p className="text-[10px] font-medium uppercase tracking-wide text-[#94A3B8]">{row.title}</p><p className="mt-1 text-sm font-medium text-[#334155]">{row.value}</p></div><button type="button" onClick={() => onEditStep(row.step)} className="rounded-md px-2 py-1 text-xs font-semibold text-[#4F46E5] hover:bg-[#EEF2FF]">Edit</button></div>)}</div><p className="mt-4 text-xs leading-5 text-[#64748B]">Resume upload can be completed later from the resume library.</p><div className="mt-auto flex justify-end gap-3 border-t border-[#E2E8F0] pt-5"><button type="button" onClick={onBack} className="h-11 rounded-lg border border-[#D9E1EC] bg-white px-4 text-xs font-semibold text-[#475569]">Back</button><button type="button" onClick={() => onContinue()} className="h-11 rounded-lg bg-[#4F46E5] px-5 text-xs font-semibold text-white hover:bg-[#4338CA]">Complete profile</button></div></div></main></div></div>;
}
