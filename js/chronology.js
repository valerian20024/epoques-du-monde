/** The detailed chronology, the "before 3000" introduction and the sources. Built only once. */
import { data, MIN_YEAR } from "./data.js";
import { escapeHtml, formatPeriod, shortYear } from "./format.js";
import { detailHtml } from "./sheet.js";

/** Plain numeric markers, so as not to impose a European periodisation. */
const SPANS = [
  [-3000, "3000 à 1000 av. J.-C."],
  [-1000, "1000 av. J.-C. à l'an 1"],
  [1, "An 1 à 500"],
  [500, "500 à 1000"],
  [1000, "1000 à 1500"],
  [1500, "1500 à 1800"],
  [1800, "1800 à 1945"],
  [1945, "Depuis 1945"],
];

function eraHtml(e) {
  return `<details class="era" data-filter-region="${e.region.id}" style="--c:${e.region.color}">
    <summary><span class="year-label">${shortYear(e.start)}</span><i></i><span class="name">${escapeHtml(e.name)}<em>${formatPeriod(
      e,
      MIN_YEAR,
    )}</em><small class="tinted">${escapeHtml(e.region.name)}</small></span></summary>
    <div class="detail sheet-text">${detailHtml(e)}</div></details>`;
}

function dateHtml(date, region) {
  return `<div class="date" data-filter-region="${region.id}" style="--c:${region.color}"><span class="year-label">${shortYear(
    date.year,
  )}</span><i></i><span>${escapeHtml(date.text)}<small class="tinted">${escapeHtml(
    region.name,
  )}</small></span></div>`;
}

function eventHtml(e) {
  const scope =
    e.regions.length === data.regions.length ? "toutes les régions" : `${e.regions.length} régions`;
  return `<div class="date shared" data-filter-regions="${e.regions.join(" ")}" style="--c:var(--ink)">
    <span class="year-label">${shortYear(e.start)}</span><i></i>
    <div>${escapeHtml(e.name)}<small class="year-label">${scope}</small><p>${escapeHtml(e.text)}</p></div></div>`;
}

export function startChronology() {
  // Within the same year: the shared event, then the era, then the date.
  const entries = [
    ...data.events.map((e) => ({ year: e.start, order: 0, html: eventHtml(e) })),
    ...[...data.eraById.values()].flatMap((e) => [
      { year: e.start, order: 1, html: eraHtml(e) },
      ...e.dates.map((d) => ({ year: d.year, order: 2, html: dateHtml(d, e.region) })),
    ]),
  ].sort((a, b) => a.year - b.year || a.order - b.order);

  document.getElementById("chronology-list").innerHTML = SPANS.map(([start, name], i) => {
    const end = SPANS[i + 1]?.[0] ?? Infinity;
    const content = entries
      .filter((e) => e.year >= start && e.year < end)
      .map((e) => e.html)
      .join("");
    return `<div class="span-head" id="span-${i}"><h3>${name}</h3></div>${content}`;
  }).join("");
  document.getElementById("spans").innerHTML = SPANS.map(
    ([, name], i) => `<a href="#span-${i}">${name}</a>`,
  ).join("");
  document.getElementById("before").innerHTML = data.regions
    .map(
      (r) =>
        `<p data-filter-region="${r.id}" style="--c:${r.color}"><b class="tinted">${escapeHtml(
          r.name,
        )}.</b> ${escapeHtml(r.before)}</p>`,
    )
    .join("");
  document.getElementById("sources").innerHTML = data.sources
    .map((s) => `<a href="${escapeHtml(s.url)}">${escapeHtml(s.title)}</a>`)
    .join(", ");
}
