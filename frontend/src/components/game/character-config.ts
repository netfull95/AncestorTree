/**
 * @project AncestorTree
 * @file src/components/game/character-config.ts
 * @description Shared character customisation types + presets for the 3D temple game.
 *              Contract between the scene (temple-scene) and the procedural chibi character model.
 *              v2: Vietnamese wardrobe (top / bottom / hair / hair colour / headwear / accessories).
 *              The new fields are optional on the wire and in storage: normalizeCharacterConfig()
 *              derives them from the legacy {gender, age, outfit, topColor, bottomColor} shape.
 * @version 2.1.0
 * @updated 2026-12-09
 */

export type CharacterGender = 'male' | 'female';
export type CharacterAge = 'child' | 'youth' | 'adult' | 'elder';
/** Legacy outfit flag, kept for compatibility: derived from `top` ('ao-dai' ⇔ 'aodai'). */
export type CharacterOutfit = 'casual' | 'aodai';

export type CharacterTop = 'ao-phong' | 'ao-so-mi' | 'ao-ba-ba' | 'ao-dai' | 'ao-tu-than' | 'ao-khoac';
export type CharacterBottom = 'quan-au' | 'quan-jean' | 'quan-lua' | 'chan-vay' | 'vay-xep-ly';
export type CharacterHair =
  | 'ngan'
  | 'hui-cua'
  | 're-ngoi'
  | 'hoi-dinh'
  | 'dai-thang'
  | 'duoi-ngua'
  | 'tet'
  | 'buoi'
  | 'ngang-vai'
  | 'hai-bim';
export type CharacterHairColor = 'den' | 'nau-den' | 'nau' | 'bac' | 'trang';
export type CharacterHeadwear = 'none' | 'non-la' | 'khan-dong' | 'khan-van' | 'mu-luoi-trai';
export type CharacterAccessory = 'kinh' | 'gay' | 'tui';

/** Emote / pose the character is performing (shared by local player, NPCs and remote players). */
/**
 * 'vai' = vái 3 lần (standing, hands clasped, three bows); 'quy-lay' = quỳ lạy 3 lần
 * (kneel, three prostrations, stand up). Both are ritual actions used inside the worship hall.
 */
export type PlayerAction = 'none' | 'jump' | 'wave' | 'greet' | 'sit' | 'vai' | 'quy-lay' | 'incense' | 'swim' | 'pull' | 'push' | 'swing' | 'fish' | 'basket-fish' | 'catch-duck' | 'release';

export const PLAYER_NAME_MAX = 24;

export interface CharacterConfig {
  /** Display name shown above the head (prefilled from the account, editable). */
  name?: string;
  gender: CharacterGender;
  age: CharacterAge;
  /** Legacy flag (older clients read it): 'aodai' when top === 'ao-dai'. */
  outfit: CharacterOutfit;
  /** Hex colour of the top garment (áo dài included) */
  topColor: string;
  /** Hex colour of the trousers / skirt */
  bottomColor: string;
  top?: CharacterTop;
  bottom?: CharacterBottom;
  hair?: CharacterHair;
  hairColor?: CharacterHairColor;
  headwear?: CharacterHeadwear;
  /** Unique, in ACCESSORY_IDS order */
  accessories?: CharacterAccessory[];
}

/** A config with every wardrobe field filled in (output of normalizeCharacterConfig). */
export type NormalizedCharacterConfig = CharacterConfig &
  Required<Pick<CharacterConfig, 'top' | 'bottom' | 'hair' | 'hairColor' | 'headwear' | 'accessories'>>;

// ─── Option lists (order = UI order) ──────────────────────────────────────────

export interface WardrobeOption<T extends string> {
  id: T;
  label: string;
  /** Restricted to one gender (otherwise available to both) */
  gender?: CharacterGender;
  /** Restricted to these ages (otherwise every age) */
  ages?: readonly CharacterAge[];
  /** Only together with one of these tops (e.g. khăn đóng ⇒ áo dài) */
  withTops?: readonly CharacterTop[];
  /** Never together with these tops (e.g. quần jean ✗ áo dài) */
  notWithTops?: readonly CharacterTop[];
}

/** Who is wearing it — the context option rules are checked against. */
export interface WardrobeContext {
  gender: CharacterGender;
  age: CharacterAge;
  /** Current top (rules on bottoms / headwear depend on it) */
  top?: CharacterTop;
}

