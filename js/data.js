/**
 * Loads the files in data/ and links them together.
 * This is the only module that knows the format of the JSON files.
 */

export const MIN_YEAR = -3000;
export const MAX_YEAR = new Date().getFullYear();

/** Filled by loadData(), read by all the other modules. */
export const data = {
  zones: [], // [{ id, name, regions: [region] }]
  regions: [], // in display order
  events: [],
  snapshots: [],
  sources: [],
  map: null,
  regionById: new Map(),
  eraById: new Map(),
  eventById: new Map(),
};

async function read(path) {
  // The address is relative to this module: the site also works in a subfolder.
  const response = await fetch(new URL(`../data/${path}`, import.meta.url));
  if (!response.ok) throw new Error(`${path}: error ${response.status}`);
  return response.json();
}

export async function loadData() {
  const [zones, events, snapshots, sources, map] = await Promise.all(
    ["zones", "events", "snapshots", "sources", "map"].map((name) => read(`${name}.json`)),
  );
  const ids = zones.flatMap((zone) => zone.regions);
  data.regions = await Promise.all(ids.map((id) => read(`regions/${id}.json`)));
  data.regions.forEach(prepareRegion);
  data.zones = zones.map((zone) => ({
    ...zone,
    regions: zone.regions.map((id) => data.regionById.get(id)),
  }));
  data.events = events;
  events.forEach((e) => data.eventById.set(e.id, e));
  Object.assign(data, { snapshots, sources, map });
}

function prepareRegion(region) {
  data.regionById.set(region.id, region);
  for (const era of region.eras) {
    era.region = region;
    era.ongoing = era.end === null;
    if (era.ongoing) era.end = MAX_YEAR;
    data.eraById.set(era.id, era);
  }
  region.laneCount = assignLanes(region.eras);
}

/**
 * Eras may overlap. Greedy algorithm: in order of their start, each era takes
 * the first free lane. Returns the number of lanes used.
 */
function assignLanes(eras) {
  const laneEnds = [];
  for (const era of [...eras].sort((a, b) => a.start - b.start)) {
    let lane = laneEnds.findIndex((end) => end <= era.start);
    if (lane < 0) lane = laneEnds.length;
    laneEnds[lane] = era.end;
    era.lane = lane;
  }
  return laneEnds.length;
}

export const eraContains = (era, year) => era.start <= year && (year < era.end || era.ongoing);
export const isEventActive = (event, year) => event.start <= year && year <= event.end;
export const erasIn = (region, year) => region.eras.filter((e) => eraContains(e, year));
export const shortName = (region) => region.shortName ?? region.name;
export const zoneOf = (region) => data.zones.find((zone) => zone.regions.includes(region));

/** Closest key date, or null if it is too far away to shed light on the year. */
export function closestDate(region, year) {
  let best = null;
  let smallestGap = year < 0 ? 250 : 60;
  for (const era of region.eras) {
    for (const date of era.dates) {
      const gap = Math.abs(date.year - year);
      if (gap < smallestGap || (gap === smallestGap && !best)) [best, smallestGap] = [date, gap];
    }
  }
  return best;
}
