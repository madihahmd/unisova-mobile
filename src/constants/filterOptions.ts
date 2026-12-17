// Keep in sync with unistay-web/src/constants/filterOptions.ts.
// Lease-related filter options (landlord policies)

export const LEASE_LENGTH_OPTIONS = [
  { value: '12_MONTHS', label: '1 Year' },
  { value: 'LESS_THAN_6', label: 'Less than 6 Months' },
  { value: 'MORE_THAN_1_YEAR', label: 'More than 1 Year' },
  { value: 'FLEXIBLE', label: 'Flexible' },
] as const;

export const SMOKING_POLICY_OPTIONS = [
  { value: 'NO', label: 'No Smoking' },
  { value: 'OUTSIDE_ONLY', label: 'Outside Only' },
  { value: 'ALLOWED', label: 'Allowed' },
] as const;

export const ALCOHOL_POLICY_OPTIONS = [
  { value: 'ANY', label: 'Any' },
  { value: 'NO', label: 'No Alcohol' },
  { value: 'SOCIAL', label: 'Social' },
  { value: 'REGULAR', label: 'Regular' },
] as const;

export const PETS_POLICY_OPTIONS = [
  { value: 'NONE', label: 'No Pets' },
  { value: 'CAT', label: 'Cat' },
  { value: 'DOG', label: 'Dog' },
  { value: 'OPEN_TO_PETS', label: 'Open to Pets' },
] as const;

export const GENDER_PREFERENCE_OPTIONS = [
  { value: 'ANY', label: 'Any' },
  { value: 'MALE', label: 'Male Only' },
  { value: 'FEMALE', label: 'Female Only' },
] as const;

export const DIETARY_OPTIONS = [
  { value: 'HALAL', label: 'Halal' },
  { value: 'KOSHER', label: 'Kosher' },
  { value: 'VEGETARIAN', label: 'Vegetarian' },
  { value: 'VEGAN', label: 'Vegan' },
  { value: 'NO_RESTRICTIONS', label: 'No Restrictions' },
  { value: 'SEPARATE_COOKWARE', label: 'Separate Cookware' },
  { value: 'NO_PORK', label: 'No Pork' },
  { value: 'ALCOHOL_FREE_KITCHEN', label: 'Alcohol-Free Kitchen' },
] as const;

// User lifestyle preference options (for roommate matching)

export const SLEEP_SCHEDULE_OPTIONS = [
  { value: 'EARLY_BIRD', label: 'Early Bird' },
  { value: 'NIGHT_OWL', label: 'Night Owl' },
  { value: 'FLEXIBLE', label: 'Flexible' },
] as const;

export const WORK_STUDY_OPTIONS = [
  { value: 'MOSTLY_HOME', label: 'Mostly at Home' },
  { value: 'MOSTLY_OUTSIDE', label: 'Mostly Outside' },
  { value: 'HYBRID', label: 'Hybrid' },
] as const;

export const CLEANLINESS_OPTIONS = [
  { value: 'VERY_TIDY', label: 'Very Tidy' },
  { value: 'NORMAL', label: 'Normal' },
  { value: 'RELAXED', label: 'Relaxed' },
] as const;

export const SOCIAL_LEVEL_OPTIONS = [
  { value: 'QUIET_PRIVATE', label: 'Quiet & Private' },
  { value: 'BALANCED', label: 'Balanced' },
  { value: 'SOCIAL_GUESTS_OFTEN', label: 'Social, Guests Often' },
] as const;

export const GUESTS_FREQUENCY_OPTIONS = [
  { value: 'RARE', label: 'Rarely' },
  { value: 'OCCASIONAL', label: 'Occasionally' },
  { value: 'FREQUENT', label: 'Frequently' },
] as const;

export const PARTIES_OPTIONS = [
  { value: 'NEVER', label: 'Never' },
  { value: 'RARE', label: 'Rarely' },
  { value: 'OCCASIONALLY', label: 'Occasionally' },
] as const;

// User preference options (personal preferences)

export const SMOKING_PREFERENCE_OPTIONS = [
  { value: 'NO', label: 'No Smoking' },
  { value: 'OUTSIDE_ONLY', label: 'Outside Only' },
  { value: 'OKAY', label: 'Okay with Smoking' },
] as const;

export const ALCOHOL_PREFERENCE_OPTIONS = [
  { value: 'NO', label: 'No Alcohol' },
  { value: 'SOCIAL', label: 'Social' },
  { value: 'REGULAR', label: 'Regular' },
] as const;

export const PETS_PREFERENCE_OPTIONS = [
  { value: 'NONE', label: 'No Pets' },
  { value: 'CAT', label: 'Cat' },
  { value: 'DOG', label: 'Dog' },
  { value: 'OPEN_TO_PETS', label: 'Open to Pets' },
] as const;

// Academic options

export const PROGRAM_LEVEL_OPTIONS = [
  { value: 'UNDERGRADUATE', label: 'Undergraduate' },
  { value: 'MASTERS', label: "Master's" },
  { value: 'PHD', label: 'PhD' },
] as const;

export const INTERNATIONAL_STATUS_OPTIONS = [
  { value: 'INTERNATIONAL', label: 'International' },
  { value: 'DOMESTIC', label: 'Domestic' },
] as const;

export function getOptionLabel(
  options: readonly { value: string; label: string }[],
  value: string | null | undefined
): string {
  if (!value) return '';
  const option = options.find((o) => o.value === value);
  return option?.label || value;
}
