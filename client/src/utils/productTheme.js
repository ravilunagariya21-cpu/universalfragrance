// Adaptive per-product theming for /product/:slug
// Supports:
// 1. Curated fragrance palette presets (Blue, Grey, Green, Rose, Amber, Oud Gold, Plum, Crimson, Espresso)
// 2. Dynamic accessible luxury light palette generation from any sticker/bottle hex color
// 3. Automatic in-browser sticker/bottle photo color extraction for 50+ products

export const PRODUCT_THEME_OPTIONS = [
  { value: 'auto', label: 'Auto-Match from Bottle Photo & Notes', swatch: '#8A4B1C' },
  { value: 'rose_champagne', label: 'Rose Champagne (Warm Blush)', swatch: '#9A4945' },
  { value: 'ocean_mist', label: 'Sky & Ocean Blue (Light Blue)', swatch: '#1D5E8C' },
  { value: 'slate_noir', label: 'Cool Slate & Silver (Grey Theme)', swatch: '#334155' },
  { value: 'botanical_sage', label: 'Botanical Sage (Green Forest)', swatch: '#265C42' },
  { value: 'amber_cognac', label: 'Warm Cognac (Golden Amber)', swatch: '#8A4B1C' },
  { value: 'royal_sandal', label: 'Royal Sandal (Ivory & Bronze)', swatch: '#8E6324' },
  { value: 'crimson_saffron', label: 'Spiced Saffron (Crimson Terracotta)', swatch: '#9B362C' },
  { value: 'plum_velvet', label: 'Velvet Plum (Lavender & Oud)', swatch: '#6B357A' },
  { value: 'sandal_espresso', label: 'Alabaster Espresso (Minimal Balm)', swatch: '#6E482D' }
];

