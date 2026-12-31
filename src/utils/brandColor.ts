export interface BrandColorPalette {
  id: string;
  name: string;
  primaryColor: string;
  description: string;
}

export const BRAND_COLOR_PALETTES: ReadonlyArray<BrandColorPalette> = [
  {
    id: 'corporate-blue',
    name: 'Azul Corporativo',
    primaryColor: '#004EBB',
    description: 'Azul institucional clásico de alta confianza',
  },
  {
    id: 'emerald',
    name: 'Verde Esmeralda',
    primaryColor: '#059669',
    description: 'Verde moderno para sostenibilidad y crecimiento',
  },
  {
    id: 'indigo',
    name: 'Índigo Ejecutivo',
    primaryColor: '#4F46E5',
    description: 'Índigo tecnológico y corporativo',
  },
  {
    id: 'burgundy',
    name: 'Borgoña Legal',
    primaryColor: '#BE123C',
    description: 'Carmesí sobrio para firmas y consultoras',
  },
  {
    id: 'amber-gold',
    name: 'Ámbar Dorado',
    primaryColor: '#D97706',
    description: 'Ámbar cálido de liderazgo y distinción',
  },
  {
    id: 'ocean-cyan',
    name: 'Cian Oceánico',
    primaryColor: '#0369A1',
    description: 'Cian dinámico para formación digital',
  },
  {
    id: 'violet',
    name: 'Violeta Innovación',
    primaryColor: '#7C3AED',
    description: 'Violeta creativo para academias y tecnología',
  },
  {
    id: 'slate-graphite',
    name: 'Grafito Ejecutivo',
    primaryColor: '#334155',
    description: 'Pizarra neutro minimalista de alto contraste',
  },
];

const DEFAULT_FALLBACK_HEX = '#004EBB';

