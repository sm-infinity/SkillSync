"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import OnboardingHeader from "./OnboardingHeader";
import OnboardingSidebar from "./OnboardingSidebar";
import type { OnboardingStepProps } from "./types";

type SearchRegion = "India" | "International";

type SelectionChipProps = {
  label: string;
  selected: boolean;
  onClick: () => void;
};

function SelectionChip({ label, selected, onClick }: SelectionChipProps) {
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

function toggleSelection(
  value: string,
  setSelection: Dispatch<SetStateAction<string[]>>,
) {
  setSelection((current) =>
    current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value],
  );
}

export default function JobPreferencesStep({
  onBack,
  onContinue,
  onSkip,
  draft,
}: OnboardingStepProps) {
  const [region, setRegion] = useState<SearchRegion | null>(draft?.preferences?.searchRegion === "International" ? "International" : draft?.preferences?.searchRegion === "India" ? "India" : null);
  const [countries, setCountries] = useState<string[]>(draft?.preferences?.preferredCountries ?? []);
  const [cities, setCities] = useState(draft?.preferences?.preferredCities?.join(", ") ?? "");
  const [workModes, setWorkModes] = useState<string[]>((draft?.preferences?.preferredWorkModes ?? []).map((mode) => ({ remote: "Remote", hybrid: "Hybrid", onsite: "On-site" } as const)[mode]));
  const [employmentTypes, setEmploymentTypes] = useState<string[]>((draft?.preferences?.preferredEmployment ?? []).map((type) => ({ full_time: "Full-time", part_time: "Part-time", contract: "Contract", internship: "Internship", temporary: "Temporary" } as const)[type]));
  const countryOptions = region === "India"
    ? ["India"]
    : region === "International"
      ? ["United States", "Canada", "United Kingdom", "Germany", "Singapore"]
      : [];

  const selectRegion = (nextRegion: SearchRegion) => {
    setRegion(nextRegion);
    setCountries(nextRegion === "India" ? ["India"] : []);
    setCities("");
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_right,rgba(99,102,241,0.07),transparent_34rem)] bg-[#F8FAFC] text-[#0F172A]">
      <OnboardingHeader activeStep={4} onSkip={onSkip} />

      <div className="mx-auto grid min-h-[calc(100vh-68px)] max-w-[1600px] lg:grid-cols-[292px_minmax(0,1fr)]">
        <OnboardingSidebar activeStep={4} />

        <main className="flex min-h-[calc(100vh-68px)] min-w-0 flex-col px-5 py-8 sm:px-8 sm:py-10 lg:px-12 xl:px-16">
          <div className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#4F46E5]">
                Your next step <span className="px-1 text-[#C7D2FE]">/</span>{" "}
                04
              </p>
              <h1 className="mt-3 text-[clamp(28px,4vw,36px)] font-semibold leading-tight tracking-[-0.035em] text-[#172554]">
                Where would you like to work?
              </h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-[#64748B]">
                Set your location and work preferences. You can change them
                whenever you like.
              </p>
            </div>

            <div className="mt-9 grid items-start gap-8 xl:grid-cols-[minmax(0,1.55fr)_minmax(260px,0.72fr)] xl:gap-12">
              <div className="min-w-0 space-y-8">
                <section aria-labelledby="search-region-heading">
                  <div>
                    <h2
                      id="search-region-heading"
                      className="text-base font-semibold tracking-tight text-[#172554]"
                    >
                      Search region
                    </h2>
                    <p className="mt-1.5 text-xs leading-5 text-[#64748B]">
                      Choose the job market you want to explore.
                    </p>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {(["India", "International"] as const).map((option) => (
                      <SelectionChip
                        key={option}
                        label={option}
                        selected={region === option}
                        onClick={() => selectRegion(option)}
                      />
                    ))}
                  </div>
                </section>

                <section aria-labelledby="countries-heading">
                  <div>
                    <h2
                      id="countries-heading"
                      className="text-sm font-semibold text-[#172554]"
                    >
                      Preferred countries
                    </h2>
                    <p className="mt-1 text-xs leading-5 text-[#64748B]">
                      Select all locations you’d consider.
                    </p>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {countryOptions.map((country) => (
                      <SelectionChip
                        key={country}
                        label={country}
                        selected={countries.includes(country)}
                        onClick={() => toggleSelection(country, setCountries)}
                      />
                    ))}
                  </div>
                </section>

                <section aria-labelledby="cities-heading">
                  <div>
                    <h2
                      id="cities-heading"
                      className="text-sm font-semibold text-[#172554]"
                    >
                      Preferred cities
                      <span className="ml-1.5 font-normal text-[#94A3B8]">
                        (optional)
                      </span>
                    </h2>
                    <p className="mt-1 text-xs leading-5 text-[#64748B]">
                      Add cities separated by commas, or leave blank for any
                      location.
                    </p>
                  </div>
                  <label className="mt-3 block">
                    <span className="sr-only">Preferred cities</span>
                    <input
                      className="h-11 w-full rounded-lg border border-[#D9E1EC] bg-white px-3.5 text-sm text-[#0F172A] outline-none transition placeholder:text-[#94A3B8] focus:border-[#818CF8] focus:ring-4 focus:ring-[#4F46E5]/10"
                      name="preferredCities"
                      onChange={(event) => setCities(event.target.value)}
                      placeholder="e.g. Bengaluru, Hyderabad, Pune"
                      value={cities}
                    />
                  </label>
                </section>

                <section aria-labelledby="work-mode-heading">
                  <div>
                    <h2
                      id="work-mode-heading"
                      className="text-sm font-semibold text-[#172554]"
                    >
                      Work mode
                    </h2>
                    <p className="mt-1 text-xs leading-5 text-[#64748B]">
                      Choose one or more arrangements.
                    </p>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {["Remote", "Hybrid", "On-site"].map((option) => (
                      <SelectionChip
                        key={option}
                        label={option}
                        selected={workModes.includes(option)}
                        onClick={() => toggleSelection(option, setWorkModes)}
                      />
                    ))}
                  </div>
                </section>

                <section aria-labelledby="employment-heading">
                  <div>
                    <h2
                      id="employment-heading"
                      className="text-sm font-semibold text-[#172554]"
                    >
                      Employment type
                    </h2>
                    <p className="mt-1 text-xs leading-5 text-[#64748B]">
                      Select the opportunities you’re open to.
                    </p>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {["Internship", "Full-time", "Contract"].map((option) => (
                      <SelectionChip
                        key={option}
                        label={option}
                        selected={employmentTypes.includes(option)}
                        onClick={() =>
                          toggleSelection(option, setEmploymentTypes)
                        }
                      />
                    ))}
                  </div>
                </section>
              </div>

              <aside className="border-t border-[#D9E1EC] pt-6 xl:border-l xl:border-t-0 xl:pl-8 xl:pt-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#4F46E5]">
                  Your search
                </p>
                <h2 className="mt-3 text-lg font-semibold tracking-tight text-[#172554]">
                  Flexible by design
                </h2>
                <p className="mt-2 text-xs leading-5 text-[#64748B]">
                  We’ll use these preferences to surface openings that fit the
                  way you want to work.
                </p>

                <dl className="mt-6 divide-y divide-[#E2E8F0] border-y border-[#E2E8F0]">
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="text-xs text-[#64748B]">Region</dt>
                    <dd className="text-right text-xs font-medium text-[#172554]">
                      {region}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="text-xs text-[#64748B]">Countries</dt>
                    <dd className="max-w-[65%] text-right text-xs font-medium text-[#172554]">
                      {countries.length ? countries.join(", ") : "Any country"}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="text-xs text-[#64748B]">Work mode</dt>
                    <dd className="max-w-[65%] text-right text-xs font-medium text-[#172554]">
                      {workModes.length ? workModes.join(" · ") : "Any mode"}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="text-xs text-[#64748B]">Employment</dt>
                    <dd className="max-w-[65%] text-right text-xs font-medium text-[#172554]">
                      {employmentTypes.length
                        ? employmentTypes.join(" · ")
                        : "Any type"}
                    </dd>
                  </div>
                </dl>

                <p className="mt-5 text-[10px] leading-5 text-[#94A3B8]">
                  Your preferences are editable later and help personalize your
                  job recommendations.
                </p>
              </aside>
            </div>

            <div className="mt-auto flex flex-col-reverse gap-4 border-t border-[#E2E8F0] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] leading-5 text-[#64748B]">
                Next, add your resume to your profile.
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
                  onClick={() => onContinue({ preferences: {
                    searchRegion: region,
                    preferredCountries: countries,
                    preferredCities: cities.split(",").map((city) => city.trim()).filter(Boolean),
                    preferredWorkModes: workModes.map((mode) => ({ Remote: "remote", Hybrid: "hybrid", "On-site": "onsite" } as Record<string, "remote" | "hybrid" | "onsite">)[mode]).filter((mode): mode is "remote" | "hybrid" | "onsite" => Boolean(mode)),
                    preferredEmployment: employmentTypes.map((type) => ({ "Full-time": "full_time", "Part-time": "part_time", Contract: "contract", Internship: "internship", Temporary: "temporary" } as Record<string, "full_time" | "part_time" | "contract" | "internship" | "temporary">)[type]).filter((type): type is "full_time" | "part_time" | "contract" | "internship" | "temporary" => Boolean(type)),
                  } })}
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