const NOT_CHILD: readonly CharacterAge[] = ['youth', 'adult', 'elder'];
const NOT_ELDER: readonly CharacterAge[] = ['child', 'youth', 'adult'];
const YOUNG: readonly CharacterAge[] = ['child', 'youth'];
const MATURE: readonly CharacterAge[] = ['adult', 'elder'];
const FESTIVE_TOPS: readonly CharacterTop[] = ['ao-dai', 'ao-tu-than'];

export const TOP_OPTIONS: WardrobeOption<CharacterTop>[] = [
  { id: 'ao-phong', label: 'Áo phông' },
  { id: 'ao-so-mi', label: 'Áo sơ mi' },
  { id: 'ao-ba-ba', label: 'Áo bà ba' },
  { id: 'ao-dai', label: 'Áo dài' },
  { id: 'ao-tu-than', label: 'Áo tứ thân', gender: 'female' },
  { id: 'ao-khoac', label: 'Áo khoác' },
];

export const BOTTOM_OPTIONS: WardrobeOption<CharacterBottom>[] = [
  { id: 'quan-au', label: 'Quần âu', notWithTops: ['ao-tu-than'] },
  { id: 'quan-jean', label: 'Quần jean', ages: NOT_ELDER, notWithTops: FESTIVE_TOPS },
  { id: 'quan-lua', label: 'Quần lụa' },
  { id: 'chan-vay', label: 'Chân váy', gender: 'female', ages: NOT_ELDER, notWithTops: ['ao-dai'] },
  { id: 'vay-xep-ly', label: 'Váy xếp ly', gender: 'female', ages: NOT_ELDER, notWithTops: ['ao-dai', 'ao-tu-than', 'ao-ba-ba'] },
];

/** Hair styles by gender / age (e.g. no balding children, pigtails only for the young). */
export const HAIR_OPTIONS: WardrobeOption<CharacterHair>[] = [
  { id: 'ngan', label: 'Tóc ngắn' },
  { id: 'hui-cua', label: 'Húi cua', gender: 'male' },
  { id: 're-ngoi', label: 'Rẽ ngôi', gender: 'male', ages: NOT_CHILD },
  { id: 'hoi-dinh', label: 'Hói đỉnh', gender: 'male', ages: MATURE },
  { id: 'dai-thang', label: 'Dài thẳng', gender: 'female', ages: NOT_ELDER },
  { id: 'duoi-ngua', label: 'Đuôi ngựa', gender: 'female', ages: NOT_ELDER },
  { id: 'tet', label: 'Tết bím', gender: 'female', ages: NOT_ELDER },
  { id: 'buoi', label: 'Búi tóc', gender: 'female', ages: NOT_CHILD },
  { id: 'ngang-vai', label: 'Ngang vai', gender: 'female' },
  { id: 'hai-bim', label: 'Hai bím', gender: 'female', ages: YOUNG },
];

export const HEADWEAR_OPTIONS: WardrobeOption<CharacterHeadwear>[] = [
  { id: 'none', label: 'Không đội' },
  { id: 'non-la', label: 'Nón lá' },
  { id: 'khan-dong', label: 'Khăn đóng', gender: 'male', withTops: ['ao-dai'] },
  { id: 'khan-van', label: 'Khăn vấn', gender: 'female', ages: NOT_CHILD, withTops: ['ao-tu-than', 'ao-dai', 'ao-ba-ba'] },
  { id: 'mu-luoi-trai', label: 'Mũ lưỡi trai', ages: NOT_ELDER, notWithTops: FESTIVE_TOPS },
];

export const ACCESSORY_OPTIONS: WardrobeOption<CharacterAccessory>[] = [
  { id: 'kinh', label: 'Kính' },
  { id: 'gay', label: 'Gậy', ages: ['elder'] },
  { id: 'tui', label: 'Túi', ages: NOT_CHILD },
];

export const TOP_IDS = TOP_OPTIONS.map((o) => o.id);
export const BOTTOM_IDS = BOTTOM_OPTIONS.map((o) => o.id);
export const HAIR_IDS = HAIR_OPTIONS.map((o) => o.id);
export const HEADWEAR_IDS = HEADWEAR_OPTIONS.map((o) => o.id);
export const ACCESSORY_IDS = ACCESSORY_OPTIONS.map((o) => o.id);
export const GENDER_IDS: readonly CharacterGender[] = ['male', 'female'];
export const AGE_IDS: readonly CharacterAge[] = ['child', 'youth', 'adult', 'elder'];

