// Shared design tokens and SVG helpers for the profile README images.
//
// The look: grey rounded panels, white cards on top, one blue accent, and the
// system UI font. Every image comes in three files:
//   <name>-light.svg / <name>-dark.svg  wide (846 px, the README width on desktop),
//                                        picked by the GitHub theme through <picture>
//   <name>-compact.svg                   narrow (340 px) for phones and tablets;
//                                        it follows the device theme on its own

export const FONT = `-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif`;

export const WIDE = 846;
export const COMPACT = 340;

export const PALETTES = {
  light: {
    panel: "#F2F4F6",
    card: "#FFFFFF",
    text: "#191F28",
    sub: "#4E5968",
    muted: "#6B7684",
    accent: "#3182F6",
    accentText: "#1B64DA",
    accentSoft: "#E8F3FF",
    accentTint: "#C9E2FF",
    chip: "#F2F4F6",
    chipText: "#4E5968",
    line: "#E5E8EB",
    positive: "#03B26C",
    positiveText: "#027A4A",
    positiveSoft: "#E3F7EE",
    glow: 0.22,
    shadowColor: "#0B1D36",
    shadowOpacity: 0.1,
  },
  dark: {
    panel: "#151B23",
    card: "#1F2630",
    text: "#F0F6FC",
    sub: "#B5BDC7",
    muted: "#8D96A0",
    accent: "#3182F6",
    accentText: "#6AAAFF",
    accentSoft: "#1A2C47",
    accentTint: "#28466E",
    chip: "#2A323D",
    chipText: "#C3CBD4",
    line: "#2D3540",
    positive: "#2CC883",
    positiveText: "#3DD68C",
    positiveSoft: "#123526",
    glow: 0.28,
    shadowColor: "#000000",
    shadowOpacity: 0.45,
  },
};

function themeRules(p) {
  return [
    `.panel{fill:${p.panel}}`,
    `.card{fill:${p.card}}`,
    `.text{fill:${p.text}}`,
    `.sub{fill:${p.sub}}`,
    `.muted{fill:${p.muted}}`,
    `.accent{fill:${p.accent}}`,
    `.accent-text{fill:${p.accentText}}`,
    `.accent-soft{fill:${p.accentSoft}}`,
    `.accent-tint{fill:${p.accentTint}}`,
    `.accent-line{stroke:${p.accent}}`,
    `.chip{fill:${p.chip}}`,
    `.chip-text{fill:${p.chipText}}`,
    `.line{fill:${p.line}}`,
    `.line-stroke{stroke:${p.line}}`,
    `.positive{fill:${p.positive}}`,
    `.positive-text{fill:${p.positiveText}}`,
    `.positive-soft{fill:${p.positiveSoft}}`,
    `.glow-from{stop-color:${p.accent};stop-opacity:${p.glow}}`,
    `.glow-to{stop-color:${p.accent};stop-opacity:0}`,
    `.shadow{flood-color:${p.shadowColor};flood-opacity:${p.shadowOpacity}}`,
  ].join("");
}

// "light" or "dark" bakes one palette in; "auto" follows prefers-color-scheme.
export function themeCss(mode) {
  if (mode === "light" || mode === "dark") return themeRules(PALETTES[mode]);
  return `${themeRules(PALETTES.light)}@media (prefers-color-scheme: dark){${themeRules(PALETTES.dark)}}`;
}