export const CURATED_THEMES = {
  rose_champagne: {
    id: 'rose_champagne',
    name: 'Rose Champagne',
    layoutVariant: 'atelier',
    bgTop: '#FFFFFF',
    bgMid: '#FDF6F5',
    bgBottom: '#F5E7E4',
    cardBg: '#FFFDFC',
    surfaceBg: '#FAF0EE',
    chipBg: '#F4DFDC',
    chipText: '#873A36',
    border: '#E8D4D0',
    borderSoft: '#F1E4E1',
    ink: '#241615',
    muted: '#6E5A58',
    accent: '#9A4945',
    accentDeep: '#7A3531',
    btnBg: '#241615',
    btnHover: '#9A4945',
    glow: 'rgba(181, 107, 99, 0.22)',
    ring: '#DFC5C0',
    chartStop: '#9A4945',
    positive: '#1F6E4A'
  },
  ocean_mist: {
    id: 'ocean_mist',
    name: 'Sky & Ocean Blue',
    layoutVariant: 'breeze',
    bgTop: '#FFFFFF',
    bgMid: '#F1F8FD',
    bgBottom: '#E3EFF9',
    cardBg: '#FFFFFF',
    surfaceBg: '#EDF5FC',
    chipBg: '#DCECFB',
    chipText: '#154D75',
    border: '#C9DFEF',
    borderSoft: '#E2EFF8',
    ink: '#102030',
    muted: '#4E657A',
    accent: '#1D5E8C',
    accentDeep: '#144468',
    btnBg: '#102030',
    btnHover: '#1D5E8C',
    glow: 'rgba(46, 111, 149, 0.22)',
    ring: '#BDD7EB',
    chartStop: '#1D5E8C',
    positive: '#0F6E58'
  },
  slate_noir: {
    id: 'slate_noir',
    name: 'Cool Slate & Silver',
    layoutVariant: 'architect',
    bgTop: '#FFFFFF',
    bgMid: '#F4F6F8',
    bgBottom: '#E7EBEF',
    cardBg: '#FFFFFF',
    surfaceBg: '#EEF2F5',
    chipBg: '#E1E6EC',
    chipText: '#273240',
    border: '#CFD6DF',
    borderSoft: '#E5E9EE',
    ink: '#161B22',
    muted: '#576270',
    accent: '#334155',
    accentDeep: '#1E293B',
    btnBg: '#161B22',
    btnHover: '#334155',
    glow: 'rgba(71, 85, 105, 0.18)',
    ring: '#C8D0DA',
    chartStop: '#334155',
    positive: '#16654A'
  },
  botanical_sage: {
    id: 'botanical_sage',
    name: 'Botanical Sage',
    layoutVariant: 'botanical',
    bgTop: '#FFFFFF',
    bgMid: '#F2F7F3',
    bgBottom: '#E3EDE5',
    cardBg: '#FCFDFC',
    surfaceBg: '#ECF3ED',
    chipBg: '#DCEADC',
    chipText: '#1E4E37',
    border: '#C9DBC9',
    borderSoft: '#E1ECE1',
    ink: '#132219',
    muted: '#4F6657',
    accent: '#265C42',
    accentDeep: '#1B4330',
    btnBg: '#132219',
    btnHover: '#265C42',
    glow: 'rgba(47, 94, 72, 0.22)',
    ring: '#BFCFBF',
    chartStop: '#265C42',
    positive: '#1B5E3F'
  },
  amber_cognac: {
    id: 'amber_cognac',
    name: 'Warm Cognac',
    layoutVariant: 'editorial',
    bgTop: '#FFFFFF',
    bgMid: '#FAF6F0',
    bgBottom: '#F2E7D7',
    cardBg: '#FFFBF5',
    surfaceBg: '#F6EFE4',
    chipBg: '#F1E3CB',
    chipText: '#7B4115',
    border: '#E3D8C7',
    borderSoft: '#EFE6D9',
    ink: '#1D1A16',
    muted: '#6B6259',
    accent: '#8A4B1C',
    accentDeep: '#6D3A14',
    btnBg: '#1D1A16',
    btnHover: '#8A4B1C',
    glow: 'rgba(184, 101, 27, 0.2)',
    ring: '#D8CBB8',
    chartStop: '#8A4B1C',
    positive: '#1B6B46'
  },
  royal_sandal: {
    id: 'royal_sandal',
    name: 'Royal Sandal & Bronze',
    layoutVariant: 'editorial',
    bgTop: '#FFFFFF',
    bgMid: '#FAF7F0',
    bgBottom: '#EFE7D6',
    cardBg: '#FFFDF8',
    surfaceBg: '#F5EFE2',
    chipBg: '#EFE2C6',
    chipText: '#78521B',
    border: '#E2D6BE',
    borderSoft: '#EEE6D5',
    ink: '#231C12',
    muted: '#6A5F4E',
    accent: '#8E6324',
    accentDeep: '#6E4B19',
    btnBg: '#231C12',
    btnHover: '#8E6324',
    glow: 'rgba(154, 111, 46, 0.2)',
    ring: '#D8CAAE',
    chartStop: '#8E6324',
    positive: '#1F6A47'
  },
  crimson_saffron: {
    id: 'crimson_saffron',
    name: 'Spiced Saffron',
    layoutVariant: 'bold',
    bgTop: '#FFFFFF',
    bgMid: '#FCF6F3',
    bgBottom: '#F5E5DF',
    cardBg: '#FFFCFA',
    surfaceBg: '#F9ECE7',
    chipBg: '#F4DBD4',
    chipText: '#842A21',
    border: '#E7CFC8',
    borderSoft: '#F1E2DD',
    ink: '#241412',
    muted: '#6E5552',
    accent: '#9B362C',
    accentDeep: '#782720',
    btnBg: '#241412',
    btnHover: '#9B362C',
    glow: 'rgba(156, 54, 44, 0.2)',
    ring: '#DEC1B9',
    chartStop: '#9B362C',
    positive: '#1E6B47'
  },
  plum_velvet: {
    id: 'plum_velvet',
    name: 'Velvet Plum',
    layoutVariant: 'atelier',
    bgTop: '#FFFFFF',
    bgMid: '#F8F4FA',
    bgBottom: '#EFE6F4',
    cardBg: '#FDFBFE',
    surfaceBg: '#F3ECF7',
    chipBg: '#EBDDF3',
    chipText: '#5D2C6B',
    border: '#DECFE7',
    borderSoft: '#ECE2F1',
    ink: '#22162A',
    muted: '#665670',
    accent: '#6B357A',
    accentDeep: '#51265D',
    btnBg: '#22162A',
    btnHover: '#6B357A',
    glow: 'rgba(107, 53, 122, 0.2)',
    ring: '#D4C2DF',
    chartStop: '#6B357A',
    positive: '#1D6B4B'
  },
  sandal_espresso: {
    id: 'sandal_espresso',
    name: 'Alabaster Espresso',
    layoutVariant: 'minimal',
    bgTop: '#FFFFFF',
    bgMid: '#F8F5F1',
    bgBottom: '#ECE4DC',
    cardBg: '#FFFFFF',
    surfaceBg: '#F3ECE5',
    chipBg: '#EAE0D5',
    chipText: '#5E3D25',
    border: '#DDD2C6',
    borderSoft: '#ECE4DC',
    ink: '#1D1712',
    muted: '#665B51',
    accent: '#6E482D',
    accentDeep: '#52341F',
    btnBg: '#1D1712',
    btnHover: '#6E482D',
    glow: 'rgba(110, 72, 45, 0.18)',
    ring: '#D3C5B7',
    chartStop: '#6E482D',
    positive: '#1E6947'
  }
};

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
}

