export interface ContactLink {
  id: string
  label: string
  url: string
  handle: string
  formula: string
  formulaName: string
  labObject: LabObjectType
  position: { x: number, y: number }
  personality: 'professional' | 'social'
}

type LabObjectType
  = | 'clipboard'
    | 'test-tube'
    | 'specimen-jar'
    | 'butterfly-card'
    | 'tuning-fork'
    | 'polaroid'
    | 'hourglass'
    | 'weight-scale'
    | 'sealed-envelope'
    | 'paper-airplane'

// Positions are relative to center (0, 0) in viewport units.
// x: negative = left, positive = right
// y: negative = up, positive = down
// Range: ~ -25 to +25, encircling the center photo.
// The canvas is 2.5x viewport, so range is roughly -37 to +37.

export const contacts: ContactLink[] = [
  {
    id: 'website',
    label: 'Website',
    url: 'https://alisokkar.dev',
    handle: 'alisokkar.dev',
    formula: 'Fe',
    formulaName: 'Iron',
    labObject: 'clipboard',
    position: { x: -22, y: -20 },
    personality: 'professional'
  },
  {
    id: 'email',
    label: 'Email',
    url: 'mailto:contact@alisokkar.dev',
    handle: 'contact@alisokkar.dev',
    formula: 'C₆H₈O₇',
    formulaName: 'Citric Acid',
    labObject: 'test-tube',
    position: { x: 18, y: -16 },
    personality: 'professional'
  },
  {
    id: 'github',
    label: 'GitHub',
    url: 'https://github.com/nyllre',
    handle: '@nyllre',
    formula: 'Si',
    formulaName: 'Silicon',
    labObject: 'specimen-jar',
    position: { x: -18, y: -3 },
    personality: 'professional'
  },
  {
    id: 'twitter',
    label: 'Twitter / X',
    url: 'https://x.com/nyllre',
    handle: '@nyllre',
    formula: 'He',
    formulaName: 'Helium',
    labObject: 'butterfly-card',
    position: { x: -25, y: 5 },
    personality: 'social'
  },
  {
    id: 'phone',
    label: 'Phone',
    url: 'tel:+905013293610',
    handle: '+90 501 329 3610',
    formula: 'Cu',
    formulaName: 'Copper',
    labObject: 'tuning-fork',
    position: { x: -15, y: 17 },
    personality: 'professional'
  },
  {
    id: 'instagram',
    label: 'Instagram',
    url: 'https://instagram.com/nyll.dev',
    handle: '@nyll.dev',
    formula: 'Ag',
    formulaName: 'Silver',
    labObject: 'polaroid',
    position: { x: 16, y: 18 },
    personality: 'social'
  },
  {
    id: 'calendar',
    label: 'Calendar',
    url: 'https://cal.com/alisokkar',
    handle: 'cal.com/alisokkar',
    formula: 'Hg',
    formulaName: 'Mercury',
    labObject: 'hourglass',
    position: { x: 25, y: 3 },
    personality: 'professional'
  },
  {
    id: 'upwork',
    label: 'Upwork',
    url: 'https://www.upwork.com/freelancers/~01122a8097d53ab601',
    handle: 'Ali Sokkar',
    formula: 'Au',
    formulaName: 'Gold',
    labObject: 'weight-scale',
    position: { x: 3, y: 24 },
    personality: 'professional'
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    url: 'https://www.linkedin.com/in/ali-sokkar/',
    handle: 'ali-sokkar',
    formula: 'Pb',
    formulaName: 'Lead',
    labObject: 'sealed-envelope',
    position: { x: 3, y: -24 },
    personality: 'professional'
  },
  {
    id: 'telegram',
    label: 'Telegram',
    url: 'https://t.me/index_ts',
    handle: '@index_ts',
    formula: 'P',
    formulaName: 'Phosphorus',
    labObject: 'paper-airplane',
    position: { x: 20, y: 6 },
    personality: 'social'
  }
]
