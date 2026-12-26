type RGB = readonly [number, number, number];

function parseHex(hex: string): RGB {
  const value = hex.trim();
  const short = /^#([\da-f])([\da-f])([\da-f])$/i.exec(value);
  const full = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(value);
  if (short) return [parseInt(short[1] + short[1], 16), parseInt(short[2] + short[2], 16), parseInt(short[3] + short[3], 16)];
  if (full) return [parseInt(full[1], 16), parseInt(full[2], 16), parseInt(full[3], 16)];
  throw new Error(`Invalid hex color: ${hex}`);
}

function linearize(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map(linearize);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(foreground: string, background: string): number {
  const first = luminance(foreground);
  const second = luminance(background);
  const [lighter, darker] = first >= second ? [first, second] : [second, first];
  return (lighter + 0.05) / (darker + 0.05);
}

/** Returns a WCAG AA foreground candidate, or null when neither candidate passes. */
export function getAccessibleForeground(background: string, minRatio = 4.5): "#FFFFFF" | "#111827" | null {
  if (!Number.isFinite(minRatio) || minRatio < 1) throw new Error("minRatio must be a finite number >= 1");
  const candidates = (["#FFFFFF", "#111827"] as const)
    .map((color) => ({ color, ratio: getContrastRatio(color, background) }))
    .filter((candidate) => candidate.ratio >= minRatio)
    .sort((a, b) => b.ratio - a.ratio);
  return candidates[0]?.color ?? null;
}
