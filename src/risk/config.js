/**
 * All tunable numbers for the Planting Glut Risk score live here. Every value is an ASSUMPTION made by the
 * project author, not Department of Agriculture data. Explain them in the README and cite a source where one exists.
 */

/** @typedef {'perishable' | 'moderate' | 'storable'} Perishability */

export const PERISHABILITY_WEIGHT = { perishable: 1.0, moderate: 0.7, storable: 0.4 };

export const CONFIG = {
  /** A gap of this % (or more) over the baseline counts as the maximum gap score. */
  gapSaturationPct: 50,
  /** A district holding this share (or more) of national area counts as fully concentrated. */
  concentrationSaturationShare: 0.4,
  /** How the two modifiers are blended. Must sum to 1. */
  weights: { perishability: 0.6, concentration: 0.4 },
  /** Score at which each label starts. */
  levels: { mediumFrom: 25, highFrom: 60 },
};

/**
 * Draft tags keyed by crop slug (see `cropSlug`). Each tag states the marketed form it assumes. The API does not
 * separate fresh from dried, so every crop gets its dominant form; say so wherever the score is shown.
 * @type {Record<string, { perishability: Perishability, form: string, needsReview?: boolean }>}
 */
export const CROP_TAGS = {
  'big-onion': { perishability: 'storable', form: 'dry, cured bulbs' },
  'red-onion': { perishability: 'storable', form: 'dry bulbs (moderate/perishable if sold fresh or uncured)' },
  paddy: { perishability: 'storable', form: 'dry paddy grain' },
  potato: { perishability: 'moderate', form: 'depends on storage facilities' },
  maize: { perishability: 'storable', form: 'dry grain (sweet corn is perishable)' },
  'green-gram': { perishability: 'storable', form: 'dry grain' },
  cowpea: { perishability: 'storable', form: 'dry grain (fresh pods are perishable)' },
  // Fresh green chilli is perishable (1.0); dried chilli is storable (0.4). Until the API records are inspected and
  // shown to separate the forms, one provisional tag is used and flagged for review.
  chilli: { perishability: 'perishable', form: 'fresh green chilli (assumed dominant form)', needsReview: true },
  'chilli-fresh': { perishability: 'perishable', form: 'fresh green chilli' },
  'chilli-dried': { perishability: 'storable', form: 'dried chilli' },
  tomato: { perishability: 'perishable', form: 'fresh ripe fruit' },
  brinjal: { perishability: 'perishable', form: 'fresh fruit' },
  carrot: { perishability: 'moderate', form: 'stores well only under suitable conditions' },
  cabbage: { perishability: 'moderate', form: 'longer-lived than most fresh vegetables' },
  beans: { perishability: 'perishable', form: 'fresh green beans (dry beans are storable)' },
  pumpkin: { perishability: 'storable', form: 'mature, cured fruit' },
  groundnut: { perishability: 'storable', form: 'dry, cured nuts' },
  soybean: { perishability: 'storable', form: 'dry grain (green soybean is perishable)' },
  'soya-bean': { perishability: 'storable', form: 'dry grain (green soybean is perishable)' }, // the DOA's spelling
};

/** Unknown crops fall back to this, and the lookup says the tag was assumed. */
export const DEFAULT_PERISHABILITY = 'moderate';
