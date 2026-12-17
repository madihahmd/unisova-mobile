// Keep in sync with unistay-web/src/data/universityProximity.ts.
// Places near each university, used by the "In Close Proximity to" pickers.

export interface UniversityProximity {
  universityId: string;
  universityName: string;
  nearbyPlaces: string[];
}

export const universityProximityData: UniversityProximity[] = [
  {
    universityId: 'harvard',
    universityName: 'Harvard',
    nearbyPlaces: [
      'Harvard station (Red Line)',
      'Harvard Square',
      'Campus',
      'Library',
      'Smith Campus Center',
      'Art Museum',
      'Memorial Hall',
      'Harvard Yard',
      'Science Center',
      'Widener Library',
      'Charles River',
      'Cambridge Common Park',
    ],
  },
  {
    universityId: 'mit',
    universityName: 'MIT',
    nearbyPlaces: [
      'Kendall/MIT station (Red Line)',
      'Central Square station (Red Line)',
      'MIT Campus',
      'Stata Center',
      'MIT Libraries',
      'Student Center',
      'Charles River',
      'Kresge Auditorium',
      'MIT Museum',
      'Tech Square',
      'Kendall Square',
      'Cambridge Side Galleria',
    ],
  },
  {
    universityId: 'northeastern',
    universityName: 'Northeastern',
    nearbyPlaces: [
      'Ruggles station (Orange Line)',
      'Northeastern station (Green Line)',
      'Museum of Fine Arts station (Green Line)',
      'Northeastern Campus',
      'Snell Library',
      'Curry Student Center',
      'Matthews Arena',
      'Fenway Park',
      'Museum of Fine Arts',
      'Symphony Hall',
      'Back Bay Fens',
      'Longwood Medical Area',
    ],
  },
  {
    universityId: 'bu',
    universityName: 'BU',
    nearbyPlaces: [
      'Boston University Central (Green Line)',
      'Boston University East (Green Line)',
      'Boston University West (Green Line)',
      'BU Campus',
      'Mugar Memorial Library',
      'George Sherman Union',
      'Agganis Arena',
      'Charles River Esplanade',
      'Fenway Park',
      'Kenmore Square',
      'Allston Village',
      'Commonwealth Avenue',
    ],
  },
];

export const getProximityByUniversity = (
  universityIdentifier: string
): string[] => {
  const proximity = universityProximityData.find(
    (data) =>
      data.universityId === universityIdentifier.toLowerCase() ||
      data.universityName.toLowerCase() === universityIdentifier.toLowerCase()
  );
  return proximity ? proximity.nearbyPlaces : [];
};
