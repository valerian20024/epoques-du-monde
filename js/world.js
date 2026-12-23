/** "The world in…": the snapshots in the header and one card per region for the selected year. */
import { closestDate, data, erasIn, MIN_YEAR } from "./data.js";
import { escapeHtml, formatPeriod, longYear, shortYear } from "./format.js";
import { listen, setYear, state, visibleRegions } from "./state.js";
import { centerOn } from "./timeline.js";

const $ = (id) => document.getElementById(id);

function regionHtml(region) {
  const eras = erasIn(region, state.year)
    .map(
      (e) =>
        `<button data-era="${e.id}">${escapeHtml(e.name)}<small>${formatPeriod(e, MIN_YEAR)}</small></button>`,
    )
    .join("");
  const date = closestDate(region, state.year);
  return `<div class="region-card" style="--c:${region.color}"><h3 class="tinted">${escapeHtml(region.name)}</h3>
    ${eras || "<p>Pas d'époque nommée sur cette frise à cette date.</p>"}
    ${date ? `<p><b>${shortYear(date.year)}</b> ${escapeHtml(date.text)}</p>` : ""}</div>`;
}

function render() {
  $("world-year").textContent = longYear(state.year);
  $("world-cards").innerHTML = data.zones
    .map((zone) => [zone, visibleRegions(zone)])
    .filter(([, regions]) => regions.length)
    .map(
      ([zone, regions]) =>
        `<p class="zone-name">${escapeHtml(zone.name)}</p>${regions.map(regionHtml).join("")}`,
    )
    .join("");
  $("snapshot-text").textContent = data.snapshots.find((s) => s.year === state.year)?.text ?? "";
  for (const button of $("snapshots").children) {
    button.setAttribute("aria-pressed", Number(button.dataset.year) === state.year);
  }
}

export function startWorld() {
  $("snapshots").innerHTML = data.snapshots
    .map(({ year }) => `<button data-year="${year}">${shortYear(year)}</button>`)
    .join("");
  $("snapshots").addEventListener("click", (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    setYear(Number(button.dataset.year));
    centerOn();
  });
  render();
  listen("year", render);
  listen("filter", render);
}
