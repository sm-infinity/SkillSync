"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AboutYouStep from "../../components/details/AboutYouStep";
import CareerGoalsStep from "../../components/details/CareerGoalsStep";
import EducationStep from "../../components/details/EducationStep";
import JobPreferencesStep from "../../components/details/JobPreferencesStep";
import ProfileReviewStep from "../../components/details/ProfileReviewStep";
import ResumeUploadStep from "../../components/details/ResumeUploadStep";
import { useApi } from "../../lib/api";
import type { OnboardingDraft } from "../../components/details/types";
import { useQuery } from "@tanstack/react-query";

const onboardingSteps = [
  AboutYouStep,
  EducationStep,
  CareerGoalsStep,
  JobPreferencesStep,
  ResumeUploadStep,
  ProfileReviewStep,
];

export default function DetailsPage() {
  const router = useRouter();
  const [activeStep, setActiveStep] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const [draft, setDraft] = useState<OnboardingDraft>({});
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const api = useApi();
  type SavedOnboarding = { profile?: OnboardingDraft["profile"] | null; preference?: OnboardingDraft["preferences"] | null; education?: OnboardingDraft["education"][]; completed?: boolean };
  const onboardingQuery = useQuery({
    queryKey: ["onboarding"],
    queryFn: () => api<SavedOnboarding>("/api/v1/onboarding"),
  });
  useEffect(() => {
    const saved = onboardingQuery.data;
    if (!saved) return;
    // API records contain database metadata that the strict onboarding request
    // schema must never receive back (id, userId, timestamps, completion flags).
    const profile = saved.profile;
    const preference = saved.preference;
    const education = saved.education?.[0];
    setDraft({
      profile: profile ? {
        fullName: profile.fullName,
        phone: profile.phone,
        location: profile.location,
        headline: profile.headline,
        biography: profile.biography,
        portfolioUrl: profile.portfolioUrl,
        githubUrl: profile.githubUrl,
        linkedinUrl: profile.linkedinUrl,
        careerStage: profile.careerStage,
        experienceLevel: profile.experienceLevel,
      } : undefined,
      preferences: preference ? {
        preferredRoles: preference.preferredRoles,
        preferredCountries: preference.preferredCountries,
        preferredCities: preference.preferredCities,
        preferredWorkModes: preference.preferredWorkModes,
        preferredEmployment: preference.preferredEmployment,
        interestedSkills: preference.interestedSkills,
        searchRegion: preference.searchRegion,
      } : undefined,
      education: education ? {
        institution: education.institution,
        degree: education.degree,
        fieldOfStudy: education.fieldOfStudy,
        location: education.location,
        startDate: education.startDate,
        endDate: education.endDate,
        graduationYear: education.graduationYear,
        grade: education.grade,
        isCurrent: education.isCurrent,
        description: education.description,
      } : undefined,
    });
    if (saved.completed) router.replace("/dashboard");
  }, [onboardingQuery.data, router]);
  const ActiveStep = onboardingSteps[activeStep];

  if (!ActiveStep) {
    throw new Error(`No onboarding step exists at index ${activeStep}.`);
  }

  const advanceStep = async (patch: OnboardingDraft = {}) => {
    const nextDraft: OnboardingDraft = {
      ...draft,
      ...patch,
      profile: { ...draft.profile, ...patch.profile },
      education: { ...draft.education, ...patch.education },
      preferences: { ...draft.preferences, ...patch.preferences },
    };
    setDraft(nextDraft);
    setSaving(true);
    setSaveError("");
    const isLastStep = activeStep === onboardingSteps.length - 1;
    const payload = structuredClone(nextDraft);
    // The API intentionally rejects blank URLs and empty institutions. Normalize
    // optional controls before sending a partial onboarding step.
    for (const field of ["portfolioUrl", "githubUrl", "linkedinUrl"] as const) {
      if (payload.profile?.[field] === "") payload.profile[field] = null;
    }
    if (payload.education?.institution?.trim() === "") delete payload.education.institution;
    try {
      await api(isLastStep ? "/api/v1/onboarding/complete" : "/api/v1/onboarding", {
        method: isLastStep ? "POST" : "PUT",
        body: JSON.stringify(payload),
      });
      if (isLastStep) setIsComplete(true);
      else setActiveStep((currentStep) => currentStep + 1);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not save your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const goBack = () => {
    if (activeStep === 0) {
      router.push("/dashboard");
      return;
    }

    setActiveStep((currentStep) => currentStep - 1);
  };

  if (onboardingQuery.isLoading) {
    return <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-[#64748B]">Loading your profile…</main>;
  }
  if (onboardingQuery.isError) {
    return <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F8FAFC] px-6 text-center"><p className="text-sm text-[#B91C1C]">Could not load your profile. Sign in and try again.</p><button className="rounded-lg bg-[#4F45E5] px-4 py-2 text-sm text-white" onClick={() => void onboardingQuery.refetch()}>Retry</button></main>;
  }

  if (isComplete) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-6 py-12">
        <section className="w-full max-w-lg rounded-2xl border border-[#DEE5F0] bg-white p-10 text-center shadow-sm">
          <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-[#EDF0FF] text-2xl font-semibold text-[#4F45E5]">
            ✓
          </div>
          <p className="mb-3 text-xs font-semibold tracking-[0.16em] text-[#4F45E5]">
            PROFILE READY
          </p>
          <h1 className="text-2xl font-semibold text-[#0F172B]">
            You’re all set.
          </h1>
          <p className="mt-3 text-sm leading-6 text-[#4A5C75]">
            Your SkillSync profile setup is complete. You can update these
            details any time.
          </p>
          <Link
            href="/dashboard"
            className="mt-8 inline-flex h-11 items-center justify-center rounded-lg bg-[#4F45E5] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#4338CA]"
          >
            Continue to SkillSync
          </Link>
        </section>
      </main>
    );
  }

  return (
    <>
    {saveError && <p role="alert" className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-red-200 bg-white px-4 py-3 text-sm text-red-700 shadow">{saveError}</p>}
    {saving && <p role="status" className="fixed bottom-4 right-4 z-50 rounded-lg bg-white px-3 py-2 text-xs text-[#475569] shadow">Saving…</p>}
    <ActiveStep
      onBack={goBack}
      onContinue={advanceStep}
      onSkip={advanceStep}
      onEditStep={setActiveStep}
      draft={draft}
    />
    </>
  );
}
