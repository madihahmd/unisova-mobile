// UniSova is live at these four Boston campuses. The API filters listings
// by the campus short name ("MIT", "BU", ...).
export type Campus = {
  id: string;
  shortName: string;
  latitude: number;
  longitude: number;
};

export const CAMPUSES: Campus[] = [
  { id: "harvard", shortName: "Harvard", latitude: 42.377, longitude: -71.1167 },
  { id: "mit", shortName: "MIT", latitude: 42.3601, longitude: -71.0942 },
  { id: "northeastern", shortName: "Northeastern", latitude: 42.3398, longitude: -71.0892 },
  { id: "bu", shortName: "BU", latitude: 42.3505, longitude: -71.1054 },
];

export const BOSTON_REGION = {
  latitude: 42.355,
  longitude: -71.09,
  latitudeDelta: 0.09,
  longitudeDelta: 0.09,
};

export function campusRegion(shortName?: string) {
  const c = CAMPUSES.find((x) => x.shortName === shortName);
  return c
    ? { latitude: c.latitude, longitude: c.longitude, latitudeDelta: 0.04, longitudeDelta: 0.04 }
    : BOSTON_REGION;
}
