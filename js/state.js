/**
 * The page state and the only way to change it.
 *
 * Display modules subscribe with listen(); the functions exported here change
 * the state, then notify the subscribers. A module never changes what another
 * module displays.
 *
 *   "year"       the selected year has changed
 *   "filter"     regions have been hidden or shown again
 *   "folding"    zones have been expanded or collapsed
 *   "discovered" eras have been marked as discovered
 */
import { data, MAX_YEAR, MIN_YEAR } from "./data.js";

export const state = {
  year: 1250,
  hidden: new Set(), // region ids
  open: { timeline: new Set(), chronology: new Set() }, // zone ids
  discovered: new Set(), // era ids
};

const subscribers = new Map();

export function listen(topic, callback) {
  if (!subscribers.has(topic)) subscribers.set(topic, []);
  subscribers.get(topic).push(callback);
}

const notify = (topic) => (subscribers.get(topic) ?? []).forEach((callback) => callback());

/* ----- Browser storage: it may be missing or refuse writes. ----- */

const PREFIX = "epoques-du-monde/";

export function readStorage(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function writeStorage(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* private browsing or full storage: the page works without it */
  }
}

export function restoreState() {
  const list = (key) => {
    const value = readStorage(key, []);
    return Array.isArray(value) ? value : [];
  };
  state.open.timeline = new Set(list("open-zones"));
  state.discovered = new Set(list("discoveries").filter((id) => data.eraById.has(id)));
}

/* ----- Year ----- */

export function setYear(year) {
  const clamped = Math.max(MIN_YEAR, Math.min(MAX_YEAR, Math.round(year)));
  state.year = clamped || 1; // there is no year 0
  notify("year");
}

/* ----- Region filter ----- */

export function toggleRegion(id) {
  if (!state.hidden.delete(id)) state.hidden.add(id);
  notify("filter");
}

/** Shows these regions and no others. */
export function showOnly(regions) {
  const kept = new Set(regions);
  state.hidden = new Set(data.regions.filter((r) => !kept.has(r)).map((r) => r.id));
  notify("filter");
}

export const visibleRegions = (zone) => zone.regions.filter((r) => !state.hidden.has(r.id));

/* ----- Zone folding. "where" is "timeline" or "chronology". ----- */

export function toggleZone(id, where = "timeline") {
  const open = state.open[where];
  const zone = data.zones.find((z) => z.id === id);
  if (visibleRegions(zone).length === 0) {
    // A fully hidden zone is shown again and expanded in a single gesture.
    zone.regions.forEach((r) => state.hidden.delete(r.id));
    open.add(id);
    saveZones();
    notify("filter");
    return;
  }
  if (!open.delete(id)) open.add(id);
  saveZones();
  notify("folding");
}

export function expandZone(id) {
  if (state.open.timeline.has(id)) return;
  state.open.timeline.add(id);
  saveZones();
  notify("folding");
}

export function expandAll(expand) {
  state.open.timeline = new Set(expand ? data.zones.map((z) => z.id) : []);
  saveZones();
  notify("folding");
}

const saveZones = () => writeStorage("open-zones", [...state.open.timeline]);

/* ----- Discoveries ----- */

export function toggleDiscovered(id) {
  if (!state.discovered.delete(id)) state.discovered.add(id);
  saveDiscoveries();
}

/** Adds discovered eras. Returns how many were new. */
export function addDiscoveries(ids) {
  const before = state.discovered.size;
  ids.filter((id) => data.eraById.has(id)).forEach((id) => state.discovered.add(id));
  saveDiscoveries();
  return state.discovered.size - before;
}

function saveDiscoveries() {
  writeStorage("discoveries", [...state.discovered]);
  notify("discovered");
}
