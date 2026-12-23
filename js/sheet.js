/** The sheet that opens at the bottom of the screen, for an era or a shared event. */
import { data, eraContains, erasIn, isEventActive, MIN_YEAR } from "./data.js";
import { escapeHtml, formatPeriod, longYear, shortYear } from "./format.js";
import { listen, setYear, state, toggleDiscovered } from "./state.js";
import { ensureVisible, yearAt } from "./timeline.js";

const sheet = document.getElementById("sheet");
let opener = null; // element to return to on closing
let openId = null; // id being displayed, or null
const subscribers = [];

export const openSheetId = () => openId;
/** Notifies when a sheet opens or closes. */
export const onSheetChange = (callback) => subscribers.push(callback);

/** Text of an era, shared with the detailed chronology. */
export function detailHtml(era) {
  const dates = era.dates
    .map((d) => `<li><b>${shortYear(d.year)}</b><span>${escapeHtml(d.text)}</span></li>`)
    .join("");
  return `<p>${escapeHtml(era.text)}</p>
    ${era.debated ? `<p class="debated"><b>Point discuté.</b> ${escapeHtml(era.debated)}</p>` : ""}
    ${dates ? `<h4>Dates clés</h4><ul>${dates}</ul>` : ""}
    <button class="discover-button" data-discover="${era.id}"></button>`;
}

const linkHtml = (era) =>
  `<button data-era="${era.id}" style="--c:${era.region.color}">${escapeHtml(
    `${era.region.name} : ${era.name}`,
  )}</button>`;

export function openEra(id, { year = state.year, opener: from } = {}) {
  const era = data.eraById.get(id);
  // Outside the era, move to its middle.
  setYear(eraContains(era, year) ? year : (era.start + era.end) / 2);
  const elsewhere = data.regions
    .filter((r) => r !== era.region)
    .flatMap((r) => erasIn(r, state.year).slice(0, 2));
  show(
    id,
    era.region.color,
    from,
    `<b class="tinted">${escapeHtml(era.region.name)}</b>
    <h2>${escapeHtml(era.name)}</h2>
    <small>${formatPeriod(era, MIN_YEAR)}${era.foreignRule ? " · tutelle extérieure" : ""}</small>
    ${detailHtml(era)}
    <h4>Au même moment, en ${longYear(state.year)}</h4>
    <div class="elsewhere">${elsewhere.map(linkHtml).join("")}</div>`,
  );
}

export function openEvent(id, { year = state.year, opener: from } = {}) {
  const event = data.eventById.get(id);
  setYear(isEventActive(event, year) ? year : event.start);
  const eras = event.regions.map((r) => erasIn(data.regionById.get(r), state.year)[0]).filter(Boolean);
  show(
    id,
    "var(--ink)",
    from,
    `<b>Événement partagé</b>
    <h2>${escapeHtml(event.name)}</h2>
    <small>${shortYear(event.start)} – ${shortYear(event.end)}</small>
    <p>${escapeHtml(event.text)}</p>
    <h4>Régions concernées, en ${longYear(state.year)}</h4>
    <div class="elsewhere">${eras.map(linkHtml).join("")}</div>`,
  );
}

function show(id, color, from, html) {
  ensureVisible();
  if (from) opener = from;
  openId = id;
  sheet.style.setProperty("--c", color);
  sheet.innerHTML = `<button id="sheet-close" aria-label="Fermer la fiche">×</button>${html}`;
  sheet.hidden = false;
  sheet.scrollTop = 0;
  sheet.focus({ preventScroll: true });
  updateButtons();
  subscribers.forEach((callback) => callback());
}

export function closeSheet() {
  if (!openId) return;
  openId = null;
  sheet.hidden = true;
  if (opener?.isConnected) opener.focus({ preventScroll: true });
  opener = null;
  subscribers.forEach((callback) => callback());
}

function updateButtons() {
  for (const button of document.querySelectorAll("[data-discover]")) {
    const discovered = state.discovered.has(button.dataset.discover);
    button.setAttribute("aria-pressed", discovered);
    button.textContent = discovered ? "Découverte" : "Marquer comme découverte";
  }
}

export function startSheet() {
  updateButtons();
  listen("discovered", updateButtons);

  // A single listener for all the era and event buttons of the page.
  document.addEventListener("click", (e) => {
    const button = e.target.closest("[data-discover], [data-era], [data-event], #sheet-close");
    if (!button) return;
    if (button.id === "sheet-close") return closeSheet();
    if (button.dataset.discover) return toggleDiscovered(button.dataset.discover);
    // In the timeline, use the exact year under the pointer. With the keyboard, there is none.
    const onTimeline = button.closest("#timeline-track") && e.clientX;
    const options = {
      year: onTimeline && button.dataset.era ? Math.round(yearAt(e.clientX)) : state.year,
      opener: sheet.contains(button) ? undefined : button,
    };
    if (button.dataset.era) openEra(button.dataset.era, options);
    else openEvent(button.dataset.event, options);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeSheet();
  });
}
