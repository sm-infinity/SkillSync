export type OnboardingDraft = {
  profile?: { fullName?: string | null; phone?: string | null; location?: string | null; headline?: string | null; biography?: string | null; portfolioUrl?: string | null; githubUrl?: string | null; linkedinUrl?: string | null; careerStage?: "student" | "recent_graduate" | "working_professional" | "career_switcher"; experienceLevel?: string | null };
  education?: { institution?: string; degree?: string | null; fieldOfStudy?: string | null; location?: string | null; startDate?: string | null; endDate?: string | null; graduationYear?: number | null; grade?: string | null; isCurrent?: boolean; description?: string | null };
  preferences?: { preferredRoles?: string[]; preferredCountries?: string[]; preferredCities?: string[]; preferredWorkModes?: ("remote" | "hybrid" | "onsite")[]; preferredEmployment?: ("full_time" | "part_time" | "contract" | "internship" | "temporary")[]; interestedSkills?: string[]; searchRegion?: string | null };
};

export type OnboardingStepProps = {
  onBack: () => void;
  onContinue: (patch?: OnboardingDraft) => void;
  onSkip: () => void;
  onEditStep: (stepIndex: number) => void;
  draft?: OnboardingDraft;
};
