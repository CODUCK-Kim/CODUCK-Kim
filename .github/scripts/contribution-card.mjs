// Builds the "Activity" card from the contribution calendar: three headline
// numbers and a monthly bar chart for the last 12 months.
// Writes contributions-light.svg and contributions-dark.svg (wide, chosen by
// the GitHub theme) and contributions-compact.svg (phones, follows the device theme).
//
// Usage: GITHUB_TOKEN=... GITHUB_USER=... node contribution-card.mjs <output-dir>

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { COMPACT, WIDE, esc, round, svgDocument } from "./theme.mjs";

const login = process.env.GITHUB_USER;
const token = process.env.GITHUB_TOKEN;
const outDir = process.argv[2] ?? "dist";

if (!login || !token) {
  throw new Error("GITHUB_USER and GITHUB_TOKEN must be set");
}

const QUERY = `query ($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}`;

async function fetchCalendar() {
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "profile-contribution-card",
    },
    body: JSON.stringify({ query: QUERY, variables: { login } }),
  });
  if (!response.ok) {
    throw new Error(`GraphQL request failed with HTTP ${response.status}`);
  }
  const body = await response.json();
  if (body.errors) {
    throw new Error(`GraphQL errors: ${JSON.stringify(body.errors)}`);
  }
  return body.data.user.contributionsCollection.contributionCalendar;
}

function summarize(calendar) {
  const days = calendar.weeks.flatMap((week) => week.contributionDays);
  const lastDate = days.at(-1).date;
  const [lastYear, lastMonth] = lastDate.split("-").map(Number);

  const months = [];
  for (let offset = 11; offset >= 0; offset--) {
    const first = new Date(Date.UTC(lastYear, lastMonth - 1 - offset, 1));
    months.push({
      key: first.toISOString().slice(0, 7),
      label: first.toLocaleString("en-US", { month: "short", timeZone: "UTC" }),
      count: 0,
    });
  }
  const monthByKey = new Map(months.map((month) => [month.key, month]));
  for (const day of days) {
    const month = monthByKey.get(day.date.slice(0, 7));
    if (month) month.count += day.contributionCount;
  }

  const updatedAt = new Date(`${lastDate}T00:00:00Z`);
  const dateFormat = (options) => updatedAt.toLocaleDateString("en-US", { ...options, timeZone: "UTC" });
  return {
    total: calendar.totalContributions,
    thisMonth: months.at(-1).count,
    activeDays: days.filter((day) => day.contributionCount > 0).length,
    months,
    updated: dateFormat({ month: "short", day: "numeric", year: "numeric" }),
    updatedShort: dateFormat({ month: "short", day: "numeric" }),
  };
}

function formatNumber(value) {
  return value.toLocaleString("en-US");
}

const CARD_CSS = `
.section{font-weight:800;letter-spacing:-0.02em}
.value{font-weight:800;letter-spacing:-0.02em}
@media (prefers-reduced-motion: no-preference){
.grow{transform-box:fill-box;transform-origin:50% 100%;animation:grow 800ms cubic-bezier(.2,.8,.2,1) both}
.fade{animation:fade 600ms ease-out both}
}
@keyframes grow{from{transform:scaleY(0)}to{transform:scaleY(1)}}
@keyframes fade{from{opacity:0}to{opacity:1}}`;

function description(summary) {
  const monthly = summary.months.map((month) => `${month.label} ${month.count}`).join(", ");
  return `${formatNumber(summary.total)} contributions in the past year, ${formatNumber(summary.thisMonth)} this month, ${formatNumber(summary.activeDays)} active days. Monthly: ${monthly}.`;
}

function bars(summary, chart) {
  const { left, slot, barWidth, baseline, maxHeight, labelY, labelSize, valueSize, showAllValues } = chart;
  const maxCount = Math.max(1, ...summary.months.map((month) => month.count));
  return summary.months
    .map((month, index) => {
      const centerX = round(left + slot * (index + 0.5));
      const isCurrent = index === summary.months.length - 1;
      const label = `<text x="${centerX}" y="${labelY}" text-anchor="middle" class="${isCurrent ? "text" : "muted"}" style="font-size:${labelSize}px;font-weight:${isCurrent ? 700 : 500}">${esc(month.label)}</text>`;
      if (month.count === 0) {
        return `<rect x="${round(centerX - barWidth / 2)}" y="${baseline - 3}" width="${barWidth}" height="3" rx="1.5" class="line"/>
${label}`;
      }
      const height = Math.max(6, round((month.count / maxCount) * maxHeight));
      const bar = `<rect x="${round(centerX - barWidth / 2)}" y="${round(baseline - height)}" width="${barWidth}" height="${height}" rx="${Math.min(barWidth / 3.5, height / 2)}" class="${isCurrent ? "accent" : "accent-tint"} grow" style="animation-delay:${index * 40}ms"/>`;
      const value = isCurrent || showAllValues
        ? `<text x="${centerX}" y="${round(baseline - height - 8)}" text-anchor="middle" class="${isCurrent ? "accent-text" : "muted"} fade" style="font-size:${isCurrent ? valueSize + 1 : valueSize}px;font-weight:${isCurrent ? 800 : 600};animation-delay:${300 + index * 40}ms">${formatNumber(month.count)}</text>`
        : "";
      return `${bar}
${value}
${label}`;
    })
    .join("\n");
}

