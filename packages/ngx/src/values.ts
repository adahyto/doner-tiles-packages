// The values of the data-dnr-* attributes of doner-tiles-ui; a test compares them with its manifest.json.

export const DNR_TONES = ['accent', 'ok', 'warn', 'danger'] as const;
export type DnrTone = (typeof DNR_TONES)[number];

export const DNR_HOVERS = ['shadow', 'lift', 'press', 'glow', 'ring', 'fill', 'none'] as const;
export type DnrHover = (typeof DNR_HOVERS)[number];

/** The themes of the library, and any other name: a page may have a theme of its own. */
export type DnrThemeName =
  | 'glassmorphism'
  | 'neuromorphism'
  | 'neobrutalism'
  | 'material'
  | 'minimal'
  | 'retro'
  | 'sketch'
  | (string & {});
