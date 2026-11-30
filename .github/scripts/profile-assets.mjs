// Builds the static profile images (hero and "What I do") into assets/.
// Edit the copy below, then run from the repository root:
//
//   node .github/scripts/profile-assets.mjs
//
// The activity card is built separately by contribution-card.mjs.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  COMPACT,
  WIDE,
  esc,
  layoutChips,
  renderChips,
  round,
  svgDocument,
  textWidth,
  wrapText,
} from "./theme.mjs";

const PROFILE = {
  role: "Android · iOS Engineer",
  name: "Hyunjin Kim",
  tagline: ["Native apps for wearable", "health devices."],
  live: {
    title: "Heart rate",
    status: "Live",
    value: "72",
    unit: "bpm",
    caption: "Connected over Bluetooth LE",
  },
};

const FOCUS = {
  title: "What I do",
  items: [
    {
      icon: "phone",
      title: "Native Android & iOS",
      text: "One product, two native apps, each built to feel at home on its platform.",
      chips: [{ text: "Kotlin", primary: true }, "Compose", { text: "Swift", primary: true }, "SwiftUI", "UIKit"],
    },
    {
      icon: "signal",
      title: "Bluetooth LE",
      text: "Pairing, background reconnection and continuous streaming from wearable sensors.",
      chips: ["Android BLE", "Core Bluetooth", "GATT"],
    },
    {
      icon: "pulse",
      title: "Real-time health data",
      text: "Live charts, offline-first storage and uploads that survive flaky networks.",
      chips: ["Socket.IO", "REST", "Room", "WorkManager"],
    },
    {
      icon: "layers",
      title: "Clean architecture",
      text: "Modular code, one-way data flow and tests that keep every change safe.",
      chips: ["Hilt", "Coroutines & Flow", "Combine"],
    },
  ],
};

const OUT_DIR = "assets";

// 24 px line icons, drawn with the accent stroke.
const ICONS = {
  phone: `<rect x="6.5" y="2.5" width="11" height="19" rx="2.8"/><path d="M10.4 18.3h3.2"/>`,
  signal: `<circle cx="12" cy="12" r="1.7" class="accent" stroke="none"/><path d="M15.54 8.46a5 5 0 0 1 0 7.08M8.46 15.54a5 5 0 0 1 0-7.08M18.36 5.64a9 9 0 0 1 0 12.72M5.64 18.36a9 9 0 0 1 0-12.72"/>`,
  pulse: `<path d="M2.5 12.5h4l2.5-6.5 4.5 12 2.6-5.5h5.4"/>`,
  layers: `<path d="M12 3.2 20.8 7.8 12 12.4 3.2 7.8Z"/><path d="m3.2 12 8.8 4.6 8.8-4.6"/><path d="m3.2 16.2 8.8 4.6 8.8-4.6"/>`,
};

const HEART = `<path d="M12 20s-8.5-5.1-8.5-10.7c0-2.7 2.1-4.7 4.6-4.7 1.7 0 3.1.9 3.9 2.3.8-1.4 2.2-2.3 3.9-2.3 2.5 0 4.6 2 4.6 4.7C20.5 14.9 12 20 12 20Z"/>`;

function icon(name, x, y, size) {
  const scale = round(size / 24);
  return `<g transform="translate(${x} ${y}) scale(${scale})" class="accent-line icon">${ICONS[name]}</g>`;
}

// One heartbeat per period: P wave, QRS complex and T wave on a flat baseline.
function ecgPath(x0, x1, base, period, amp, lead) {
  const sx = period / 100;
  const at = (bx, ux, uy) => `${round(bx + ux * sx)} ${round(base + uy * amp)}`;
  let d = `M${round(x0)} ${base}`;
  for (let bx = x0 + lead; bx + 72 * sx <= x1; bx += period) {
    d += ` L${at(bx, 0, 0)} Q${at(bx, 7, -0.22)} ${at(bx, 14, 0)}`;
    d += ` L${at(bx, 20, 0)} L${at(bx, 23, 0.08)} L${at(bx, 28, -1)} L${at(bx, 33, 0.28)} L${at(bx, 37, 0)} L${at(bx, 46, 0)}`;
    d += ` C${at(bx, 50, 0)} ${at(bx, 53, -0.3)} ${at(bx, 59, -0.3)} C${at(bx, 65, -0.3)} ${at(bx, 68, 0)} ${at(bx, 72, 0)}`;
  }
  return `${d} L${round(x1)} ${base}`;
}