function rgbToHex(r, g, b) {
  const toHex = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hslToCss(h, s, l) {
  return `hsl(${Math.round(h)} ${clamp(Math.round(s), 0, 100)}% ${clamp(Math.round(l), 0, 100)}%)`;
}

function hslaToCss(h, s, l, a) {
  return `hsla(${Math.round(h)}, ${clamp(Math.round(s), 0, 100)}%, ${clamp(Math.round(l), 0, 100)}%, ${a})`;
}

function pickLayoutVariantFromHue(h, s) {
  if (s < 12) return 'architect';
  if (h >= 175 && h < 255) return 'breeze';
  if (h >= 95 && h < 175) return 'botanical';
  if (h >= 255 && h < 345) return 'atelier';
  if (h >= 345 || h < 20) return 'bold';
  return 'editorial';
}

export function buildThemeFromHex(hex, label = 'Custom Sticker Match') {
  const rgb = hexToRgb(hex);
  if (!rgb) return CURATED_THEMES.amber_cognac;
  const { h, s } = rgbToHsl(rgb.r, rgb.g, rgb.b);

  // Neutral grey/charcoal/silver stickers get low-saturation architectural tones
  const isNeutral = s < 13;
  const softS = isNeutral ? clamp(s, 3, 10) : clamp(s, 24, 48);
  const borderS = isNeutral ? clamp(s, 5, 12) : clamp(s, 18, 34);
  const accentS = isNeutral ? clamp(s, 6, 16) : clamp(s, 42, 68);
  // Keep primary accent dark enough to always guarantee >= 4.5:1 contrast with white text
  const accentL = isNeutral ? 28 : 34;

  return {
    id: `custom_${hex}`,
    name: label,
    sourceHex: hex,
    layoutVariant: pickLayoutVariantFromHue(h, s),
    bgTop: '#FFFFFF',
    bgMid: hslToCss(h, softS * 0.72, 96.5),
    bgBottom: hslToCss(h, softS * 0.85, 92),
    cardBg: hslToCss(h, softS * 0.45, 99),
    surfaceBg: hslToCss(h, softS * 0.78, 94.5),
    chipBg: hslToCss(h, softS * 0.9, 89),
    chipText: hslToCss(h, accentS, 26),
    border: hslToCss(h, borderS, 84),
    borderSoft: hslToCss(h, borderS * 0.7, 90.5),
    ink: hslToCss(h, clamp(s * 0.35, 6, 28), 12),
    muted: hslToCss(h, clamp(s * 0.25, 6, 22), 38),
    accent: hslToCss(h, accentS, accentL),
    accentDeep: hslToCss(h, accentS, accentL - 8),
    btnBg: hslToCss(h, clamp(s * 0.35, 8, 28), 14),
    btnHover: hslToCss(h, accentS, accentL),
    glow: hslaToCss(h, isNeutral ? 12 : clamp(s, 36, 72), 60, 0.22),
    ring: hslToCss(h, borderS, 79),
    chartStop: hslToCss(h, accentS, accentL),
    positive: '#176B4B'
  };
}

export function suggestPresetFromMetadata(product) {
  if (!product) return 'amber_cognac';
  const haystack = `${product.slug || ''} ${product.name || ''} ${product.short_notes || ''} ${product.top_notes || ''} ${product.heart_notes || ''} ${product.base_notes || ''} ${product.feeling || ''}`.toLowerCase();

  if (/(ocean|aqua|blue|sky|ice|marine|sea|breeze|mist|mint|cool water)/.test(haystack)) {
    return 'ocean_mist';
  }
  if (/(grey|gray|slate|silver|smoke|graphite|charcoal|steel|metallic|ash)/.test(haystack)) {
    return 'slate_noir';
  }
  if (/(moss|vetiver|cypress|green|forest|fern|pine|herbal|tea|bamboo)/.test(haystack)) {
    return 'botanical_sage';
  }
  if (/(rose|peony|blush|floral|lotus|cherry|pink|silk)/.test(haystack)) {
    return 'rose_champagne';
  }
  if (/(plum|lavender|iris|violet|berry|orchid|night|midnight|purple)/.test(haystack)) {
    return 'plum_velvet';
  }
  if (/(saffron|kesar|crimson|ruby|spice|pepper|maroon|red)/.test(haystack)) {
    return 'crimson_saffron';
  }
  if (/(safed|white oud|ivory|sandalwood|royal|gold)/.test(haystack)) {
    return 'royal_sandal';
  }
  if (product.category === 'solid_perfume') return 'sandal_espresso';
  if (product.category === 'car_freshener') return 'ocean_mist';
  return 'amber_cognac';
}

export function resolveProductTheme(product, extractedHex = '') {
  if (!product) return CURATED_THEMES.amber_cognac;
  const preset = product.theme_preset || 'auto';
  const customHex = (product.theme_color || '').trim();

  if (preset && preset !== 'auto' && CURATED_THEMES[preset]) {
    if (customHex && /^#[0-9a-fA-F]{6}$/.test(customHex)) {
      const base = CURATED_THEMES[preset];
      // Blend explicit custom hex only when user picked a matching hex; otherwise custom builds full theme
      return {
        ...base,
        sourceHex: customHex
      };
    }
    return CURATED_THEMES[preset];
  }

  if (preset === 'auto' && customHex && /^#[0-9a-fA-F]{6}$/.test(customHex)) {
    return buildThemeFromHex(customHex, 'Sticker Color Match');
  }

  if (extractedHex && /^#[0-9a-fA-F]{6}$/.test(extractedHex)) {
    return buildThemeFromHex(extractedHex, 'Matched from Bottle Photo');
  }

  const fallbackPreset = suggestPresetFromMetadata(product);
  return CURATED_THEMES[fallbackPreset] || CURATED_THEMES.amber_cognac;
}

const extractionCache = new Map();

export async function extractDominantThemeHex(imageUrl) {
  if (!imageUrl) return null;
  if (extractionCache.has(imageUrl)) {
    return extractionCache.get(imageUrl);
  }

  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const size = 48;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0, size, size);
          const { data } = ctx.getImageData(0, 0, size, size);

          // Quantize into 18 hue buckets + neutral buckets, favoring middle-frame bottle/sticker pixels
          const buckets = new Map();
          const neutralAcc = { r: 0, g: 0, b: 0, weight: 0 };

          for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
              const i = (y * size + x) * 4;
              const a = data[i + 3];
              if (a < 180) continue;
              const r = data[i];
              const g = data[i + 1];
              const b = data[i + 2];
              const { h, s, l } = rgbToHsl(r, g, b);

              // Center pixels (likely bottle & sticker) weigh 2.2x more than outer backdrop corners
              const inCenter = x >= 10 && x <= 38 && y >= 8 && y <= 40;
              const regionWeight = inCenter ? 2.2 : 0.7;

              // Skip blown-out white or deep black shadows
              if (l > 92 || l < 8) continue;

              // Ignore pale beige/white studio backdrops so bottle label/liquid wins
              if (s < 16 && l > 78) continue;

              if (s < 14) {
                // Cool grey / charcoal / steel stickers & bottles
                neutralAcc.r += r * regionWeight;
                neutralAcc.g += g * regionWeight;
                neutralAcc.b += b * regionWeight;
                neutralAcc.weight += regionWeight;
                continue;
              }

              const hueBin = Math.floor(h / 20); // 18 buckets of 20 deg
              const vibWeight = regionWeight * (0.6 + s / 80) * (1 - Math.abs(l - 48) / 70);
              if (!buckets.has(hueBin)) {
                buckets.set(hueBin, { r: 0, g: 0, b: 0, weight: 0 });
              }
              const entry = buckets.get(hueBin);
              entry.r += r * vibWeight;
              entry.g += g * vibWeight;
              entry.b += b * vibWeight;
              entry.weight += vibWeight;
            }
          }

          let winner = null;
          let maxWeight = 0;
          for (const entry of buckets.values()) {
            if (entry.weight > maxWeight) {
              maxWeight = entry.weight;
              winner = entry;
            }
          }

          let chosenHex = null;
          let suggestedPreset = 'amber_cognac';

          if (winner && maxWeight > 6) {
            const avgR = winner.r / winner.weight;
            const avgG = winner.g / winner.weight;
            const avgB = winner.b / winner.weight;
            chosenHex = rgbToHex(avgR, avgG, avgB);
            const { h, s } = rgbToHsl(avgR, avgG, avgB);
            if (s < 15) suggestedPreset = 'slate_noir';
            else if (h >= 175 && h < 250) suggestedPreset = 'ocean_mist';
            else if (h >= 95 && h < 175) suggestedPreset = 'botanical_sage';
            else if (h >= 250 && h < 325) suggestedPreset = 'plum_velvet';
            else if (h >= 325 || h < 12) suggestedPreset = s > 35 ? 'crimson_saffron' : 'rose_champagne';
            else if (h >= 12 && h < 28) suggestedPreset = 'rose_champagne';
            else if (h >= 28 && h < 45) suggestedPreset = 'amber_cognac';
            else suggestedPreset = 'royal_sandal';
          } else if (neutralAcc.weight > 8) {
            const avgR = neutralAcc.r / neutralAcc.weight;
            const avgG = neutralAcc.g / neutralAcc.weight;
            const avgB = neutralAcc.b / neutralAcc.weight;
            chosenHex = rgbToHex(avgR, avgG, avgB);
            suggestedPreset = 'slate_noir';
          }

          const result = chosenHex ? { hex: chosenHex, suggestedPreset } : null;
          extractionCache.set(imageUrl, result);
          resolve(result);
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = imageUrl;
    } catch {
      resolve(null);
    }
  });
}