function renderWide(summary, mode) {
  const W = WIDE;
  const H = 380;
  const stats = [
    { value: summary.total, label: "Contributions in the past year" },
    { value: summary.thisMonth, label: "This month" },
    { value: summary.activeDays, label: "Active days" },
  ];
  const tileWidth = (W - 48 - 24) / 3;
  const tiles = stats
    .map((stat, index) => {
      const x = round(24 + index * (tileWidth + 12));
      return `<rect x="${x}" y="72" width="${round(tileWidth)}" height="96" rx="20" class="card"/>
<text x="${x + 22}" y="122" class="text value fade" style="font-size:30px;animation-delay:${index * 80}ms">${formatNumber(stat.value)}</text>
<text x="${x + 22}" y="146" class="sub" style="font-size:14px;font-weight:500">${esc(stat.label)}</text>`;
    })
    .join("\n");
  const chartCard = { x: 24, y: 180, w: W - 48, h: 176 };
  const body = `<rect width="${W}" height="${H}" rx="28" class="panel"/>
<text x="28" y="50" class="text section" style="font-size:20px">Activity</text>
<text x="${W - 28}" y="50" text-anchor="end" class="muted" style="font-size:13px;font-weight:500">Updated ${esc(summary.updated)}</text>
${tiles}
<rect x="${chartCard.x}" y="${chartCard.y}" width="${chartCard.w}" height="${chartCard.h}" rx="20" class="card"/>
<text x="${chartCard.x + 22}" y="${chartCard.y + 34}" class="text" style="font-size:14px;font-weight:700">Monthly contributions</text>
${bars(summary, {
  left: chartCard.x + 22,
  slot: (chartCard.w - 44) / 12,
  barWidth: 26,
  baseline: 318,
  maxHeight: 70,
  labelY: 340,
  labelSize: 12.5,
  valueSize: 12,
  showAllValues: true,
})}`;
  return svgDocument({ width: W, height: H, title: "Activity", description: description(summary), mode, css: CARD_CSS, body });
}

function renderCompact(summary) {
  const W = COMPACT;
  const H = 306;
  const stats = [
    { value: summary.total, label: "Past year" },
    { value: summary.thisMonth, label: "This month" },
    { value: summary.activeDays, label: "Active days" },
  ];
  const tileWidth = (W - 32 - 16) / 3;
  const tiles = stats
    .map((stat, index) => {
      const x = round(16 + index * (tileWidth + 8));
      return `<rect x="${x}" y="58" width="${round(tileWidth)}" height="74" rx="16" class="card"/>
<text x="${x + 14}" y="94" class="text value fade" style="font-size:22px;animation-delay:${index * 80}ms">${formatNumber(stat.value)}</text>
<text x="${x + 14}" y="116" class="sub" style="font-size:11.5px;font-weight:500">${esc(stat.label)}</text>`;
    })
    .join("\n");
  const chartCard = { x: 16, y: 142, w: W - 32, h: 148 };
  const body = `<rect width="${W}" height="${H}" rx="24" class="panel"/>
<text x="20" y="42" class="text section" style="font-size:18px">Activity</text>
<text x="${W - 20}" y="42" text-anchor="end" class="muted" style="font-size:11.5px;font-weight:500">Updated ${esc(summary.updatedShort)}</text>
${tiles}
<rect x="${chartCard.x}" y="${chartCard.y}" width="${chartCard.w}" height="${chartCard.h}" rx="18" class="card"/>
<text x="${chartCard.x + 16}" y="${chartCard.y + 28}" class="text" style="font-size:12.5px;font-weight:700">Monthly contributions</text>
${bars(summary, {
  left: chartCard.x + 16,
  slot: (chartCard.w - 32) / 12,
  barWidth: 13,
  baseline: 260,
  maxHeight: 56,
  labelY: 277,
  labelSize: 10,
  valueSize: 11,
  showAllValues: false,
})}`;
  return svgDocument({ width: W, height: H, title: "Activity", description: description(summary), mode: "auto", css: CARD_CSS, body });
}

const summary = summarize(await fetchCalendar());
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "contributions-light.svg"), renderWide(summary, "light"));
writeFileSync(join(outDir, "contributions-dark.svg"), renderWide(summary, "dark"));
writeFileSync(join(outDir, "contributions-compact.svg"), renderCompact(summary));
console.log(
  `Wrote cards: total=${summary.total} thisMonth=${summary.thisMonth} activeDays=${summary.activeDays}`,
);