// The trace draws itself left to right with a glowing tip, rests, fades and repeats.
// The attributes hold the finished state, so a viewer without SMIL still sees
// the whole trace (and no stray tip). With reduced motion only that state is shown.
function ecg({ x0, x1, base, period, amp, lead, duration = 5.2 }) {
  const d = ecgPath(x0, x1, base, period, amp, lead);
  const timing = `dur="${duration}s" repeatCount="indefinite"`;
  const fade = `<animate attributeName="opacity" values="1;1;0;0" keyTimes="0;0.84;0.96;1" ${timing}/>`;
  return `<g class="motion">
<path d="${d}" class="accent-line ecg" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="0"><animate attributeName="stroke-dashoffset" values="1;0;0" keyTimes="0;0.62;1" ${timing}/>${fade}</path>
<g opacity="0"><circle r="9" class="accent" opacity="0.18"/><circle r="4" class="accent"/><animateMotion path="${d}" keyPoints="0;1;1" keyTimes="0;0.62;1" calcMode="linear" ${timing}/>${fade}</g>
</g>
<g class="still"><path d="${d}" class="accent-line ecg"/><circle cx="${x1}" cy="${base}" r="4" class="accent"/></g>`;
}

function livePill(right, centerY, size) {
  const height = Math.round(size * 1.9);
  const textW = textWidth(PROFILE.live.status, size, 700);
  const width = Math.ceil(10 + 7 + 6 + textW + 11);
  const x = right - width;
  const dotX = x + 13.5;
  return `<rect x="${x}" y="${centerY - height / 2}" width="${width}" height="${height}" rx="${height / 2}" class="positive-soft"/>
<circle cx="${dotX}" cy="${centerY}" r="3.5" class="positive"/>
<circle cx="${dotX}" cy="${centerY}" r="3.5" opacity="0" class="positive motion"><animate attributeName="r" values="3.5;8;8" keyTimes="0;0.7;1" dur="1.6s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.45;0;0" keyTimes="0;0.7;1" dur="1.6s" repeatCount="indefinite"/></circle>
<text x="${x + 23}" y="${round(centerY + size * 0.36)}" class="positive-text" style="font-size:${size}px;font-weight:700">${esc(PROFILE.live.status)}</text>`;
}