export function normalizeHexColor(input: string): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  const raw = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    const expanded = raw
      .split('')
      .map((ch) => ch + ch)
      .join('');
    return `#${expanded.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(raw)) {
    return `#${raw.toUpperCase()}`;
  }
  return null;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return null;
  const raw = normalized.slice(1);
  return {
    r: parseInt(raw.slice(0, 2), 16),
    g: parseInt(raw.slice(2, 4), 16),
    b: parseInt(raw.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (value: number) =>
    Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = hexToRgb(hexA) ?? { r: 0, g: 78, b: 187 };
  const b = hexToRgb(hexB) ?? { r: 255, g: 255, b: 255 };
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(
    a.r + (b.r - a.r) * w,
    a.g + (b.g - a.g) * w,
    a.b + (b.b - a.b) * w,
  );
}

function linearizeChannel(channel: number): number {
  const s = channel / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function getRelativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const r = linearizeChannel(rgb.r);
  const g = linearizeChannel(rgb.g);
  const b = linearizeChannel(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const DARK_TEXT_LUMINANCE = getRelativeLuminance('#0F172A');

export function getContrastTextColor(hex: string): '#ffffff' | '#0f172a' {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return '#ffffff';
  const lum = getRelativeLuminance(normalized);
  const contrastWhite = 1.05 / (lum + 0.05);
  const contrastDark = (lum + 0.05) / (DARK_TEXT_LUMINANCE + 0.05);
  return contrastWhite >= contrastDark ? '#ffffff' : '#0f172a';
}

function ensureReadableOnDark(hex: string): string {
  if (getRelativeLuminance(hex) >= 0.3) return hex;
  let low = 0;
  let high = 1;
  let candidate = hex;
  for (let i = 0; i < 16; i += 1) {
    const mid = (low + high) / 2;
    const mixed = mixHex(hex, '#FFFFFF', mid);
    if (getRelativeLuminance(mixed) >= 0.3) {
      candidate = mixed;
      high = mid;
    } else {
      low = mid;
    }
  }
  return candidate;
}

function ensureReadableOnLight(hex: string): string {
  if (getRelativeLuminance(hex) <= 0.13) return hex;
  let low = 0;
  let high = 1;
  let candidate = hex;
  for (let i = 0; i < 16; i += 1) {
    const mid = (low + high) / 2;
    const mixed = mixHex(hex, '#0F172A', mid);
    if (getRelativeLuminance(mixed) <= 0.13) {
      candidate = mixed;
      high = mid;
    } else {
      low = mid;
    }
  }
  return candidate;
}

export function deriveBrandTokens(
  hex: string,
  theme: 'dark' | 'light',
): Record<string, string> {
  const normalized = normalizeHexColor(hex) ?? DEFAULT_FALLBACK_HEX;
  const rgb = hexToRgb(normalized) ?? { r: 0, g: 78, b: 187 };
  const { r, g, b } = rgb;

  const baseTokens: Record<string, string> = {
    '--brand-primary': normalized,
    '--primary': normalized,
    '--primary-rgb': `${r}, ${g}, ${b}`,
    '--primary-foreground': getContrastTextColor(normalized),
  };

  if (theme === 'dark') {
    const hover =
      getRelativeLuminance(normalized) > 0.55
        ? mixHex(normalized, '#0F172A', 0.16)
        : mixHex(normalized, '#FFFFFF', 0.18);
    const readable = ensureReadableOnDark(normalized);
    const rRgb = hexToRgb(readable) ?? rgb;
    const accent = mixHex(readable, '#FFFFFF', 0.22);
    const aRgb = hexToRgb(accent) ?? rRgb;

    return {
      ...baseTokens,
      '--primary-hover': hover,
      '--primary-glow': `rgba(${r}, ${g}, ${b}, 0.25)`,
      '--primary-light': readable,
      '--primary-text': readable,
      '--primary-tint': `rgba(${rRgb.r}, ${rRgb.g}, ${rRgb.b}, 0.12)`,
      '--primary-border': `rgba(${rRgb.r}, ${rRgb.g}, ${rRgb.b}, 0.35)`,
      '--accent': accent,
      '--accent-hover': mixHex(accent, '#FFFFFF', 0.2),
      '--accent-tint': `rgba(${aRgb.r}, ${aRgb.g}, ${aRgb.b}, 0.12)`,
      '--accent-border': `rgba(${aRgb.r}, ${aRgb.g}, ${aRgb.b}, 0.35)`,
      '--text-highlight': mixHex(readable, '#FFFFFF', 0.25),
      '--border-hover': `rgba(${aRgb.r}, ${aRgb.g}, ${aRgb.b}, 0.35)`,
      '--shadow-hover': `0 12px 30px rgba(0, 0, 0, 0.6), 0 0 20px rgba(${r}, ${g}, ${b}, 0.14)`,
    };
  }

  const hover = mixHex(normalized, '#000000', 0.18);
  const readable = ensureReadableOnLight(normalized);
  const rRgb = hexToRgb(readable) ?? rgb;
  const accent = ensureReadableOnLight(mixHex(normalized, '#FFFFFF', 0.14));
  const aRgb = hexToRgb(accent) ?? rRgb;

  return {
    ...baseTokens,
    '--primary-hover': hover,
    '--primary-glow': `rgba(${r}, ${g}, ${b}, 0.1)`,
    '--primary-light': readable,
    '--primary-text': readable,
    '--primary-tint': `rgba(${rRgb.r}, ${rRgb.g}, ${rRgb.b}, 0.08)`,
    '--primary-border': `rgba(${rRgb.r}, ${rRgb.g}, ${rRgb.b}, 0.25)`,
    '--accent': accent,
    '--accent-hover': mixHex(accent, '#0F172A', 0.18),
    '--accent-tint': `rgba(${aRgb.r}, ${aRgb.g}, ${aRgb.b}, 0.08)`,
    '--accent-border': `rgba(${aRgb.r}, ${aRgb.g}, ${aRgb.b}, 0.25)`,
    '--text-highlight': readable,
    '--border-hover': `rgba(${r}, ${g}, ${b}, 0.35)`,
    '--shadow-hover': `0 12px 30px rgba(${r}, ${g}, ${b}, 0.1), 0 0 20px rgba(${r}, ${g}, ${b}, 0.15)`,
  };
}
