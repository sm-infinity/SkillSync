"use client";

import { useState } from "react";
import OnboardingHeader from "./OnboardingHeader";
import OnboardingSidebar from "./OnboardingSidebar";
import type { OnboardingStepProps } from "./types";

const careerStages = [
  {
    id: "student",
    title: "Student",
    description: "Currently studying at a college or university.",
    icon: "student",
    focus: [
      "Internships and graduate roles",
      "Skills to build before graduation",
      "Practice for your first interviews",
    ],
  },
  {
    id: "graduate",
    title: "Recent graduate",
    description: "Graduated within the last few years.",
    icon: "graduate",
    focus: [
      "Early-career roles that fit your skills",
      "Ways to strengthen your resume",
      "Practice for entry-level interviews",
    ],
  },
  {
    id: "professional",
    title: "Working professional",
    description: "Exploring a new role or your next step.",
    icon: "professional",
    focus: [
      "Roles aligned with your experience",
      "Skills for your next career move",
      "Practice for your target level",
    ],
  },
  {
    id: "switcher",
    title: "Career switcher",
    description: "Moving into a new field or role.",
    icon: "switcher",
    focus: [
      "Roles that value your transferable skills",
      "A practical path into a new field",
      "Practice for your target role",
    ],
  },
] as const;

type CareerStage = (typeof careerStages)[number]["id"];
type CareerStageIcon = (typeof careerStages)[number]["icon"];

function CareerStageIcon({ name }: { name: CareerStageIcon }) {
  return (
    <svg
      aria-hidden="true"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.7"
      viewBox="0 0 24 24"
    >
      {name === "student" && (
        <>
          <path d="m3 9 9-5 9 5-9 5-9-5Z" />
          <path d="M7 11.2v4.3c3.4 2.4 6.6 2.4 10 0v-4.3" />
          <path d="M21 9v6" />
        </>
      )}
      {name === "graduate" && (
        <>
          <path d="M12 3.5 14.6 9l6.1.9-4.4 4.3 1 6.1-5.3-2.9-5.3 2.9 1-6.1-4.4-4.3 6.1-.9L12 3.5Z" />
          <path d="m9.5 14 1.7 1.7 3.6-3.7" />
        </>
      )}
      {name === "professional" && (
        <>
          <rect height="13" rx="2" width="18" x="3" y="7.5" />
          <path d="M9 7.5v-2a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5.5v2" />
          <path d="M3 12h18M10 12v2h4v-2" />
        </>
      )}
      {name === "switcher" && (
        <>
          <path d="M7 7h11l-2.5-2.5M17 17H6l2.5 2.5" />
          <path d="M18 7a7 7 0 0 1 1.5 8M6 17a7 7 0 0 1-1.5-8" />
        </>
      )}
    </svg>
  );
}

