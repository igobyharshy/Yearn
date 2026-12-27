/**
 * The 12 accents. Each is a duet: your colour, and one beside it for your partner. The seeds are read by
 * `scripts/generate-tokens.mjs`; run `npm run tokens` after changing one.
 */
export const ACCENTS = [
  { id: 'purple', label: 'Purple', you: '#6750a4', them: 78 },
  { id: 'blue', label: 'Blue', you: '#495d92', them: 350 },
  { id: 'teal', label: 'Teal', you: '#006b5e', them: 300 },
  { id: 'green', label: 'Green', you: '#3c6939', them: 250 },
  { id: 'olive', label: 'Olive', you: '#576421', them: 35 },
  { id: 'amber', label: 'Amber', you: '#7a590c', them: 155 },
  { id: 'orange', label: 'Orange', you: '#8c4f26', them: 115 },
  { id: 'rose', label: 'Rose', you: '#8d4a5a', them: 75 },
  { id: 'brown', label: 'Brown', you: '#805611', them: 265 },
  { id: 'slate', label: 'Slate', you: '#526067', them: 45 },
  { id: 'mono', label: 'Mono', you: '#1b1b1b', them: 28 },
  { id: 'midnight', label: 'Midnight', you: '#213050', them: 88 },
] as const
export type Accent = (typeof ACCENTS)[number]['id']
export const DEFAULT_ACCENT: Accent = 'orange'
