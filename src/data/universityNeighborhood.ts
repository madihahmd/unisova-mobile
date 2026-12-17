// Keep in sync with unistay-web/src/data/universityNeighborhood.ts.
// Neighborhoods near each university, used by onboarding and search filters.

export interface UniversityNeighborhood {
  universityId: string;
  universityName: string;
  neighborhoods: string[];
}

export const universityNeighborhoodData: UniversityNeighborhood[] = [
  {
    universityId: 'harvard',
    universityName: 'Harvard',
    neighborhoods: [
      'Harvard Square',
      'Cambridge',
      'Porter Square',
      'Davis Square',
      'Inman Square',
      'Central Square',
      'Somerville',
      'Allston',
      'Brighton',
      'Watertown',
      'Belmont',
      'Arlington',
    ],
  },
  {
    universityId: 'mit',
    universityName: 'MIT',
    neighborhoods: [
      'Kendall Square',
      'Central Square',
      'Cambridge',
      'East Cambridge',
      'Cambridgeport',
      'Back Bay',
      'Beacon Hill',
      'South End',
      'Somerville',
      'Charlestown',
      'North End',
      'Seaport',
    ],
  },
  {
    universityId: 'northeastern',
    universityName: 'Northeastern',
    neighborhoods: [
      'Fenway',
      'Mission Hill',
      'Roxbury',
      'Jamaica Plain',
      'Back Bay',
      'South End',
      'Brookline',
      'Longwood',
      'Allston',
      'Brighton',
      'Dorchester',
      'Mattapan',
    ],
  },
  {
    universityId: 'bu',
    universityName: 'BU',
    neighborhoods: [
      'Allston',
      'Brighton',
      'Brookline',
      'Fenway',
      'Back Bay',
      'Kenmore',
      'Commonwealth Ave',
      'Coolidge Corner',
      'Cleveland Circle',
      'Newton',
      'Watertown',
      'Cambridge',
    ],
  },
];

export const getNeighborhoodsByUniversity = (
  universityIdentifier: string
): string[] => {
  const neighborhood = universityNeighborhoodData.find(
    (data) =>
      data.universityId === universityIdentifier.toLowerCase() ||
      data.universityName.toLowerCase() === universityIdentifier.toLowerCase()
  );
  return neighborhood ? neighborhood.neighborhoods : [];
};