export default function AboutYouStep({
  onBack,
  onContinue,
  onSkip,
  draft,
}: OnboardingStepProps) {
  const initialStage = ({ student: "student", recent_graduate: "graduate", working_professional: "professional", career_switcher: "switcher" } as const)[draft?.profile?.careerStage ?? "student"];
  const [selectedStage, setSelectedStage] = useState<CareerStage | null>(draft?.profile?.careerStage ? initialStage : null);
  const selectedDetails = careerStages.find((stage) => stage.id === selectedStage) ?? careerStages[0];

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_right,rgba(99,102,241,0.07),transparent_34rem)] bg-[#F8FAFC] text-[#0F172A]">
      <OnboardingHeader activeStep={1} onSkip={onSkip} />

      <div className="mx-auto grid min-h-[calc(100vh-68px)] max-w-[1600px] lg:grid-cols-[292px_minmax(0,1fr)]">
        <OnboardingSidebar activeStep={1} />

        <main className="flex min-h-[calc(100vh-68px)] min-w-0 flex-col px-5 py-8 sm:px-8 sm:py-10 lg:px-12 xl:px-16">
          <div className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#4F46E5]">
                Your starting point{" "}
                <span className="px-1 text-[#C7D2FE]">/</span> 01
              </p>
              <h1 className="mt-3 text-[clamp(28px,4vw,36px)] font-semibold leading-tight tracking-[-0.035em] text-[#172554]">
                Let’s build your career profile.
              </h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-[#64748B]">
                First, tell us where you are in your career journey. We’ll use
                this to make your recommendations more relevant.
              </p>
            </div>

            <div className="mt-9 grid items-start gap-8 xl:grid-cols-[minmax(0,1.55fr)_minmax(260px,0.72fr)] xl:gap-12">
              <section>
                <div>
                  <h2 className="text-base font-semibold tracking-tight text-[#172554]">
                    Which best describes you?
                  </h2>
                  <p className="mt-1.5 text-xs leading-5 text-[#64748B]">
                    Choose one to personalize your starting point.
                  </p>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {careerStages.map((stage) => {
                    const isSelected = selectedStage === stage.id;

                    return (
                      <button
                        key={stage.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setSelectedStage(stage.id)}
                        className={`group flex min-h-[116px] w-full items-start gap-3 rounded-xl border p-4 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6366F1] ${
                          isSelected
                            ? "border-[#818CF8] bg-[#EEF2FF] shadow-[0_6px_18px_rgba(79,70,229,0.08)]"
                            : "border-[#E2E8F0] bg-white hover:border-[#C7D2FE] hover:bg-[#FAFAFF]"
                        }`}
                      >
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors ${
                            isSelected
                              ? "bg-white text-[#4F46E5]"
                              : "bg-[#F1F5F9] text-[#64748B] group-hover:bg-[#EEF2FF] group-hover:text-[#4F46E5]"
                          }`}
                        >
                          <CareerStageIcon name={stage.icon} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start justify-between gap-2">
                            <span className="text-sm font-semibold text-[#172554]">
                              {stage.title}
                            </span>
                            <span
                              className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border ${
                                isSelected
                                  ? "border-[#4F46E5] bg-[#4F46E5] text-white"
                                  : "border-[#CBD5E1] bg-white text-transparent"
                              }`}
                            >
                              <svg
                                aria-hidden="true"
                                className="h-3 w-3"
                                fill="none"
                                viewBox="0 0 16 16"
                              >
                                <path
                                  d="m3.5 8 3 3 6-6"
                                  stroke="currentColor"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth="1.8"
                                />
                              </svg>
                            </span>
                          </span>
                          <span className="mt-1 block text-xs leading-5 text-[#64748B]">
                            {stage.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-4 text-[11px] leading-5 text-[#94A3B8]">
                  You can update this later from your profile settings.
                </p>
              </section>

              <aside className="border-t border-[#D9E1EC] pt-6 xl:border-l xl:border-t-0 xl:pl-8 xl:pt-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#4F46E5]">
                  A more relevant start
                </p>
                <h2 className="mt-3 text-lg font-semibold tracking-tight text-[#172554]">
                  Made for your stage
                </h2>
                <p className="mt-2 text-xs leading-5 text-[#64748B]">
                  For a {selectedDetails.title.toLowerCase()}, SkillSync can
                  focus on:
                </p>
                <ul className="mt-5 space-y-3">
                  {selectedDetails.focus.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#EEF2FF] text-[#4F46E5]">
                        <svg
                          aria-hidden="true"
                          className="h-2.5 w-2.5"
                          fill="none"
                          viewBox="0 0 16 16"
                        >
                          <path
                            d="m3.5 8 3 3 6-6"
                            stroke="currentColor"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="1.8"
                          />
                        </svg>
                      </span>
                      <span className="text-xs leading-5 text-[#475569]">
                        {item}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-6 border-t border-[#E2E8F0] pt-4 text-[10px] leading-5 text-[#94A3B8]">
                  Your details stay in your profile and can be changed any time.
                </div>
              </aside>
            </div>

            <div className="mt-auto flex flex-col-reverse gap-4 border-t border-[#E2E8F0] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] leading-5 text-[#64748B]">
                Your information helps personalize your SkillSync
                recommendations.
              </p>
              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex h-11 items-center justify-center rounded-lg border border-[#D9E1EC] bg-white px-4 text-xs font-semibold text-[#475569] transition-colors hover:border-[#C7D2FE] hover:text-[#3730A3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6366F1]"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={!selectedStage}
                  onClick={() => selectedStage && onContinue({ profile: { careerStage: ({ student: "student", graduate: "recent_graduate", professional: "working_professional", switcher: "career_switcher" } as const)[selectedStage] } })}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#4F46E5] px-5 text-xs font-semibold text-white shadow-[0_8px_20px_rgba(79,70,229,0.2)] transition-all hover:-translate-y-0.5 hover:bg-[#4338CA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5]"
                >
                  Continue
                  <svg
                    aria-hidden="true"
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 20 20"
                  >
                    <path
                      d="M4 10h12m-5-5 5 5-5 5"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.7"
                    />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
