function luminance(hex: string): number {
  const full = hex.replace('#', '').replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(full.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio of two hex colours, 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** The same colour, darkened only as far as needed to be readable as text on white. */
export function readableOnWhite(hex: string): string {
  let color = hex;
  for (let i = 0; i < 40 && contrastRatio(color, '#ffffff') < 4.5; i++) {
    const full = color.replace('#', '').replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3');
    color = `#${[0, 2, 4].map((at) => Math.round(parseInt(full.slice(at, at + 2), 16) * 0.94).toString(16).padStart(2, '0')).join('')}`;
  }
  return color;
}
