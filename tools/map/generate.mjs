/**
 * Builds data/map.json: a pattern of dots laid over the land, coloured by region.
 *
 *   npm install && npm run map
 *
 * Outlines: Natural Earth 1:110m (public domain), through the world-atlas package.
 * Projection: Equal Earth, which preserves areas.
 * The countries of each region, the label positions and the added islands are in settings.json.
 */
import { readFile, writeFile } from "node:fs/promises";
import { geoBounds, geoContains, geoEqualEarth } from "d3-geo";
import { feature } from "topojson-client";

const read = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
const settings = await read("settings.json");
const zones = await read("../../data/zones.json");
const atlas = await read("../../node_modules/world-atlas/countries-110m.json");

const WIDTH = 2000;
const HEIGHT = 940;
const SPACING = 11.2; // distance between two neighbouring dots
const VIEW_BOX = [72, -4, 1904, 852]; // viewBox of the SVG: left, top, width, height
const projection = geoEqualEarth().rotate([-11, 0]).scale(364).translate([1000, 464]);

const countries = feature(atlas, atlas.objects.countries)
  .features.filter((f) => f.properties.name !== "Antarctica")
  .map((shape) => ({ shape, name: shape.properties.name, bounds: geoBounds(shape) }));

const regionByCountry = new Map();
for (const [region, names] of Object.entries(settings.countries)) {
  for (const name of names) {
    if (!countries.some((c) => c.name === name)) throw new Error(`Country unknown to the atlas: ${name}`);
    regionByCountry.set(name, region);
  }
}

/** Region of a point, with a few exceptions where the whole country would be misleading. */
function regionAt(name, lon, lat) {
  const region = regionByCountry.get(name) ?? null;
  if (name === "Russia" && lon > 32 && lon < 36.7 && lat > 44 && lat < 46.3) return "europe"; // Crimea, like Ukraine
  if (name === "France" && lon < -45) return "caribbean"; // French Guiana
  if (name === "Chad" && (lon > 18 || lat > 18)) return "central-africa"; // Lake Chad stays with the west
  if (region === "europe" && (lon < -26 || lon > 46 || lat < 34)) return null;
  if (region === "north-america") {
    if (lon < -150 && lat < 30) return "pacific"; // Hawaii
    if (lon < -141 || lat > 60 || (lon > -80 && lat > 56)) return "arctic";
  }
  return region;
}

const dots = Object.fromEntries(zones.flatMap((z) => z.regions).map((id) => [id, []]));
const outsideTimeline = [];

// Staggered grid, walked on the plane then brought back onto the globe.
for (let row = 0, y = 8; y < HEIGHT; row++, y += SPACING * 0.866) {
  for (let x = ((row % 2) * SPACING) / 2; x <= WIDTH; x += SPACING) {
    const [lon, lat] = projection.invert([x, y]);
    if (!(lat >= -56 && lat <= 84)) continue;
    const roundTrip = projection([lon, lat]);
    if (Math.hypot(roundTrip[0] - x, roundTrip[1] - y) > 0.5) continue; // off the globe
    const found = countries.find(
      ({ shape, bounds }) =>
        lat >= bounds[0][1] - 0.1 && lat <= bounds[1][1] + 0.1 && geoContains(shape, [lon, lat]),
    );
    if (!found) continue;
    const region = regionAt(found.name, lon, lat);
    (region ? dots[region] : outsideTimeline).push([Math.round(x), Math.round(y)]);
  }
}

// Small islands missing from the outlines: one dot is enough, unless there is already one close by.
for (const { region, position } of settings.extraPoints) {
  const [x, y] = projection(position);
  const nearby = dots[region].some(([a, b]) => Math.hypot(a - x, b - y) < SPACING * 0.8);
  if (!nearby) dots[region].push([Math.round(x), Math.round(y)]);
}

// A zero-length line with round caps draws a dot: much lighter than one circle each.
const toPath = (list) => list.map(([x, y]) => `M${x} ${y}h0`).join("");
const place = (position) => projection(position).map(Math.round);

const map = {
  viewBox: VIEW_BOX,
  outsideTimeline: toPath(outsideTimeline),
  regions: Object.fromEntries(Object.entries(dots).map(([id, list]) => [id, toPath(list)])),
  labels: Object.fromEntries(Object.entries(settings.labels).map(([id, position]) => [id, place(position)])),
  extraLabels: settings.extraLabels.map((l) => ({ ...l, position: place(l.position) })),
  leaderLines: settings.leaderLines.map((l) => ({ ...l, to: place(l.to) })),
};
await writeFile(new URL("../../data/map.json", import.meta.url), `${JSON.stringify(map, null, 1)}\n`);
console.log(`${Object.values(dots).flat().length} dots for ${Object.keys(dots).length} regions.`);