// Advance widths of the macOS system font (SF Pro Text) in 1/1000 em, measured
// in Chrome at 13 px for printable ASCII followed by '·', '’' and '—'. Other
// platforms draw the same text a little narrower, so these widths are safe for
// sizing chips and wrapping lines.
const GLYPHS = [...Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)), "·", "’", "—"];
const ADVANCES = {
  500: [268,320,502,638,638,956,717,308,392,392,470,638,308,470,308,309,642,474,611,635,652,627,646,575,651,646,308,308,638,638,638,521,915,688,664,718,728,599,575,745,750,279,553,670,571,879,745,771,642,771,661,644,637,739,684,976,690,667,661,392,309,392,638,592,494,559,621,563,621,575,372,616,597,254,254,557,261,885,592,595,617,616,393,532,374,592,550,793,537,555,542,392,267,392,638,308,308,879],
  600: [260,335,533,652,652,993,728,325,407,407,474,652,325,474,325,319,661,490,624,649,667,643,662,587,669,662,325,325,652,652,652,537,918,707,675,727,734,607,583,750,764,295,574,687,580,890,753,775,655,775,675,657,646,747,700,990,707,685,665,407,319,407,652,607,494,571,633,572,633,585,387,627,612,268,268,576,275,906,607,604,629,629,411,546,390,607,563,817,556,573,551,407,280,407,652,325,325,890],
  700: [252,351,563,666,666,1030,739,342,423,423,479,666,342,479,342,329,679,506,637,663,681,658,678,599,688,678,342,342,666,666,666,551,921,727,688,735,742,616,592,754,777,313,595,704,589,901,762,781,668,781,688,669,654,754,715,1003,724,702,670,423,329,423,666,622,494,584,646,582,646,595,402,640,626,281,281,596,289,926,622,614,641,642,429,561,407,622,577,841,575,591,561,423,293,423,666,342,342,901],
};

export function textWidth(text, size, weight = 500, letterSpacing = 0) {
  const table = ADVANCES[weight >= 700 ? 700 : weight >= 600 ? 600 : 500];
  const chars = [...String(text)];
  let units = 0;
  for (const ch of chars) {
    const index = GLYPHS.indexOf(ch);
    units += index >= 0 ? table[index] : 640;
  }
  const extraBold = weight > 700 ? 1.03 : 1;
  return (units * size * extraBold) / 1000 + letterSpacing * Math.max(0, chars.length - 1);
}

// Greedy word wrap. Throws when a single word cannot fit, so a copy edit that
// breaks a layout fails the build instead of shipping clipped text.
export function wrapText(text, size, weight, maxWidth) {
  const lines = [];
  let line = "";
  for (const word of String(text).split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word;
    if (textWidth(candidate, size, weight) <= maxWidth) {
      line = candidate;
      continue;
    }
    if (!line) throw new Error(`"${word}" does not fit in ${maxWidth}px`);
    lines.push(line);
    line = word;
  }
  if (line) lines.push(line);
  return lines;
}

// Lays chips out left to right and wraps them onto new rows.
// Each label is a string or { text, primary }.
export function layoutChips(labels, { x, y, maxWidth, size, padX, height, gap, rowGap }) {
  const items = [];
  let cursorX = x;
  let cursorY = y;
  for (const label of labels) {
    const chip = typeof label === "string" ? { text: label, primary: false } : label;
    const width = Math.ceil(textWidth(chip.text, size, 600) * 1.03 + padX * 2);
    if (cursorX > x && cursorX + width > x + maxWidth) {
      cursorX = x;
      cursorY += height + rowGap;
    }
    items.push({ ...chip, x: cursorX, y: cursorY, width });
    cursorX += width + gap;
  }
  return { items, bottom: cursorY + height };
}

export function renderChips(layout, { size, height }) {
  return layout.items
    .map((chip) => {
      const box = chip.primary ? "accent-soft" : "chip";
      const label = chip.primary ? "accent-text" : "chip-text";
      return `<rect x="${chip.x}" y="${chip.y}" width="${chip.width}" height="${height}" rx="${height / 2}" class="${box}"/>` +
        `<text x="${round(chip.x + chip.width / 2)}" y="${round(chip.y + height / 2 + size * 0.36)}" class="${label}" text-anchor="middle" style="font-size:${size}px;font-weight:600">${esc(chip.text)}</text>`;
    })
    .join("\n");
}

export function esc(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function round(value) {
  return Math.round(value * 100) / 100;
}

export function svgDocument({ width, height, title, description, mode, css = "", defs = "", body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc">
<title id="title">${esc(title)}</title>
<desc id="desc">${esc(description)}</desc>
<style>
text{font-family:${FONT}}
${themeCss(mode)}
${css}
</style>
${defs ? `<defs>\n${defs}\n</defs>` : ""}
${body}
</svg>
`;
}
