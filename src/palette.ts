export const MAX_YEAR_SLOTS = 10;

export type YearColorId =
  | "wisteria"
  | "amber"
  | "sage"
  | "mist-blue"
  | "dusty-rose"
  | "terracotta"
  | "ochre"
  | "olive"
  | "pine"
  | "teal"
  | "indigo"
  | "plum"
  | "linen"
  | "cocoa"
  | "slate";

export interface PaletteColorDef {
  readonly id: YearColorId;
  readonly light: string;
  readonly dark: string;
}

export const YEAR_COLOR_PALETTE: readonly PaletteColorDef[] = [
  { id: "wisteria", light: "#7d72a8", dark: "#9d92c4" },
  { id: "amber", light: "#ba8457", dark: "#cfa078" },
  { id: "sage", light: "#5f9480", dark: "#7db29e" },
  { id: "mist-blue", light: "#5d82a8", dark: "#7da1c4" },
  { id: "dusty-rose", light: "#b56d7d", dark: "#cc8a98" },
  { id: "terracotta", light: "#b86154", dark: "#d48073" },
  { id: "ochre", light: "#a88f48", dark: "#c7ae68" },
  { id: "olive", light: "#7b8f4d", dark: "#9cb06d" },
  { id: "pine", light: "#4d8556", dark: "#6ea877" },
  { id: "teal", light: "#458894", dark: "#66aab6" },
  { id: "indigo", light: "#506499", dark: "#7589bf" },
  { id: "plum", light: "#996094", dark: "#ba82b5" },
  { id: "linen", light: "#918d69", dark: "#b1ae8b" },
  { id: "cocoa", light: "#856a5c", dark: "#a88d7f" },
  { id: "slate", light: "#69737d", dark: "#8c97a1" },
];

const VALID_COLOR_IDS = new Set<string>(YEAR_COLOR_PALETTE.map((c) => c.id));

function clampSlotCount(count: number): number {
  const safe = Number.isFinite(count) ? Math.floor(count) : 5;
  return Math.min(Math.max(1, safe), MAX_YEAR_SLOTS);
}

export function isYearColorId(value: unknown): value is YearColorId {
  return typeof value === "string" && VALID_COLOR_IDS.has(value);
}

export function getDefaultYearColors(count: number): YearColorId[] {
  const clamped = clampSlotCount(count);
  return YEAR_COLOR_PALETTE.slice(0, clamped).map((c) => c.id);
}

export function resolveYearColors(raw: unknown, count: number): YearColorId[] {
  const clamped = clampSlotCount(count);
  const result: Array<YearColorId | null> = new Array<YearColorId | null>(clamped).fill(null);
  const used = new Set<YearColorId>();

  if (Array.isArray(raw)) {
    const limit = Math.min(raw.length, clamped);
    for (let i = 0; i < limit; i++) {
      const candidate: unknown = raw[i];
      if (isYearColorId(candidate) && !used.has(candidate)) {
        result[i] = candidate;
        used.add(candidate);
      }
    }
  }

  for (let i = 0; i < clamped; i++) {
    if (result[i] !== null) continue;
    for (const def of YEAR_COLOR_PALETTE) {
      if (!used.has(def.id)) {
        result[i] = def.id;
        used.add(def.id);
        break;
      }
    }
  }

  return result as YearColorId[];
}

export function isDefaultYearColors(colors: readonly YearColorId[], count: number): boolean {
  const defaults = getDefaultYearColors(count);
  const resolved = resolveYearColors(colors, defaults.length);
  return resolved.every((id, idx) => id === defaults[idx]);
}

export function applyYearColorCssVars(el: HTMLElement, rawColors: unknown, count: number): void {
  const resolved = resolveYearColors(rawColors, count);
  const props: Record<string, string> = {};
  for (let i = 0; i < resolved.length; i++) {
    props[`--fyc-year-${i}`] = `var(--fyc-p-${resolved[i]})`;
  }
  el.setCssProps(props);
}
