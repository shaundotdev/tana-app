// Placeholder palette inspired by TANA livery — adjust once you've sampled real bus colours.
// Route line colours come from the API (api/seed/routes.geojson) so app and backend stay in sync.
// Do not use TANA's logo (see "Present it as an unofficial concept" in the plan).
export const TanaColors = {
  primary: '#0B6E4F',
  accent: '#F2A900',
  interchange: '#1F2A26', // stops served by more than one route
  live: '#16A34A',
  scheduled: '#6B7280',
} as const;