/** true if `option` suits the wearer (gender, age) and goes with the current top. */
export function isOptionAllowed<T extends string>(option: WardrobeOption<T>, ctx: WardrobeContext): boolean {
  if (option.gender && option.gender !== ctx.gender) return false;
  if (option.ages && !option.ages.includes(ctx.age)) return false;
  if (ctx.top && option.withTops && !option.withTops.includes(ctx.top)) return false;
  if (ctx.top && option.notWithTops?.includes(ctx.top)) return false;
  return true;
}

/** Options allowed in `ctx`, in UI order. */
export function allowedOptions<T extends string>(options: WardrobeOption<T>[], ctx: WardrobeContext): WardrobeOption<T>[] {
  return options.filter((o) => isOptionAllowed(o, ctx));
}

// ─── Colours ──────────────────────────────────────────────────────────────────

export interface ColorSwatch {
  id: string;
  label: string;
  color: string;
}

export const TOP_COLORS: ColorSwatch[] = [
  { id: 'trang', label: 'Trắng', color: '#f4f1ea' },
  { id: 'kem', label: 'Kem', color: '#efdfbf' },
  { id: 'hong-phan', label: 'Hồng phấn', color: '#f2b5c0' },
  { id: 'do', label: 'Đỏ', color: '#c8283c' },
  { id: 'vang', label: 'Vàng', color: '#ecbe3c' },
  { id: 'nau', label: 'Nâu', color: '#8a5a3c' },
  { id: 'xanh-la-nhat', label: 'Xanh lá nhạt', color: '#a6d4a0' },
  { id: 'xanh-la', label: 'Xanh lá', color: '#46965a' },
  { id: 'xanh-ngoc', label: 'Xanh ngọc', color: '#6cc0bc' },
  { id: 'xanh-troi', label: 'Xanh da trời', color: '#8fb8e6' },
  { id: 'xanh-duong', label: 'Xanh dương', color: '#3c6ebe' },
  { id: 'xanh-than', label: 'Xanh than', color: '#28326e' },
  { id: 'tim-nhat', label: 'Tím nhạt', color: '#c6aee0' },
  { id: 'tim', label: 'Tím', color: '#8250aa' },
  { id: 'den', label: 'Đen', color: '#2c2c34' },
];

export const BOTTOM_COLORS: ColorSwatch[] = [
  { id: 'trang', label: 'Trắng', color: '#eeeef0' },
  { id: 'kem', label: 'Kem', color: '#e6d8b8' },
  { id: 'be', label: 'Be', color: '#c4b088' },
  { id: 'nau', label: 'Nâu', color: '#6e4a34' },
  { id: 'jean', label: 'Xanh jean', color: '#465a82' },
  { id: 'xanh-than', label: 'Xanh than', color: '#2c3448' },
  { id: 'xam', label: 'Xám', color: '#7a7a84' },
  { id: 'den', label: 'Đen', color: '#2a2a34' },
  { id: 'do', label: 'Đỏ', color: '#b0323e' },
  { id: 'hong', label: 'Hồng', color: '#e8a4b4' },
  { id: 'xanh-la', label: 'Xanh lá', color: '#4f7f5a' },
  { id: 'tim', label: 'Tím', color: '#6a4c8c' },
];

export interface HairColorSwatch {
  id: CharacterHairColor;
  label: string;
  color: string;
  /** Restricted to these ages (grey / white hair only for older people) */
  ages?: readonly CharacterAge[];
}

export const HAIR_COLORS: HairColorSwatch[] = [
  { id: 'den', label: 'Đen', color: '#2b2422' },
  { id: 'nau-den', label: 'Nâu đen', color: '#45322a' },
  { id: 'nau', label: 'Nâu', color: '#6b4630' },
  { id: 'bac', label: 'Bạc', color: '#a8a8b0', ages: MATURE },
  { id: 'trang', label: 'Trắng', color: '#ebe9e4', ages: ['elder'] },
];

