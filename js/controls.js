/** Commands, zones and region chips, above the timeline and in the chronology. */
import { data } from "./data.js";
import { escapeHtml } from "./format.js";
import { expandAll, listen, showOnly, state, toggleRegion, toggleZone, visibleRegions } from "./state.js";

const PANELS = [
  { element: document.getElementById("timeline-controls"), where: "timeline" },
  { element: document.getElementById("chronology-controls"), where: "chronology" },
];

function panelHtml(where) {
  const folding = `<div class="pair" role="group" aria-label="Déplier ou replier les zones">Zones
    <span><button data-expand="yes">Déplier</button><button data-expand="no">Replier</button></span></div>`;
  const chip = (r) => `<button class="chip" data-region="${r.id}" aria-pressed="true"
    style="--c:${r.color}"><i></i>${escapeHtml(r.name)}</button>`;
  const zone = (z) => `<div class="zone" data-zone-block="${z.id}">
    <button class="zone-button" data-zone="${z.id}" aria-controls="${where}-${z.id}"><i></i>${escapeHtml(z.name)} <small></small></button>
    <span class="zone-regions" id="${where}-${z.id}">${z.regions.map(chip).join("")}
      <button class="only" data-only="${z.id}">seulement cette zone</button></span></div>`;
  return `<div class="commands"><div class="pair" role="group" aria-label="Afficher les régions">Afficher
      <span><button data-show="all">Tout</button><button data-show="none">Rien</button></span></div>
      ${where === "timeline" ? folding : ""}</div>
    <div class="zones">${data.zones.map(zone).join("")}</div>`;
}

function update() {
  for (const { element, where } of PANELS) {
    for (const zone of data.zones) {
      const block = element.querySelector(`[data-zone-block="${zone.id}"]`);
      const button = block.querySelector(".zone-button");
      const open = state.open[where].has(zone.id);
      const count = visibleRegions(zone).length;
      const total = zone.regions.length;
      block.classList.toggle("open", open);
      block.querySelector(".zone-regions").hidden = !open;
      button.setAttribute("aria-expanded", open);
      button.classList.toggle("filtered-out", count === 0);
      button.querySelector("small").textContent =
        count === 0 ? "masquée" : count < total ? `${count} sur ${total}` : total;
    }
    for (const chip of element.querySelectorAll("[data-region]")) {
      chip.setAttribute("aria-pressed", !state.hidden.has(chip.dataset.region));
    }
  }
}

/** Hides whatever depends on a hidden region: map names, chronology rows… */
function applyFilter() {
  for (const el of document.querySelectorAll("[data-filter-region]")) {
    el.hidden = state.hidden.has(el.dataset.filterRegion);
  }
  for (const el of document.querySelectorAll("[data-filter-regions]")) {
    el.hidden = el.dataset.filterRegions.split(" ").every((id) => state.hidden.has(id));
  }
}

function act({ show, expand, zone, only, region }, where) {
  if (show) showOnly(show === "all" ? data.regions : []);
  else if (expand) expandAll(expand === "yes");
  else if (zone) toggleZone(zone, where);
  else if (only) showOnly(data.zones.find((z) => z.id === only).regions);
  else if (region) toggleRegion(region);
}

export function startControls() {
  for (const { element, where } of PANELS) {
    element.innerHTML = panelHtml(where);
    element.addEventListener("click", (e) => {
      const button = e.target.closest("button");
      if (!button) return;
      const before = element.getBoundingClientRect().top;
      act(button.dataset, where);
      // Filtering changes the height of the timeline, further up: keep the panel under the finger.
      if (where === "chronology") scrollBy(0, element.getBoundingClientRect().top - before);
    });
  }
  update();
  listen("folding", update);
  listen("filter", () => {
    update();
    applyFilter();
  });
}
