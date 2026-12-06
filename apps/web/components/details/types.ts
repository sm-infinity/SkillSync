export type OnboardingDraft = {
  profile?: { careerStage?: "student" | "recent_graduate" | "working_professional" | "career_switcher"; experienceLevel?: string };
  education?: { institution?: string; degree?: string | null; fieldOfStudy?: string | null; graduationYear?: number | null; grade?: string | null };
  preferences?: { preferredRoles?: string[]; preferredCountries?: string[]; preferredCities?: string[]; preferredWorkModes?: ("remote" | "hybrid" | "onsite")[]; preferredEmployment?: ("full_time" | "part_time" | "contract" | "internship" | "temporary")[]; interestedSkills?: string[]; searchRegion?: string | null };
};

export type OnboardingStepProps = {
  onBack: () => void;
  onContinue: (patch?: OnboardingDraft) => void;
  onSkip: () => void;
  onEditStep: (stepIndex: number) => void;
  draft?: OnboardingDraft;
};
