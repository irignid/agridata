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
  luffa: { perishability: 'perishable', form: 'fresh, young fruit' },
  'beet-roots': { perishability: 'moderate', form: 'fresh root (stores 2–4 wks refrigerated, 2–4 mo in root cellar)' },
  cauliflower: { perishability: 'perishable', form: 'fresh head' },
  knolkhol: { perishability: 'perishable', form: 'fresh bulb' },
  raddish: { perishability: 'perishable', form: 'fresh root' },
  'wing-bean': { perishability: 'perishable', form: 'fresh pods (dried beans are storable)' },
  'yard-long-bean': { perishability: 'perishable', form: 'fresh pods (dried beans are storable)' },
  pumpkin: { perishability: 'storable', form: 'mature, cured fruit' },
  groundnut: { perishability: 'storable', form: 'dry, cured nuts' },
  soybean: { perishability: 'storable', form: 'dry grain (green soybean is perishable)' },
  'soya-bean': { perishability: 'storable', form: 'dry grain (green soybean is perishable)' }, // the DOA's spelling
  // Draft tags for the rest of the DOA crop list, grouped by marketed form. Not checked against a source yet.
  'finger-millet': { perishability: 'storable', form: 'dry grain or seed', needsReview: true },
  'black-gram': { perishability: 'storable', form: 'dry grain or seed', needsReview: true },
  'horse-gram': { perishability: 'storable', form: 'dry grain or seed', needsReview: true },
  'gingerlly': { perishability: 'storable', form: 'dry grain or seed', needsReview: true },
  'ground-nut': { perishability: 'storable', form: 'dry, cured nuts', needsReview: true },
  'cluster-onion': { perishability: 'moderate', form: 'fresh bulbs', needsReview: true },
  'ginger': { perishability: 'moderate', form: 'fresh rhizome (dried form is storable)', needsReview: true },
  'turmeric': { perishability: 'moderate', form: 'fresh rhizome (dried form is storable)', needsReview: true },
  'ash-pumpkin': { perishability: 'moderate', form: 'mature whole fruit', needsReview: true },
  'elephant-foot-yam': { perishability: 'moderate', form: 'fresh root, tuber or corm', needsReview: true },
  'innala': { perishability: 'moderate', form: 'fresh root, tuber or corm', needsReview: true },
  'kiriala': { perishability: 'moderate', form: 'fresh root, tuber or corm', needsReview: true },
  'sweet-potato': { perishability: 'moderate', form: 'fresh root, tuber or corm', needsReview: true },
  'dioscorea-wel-ala': { perishability: 'moderate', form: 'fresh root, tuber or corm', needsReview: true },
  'raja-ala': { perishability: 'moderate', form: 'fresh root, tuber or corm', needsReview: true },
  'kohila': { perishability: 'moderate', form: 'fresh root, tuber or corm', needsReview: true },
  'manioc-cassava': { perishability: 'perishable', form: 'fresh cassava root, spoils within days', needsReview: true },
  'bitter-gourd': { perishability: 'perishable', form: 'fresh vegetable', needsReview: true },
  'yard-long-bean-bush-type': { perishability: 'perishable', form: 'fresh vegetable', needsReview: true },
  'cucumber': { perishability: 'perishable', form: 'fresh vegetable', needsReview: true },
  'drumstick': { perishability: 'perishable', form: 'fresh vegetable', needsReview: true },
  'elabatu': { perishability: 'perishable', form: 'fresh vegetable', needsReview: true },
  'kekiri': { perishability: 'perishable', form: 'fresh vegetable', needsReview: true },
  'okra': { perishability: 'perishable', form: 'fresh vegetable', needsReview: true },
  'snake-gourd': { perishability: 'perishable', form: 'fresh vegetable', needsReview: true },
  'thibbatu': { perishability: 'perishable', form: 'fresh vegetable', needsReview: true },
  'thumbakaravila': { perishability: 'perishable', form: 'fresh vegetable', needsReview: true },
  'bellpepper': { perishability: 'perishable', form: 'fresh vegetable', needsReview: true },
  'capsicum': { perishability: 'perishable', form: 'fresh vegetable', needsReview: true },
  'gherkin': { perishability: 'perishable', form: 'fresh vegetable', needsReview: true },
  'leeks': { perishability: 'perishable', form: 'fresh vegetable', needsReview: true },
  'ash-plantain': { perishability: 'moderate', form: 'green cooking banana', needsReview: true },
  'thampala': { perishability: 'perishable', form: 'fresh leaves', needsReview: true },
  'kangkung': { perishability: 'perishable', form: 'fresh leaves', needsReview: true },
  'mukunuwenna': { perishability: 'perishable', form: 'fresh leaves', needsReview: true },
  'other-leafy-vegetables': { perishability: 'perishable', form: 'fresh leaves', needsReview: true },
  'sarana': { perishability: 'perishable', form: 'fresh leaves', needsReview: true },
  'spinach': { perishability: 'perishable', form: 'fresh leaves', needsReview: true },
  'gotukola': { perishability: 'perishable', form: 'fresh leaves', needsReview: true },
  'kathuru-murunga': { perishability: 'perishable', form: 'fresh leaves', needsReview: true },
  'leafy-cabbage': { perishability: 'perishable', form: 'fresh leaves', needsReview: true },
  'annona-anoda': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'avocado': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'banana': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'durian': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'grapes': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'guava': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'jak-fruits': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'mango': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'mangosteen': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'papaw': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'passion-fruit': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'pineapple': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'rambutan': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'himbutu': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'jambola': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'lansone-gaduguda': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'laulu': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'lovi': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'madan': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'masan': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'mora': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'rose-apple': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'sapida-sapadilla': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'sapota': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'star-fruit': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'ugurassa': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'yellow-sapota': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'bignary-karawala-kabilla': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'ceylon-olive': { perishability: 'perishable', form: 'fresh ripe fruit', needsReview: true },
  'dragon-fruit': { perishability: 'moderate', form: 'fresh fruit that keeps for some weeks', needsReview: true },
  'lemon': { perishability: 'moderate', form: 'fresh fruit that keeps for some weeks', needsReview: true },
  'lime': { perishability: 'moderate', form: 'fresh fruit that keeps for some weeks', needsReview: true },
  'mandarin': { perishability: 'moderate', form: 'fresh fruit that keeps for some weeks', needsReview: true },
  'naran': { perishability: 'moderate', form: 'fresh fruit that keeps for some weeks', needsReview: true },
  'nelli': { perishability: 'moderate', form: 'fresh fruit that keeps for some weeks', needsReview: true },
  'orange': { perishability: 'moderate', form: 'fresh fruit that keeps for some weeks', needsReview: true },
  'pears': { perishability: 'moderate', form: 'fresh fruit that keeps for some weeks', needsReview: true },
  'pomegranate': { perishability: 'moderate', form: 'fresh fruit that keeps for some weeks', needsReview: true },
  'water-melon': { perishability: 'moderate', form: 'fresh fruit that keeps for some weeks', needsReview: true },
  'wood-apple': { perishability: 'moderate', form: 'fresh fruit that keeps for some weeks', needsReview: true },
  'amla': { perishability: 'moderate', form: 'fresh fruit that keeps for some weeks', needsReview: true },
  'beli': { perishability: 'moderate', form: 'fresh fruit that keeps for some weeks', needsReview: true },
  'velvet-tamarind': { perishability: 'storable', form: 'dry pods', needsReview: true },
};

/** Unknown crops fall back to this, and the lookup says the tag was assumed. */
export const DEFAULT_PERISHABILITY = 'moderate';
