/**
 * WCAG 2.2 colour contrast, used by the token test (styles/tokens.contrast.test.js)
 * to prove every colour pair in the design meets its minimum ratio.
 */

const channel = (value) => {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** @returns {[number, number, number, number]} r, g, b (0–255) and alpha (0–1) */
function parse(color) {
  const value = color.trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*(?:[/,]\s*([\d.]+)(%?))?\s*\)$/i.exec(value);
  if (rgb) {
    const alpha = rgb[4] === undefined ? 1 : Number(rgb[4]) / (rgb[5] ? 100 : 1);
    return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3]), alpha];
  }
  throw new Error(`Unsupported colour: ${color}`);
}

const toHex = (r, g, b) => `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;

/** A colour (possibly translucent) as it appears drawn over an opaque background. */
export function flatten(color, over) {
  const [r, g, b, a] = parse(color);
  if (a >= 1) return toHex(r, g, b);
  const [br, bg, bb] = parse(over);
  return toHex(r * a + br * (1 - a), g * a + bg * (1 - a), b * a + bb * (1 - a));
}

function luminance(color) {
  const [r, g, b, a] = parse(color);
  // A see-through colour has no contrast of its own: flatten() it over its background first.
  if (a < 1) throw new Error(`Cannot measure translucent colour ${color}; flatten it first.`);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG contrast ratio between two opaque colours (1–21). */
export function contrastRatio(foreground, background) {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/**
 * Reads the custom properties declared in the light-theme and dark-theme
 * mixins of _tokens.scss.
 * @returns {{ light: Record<string, string>, dark: Record<string, string> }}
 */
export function parseThemeTokens(scss) {
  const block = (name) => {
    const match = new RegExp(`@mixin ${name}\\s*\\{([\\s\\S]*?)\\n\\}`).exec(scss);
    if (!match) throw new Error(`@mixin ${name} not found`);
    const tokens = {};
    for (const [, key, value] of match[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) tokens[key] = value.trim();
    return tokens;
  };
  return { light: block('light-theme'), dark: block('dark-theme') };
}
