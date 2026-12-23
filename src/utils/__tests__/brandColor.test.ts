import { describe, it, expect } from 'vitest';
import {
  BRAND_COLOR_PALETTES,
  normalizeHexColor,
  hexToRgb,
  getContrastTextColor,
  deriveBrandTokens,
} from '../brandColor';

describe('brandColor utilities', () => {
  describe('normalizeHexColor', () => {
    it('accepts and normalizes #RGB, RGB, #RRGGBB, and RRGGBB with whitespace', () => {
      expect(normalizeHexColor('#004ebb')).toBe('#004EBB');
      expect(normalizeHexColor('004ebb')).toBe('#004EBB');
      expect(normalizeHexColor('  #abc  ')).toBe('#AABBCC');
      expect(normalizeHexColor('0f5')).toBe('#00FF55');
    });

    it('rejects empty, malformed, alpha-hex, and named colors', () => {
      expect(normalizeHexColor('')).toBeNull();
      expect(normalizeHexColor('   ')).toBeNull();
      expect(normalizeHexColor('#12')).toBeNull();
      expect(normalizeHexColor('#1234')).toBeNull();
      expect(normalizeHexColor('#12345678')).toBeNull();
      expect(normalizeHexColor('##004EBB')).toBeNull();
      expect(normalizeHexColor('#GGGGGG')).toBeNull();
      expect(normalizeHexColor('blue')).toBeNull();
      expect(normalizeHexColor('rgb(0,0,0)')).toBeNull();
    });
  });

  describe('hexToRgb', () => {
    it('parses valid 3-digit and 6-digit hex colors into RGB', () => {
      expect(hexToRgb('#004EBB')).toEqual({ r: 0, g: 78, b: 187 });
      expect(hexToRgb('#fff')).toEqual({ r: 255, g: 255, b: 255 });
    });

    it('returns null for invalid hex strings', () => {
      expect(hexToRgb('not-hex')).toBeNull();
      expect(hexToRgb('')).toBeNull();
    });
  });

  describe('getContrastTextColor', () => {
    it('returns white for dark primary colors and dark slate for bright colors', () => {
      expect(getContrastTextColor('#004EBB')).toBe('#ffffff');
      expect(getContrastTextColor('#334155')).toBe('#ffffff');
      expect(getContrastTextColor('#000000')).toBe('#ffffff');

      expect(getContrastTextColor('#FACC15')).toBe('#0f172a');
      expect(getContrastTextColor('#D97706')).toBe('#0f172a');
      expect(getContrastTextColor('#FFFFFF')).toBe('#0f172a');
    });
  });

  describe('deriveBrandTokens', () => {
    it('computes all derived CSS variables for dark and light themes', () => {
      const darkTokens = deriveBrandTokens('#059669', 'dark');
      const lightTokens = deriveBrandTokens('#059669', 'light');

      expect(darkTokens['--brand-primary']).toBe('#059669');
      expect(darkTokens['--primary']).toBe('#059669');
      expect(darkTokens['--primary-rgb']).toBe('5, 150, 105');
      expect(darkTokens['--primary-foreground']).toBe('#0f172a');
      expect(darkTokens['--primary-glow']).toBe('rgba(5, 150, 105, 0.25)');

      expect(lightTokens['--primary']).toBe('#059669');
      expect(lightTokens['--primary-rgb']).toBe('5, 150, 105');
      expect(lightTokens['--primary-glow']).toBe('rgba(5, 150, 105, 0.1)');
      expect(darkTokens['--primary-text']).not.toBe(lightTokens['--primary-text']);
      expect(darkTokens['--primary-hover']).not.toBe(lightTokens['--primary-hover']);
    });

    it('falls back safely to #004EBB when given an invalid hex', () => {
      const tokens = deriveBrandTokens('invalid-color', 'dark');
      expect(tokens['--primary']).toBe('#004EBB');
      expect(tokens['--primary-rgb']).toBe('0, 78, 187');
      expect(tokens['--primary-foreground']).toBe('#ffffff');
    });
  });

function linearizeChannel(channel: number): number {
  const s = channel / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) {
    throw new Error(`Invalid hex color in test: ${hex}`);
  }
  return (
    0.2126 * linearizeChannel(rgb.r) +
    0.7152 * linearizeChannel(rgb.g) +
    0.0722 * linearizeChannel(rgb.b)
  );
}

function contrastRatio(hexA: string, hexB: string): number {
  const lA = relativeLuminance(hexA);
  const lB = relativeLuminance(hexB);
  const lighter = Math.max(lA, lB);
  const darker = Math.min(lA, lB);
  return (lighter + 0.05) / (darker + 0.05);
}

function compositeRgbaOverHex(rgbaStr: string, bgHex: string): string {
  const match = rgbaStr.match(
    /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([0-9.]+)\s*\)$/i,
  );
  if (!match) {
    throw new Error(`Unexpected rgba string: ${rgbaStr}`);
  }
  const fgR = Number(match[1]);
  const fgG = Number(match[2]);
  const fgB = Number(match[3]);
  const alpha = Number(match[4]);
  const bg = hexToRgb(bgHex)!;

  const toHex = (value: number) =>
    Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  const r = fgR * alpha + bg.r * (1 - alpha);
  const g = fgG * alpha + bg.g * (1 - alpha);
  const b = fgB * alpha + bg.b * (1 - alpha);
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

  describe('BRAND_COLOR_PALETTES', () => {
    it('exposes at least 6 unique valid palettes including corporate blue #004EBB', () => {
      expect(BRAND_COLOR_PALETTES.length).toBeGreaterThanOrEqual(6);
      const ids = new Set(BRAND_COLOR_PALETTES.map((p) => p.id));
      const colors = new Set(BRAND_COLOR_PALETTES.map((p) => p.primaryColor));
      expect(ids.size).toBe(BRAND_COLOR_PALETTES.length);
      expect(colors.size).toBe(BRAND_COLOR_PALETTES.length);
      expect(colors.has('#004EBB')).toBe(true);
      for (const palette of BRAND_COLOR_PALETTES) {
        expect(normalizeHexColor(palette.primaryColor)).toBe(palette.primaryColor);
      }
    });

    it('ensures every curated palette achieves >= 4.5:1 WCAG AA contrast with --primary-foreground', () => {
      for (const palette of BRAND_COLOR_PALETTES) {
        const fg = getContrastTextColor(palette.primaryColor);
        const ratio = contrastRatio(fg, palette.primaryColor);
        expect(ratio, `Palette ${palette.id} (${palette.primaryColor}) vs ${fg}`).toBeGreaterThanOrEqual(
          4.5,
        );
      }
    });
  });

  describe('WCAG AA 4.5:1 derived token legibility across extreme colors', () => {
    const EXTREME_COLORS = [
      '#FFFFFF',
      '#FFFF00',
      '#FACC15',
      '#00FF00',
      '#FF00FF',
      '#BAE6FD',
      '#059669',
      '#D97706',
      '#4F46E5',
      '#0369A1',
      '#7C3AED',
      '#004EBB',
      '#000000',
    ];

    it('achieves >= 4.5:1 for light-mode --primary-text and --accent on #FFFFFF, #f0f4fa, and 0.08-alpha tints', () => {
      for (const color of EXTREME_COLORS) {
        const tokens = deriveBrandTokens(color, 'light');
        const primaryText = tokens['--primary-text'];
        const accent = tokens['--accent'];
        const primaryTintOnWhite = compositeRgbaOverHex(tokens['--primary-tint'], '#FFFFFF');
        const accentTintOnWhite = compositeRgbaOverHex(tokens['--accent-tint'], '#FFFFFF');

        expect(
          contrastRatio(primaryText, '#FFFFFF'),
          `${color} light --primary-text on #FFFFFF`,
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(primaryText, '#f0f4fa'),
          `${color} light --primary-text on #f0f4fa`,
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(primaryText, primaryTintOnWhite),
          `${color} light --primary-text on --primary-tint`,
        ).toBeGreaterThanOrEqual(4.5);

        expect(
          contrastRatio(accent, '#FFFFFF'),
          `${color} light --accent on #FFFFFF`,
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(accent, '#f0f4fa'),
          `${color} light --accent on #f0f4fa`,
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(accent, accentTintOnWhite),
          `${color} light --accent on --accent-tint`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    });

    it('achieves >= 4.5:1 for dark-mode --primary-text and --accent on #111827', () => {
      for (const color of EXTREME_COLORS) {
        const tokens = deriveBrandTokens(color, 'dark');
        const primaryText = tokens['--primary-text'];
        const accent = tokens['--accent'];

        expect(
          contrastRatio(primaryText, '#111827'),
          `${color} dark --primary-text on #111827`,
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(accent, '#111827'),
          `${color} dark --accent on #111827`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    });
  });
});
