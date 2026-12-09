"use client";

import { useState, type FormEvent } from "react";
import OnboardingHeader from "./OnboardingHeader";
import OnboardingSidebar from "./OnboardingSidebar";
import type { OnboardingStepProps } from "./types";

const jobRoles = [
  "Software Engineer",
  "Python Developer",
  "Machine Learning Engineer",
  "Data Scientist",
  "Frontend Developer",
  "Backend Developer",
];

const technologies = [
  "Python",
  "React",
  "SQL",
  "Machine Learning",
  "AWS",
  "Java",
];

const experienceLevels = ["Fresher", "Entry-level", "1–3 years"];

type ChoiceChipProps = {
  label: string;
  selected: boolean;
  onClick: () => void;
};

function ChoiceChip({ label, selected, onClick }: ChoiceChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6366F1] ${
        selected
          ? "border-[#4F46E5] bg-[#EEF2FF] text-[#3730A3]"
          : "border-[#D9E1EC] bg-white text-[#475569] hover:border-[#A5B4FC] hover:bg-[#F8FAFF]"
      }`}
    >
      {selected && (
        <svg
          aria-hidden="true"
          className="h-3.5 w-3.5"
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
      )}
      {label}
    </button>
  );
}

export default function CareerGoalsStep({
  onBack,
  onContinue,
  onSkip,
  draft,
}: OnboardingStepProps) {
  const [selectedRoles, setSelectedRoles] = useState(draft?.preferences?.preferredRoles ?? []);
  const [selectedTechnologies, setSelectedTechnologies] = useState(draft?.preferences?.interestedSkills ?? []);
  const [experienceLevel, setExperienceLevel] = useState(draft?.profile?.experienceLevel ?? "");
  const [customTechnology, setCustomTechnology] = useState("");

  const toggleRole = (role: string) => {
    setSelectedRoles((current) => {
      if (current.includes(role)) {
        return current.filter((item) => item !== role);
      }

      return current.length < 5 ? [...current, role] : current;
    });
  };

  const toggleTechnology = (technology: string) => {
    setSelectedTechnologies((current) =>
      current.includes(technology)
        ? current.filter((item) => item !== technology)
        : [...current, technology],
    );
  };

  const addCustomTechnology = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const technology = customTechnology.trim();

    if (!technology) {
      return;
    }

    if (
      !selectedTechnologies.some(
        (selected) => selected.toLocaleLowerCase() === technology.toLocaleLowerCase(),
      )
    ) {
      setSelectedTechnologies((current) => [...current, technology]);
    }

    setCustomTechnology("");
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_right,rgba(99,102,241,0.07),transparent_34rem)] bg-[#F8FAFC] text-[#0F172A]">
      <OnboardingHeader activeStep={3} onSkip={onSkip} />

      <div className="mx-auto grid min-h-[calc(100vh-68px)] max-w-[1600px] lg:grid-cols-[292px_minmax(0,1fr)]">
        <OnboardingSidebar activeStep={3} />

        <main className="flex min-h-[calc(100vh-68px)] min-w-0 flex-col px-5 py-8 sm:px-8 sm:py-10 lg:px-12 xl:px-16">
          <div className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#4F46E5]">
                Your direction <span className="px-1 text-[#C7D2FE]">/</span>{" "}
                03
              </p>
              <h1 className="mt-3 text-[clamp(28px,4vw,36px)] font-semibold leading-tight tracking-[-0.035em] text-[#172554]">
                What roles are you aiming for?
              </h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-[#64748B]">
                Choose the roles and technologies you want SkillSync to focus
                on. You can refine these preferences later.
              </p>
            </div>

            <div className="mt-9 grid items-start gap-8 xl:grid-cols-[minmax(0,1.55fr)_minmax(260px,0.72fr)] xl:gap-12">
              <div className="min-w-0 space-y-8">
                <section aria-labelledby="job-roles-heading">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h2
                        id="job-roles-heading"
                        className="text-base font-semibold tracking-tight text-[#172554]"
                      >
                        Target job roles
                      </h2>
                      <p className="mt-1.5 text-xs leading-5 text-[#64748B]">
                        Select up to 5 roles you’d like to explore.
                      </p>
                    </div>
                    <span
                      aria-live="polite"
                      className="text-[10px] font-medium text-[#64748B]"
                    >
                      {selectedRoles.length} of 5 selected
                    </span>
                  </div>
                  <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    {jobRoles.map((role) => {
                      const selected = selectedRoles.includes(role);
                      const atLimit =
                        selectedRoles.length >= 5 && !selected;

                      return (
                        <button
                          key={role}
                          type="button"
                          aria-pressed={selected}
                          disabled={atLimit}
                          onClick={() => toggleRole(role)}
                          className={`flex min-h-11 items-center justify-between gap-3 rounded-lg border px-3.5 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6366F1] disabled:cursor-not-allowed disabled:opacity-50 ${
                            selected
                              ? "border-[#A5B4FC] bg-[#EEF2FF] text-[#3730A3]"
                              : "border-[#D9E1EC] bg-white text-[#475569] hover:border-[#A5B4FC] hover:bg-[#F8FAFF]"
                          }`}
                        >
                          {role}
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                              selected
                                ? "border-[#4F46E5] bg-[#4F46E5] text-white"
                                : "border-[#CBD5E1] bg-white text-transparent"
                            }`}
                          >
                            <svg
                              aria-hidden="true"
                              className="h-2.5 w-2.5"
                              fill="none"
                              viewBox="0 0 12 12"
                            >
                              <path
                                d="m2.5 6 2.2 2.2 4.8-4.8"
                                stroke="currentColor"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="1.5"
                              />
                            </svg>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section aria-labelledby="technologies-heading">
                  <div>
                    <h2
                      id="technologies-heading"
                      className="text-sm font-semibold text-[#172554]"
                    >
                      Technologies you’re interested in
                    </h2>
                    <p className="mt-1 text-xs leading-5 text-[#64748B]">
                      Pick the skills you’d like to use or build.
                    </p>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {technologies.map((technology) => (
                      <ChoiceChip
                        key={technology}
                        label={technology}
                        selected={selectedTechnologies.includes(technology)}
                        onClick={() => toggleTechnology(technology)}
                      />
                    ))}
                    {selectedTechnologies
                      .filter((technology) => !technologies.includes(technology))
                      .map((technology) => (
                        <ChoiceChip
                          key={technology}
                          label={technology}
                          selected
                          onClick={() => toggleTechnology(technology)}
                        />
                      ))}
                  </div>
                  <form
                    className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-end"
                    onSubmit={addCustomTechnology}
                  >
                    <label className="block min-w-0 flex-1 space-y-2">
                      <span className="text-xs font-medium text-[#334155]">
                        Add another interest{" "}
                        <span className="font-normal text-[#94A3B8]">
                          (optional)
                        </span>
                      </span>
                      <input
                        className="h-11 w-full rounded-lg border border-[#D9E1EC] bg-white px-3.5 text-sm text-[#0F172A] outline-none transition placeholder:text-[#94A3B8] focus:border-[#818CF8] focus:ring-4 focus:ring-[#4F46E5]/10"
                        value={customTechnology}
                        onChange={(event) =>
                          setCustomTechnology(event.target.value)
                        }
                        placeholder="e.g. AI for healthcare"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={!customTechnology.trim()}
                      className="inline-flex h-11 shrink-0 items-center justify-center rounded-lg border border-[#D9E1EC] bg-white px-4 text-xs font-semibold text-[#475569] transition-colors hover:border-[#C7D2FE] hover:text-[#3730A3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6366F1] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Add interest
                    </button>
                  </form>
                </section>

                <section aria-labelledby="experience-heading">
                  <div>
                    <h2
                      id="experience-heading"
                      className="text-sm font-semibold text-[#172554]"
                    >
                      Experience level
                    </h2>
                    <p className="mt-1 text-xs leading-5 text-[#64748B]">
                      This helps us tailor role recommendations to you.
                    </p>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {experienceLevels.map((level) => (
                      <ChoiceChip
                        key={level}
                        label={level}
                        selected={experienceLevel === level}
                        onClick={() => setExperienceLevel(level)}
                      />
                    ))}
                  </div>
                </section>
              </div>

              <aside className="border-t border-[#D9E1EC] pt-6 xl:border-l xl:border-t-0 xl:pl-8 xl:pt-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#4F46E5]">
                  Your focus
                </p>
                <h2 className="mt-3 text-lg font-semibold tracking-tight text-[#172554]">
                  A focused search works better
                </h2>
                <p className="mt-2 text-xs leading-5 text-[#64748B]">
                  We’ll use your role and technology choices to prioritize
                  relevant job matches and practice questions.
                </p>

                <dl className="mt-6 divide-y divide-[#E2E8F0] border-y border-[#E2E8F0]">
                  <div className="py-3">
                    <dt className="text-xs text-[#64748B]">Target roles</dt>
                    <dd className="mt-1.5 text-xs font-medium leading-5 text-[#172554]">
                      {selectedRoles.length
                        ? selectedRoles.join(" · ")
                        : "Choose a role to get started"}
                    </dd>
                  </div>
                  <div className="py-3">
                    <dt className="text-xs text-[#64748B]">Interests</dt>
                    <dd className="mt-1.5 text-xs font-medium leading-5 text-[#172554]">
                      {selectedTechnologies.length
                        ? selectedTechnologies.join(" · ")
                        : "Choose technologies you’re curious about"}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="text-xs text-[#64748B]">Experience</dt>
                    <dd className="text-right text-xs font-medium text-[#172554]">
                      {experienceLevel}
                    </dd>
                  </div>
                </dl>

                <p className="mt-5 text-[10px] leading-5 text-[#94A3B8]">
                  Your goals are a starting point, not a limit. You can adjust
                  them any time.
                </p>
              </aside>
            </div>

            <div className="mt-auto flex flex-col-reverse gap-4 border-t border-[#E2E8F0] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] leading-5 text-[#64748B]">
                Next, tell us where you’d like to work.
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
                  onClick={() => onContinue({ profile: { experienceLevel }, preferences: { preferredRoles: selectedRoles, interestedSkills: selectedTechnologies } })}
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