/** Hair colours that suit an age. */
export function hairColorsFor(age: CharacterAge): HairColorSwatch[] {
  return HAIR_COLORS.filter((c) => !c.ages || c.ages.includes(age));
}
export const HAIR_COLOR_IDS = HAIR_COLORS.map((c) => c.id);

export function hairColorHex(id: CharacterHairColor): string {
  return (HAIR_COLORS.find((c) => c.id === id) ?? HAIR_COLORS[0]).color;
}

/** Legacy paired presets (top + bottom), still used as quick combos. */
export interface ClothingPalette {
  id: string;
  label: string;
  top: string;
  bottom: string;
}

export const CLOTHING_PALETTES: ClothingPalette[] = [
  { id: 'blue', label: 'Xanh dương', top: '#3c6ebe', bottom: '#2c3448' },
  { id: 'white', label: 'Trắng', top: '#ecece8', bottom: '#40404a' },
  { id: 'red', label: 'Đỏ', top: '#c83434', bottom: '#34343e' },
  { id: 'yellow', label: 'Vàng', top: '#ecbe3c', bottom: '#465a82' },
  { id: 'green', label: 'Xanh lá', top: '#46965a', bottom: '#c4b088' },
  { id: 'purple', label: 'Tím', top: '#8250aa', bottom: '#2a2a34' },
];

/** Default áo dài colours (navy for men, red for women); the player can recolour it. */
export const AO_DAI_COLORS: Record<CharacterGender, string> = {
  male: '#28326e',
  female: '#c8283c',
};
/** Trousers worn under the áo dài by default */
export const AO_DAI_TROUSERS = '#eeeef0';

export const AGE_LABELS: Record<CharacterAge, string> = {
  child: 'Trẻ em',
  youth: 'Thanh niên',
  adult: 'Trung niên',
  elder: 'Cao tuổi',
};

/**
 * Body proportions per age (metres at scale 1). `height` = top of the head;
 * `headRatio` = head height / total height (chibi: about 1/4–1/3); `stoop` = forward lean (rad).
 */
export const AGE_PROPORTIONS: Record<CharacterAge, { height: number; headRatio: number; stoop: number }> = {
  child: { height: 1.1, headRatio: 0.4, stoop: 0 },
  youth: { height: 1.6, headRatio: 0.34, stoop: 0 },
  adult: { height: 1.65, headRatio: 0.33, stoop: 0 },
  elder: { height: 1.55, headRatio: 0.34, stoop: 0.14 },
};

// ─── Defaults ─────────────────────────────────────────────────────────────────

interface LookDefaults {
  top: CharacterTop;
  bottom: CharacterBottom;
  hair: CharacterHair;
  topColor: string;
  bottomColor: string;
}

const LOOK_DEFAULTS: Record<CharacterGender, Record<CharacterAge, LookDefaults>> = {
  male: {
    child: { top: 'ao-phong', bottom: 'quan-jean', hair: 'ngan', topColor: '#ecbe3c', bottomColor: '#465a82' },
    youth: { top: 'ao-phong', bottom: 'quan-jean', hair: 'ngan', topColor: '#3c6ebe', bottomColor: '#2c3448' },
    adult: { top: 'ao-so-mi', bottom: 'quan-au', hair: 're-ngoi', topColor: '#f4f1ea', bottomColor: '#2c3448' },
    elder: { top: 'ao-ba-ba', bottom: 'quan-au', hair: 'hoi-dinh', topColor: '#efdfbf', bottomColor: '#6e4a34' },
  },
  female: {
    child: { top: 'ao-phong', bottom: 'vay-xep-ly', hair: 'hai-bim', topColor: '#f2b5c0', bottomColor: '#2c3448' },
    youth: { top: 'ao-so-mi', bottom: 'chan-vay', hair: 'dai-thang', topColor: '#f4f1ea', bottomColor: '#2c3448' },
    adult: { top: 'ao-ba-ba', bottom: 'quan-lua', hair: 'buoi', topColor: '#8fb8e6', bottomColor: '#2a2a34' },
    elder: { top: 'ao-ba-ba', bottom: 'quan-lua', hair: 'buoi', topColor: '#c6aee0', bottomColor: '#2a2a34' },
  },
};

export function defaultTop(gender: CharacterGender, age: CharacterAge): CharacterTop {
  return LOOK_DEFAULTS[gender][age].top;
}

