// Placeholder palette inspired by TANA livery — adjust once you've sampled real bus colours.
// Do not use TANA's logo (see "Present it as an unofficial concept" in the plan).
export const TanaColors = {
  primary: '#0B6E4F',
  accent: '#F2A900',
  live: '#16A34A',
  scheduled: '#6B7280',
  routes: {
    'phakalane-gamecity': '#0B6E4F',
    'tlokweng-metsimotlhabe': '#C2410C',
  } as Record<string, string>,
} as const;
