// Authoritative catalog and SaaS tier entitlements for 3D Animated Café Storefronts & Decorations.

const SCENE_THEMES = Object.freeze([
  'PARISIAN_AWNING',
  'NIGHT_STALL',
  'COZY_COFFEE_BAR',
  'COURTYARD_TEA_HOUSE',
]);

const SKY_MOODS = Object.freeze(['SUNLIT_MORNING', 'GOLDEN_HOUR', 'NIGHT_MARKET']);

const DECORATION_TYPES = Object.freeze([
  'HANGING_LANTERN',
  'FAIRY_LIGHTS',
  'HANGING_FLOWER_BASKET',
  'POTTED_PLANT',
  'CHALKBOARD_MENU',
  'BISTRO_TABLE',
  'STREET_LAMP',
  'NEON_OPEN_SIGN',
  'STEAMING_CUP_STICKER',
  'STAR_GARLAND',
  'CHEF_HAT_STICKER',
  'HEART_STICKER',
]);

const PRO_ONLY_DECORATIONS = new Set([
  'NEON_OPEN_SIGN',
  'STEAMING_CUP_STICKER',
  'STAR_GARLAND',
  'CHEF_HAT_STICKER',
  'HEART_STICKER',
]);

const DEFAULT_SCENE_CONFIG = Object.freeze({
  enabled: false,
  theme: 'PARISIAN_AWNING',
  skyMood: 'GOLDEN_HOUR',
  signSubtitle: '',
  decorations: [],
});

module.exports = {
  SCENE_THEMES,
  SKY_MOODS,
  DECORATION_TYPES,
  PRO_ONLY_DECORATIONS,
  DEFAULT_SCENE_CONFIG,
};