export function defaultBottom(gender: CharacterGender, age: CharacterAge, top?: CharacterTop): CharacterBottom {
  if (top === 'ao-dai' || top === 'ao-tu-than') return gender === 'male' ? 'quan-au' : 'quan-lua';
  return LOOK_DEFAULTS[gender][age].bottom;
}

export function defaultHair(gender: CharacterGender, age: CharacterAge): CharacterHair {
  return LOOK_DEFAULTS[gender][age].hair;
}

export function defaultHairColor(age: CharacterAge): CharacterHairColor {
  return age === 'elder' ? 'bac' : 'den';
}

export function defaultHeadwear(gender: CharacterGender, age: CharacterAge, top: CharacterTop): CharacterHeadwear {
  if (top === 'ao-dai' && gender === 'male' && (age === 'adult' || age === 'elder')) return 'khan-dong';
  if (top === 'ao-tu-than') return 'khan-van';
  return 'none';
}

export function defaultAccessories(age: CharacterAge): CharacterAccessory[] {
  return age === 'elder' ? ['gay'] : [];
}

/** Default colours for a freshly chosen top (áo dài: navy / red with white trousers). */
export function defaultColorsFor(
  gender: CharacterGender,
  age: CharacterAge,
  top: CharacterTop,
): { topColor: string; bottomColor: string } {
  if (top === 'ao-dai') return { topColor: AO_DAI_COLORS[gender], bottomColor: AO_DAI_TROUSERS };
  if (top === 'ao-tu-than') return { topColor: '#8a5a3c', bottomColor: '#2a2a34' };
  const d = LOOK_DEFAULTS[gender][age];
  return { topColor: d.topColor, bottomColor: d.bottomColor };
}

/** Complete default look for a gender / age. */
export function defaultCharacterFor(gender: CharacterGender, age: CharacterAge): NormalizedCharacterConfig {
  const d = LOOK_DEFAULTS[gender][age];
  return {
    gender,
    age,
    outfit: 'casual',
    topColor: d.topColor,
    bottomColor: d.bottomColor,
    top: d.top,
    bottom: d.bottom,
    hair: d.hair,
    hairColor: defaultHairColor(age),
    headwear: 'none',
    accessories: defaultAccessories(age),
  };
}

export const DEFAULT_CHARACTER: NormalizedCharacterConfig = defaultCharacterFor('male', 'youth');

// ─── Normalisation (storage + network) ────────────────────────────────────────

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

function isOneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value);
}

function allowedFor<T extends string>(options: WardrobeOption<T>[], value: unknown, ctx: WardrobeContext): value is T {
  const o = options.find((x) => x.id === value);
  return !!o && isOptionAllowed(o, ctx);
}

/** `value` if allowed in ctx, else the preferred default if allowed, else the first allowed option. */
function pickAllowed<T extends string>(options: WardrobeOption<T>[], value: unknown, preferred: T, ctx: WardrobeContext): T {
  if (allowedFor(options, value, ctx)) return value;
  if (allowedFor(options, preferred, ctx)) return preferred;
  return allowedOptions(options, ctx)[0]?.id ?? preferred;
}

/**
 * Validates any input (stored JSON, network payload, legacy config) against allowlists and
 * fills missing / invalid fields with defaults derived from gender / age / legacy `outfit`.
 * Old configs ({gender, age, outfit, topColor, bottomColor}) keep their look: a legacy áo dài
 * keeps the traditional navy / red colour with white trousers (+ khăn đóng for older men).
 * `name` is NOT handled here (callers sanitise it with their own rules).
 */
