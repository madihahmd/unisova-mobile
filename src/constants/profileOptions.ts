// Option lists shared by onboarding and Edit Profile.

export const GENDER_OPTIONS = ["Male", "Female", "Other", "Prefer not to say"].map((g) => ({
  value: g,
  label: g,
}));

export const ROOMMATE_GENDER_OPTIONS = [
  { value: "MALE", label: "Male Only" },
  { value: "FEMALE", label: "Female Only" },
  { value: "ANY", label: "Any Gender" },
];

export const HOBBIES = [
  "Reading", "Gaming", "Cooking", "Photography", "Traveling", "Music",
  "Sports", "Art", "Gardening", "Writing", "Yoga", "Dancing",
  "Hiking", "Cycling", "Swimming", "Coding",
];

export const CUISINES = [
  "Italian", "Chinese", "Mexican", "Japanese", "Indian", "Thai",
  "French", "Greek", "Korean", "Vietnamese", "Mediterranean", "Spanish",
  "American", "Turkish", "Lebanese", "Brazilian",
];

export const LIFESTYLE = [
  "Sports & Activities", "Activities", "Sports", "Gym", "Running",
  "Team Sports", "Outdoor Activities", "Meditation", "Social Events",
  "Quiet Time", "Early Bird", "Night Owl",
];

export const LANGUAGES = [
  "English", "Spanish", "Mandarin", "Cantonese", "Hindi", "Arabic", "French",
  "Portuguese", "Bengali", "Russian", "Japanese", "Korean", "German",
  "Vietnamese", "Turkish", "Italian", "Thai", "Tagalog", "Urdu",
  "Swahili", "Hebrew",
];
