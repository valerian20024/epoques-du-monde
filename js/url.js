/**
 * Addresses to share:
 *   #1250                      a year (#-500 for 500 BCE)
 *   #cambodia-angkor/1296      an era, in a given year (optional)
 *   #black-death               a shared event
 *   #span-3                    a time span of the chronology (ordinary anchor)
 */
import { data, zoneOf } from "./data.js";
import { closeSheet, onSheetChange, openEra, openEvent, openSheetId } from "./sheet.js";
import { expandZone, listen, setYear, state } from "./state.js";
import { centerOn } from "./timeline.js";

let reading = false; // avoids rewriting the address that is being followed
let timer;

function write(historyMethod) {
  if (reading) return;
  clearTimeout(timer);
  const id = openSheetId();
  const address = `#${id ? `${id}/` : ""}${state.year}`;
  if (address !== location.hash) history[historyMethod](null, "", address);
}

/** Returns true if the address pointed to something. */
function read() {
  const [id, yearText] = location.hash.slice(1).split("/");
  const isYear = (text) => /^-?\d{1,4}$/.test(text ?? "");
  const year = isYear(yearText) ? Number(yearText) : undefined;
  reading = true;
  try {
    if (isYear(id)) {
      closeSheet();
      setYear(Number(id));
    } else if (data.eraById.has(id)) {
      expandZone(zoneOf(data.eraById.get(id).region).id);
      openEra(id, { year });
    } else if (data.eventById.has(id)) openEvent(id, { year });
    else return false;
    centerOn();
    return true;
  } finally {
    reading = false;
  }
}

export function startUrl() {
  if (read()) document.getElementById("toolbar").scrollIntoView();
  else if (location.hash.startsWith("#span-"))
    document.getElementById(location.hash.slice(1))?.scrollIntoView();

  addEventListener("hashchange", read);
  // Opening a sheet adds a step to the history; dragging the ruler does not.
  onSheetChange(() => write(openSheetId() ? "pushState" : "replaceState"));
  listen("year", () => {
    clearTimeout(timer);
    if (!reading) timer = setTimeout(write, 300, "replaceState");
  });
}