function rolePill(x, y, size, height) {
  const width = Math.ceil(textWidth(PROFILE.role, size, 700) * 1.03 + 26);
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${height / 2}" class="accent-soft"/>
<text x="${round(x + width / 2)}" y="${round(y + height / 2 + size * 0.36)}" class="accent-text" text-anchor="middle" style="font-size:${size}px;font-weight:700">${esc(PROFILE.role)}</text>`;
}

const HERO_CSS = `
.ecg{fill:none;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.icon{fill:none;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round}
.name{font-weight:800;letter-spacing:-0.03em}
.tagline{font-weight:600;letter-spacing:-0.01em}
.still{display:none}
@media (prefers-reduced-motion: reduce){.motion{display:none}.still{display:inline}}`;

function heroDescription() {
  return `${PROFILE.role}. ${PROFILE.tagline.join(" ")}`;
}

function heroWide(mode) {
  const W = WIDE;
  const H = 320;
  const card = { x: 486, y: 32, w: 320, h: 256 };
  const left = 40;
  const inner = card.x + 22;
  const right = card.x + card.w - 22;
  const body = `<rect width="${W}" height="${H}" rx="28" class="panel"/>
<circle cx="${card.x + card.w / 2}" cy="${H / 2 + 6}" r="260" fill="url(#glow)" clip-path="url(#panel)"/>
${rolePill(left, 78, 13, 30)}
<text x="${left}" y="176" class="text name" style="font-size:60px">${esc(PROFILE.name)}</text>
<text x="${left}" y="218" class="sub tagline" style="font-size:22px">${esc(PROFILE.tagline[0])}</text>
<text x="${left}" y="250" class="sub tagline" style="font-size:22px">${esc(PROFILE.tagline[1])}</text>
<rect x="${card.x}" y="${card.y}" width="${card.w}" height="${card.h}" rx="24" class="card" filter="url(#lift)"/>
<rect x="${inner}" y="54" width="30" height="30" rx="10" class="accent-soft"/>
<g transform="translate(${inner + 7} 61) scale(0.667)" class="accent">${HEART}</g>
<text x="${inner + 42}" y="74" class="text" style="font-size:15px;font-weight:700">${esc(PROFILE.live.title)}</text>
${livePill(right, 69, 12.5)}
<text x="${inner}" y="148"><tspan class="text" style="font-size:52px;font-weight:800;letter-spacing:-0.02em">${esc(PROFILE.live.value)}</tspan><tspan class="muted" dx="7" style="font-size:17px;font-weight:600">${esc(PROFILE.live.unit)}</tspan></text>
<text x="${inner}" y="174" class="muted" style="font-size:13px;font-weight:500">${esc(PROFILE.live.caption)}</text>
${ecg({ x0: inner, x1: right, base: 244, period: 92, amp: 40, lead: 8 })}`;
  const defs = `<clipPath id="panel"><rect width="${W}" height="${H}" rx="28"/></clipPath>
<radialGradient id="glow"><stop offset="0" class="glow-from"/><stop offset="1" class="glow-to"/></radialGradient>
<filter id="lift" x="-25%" y="-25%" width="150%" height="160%"><feDropShadow dx="0" dy="12" stdDeviation="16" class="shadow"/></filter>`;
  return svgDocument({ width: W, height: H, title: PROFILE.name, description: heroDescription(), mode, css: HERO_CSS, defs, body });
}

function heroCompact() {
  const W = COMPACT;
  const H = 384;
  const card = { x: 16, y: 176, w: 308, h: 192 };
  const left = 22;
  const inner = card.x + 18;
  const right = card.x + card.w - 18;
  const body = `<rect width="${W}" height="${H}" rx="24" class="panel"/>
<circle cx="${W / 2}" cy="${card.y + card.h / 2}" r="210" fill="url(#glow)" clip-path="url(#panel)"/>
${rolePill(left, 24, 12, 26)}
<text x="${left}" y="98" class="text name" style="font-size:42px">${esc(PROFILE.name)}</text>
<text x="${left}" y="130" class="sub tagline" style="font-size:17px">${esc(PROFILE.tagline[0])}</text>
<text x="${left}" y="154" class="sub tagline" style="font-size:17px">${esc(PROFILE.tagline[1])}</text>
<rect x="${card.x}" y="${card.y}" width="${card.w}" height="${card.h}" rx="20" class="card" filter="url(#lift)"/>
<rect x="${inner}" y="${card.y + 18}" width="26" height="26" rx="9" class="accent-soft"/>
<g transform="translate(${inner + 6} ${card.y + 24}) scale(0.583)" class="accent">${HEART}</g>
<text x="${inner + 36}" y="${card.y + 36}" class="text" style="font-size:14px;font-weight:700">${esc(PROFILE.live.title)}</text>
${livePill(right, card.y + 31, 12)}
<text x="${inner}" y="${card.y + 94}"><tspan class="text" style="font-size:40px;font-weight:800;letter-spacing:-0.02em">${esc(PROFILE.live.value)}</tspan><tspan class="muted" dx="5" style="font-size:15px;font-weight:600">${esc(PROFILE.live.unit)}</tspan></text>
<text x="${inner}" y="${card.y + 116}" class="muted" style="font-size:12px;font-weight:500">${esc(PROFILE.live.caption)}</text>
${ecg({ x0: inner, x1: right, base: card.y + 164, period: 88, amp: 30, lead: 6 })}`;
  const defs = `<clipPath id="panel"><rect width="${W}" height="${H}" rx="24"/></clipPath>
<radialGradient id="glow"><stop offset="0" class="glow-from"/><stop offset="1" class="glow-to"/></radialGradient>
<filter id="lift" x="-25%" y="-25%" width="150%" height="170%"><feDropShadow dx="0" dy="10" stdDeviation="14" class="shadow"/></filter>`;
  return svgDocument({ width: W, height: H, title: PROFILE.name, description: heroDescription(), mode: "auto", css: HERO_CSS, defs, body });
}

const FOCUS_CSS = `
.icon{fill:none;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round}
.section{font-weight:800;letter-spacing:-0.02em}
.card-title{font-weight:700;letter-spacing:-0.01em}
.chip-label{font-weight:600}`;

function focusDescription() {
  return FOCUS.items
    .map((item) => `${item.title}: ${item.text} (${item.chips.map((chip) => chip.text ?? chip).join(", ")})`)
    .join(" ");
}

function focusWide(mode) {
  const W = WIDE;
  const gap = 12;
  const cardW = (W - 48 - gap) / 2;
  const pad = 24;
  const textMax = cardW - pad * 2;
  const chip = { size: 13, padX: 10, height: 28, gap: 6, rowGap: 6 };
  const wrapped = FOCUS.items.map((item) => wrapText(item.text, 15, 500, textMax));
  const lines = Math.max(...wrapped.map((w) => w.length));
  const chipsTop = 122 + (lines - 1) * 22 + 20;
  const layouts = FOCUS.items.map((item) =>
    layoutChips(item.chips, { x: 0, y: chipsTop, maxWidth: textMax, ...chip }),
  );
  const cardH = Math.max(...layouts.map((l) => l.bottom)) + pad;
  const top = 72;
  const H = top + cardH * 2 + gap + 24;

  const cards = FOCUS.items
    .map((item, index) => {
      const x = 24 + (index % 2) * (cardW + gap);
      const y = top + Math.floor(index / 2) * (cardH + gap);
      const layout = layouts[index];
      const shifted = { items: layout.items.map((c) => ({ ...c, x: c.x + x + pad, y: c.y + y })) };
      const text = wrapped[index]
        .map((line, i) => `<text x="${x + pad}" y="${y + 122 + i * 22}" class="sub" style="font-size:15px;font-weight:500">${esc(line)}</text>`)
        .join("\n");
      return `<rect x="${x}" y="${y}" width="${cardW}" height="${cardH}" rx="20" class="card"/>
<rect x="${x + pad}" y="${y + pad}" width="40" height="40" rx="12" class="accent-soft"/>
${icon(item.icon, x + pad + 9, y + pad + 9, 22)}
<text x="${x + pad}" y="${y + 94}" class="text card-title" style="font-size:18px">${esc(item.title)}</text>
${text}
${renderChips(shifted, chip)}`;
    })
    .join("\n");

  const body = `<rect width="${W}" height="${H}" rx="28" class="panel"/>
<text x="28" y="50" class="text section" style="font-size:20px">${esc(FOCUS.title)}</text>
${cards}`;
  return svgDocument({ width: W, height: H, title: FOCUS.title, description: focusDescription(), mode, css: FOCUS_CSS, body });
}

function focusCompact() {
  const W = COMPACT;
  const x = 16;
  const cardW = W - 32;
  const pad = 20;
  const textMax = cardW - pad * 2;
  const chip = { size: 12.5, padX: 10, height: 26, gap: 6, rowGap: 6 };
  let y = 60;
  const cards = FOCUS.items
    .map((item) => {
      const lines = wrapText(item.text, 14, 500, textMax);
      const chipsTop = y + 76 + (lines.length - 1) * 20 + 16;
      const layout = layoutChips(item.chips, { x: x + pad, y: chipsTop, maxWidth: textMax, ...chip });
      const cardH = layout.bottom + pad - y;
      const text = lines
        .map((line, i) => `<text x="${x + pad}" y="${y + 76 + i * 20}" class="sub" style="font-size:14px;font-weight:500">${esc(line)}</text>`)
        .join("\n");
      const svg = `<rect x="${x}" y="${y}" width="${cardW}" height="${cardH}" rx="18" class="card"/>
<rect x="${x + pad}" y="${y + pad}" width="36" height="36" rx="11" class="accent-soft"/>
${icon(item.icon, x + pad + 8, y + pad + 8, 20)}
<text x="${x + pad + 48}" y="${y + pad + 24}" class="text card-title" style="font-size:16.5px">${esc(item.title)}</text>
${text}
${renderChips(layout, chip)}`;
      y += cardH + 10;
      return svg;
    })
    .join("\n");
  const H = y - 10 + 16;
  const body = `<rect width="${W}" height="${H}" rx="24" class="panel"/>
<text x="20" y="40" class="text section" style="font-size:18px">${esc(FOCUS.title)}</text>
${cards}`;
  return svgDocument({ width: W, height: H, title: FOCUS.title, description: focusDescription(), mode: "auto", css: FOCUS_CSS, body });
}

mkdirSync(OUT_DIR, { recursive: true });
const files = {
  "hero-light.svg": heroWide("light"),
  "hero-dark.svg": heroWide("dark"),
  "hero-compact.svg": heroCompact(),
  "focus-light.svg": focusWide("light"),
  "focus-dark.svg": focusWide("dark"),
  "focus-compact.svg": focusCompact(),
};
for (const [name, content] of Object.entries(files)) {
  writeFileSync(join(OUT_DIR, name), content);
}
console.log(`Wrote ${Object.keys(files).length} files to ${OUT_DIR}/`);