export function normalizeCharacterConfig(input: unknown): NormalizedCharacterConfig {
  const o: Record<string, unknown> = typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : {};
  const gender = isOneOf(GENDER_IDS, o.gender) ? o.gender : DEFAULT_CHARACTER.gender;
  const age = isOneOf(AGE_IDS, o.age) ? o.age : DEFAULT_CHARACTER.age;
  const legacyAoDai = o.outfit === 'aodai';
  const base: WardrobeContext = { gender, age };
  const hasTop = allowedFor(TOP_OPTIONS, o.top, base);
  const top: CharacterTop = pickAllowed(TOP_OPTIONS, hasTop ? o.top : legacyAoDai ? 'ao-dai' : undefined, defaultTop(gender, age), base);
  const ctx: WardrobeContext = { gender, age, top };
  const bottom = pickAllowed(BOTTOM_OPTIONS, o.bottom, defaultBottom(gender, age, top), ctx);

  const colours = defaultColorsFor(gender, age, top);
  // Legacy áo dài ignored topColor (fixed colours) → keep that look.
  const legacyColours = !hasTop && legacyAoDai;
  const topColor = !legacyColours && typeof o.topColor === 'string' && HEX_COLOR.test(o.topColor) ? o.topColor : colours.topColor;
  const bottomColor =
    !legacyColours && typeof o.bottomColor === 'string' && HEX_COLOR.test(o.bottomColor) ? o.bottomColor : colours.bottomColor;

  const hair = pickAllowed(HAIR_OPTIONS, o.hair, defaultHair(gender, age), ctx);
  const ageColours = hairColorsFor(age).map((c) => c.id);
  const hairColor = isOneOf(ageColours, o.hairColor) ? o.hairColor : defaultHairColor(age);
  const headwear = pickAllowed(HEADWEAR_OPTIONS, o.headwear, defaultHeadwear(gender, age, top), ctx);
  const accessories = (
    Array.isArray(o.accessories)
      ? ACCESSORY_IDS.filter((id) => (o.accessories as unknown[]).includes(id))
      : defaultAccessories(age)
  ).filter((id) => allowedFor(ACCESSORY_OPTIONS, id, ctx));

  return {
    gender,
    age,
    outfit: top === 'ao-dai' ? 'aodai' : 'casual',
    topColor,
    bottomColor,
    top,
    bottom,
    hair,
    hairColor,
    headwear,
    accessories,
  };
}

/** Stable string of the visible look (used to rebuild the 3D model only when it changes). */
export function characterLookKey(c: NormalizedCharacterConfig): string {
  return [c.gender, c.age, c.top, c.bottom, c.topColor, c.bottomColor, c.hair, c.hairColor, c.headwear, c.accessories.join('+')].join('|');
}

/** Inverse of characterLookKey (re-validated). */
export function characterLookFromKey(key: string): NormalizedCharacterConfig {
  const [gender, age, top, bottom, topColor, bottomColor, hair, hairColor, headwear, acc] = key.split('|');
  return normalizeCharacterConfig({
    gender,
    age,
    top,
    bottom,
    topColor,
    bottomColor,
    hair,
    hairColor,
    headwear,
    accessories: acc ? acc.split('+') : [],
  });
}

/**
 * Applies a gender / age change: every wardrobe field the player had left at the old default
 * follows the new default; explicit choices are kept (unless not allowed for the new gender).
 */
export function changeCharacterBase(
  current: CharacterConfig,
  next: { gender?: CharacterGender; age?: CharacterAge },
): NormalizedCharacterConfig {
  const c = normalizeCharacterConfig(current);
  const gender = next.gender ?? c.gender;
  const age = next.age ?? c.age;
  const oldColours = defaultColorsFor(c.gender, c.age, c.top);
  const top = c.top === defaultTop(c.gender, c.age) ? defaultTop(gender, age) : c.top;
  const out = normalizeCharacterConfig({
    gender,
    age,
    top,
    bottom: c.bottom === defaultBottom(c.gender, c.age, c.top) ? defaultBottom(gender, age, top) : c.bottom,
    hair: c.hair === defaultHair(c.gender, c.age) ? defaultHair(gender, age) : c.hair,
    hairColor: c.hairColor === defaultHairColor(c.age) ? defaultHairColor(age) : c.hairColor,
    headwear: c.headwear === defaultHeadwear(c.gender, c.age, c.top) ? defaultHeadwear(gender, age, top) : c.headwear,
    accessories:
      c.accessories.join('+') === defaultAccessories(c.age).join('+') ? defaultAccessories(age) : c.accessories,
    topColor: c.topColor === oldColours.topColor ? undefined : c.topColor,
    bottomColor: c.bottomColor === oldColours.bottomColor ? undefined : c.bottomColor,
  });
  return current.name === undefined ? out : { ...out, name: current.name };
}

/** Props accepted by the character model component. */
export interface CharacterModelProps {
  config: CharacterConfig;
  /** true while the character walks — drives the walk cycle */
  moving: boolean;
  /** walk speed multiplier for the animation (1 = normal) */
  speed?: number;
  /** Current emote / pose; 'none' (default) = idle or walking */
  action?: PlayerAction;
}
