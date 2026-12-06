"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import OnboardingHeader from "./OnboardingHeader";
import OnboardingSidebar from "./OnboardingSidebar";
import type { OnboardingStepProps } from "./types";

const fieldClassName =
  "h-11 w-full rounded-lg border border-[#D9E1EC] bg-white px-3.5 text-sm text-[#0F172A] outline-none transition placeholder:text-[#94A3B8] focus:border-[#818CF8] focus:ring-4 focus:ring-[#4F46E5]/10";

type SelectOption = {
  label: string;
  value: string;
};

type StyledSelectProps = {
  accessibleLabel: string;
  defaultValue: string;
  id: string;
  layout?: "list" | "grid";
  name: string;
  options: SelectOption[];
  required: boolean;
};

function StyledSelect({
  accessibleLabel,
  defaultValue,
  id,
  layout = "list",
  name,
  options,
  required,
}: StyledSelectProps) {
  const [value, setValue] = useState(defaultValue);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(() =>
    Math.max(
      0,
      options.findIndex((option) => option.value === defaultValue),
    ),
  );
  const selectedOption = options.find((option) => option.value === value);
  const selectedIndex = options.findIndex((option) => option.value === value);

  if (!selectedOption || selectedIndex < 0) {
    throw new Error(`Unknown value "${value}" for ${accessibleLabel}.`);
  }

  const selectOption = (option: SelectOption) => {
    setValue(option.value);
    setIsOpen(false);
  };

  const openOptions = () => {
    setActiveIndex(selectedIndex);
    setIsOpen(true);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!isOpen) {
      if (
        event.key === "ArrowDown" ||
        event.key === "ArrowUp" ||
        event.key === "Enter" ||
        event.key === " "
      ) {
        event.preventDefault();
        openOptions();
      }
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, options.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(options.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const activeOption = options[activeIndex];
      if (activeOption) {
        selectOption(activeOption);
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      setIsOpen(false);
    }
  };

  return (
    <div
      className="relative"
      onBlur={(event) => {
        const nextTarget = event.relatedTarget;
        if (
          !(nextTarget instanceof Node) ||
          !event.currentTarget.contains(nextTarget)
        ) {
          setIsOpen(false);
        }
      }}
    >
      <input name={name} type="hidden" value={value} />
      <button
        id={id}
        type="button"
        role="combobox"
        aria-activedescendant={
          isOpen ? `${id}-option-${activeIndex}` : undefined
        }
        aria-controls={`${id}-options`}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label={accessibleLabel}
        aria-required={required}
        className={`${fieldClassName} flex items-center justify-between text-left ${
          isOpen ? "border-[#818CF8] ring-4 ring-[#4F46E5]/10" : ""
        }`}
        onClick={() => {
          if (isOpen) {
            setIsOpen(false);
          } else {
            openOptions();
          }
        }}
        onKeyDown={handleKeyDown}
      >
        <span>{selectedOption.label}</span>
        <svg
          aria-hidden="true"
          className={`h-4 w-4 text-[#64748B] transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
          fill="none"
          viewBox="0 0 20 20"
        >
          <path
            d="m5 7.5 5 5 5-5"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.6"
          />
        </svg>
      </button>
      {isOpen && (
        <div
          className={`absolute left-0 right-0 top-[calc(100%+8px)] z-30 rounded-xl border border-[#E2E8F0] bg-white p-2 shadow-[0_16px_40px_rgba(15,23,42,0.14)] ${
            layout === "list" ? "max-h-72 overflow-y-auto" : ""
          }`}
        >
          {layout === "grid" && (
            <div className="mb-2 flex items-center justify-between px-2 py-1">
              <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#64748B]">
                Choose year
              </span>
              <span className="text-[10px] font-medium text-[#94A3B8]">
                {options[0]?.label}–{options[options.length - 1]?.label}
              </span>
            </div>
          )}
          <div
            id={`${id}-options`}
            role="listbox"
            aria-label={accessibleLabel}
            className={
              layout === "grid" ? "grid grid-cols-4 gap-1" : "space-y-0.5"
            }
          >
            {options.map((option, index) => {
              const isSelected = option.value === value;
              const isActive = index === activeIndex;

              return (
                <div
                  key={option.value}
                  id={`${id}-option-${index}`}
                  role="option"
                  aria-selected={isSelected}
                  className={`flex cursor-pointer items-center rounded-lg text-sm transition-colors ${
                    layout === "grid"
                      ? "h-10 justify-center px-2"
                      : "justify-between px-3 py-2.5"
                  } ${
                    isSelected
                      ? "bg-[#EEF2FF] font-semibold text-[#3730A3]"
                      : isActive
                        ? "bg-[#F1F5F9] text-[#334155]"
                        : "text-[#334155] hover:bg-[#F8FAFC]"
                  }`}
                  onClick={() => selectOption(option)}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseMove={() => setActiveIndex(index)}
                >
                  {option.label}
                  {layout === "list" && (
                    <svg
                      aria-hidden="true"
                      className={`h-4 w-4 ${
                        isSelected ? "text-[#4F46E5]" : "text-transparent"
                      }`}
                      fill="none"
                      viewBox="0 0 20 20"
                    >
                      <path
                        d="m4.5 10 3.5 3.5 7.5-7.5"
                        stroke="currentColor"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="1.7"
                      />
                    </svg>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

const degreeOptions = [
  { value: "", label: "Select a degree" },
  { value: "btech", label: "B.Tech" },
  { value: "bsc", label: "B.Sc" },
  { value: "ba", label: "B.A" },
  { value: "mtech", label: "M.Tech" },
  { value: "mba", label: "MBA" },
  { value: "other", label: "Other" },
];
const graduationYears = Array.from({ length: 91 }, (_, index) => 1960 + index);

export default function EducationStep({
  onBack,
  onContinue,
  onSkip,
  draft,
}: OnboardingStepProps) {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const yearValue = String(fields.get("graduationYear") ?? "");
    onContinue({ education: {
      institution: String(fields.get("institution") ?? "").trim(),
      degree: String(fields.get("degree") ?? "") || null,
      fieldOfStudy: String(fields.get("specialization") ?? "") || null,
      graduationYear: yearValue ? Number(yearValue) : null,
      grade: String(fields.get("grade") ?? "") || null,
    } });
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_right,rgba(99,102,241,0.07),transparent_34rem)] bg-[#F8FAFC] text-[#0F172A]">
      <OnboardingHeader activeStep={2} onSkip={onSkip} />

      <div className="mx-auto grid min-h-[calc(100vh-68px)] max-w-[1600px] lg:grid-cols-[292px_minmax(0,1fr)]">
        <OnboardingSidebar activeStep={2} />

        <main className="flex min-h-[calc(100vh-68px)] min-w-0 flex-col px-5 py-8 sm:px-8 sm:py-10 lg:px-12 xl:px-16">
          <div className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#4F46E5]">
                Your background <span className="px-1 text-[#C7D2FE]">/</span>{" "}
                02
              </p>
              <h1 className="mt-3 text-[clamp(28px,4vw,36px)] font-semibold leading-tight tracking-[-0.035em] text-[#172554]">
                Tell us about your education.
              </h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-[#64748B]">
                Add the essentials now. You can update your profile whenever you
                need to.
              </p>
            </div>

            <div className="mt-9 grid items-start gap-8 xl:grid-cols-[minmax(0,1.55fr)_minmax(260px,0.72fr)] xl:gap-12">
              <form
                id="education-form"
                onSubmit={handleSubmit}
                className="min-w-0"
              >
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-base font-semibold tracking-tight text-[#172554]">
                      Education details
                    </h2>
                    <p className="text-[10px] text-[#94A3B8]">
                      <span className="text-[#4F46E5]">*</span> Required
                    </p>
                  </div>
                  <p className="mt-1.5 text-xs leading-5 text-[#64748B]">
                    Share your current or most recent qualification.
                  </p>
                </div>

                <div className="mt-6 grid gap-x-5 gap-y-5 sm:grid-cols-2">
                  <label className="block space-y-2" htmlFor="degree">
                    <span className="text-xs font-medium text-[#334155]">
                      Degree <span className="text-[#4F46E5]">*</span>
                    </span>
                    <StyledSelect
                      accessibleLabel="Degree"
                      defaultValue={draft?.education?.degree ?? ""}
                      id="degree"
                      name="degree"
                      options={degreeOptions}
                      required
                    />
                  </label>

                  <label className="block space-y-2">
                    <span className="text-xs font-medium text-[#334155]">
                      Branch / specialization{" "}
                      <span className="text-[#4F46E5]">*</span>
                    </span>
                    <input
                      className={fieldClassName}
                      defaultValue={draft?.education?.fieldOfStudy ?? ""}
                      name="specialization"
                      placeholder="e.g. Computer Science"
                      required
                    />
                  </label>

                  <label className="block space-y-2 sm:col-span-2">
                    <span className="text-xs font-medium text-[#334155]">
                      College or university{" "}
                      <span className="text-[#4F46E5]">*</span>
                    </span>
                    <input
                      className={fieldClassName}
                      defaultValue={draft?.education?.institution ?? ""}
                      name="institution"
                      placeholder="Enter your institution"
                      required
                    />
                  </label>

                  <label className="block space-y-2" htmlFor="graduation-year">
                    <span className="text-xs font-medium text-[#334155]">
                      Graduation year <span className="text-[#4F46E5]">*</span>
                    </span>
                    <StyledSelect
                      accessibleLabel="Graduation year"
                      defaultValue={draft?.education?.graduationYear?.toString() ?? ""}
                      id="graduation-year"
                      layout="grid"
                      name="graduationYear"
                      options={[{ value: "", label: "Select year" }, ...graduationYears.map((year) => ({
                        value: String(year),
                        label: String(year),
                      }))]}
                      required
                    />
                  </label>

                  <label className="block space-y-2">
                    <span className="text-xs font-medium text-[#334155]">
                      GPA or percentage{" "}
                      <span className="font-normal text-[#94A3B8]">
                        (optional)
                      </span>
                    </span>
                    <input
                      className={fieldClassName}
                      inputMode="decimal"
                      name="grade"
                      placeholder="e.g. 8.4 / 10"
                    />
                    <span className="block text-[10px] leading-4 text-[#94A3B8]">
                      Leave this blank if you prefer.
                    </span>
                  </label>
                </div>
              </form>

              <aside className="border-t border-[#D9E1EC] pt-6 xl:border-l xl:border-t-0 xl:pl-8 xl:pt-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#4F46E5]">
                  Why we ask
                </p>
                <h2 className="mt-3 text-lg font-semibold tracking-tight text-[#172554]">
                  A more relevant starting point
                </h2>
                <p className="mt-2 text-xs leading-5 text-[#64748B]">
                  Your education helps us tailor early-career opportunities and
                  preparation milestones.
                </p>

                <dl className="mt-6 divide-y divide-[#E2E8F0] border-y border-[#E2E8F0]">
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="text-xs text-[#64748B]">Roles</dt>
                    <dd className="text-right text-xs font-medium text-[#172554]">
                      Graduate software roles
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="text-xs text-[#64748B]">Experience</dt>
                    <dd className="text-right text-xs font-medium text-[#172554]">
                      Early career
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-3">
                    <dt className="text-xs text-[#64748B]">Roadmap</dt>
                    <dd className="text-right text-xs font-medium text-[#172554]">
                      Placement preparation
                    </dd>
                  </div>
                </dl>

                <p className="mt-5 text-[10px] leading-5 text-[#94A3B8]">
                  Only share the details you’re comfortable adding to your
                  profile.
                </p>
              </aside>
            </div>

            <div className="mt-auto flex flex-col-reverse gap-4 border-t border-[#E2E8F0] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] leading-5 text-[#64748B]">
                Next, choose the roles and skills you want to work toward.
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
                  type="submit"
                  form="education-form"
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
