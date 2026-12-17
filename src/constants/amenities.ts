// Single source of truth for all amenity categories
// Categories are purely UI organization — all stored in the same amenities: String[] field

export type ParkingDetail = {
  amenity: string;
  pricing: 'included' | 'additional';
  additionalFee?: number;
};

export type AmenityCategory = {
  key: string;
  label: string;
  amenities: string[];
  mutuallyExclusiveGroups?: string[][];
};

// Radio-button groups (exactly one choice per group). All are required at
// the form layer; if a legacy listing was saved before one of these existed,
// `normalizeAmenities` seeds the sensible default so the edit form isn't
// left in an "unset radio" state.
export const RADIO_GROUPS: { key: string; label: string; options: string[]; defaultOption: string }[] = [
  { key: 'furnishing', label: 'Furnishing', options: ['Furnished', 'Unfurnished'], defaultOption: 'Furnished' },
  { key: 'bathroom', label: 'Bathroom Type', options: ['Private bathroom', 'Shared bathroom'], defaultOption: 'Private bathroom' },
  { key: 'kitchen', label: 'Kitchen Type', options: ['Private kitchen', 'Shared kitchen'], defaultOption: 'Private kitchen' },
];

// Checkbox group for outdoor spaces
export const OUTDOOR_SPACES = ['Patio', 'Rooftop', 'Terrace', 'Balcony'];

export const AMENITY_CATEGORIES: AmenityCategory[] = [
  {
    key: 'kitchen',
    label: 'Kitchen Amenities',
    amenities: ['Refrigerator', 'Oven', 'Microwave', 'Dishwasher', 'Stove / cooktop'],
  },
  {
    key: 'laundry',
    label: 'Laundry',
    amenities: ['Washer (in-unit)', 'Dryer (in-unit)', 'Laundry in building', 'Laundry nearby'],
  },
  {
    key: 'utilities',
    label: 'Utilities & Comfort',
    amenities: [
      'Heating',
      'Central A/C',
      'Window A/C',
      'Utilities included',
      'Electricity included',
      'Water included',
      'Gas included',
      'Trash included',
      'High-speed WiFi',
      'TV',
    ],
  },
  {
    key: 'building',
    label: 'Building Amenities',
    amenities: [
      '24-hour concierge',
      '24-hour security',
      'CCTV',
      'Elevator',
      'Fitness center',
      'Swimming pool',
      'Sauna',
      'Basketball court',
      'Indoor track',
      'Computer lab',
      'Study lounge',
      'Co-working space',
      'Rooftop deck',
      'Lounge area',
      'Package room',
      'Secure entry',
      'Resident liaison',
      'Music & dance practice rooms',
    ],
  },
  {
    key: 'parking',
    label: 'Parking & Transport',
    amenities: [
      'Private parking',
      'Garage parking',
      'Covered parking',
      'Street parking',
      'Bike storage',
      'In-unit bike storage',
      'EV charging',
    ],
  },
  {
    key: 'lifestyle',
    label: 'Lifestyle',
    amenities: ['Pet friendly'],
  },
  {
    key: 'services',
    label: 'Services',
    amenities: ['Housekeeping', 'Maintenance on-site', 'Linens provided'],
  },
  {
    key: 'safety',
    label: 'Safety & Security',
    amenities: ['Smoke detector', 'Carbon monoxide detector'],
  },
  {
    key: 'terms',
    label: 'Rental Terms',
    amenities: ['No broker fee', 'No guarantor required', 'Flexible income requirement'],
  },
];

// Parking amenities that get the pricing sub-form
export const PARKING_AMENITIES: string[] =
  AMENITY_CATEGORIES.find((c) => c.key === 'parking')?.amenities.filter(
    (a) => a !== 'Bike storage' && a !== 'In-unit bike storage' && a !== 'EV charging'
  ) || [];

// Toggle an amenity with mutual exclusion handling
export function toggleWithExclusivity(
  currentAmenities: string[],
  toggledAmenity: string,
  categories: AmenityCategory[] = AMENITY_CATEGORIES
): string[] {
  const set = new Set(currentAmenities);

  if (set.has(toggledAmenity)) {
    set.delete(toggledAmenity);
  } else {
    // Select — check for mutual exclusion in categories
    for (const cat of categories) {
      if (!cat.mutuallyExclusiveGroups) continue;
      for (const group of cat.mutuallyExclusiveGroups) {
        if (group.includes(toggledAmenity)) {
          for (const sibling of group) {
            if (sibling !== toggledAmenity) {
              set.delete(sibling);
            }
          }
        }
      }
    }
    // Also enforce radio group exclusivity
    for (const rg of RADIO_GROUPS) {
      if (rg.options.includes(toggledAmenity)) {
        for (const sibling of rg.options) {
          if (sibling !== toggledAmenity) {
            set.delete(sibling);
          }
        }
      }
    }
    set.add(toggledAmenity);
  }

  return Array.from(set);
}

// Derive boolean fields from amenities array (for form submission)
export function deriveBooleanFields(amenities: string[]): {
  furnished: boolean;
  petFriendly: boolean;
  parkingIncluded: boolean;
  utilitiesIncluded: boolean;
} {
  const parkingCategory = AMENITY_CATEGORIES.find((c) => c.key === 'parking');
  const parkingAmenities = parkingCategory?.amenities || [];

  return {
    furnished: amenities.includes('Furnished'),
    petFriendly: amenities.includes('Pet friendly'),
    parkingIncluded: amenities.some((a) => parkingAmenities.includes(a)),
    utilitiesIncluded: amenities.includes('Utilities included'),
  };
}

// Map old amenity names to new ones for legacy data
const AMENITY_NAME_MAP: Record<string, string> = {
  'Washer': 'Washer (in-unit)',
  'Dryer': 'Dryer (in-unit)',
  'WiFi': 'High-speed WiFi',
  'Gym access': 'Fitness center',
  'Pool access': 'Rooftop deck',
  'Air conditioning': 'Central A/C',
  '24h concierge desk': '24-hour concierge',
  'Hot water kettle': 'Refrigerator', // map to closest match
  'No roommates': '',
  'Entire unit': '',
  'Private bedroom': '',
  'Shared bedroom': '',
  'Private entrance': 'Secure entry',
  'Quiet neighborhood': 'Secure entry',
  'Garden': 'Balcony',
};

export function normalizeAmenities(amenities: string[]): string[] {
  const mapped = amenities
    .map((a) => (a in AMENITY_NAME_MAP ? AMENITY_NAME_MAP[a] : a))
    .filter((a) => a !== '');

  // Seed defaults for radio groups the listing was saved without. Prevents the
  // edit form from showing an "unset radio" for fields that are required now
  // but weren't when a legacy listing was first created.
  const set = new Set(mapped);
  for (const rg of RADIO_GROUPS) {
    if (!rg.options.some((opt) => set.has(opt))) {
      set.add(rg.defaultOption);
      mapped.push(rg.defaultOption);
    }
  }
  return mapped;
}
