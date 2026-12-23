/**
 * Checks the files in data/ without changing anything. No dependencies.
 *
 *   npm run validate
 *
 * Checks form and consistency, not historical truth: a date that is wrong
 * but falls within its era passes this check.
 */
import { readdir, readFile } from "node:fs/promises";

const DATA = new URL("../data/", import.meta.url);
const MIN_YEAR = -3000;
const errors = [];
const report = (where, problem) => errors.push(`${where}: ${problem}`);

async function read(path) {
  try {
    return JSON.parse(await readFile(new URL(path, DATA), "utf8"));
  } catch (error) {
    console.error(`data/${path} cannot be read: ${error.message}`);
    process.exit(1);
  }
}

const isYear = (v) => Number.isInteger(v) && v !== 0 && v >= MIN_YEAR && v <= new Date().getFullYear();
const isText = (v) => typeof v === "string" && v.trim() === v && v.length > 0;

/** Expected fields: { name: test }. A name followed by "?" is optional. */
function check(where, object, fields) {
  const known = Object.keys(fields).map((f) => f.replace("?", ""));
  for (const [field, test] of Object.entries(fields)) {
    const name = field.replace("?", "");
    if (!(name in object)) {
      if (!field.endsWith("?")) report(where, `missing field "${name}"`);
    } else if (!test(object[name]))
      report(where, `invalid field "${name}" (${JSON.stringify(object[name])})`);
  }
  for (const name of Object.keys(object)) if (!known.includes(name)) report(where, `unknown field "${name}"`);
}

const seenIds = new Set();
function checkId(where, id) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) report(where, `invalid id "${id}"`);
  if (seenIds.has(id)) report(where, `id "${id}" used twice`);
  seenIds.add(id);
}

const zones = await read("zones.json");
const ids = zones.flatMap((z) => z.regions);
zones.forEach((z) => check(`zone ${z.id}`, z, { id: isText, name: isText, regions: Array.isArray }));
if (new Set(ids).size !== ids.length) report("zones.json", "a region is listed twice");

for (const file of await readdir(new URL("regions/", DATA))) {
  if (!ids.includes(file.replace(".json", ""))) report(`regions/${file}`, "missing from zones.json");
}

let eraCount = 0;
let dateCount = 0;
for (const id of ids) {
  const region = await read(`regions/${id}.json`);
  const where = `regions/${id}.json`;
  if (region.id !== id) report(where, `id "${region.id}" does not match the file name`);
  check(where, region, {
    id: isText,
    name: isText,
    "shortName?": isText,
    before: isText,
    eras: Array.isArray,
    color: (v) => /^#[0-9a-f]{6}$/.test(v),
  });
  checkId(where, id);
  for (const era of region.eras ?? []) {
    eraCount++;
    const here = `${where} › ${era.id}`;
    checkId(here, era.id ?? "");
    check(here, era, {
      id: isText,
      name: isText,
      start: isYear,
      end: (v) => v === null || isYear(v),
      "approximate?": (v) => v === true,
      "foreignRule?": (v) => v === true,
      text: isText,
      "debated?": isText,
      dates: Array.isArray,
    });
    if (era.end !== null && era.end <= era.start) report(here, "the end comes before the start");
    for (const date of era.dates ?? []) {
      dateCount++;
      check(`${here} › ${date.year}`, date, { year: isYear, text: isText, "label?": isText });
      if (date.year < era.start || date.year > (era.end ?? Infinity)) {
        report(`${here} › ${date.year}`, `outside its era (${era.start} to ${era.end ?? "today"})`);
      }
    }
  }
}

const events = await read("events.json");
for (const e of events) {
  const where = `events.json › ${e.id}`;
  checkId(where, e.id ?? "");
  check(where, e, {
    id: isText,
    name: isText,
    start: isYear,
    end: isYear,
    regions: Array.isArray,
    text: isText,
  });
  if (e.end < e.start) report(where, "the end comes before the start");
  for (const region of e.regions ?? [])
    if (!ids.includes(region)) report(where, `unknown region "${region}"`);
  if (new Set(e.regions).size !== e.regions?.length) report(where, "a region is listed twice");
}

for (const s of await read("snapshots.json")) check(`snapshot ${s.year}`, s, { year: isYear, text: isText });
for (const s of await read("sources.json")) {
  check(`source ${s.title}`, s, { title: isText, url: (v) => String(v).startsWith("https://") });
}

const map = await read("map.json");
for (const id of ids)
  if (!map.regions[id] || !map.labels[id]) report("map.json", `region "${id}" is missing`);

if (errors.length) {
  console.error(errors.join("\n"));
  console.error(`\n${errors.length} problem${errors.length > 1 ? "s" : ""} to fix.`);
  process.exit(1);
}
console.log(
  `All consistent: ${ids.length} regions, ${eraCount} eras, ${dateCount} key dates, ${events.length} events.`,
);
