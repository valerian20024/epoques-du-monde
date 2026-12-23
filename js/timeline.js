/** The timeline: ruler, shared events, zones and regions. */
import { data, eraContains, erasIn, isEventActive, MAX_YEAR, MIN_YEAR, shortName } from "./data.js";
import { escapeHtml, formatPeriod, longYear, shortYear } from "./format.js";
import { listen, setYear, state, toggleZone, visibleRegions } from "./state.js";

const $ = (id) => document.getElementById(id);
const scroller = $("timeline-scroll");
const track = $("timeline-track");
const ticks = $("ruler-ticks");
const ruler = $("ruler");
const slider = $("year-slider");

/** Current scale, in pixels per year. */
let scale = 1;
const MAX_SCALE = 12;
const DURATION = MAX_YEAR - MIN_YEAR;

const x = (year) => (year - MIN_YEAR) * scale;
const widthOf = (start, end) => (end - start) * scale;

const brush = document.createElement("canvas").getContext("2d");
function textWidth(text, bold = false) {
  brush.font = `${bold ? "600 " : ""}13px Inter, system-ui, sans-serif`;
  return brush.measureText(text).width;
}

/* ===== Full drawing: at startup, then on each zoom, filter or folding ===== */

function draw() {
  const total = DURATION * scale;
  track.style.width = ticks.style.width = `${total}px`;

  const step = [1000, 500, 200, 100, 50, 20, 10].filter((s) => s * scale >= 82).pop() ?? 1000;
  let grid = "";
  let labels = "";
  for (let year = MIN_YEAR; year <= MAX_YEAR; year += step) {
    const position = x(year);
    grid += `<div class="grid-line" style="left:${position}px"></div>`;
    if (position > 24 && position < total - 20) {
      labels += `<b style="left:${position}px">${year ? shortYear(year) : "an 1"}</b>`;
    }
  }
  ticks.innerHTML = `${labels}<div id="ruler-marker"></div>`;
  track.innerHTML =
    `${grid}<div id="timeline-cursor"></div>${eventsHtml(total)}` + data.zones.map(zoneHtml).join("");

  syncRuler();
  markDiscovered();
  markYear();
}

/** Redraws without moving what is being looked at. */
function redraw() {
  const position = scroller.scrollLeft;
  draw();
  scroller.scrollLeft = position;
  syncRuler();
}

function eventsHtml(total) {
  const LANES = 5;
  const occupied = Array.from({ length: LANES }, () => []);
  const freeLane = (from, to) =>
    occupied.findIndex((lane) => lane.every(([start, end]) => to + 6 < start || from - 6 > end));

  // The name goes inside the bar if it fits, otherwise to the right, otherwise to the left.
  const placed = data.events.map((event) => {
    const left = x(event.start);
    const width = Math.max(widthOf(event.start, event.end), 10);
    const nameWidth = textWidth(event.name, true) + 22;
    for (const side of width >= nameWidth ? ["inside"] : ["right", "left"]) {
      const from = side === "left" ? left - nameWidth : left;
      const to = side === "right" ? left + width + nameWidth : left + width;
      if (from < 0 || to > total) continue;
      const lane = freeLane(from, to);
      if (lane >= 0) {
        occupied[lane].push([from, to]);
        return { event, left, width, side, lane };
      }
    }
    // No room left for the name: the bar stands alone, its title shows on hover.
    let lane = freeLane(left, left + width);
    if (lane < 0) lane = LANES - 1;
    occupied[lane].push([left, left + width]);
    return { event, left, width, side: null, lane };
  });

  const bar = ({ event, left, width, side }) => {
    const name = escapeHtml(event.name);
    const anchor = { right: "left", left: "right" }[side];
    const style = anchor ? ` style="position:absolute;top:0;${anchor}:${width + 4}px"` : "";
    return `<button class="block${side === "inside" ? " name-inside" : ""}" data-event="${event.id}"
      title="${name}" aria-label="${name}" style="left:${left}px;width:${width}px">${
        side ? `<span${style}>${name}</span>` : ""
      }</button>`;
  };
  return `<div class="row" id="shared-events">
    <div class="row-title"><b>Événements partagés</b> <small>touchez pour voir les régions concernées</small></div>
    ${occupied
      .map(
        (_, i) =>
          `<div class="lane">${placed
            .filter((p) => p.lane === i)
            .map(bar)
            .join("")}</div>`,
      )
      .join("")}
  </div>`;
}

function zoneHtml(zone) {
  const regions = visibleRegions(zone);
  if (!regions.length) return "";
  const open = state.open.timeline.has(zone.id);
  const legend = regions
    .map((r) => `<span style="--c:${r.color}">${escapeHtml(shortName(r))}</span>`)
    .join("");
  const head = `<div class="zone-head"><div>
    <button class="zone-button" data-timeline-zone="${zone.id}" aria-expanded="${open}"><i></i>${escapeHtml(zone.name)}
      <small>${regions.length}</small></button>${open ? "" : `<span class="zone-legend">${legend}</span>`}
  </div></div>`;
  return head + (open ? regions.map(regionHtml).join("") : stripsHtml(zone, regions));
}

/** Collapsed zone: one thin strip per region. */
function stripsHtml(zone, regions) {
  const strip = (region) =>
    region.eras
      .map(
        (e) =>
          `<s data-strip="${e.id}" style="left:${x(e.start)}px;width:${Math.max(
            widthOf(e.start, e.end) - 1,
            2,
          )}px;--c:${region.color}"></s>`,
      )
      .join("");
  return `<div class="strips" data-timeline-zone="${zone.id}">${regions
    .map((r) => `<div title="${escapeHtml(r.name)}">${strip(r)}</div>`)
    .join("")}</div>`;
}

function regionHtml(region) {
  const shades = data.events
    .filter((e) => e.regions.includes(region.id) && e.end - e.start <= 150)
    .map(
      (e) =>
        `<div class="shade" data-shade="${e.id}" hidden style="left:${x(e.start)}px;width:${Math.max(
          widthOf(e.start, e.end),
          2,
        )}px"></div>`,
    )
    .join("");
  let lanes = "";
  for (let lane = 0; lane < region.laneCount; lane++) {
    lanes += `<div class="lane">${region.eras
      .filter((e) => e.lane === lane)
      .map(eraHtml)
      .join("")}</div>`;
  }
  return `<div class="row" data-row="${region.id}" style="--c:${region.color}">${shades}
    <div class="row-title"></div>${lanes}<div class="dates">${datesHtml(region)}</div></div>`;
}

function eraHtml(era) {
  const width = Math.max(widthOf(era.start, era.end) - 1, 3);
  const narrow = width < 34;
  const title = `${era.name}, ${formatPeriod(era, MIN_YEAR)}`;
  return `<button class="block${era.foreignRule ? " foreign-rule" : ""}${narrow ? " narrow" : ""}" data-era="${era.id}"
    title="${escapeHtml(title)}" aria-label="${escapeHtml(`${era.region.name} : ${title}`)}"
    style="left:${x(era.start)}px;width:${width}px">${narrow ? "" : `<span>${escapeHtml(era.name)}</span>`}</button>`;
}

/** One diamond per key date; its label only appears if it does not overlap the previous one. */
function datesHtml(region) {
  const dates = region.eras.flatMap((e) => e.dates).sort((a, b) => a.year - b.year);
  let lastLabelEnd = -Infinity;
  return dates
    .map((date) => {
      const position = x(date.year);
      const title = escapeHtml(`${shortYear(date.year)} : ${date.text}`);
      let html = `<i class="diamond" style="left:${position}px" title="${title}"></i>`;
      if (date.label) {
        const year = shortYear(date.year).replace(" apr.", "");
        const label = date.label === String(date.year) ? date.label : `${year} ${date.label}`;
        const end = position + textWidth(label) + 12;
        if (position >= lastLabelEnd && end <= DURATION * scale) {
          html += `<span class="date-label" style="left:${position}px">${escapeHtml(label)}</span>`;
          lastLabelEnd = end + 4;
        }
      }
      return html;
    })
    .join("");
}

/* ===== Light updates: only classes and texts change ===== */

function markYear() {
  const { year } = state;
  $("year").textContent = shortYear(year);
  slider.value = year;
  slider.setAttribute("aria-valuetext", longYear(year));
  $("timeline-cursor").style.left = $("ruler-marker").style.left = `${x(year)}px`;

  const { eraById, eventById, regionById } = data;
  for (const el of track.querySelectorAll("[data-era], [data-strip]")) {
    el.classList.toggle("active", eraContains(eraById.get(el.dataset.era ?? el.dataset.strip), year));
  }
  for (const el of track.querySelectorAll("[data-event]")) {
    el.classList.toggle("active", isEventActive(eventById.get(el.dataset.event), year));
  }
  for (const el of track.querySelectorAll("[data-shade]")) {
    el.hidden = !isEventActive(eventById.get(el.dataset.shade), year);
  }
  for (const el of track.querySelectorAll("[data-row]")) {
    const region = regionById.get(el.dataset.row);
    const names = erasIn(region, year)
      .map((e) => e.name)
      .join(" · ");
    el.querySelector(".row-title").innerHTML = `<b class="tinted">${escapeHtml(region.name)}</b> ${
      names ? `<span>${escapeHtml(names)}</span>` : "<small>pas d'époque nommée à cette date</small>"
    }`;
  }
}

function markDiscovered() {
  for (const el of track.querySelectorAll("[data-era]")) {
    el.classList.toggle("discovered", state.discovered.has(el.dataset.era));
  }
}

/* ===== Scrolling and zoom ===== */

/** The ruler sits outside the scrolling container, to stay stuck at the top: it follows by translation. */
const syncRuler = () => {
  ticks.style.transform = `translateX(${-scroller.scrollLeft}px)`;
};

export function centerOn(year = state.year) {
  scroller.scrollLeft = x(year) - scroller.clientWidth / 2;
  syncRuler();
}

/** Only moves the timeline if the selected year has gone out of view. */
export function ensureVisible() {
  const position = x(state.year) - scroller.scrollLeft;
  if (position < 20 || position > scroller.clientWidth - 20) centerOn();
}

/** Year located under a horizontal position on the screen. */
export const yearAt = (clientX) => MIN_YEAR + (clientX - track.getBoundingClientRect().left) / scale;

function zoom(factor) {
  const minScale = scroller.clientWidth / DURATION;
  scale = Math.min(MAX_SCALE, Math.max(minScale, scale * factor));
  draw();
  centerOn();
}

function viewFrom(year) {
  scale = scroller.clientWidth / (MAX_YEAR - year);
  draw();
  scroller.scrollLeft = x(year);
  syncRuler();
}

/* ===== Startup ===== */

export function startTimeline() {
  slider.min = MIN_YEAR;
  slider.max = MAX_YEAR;
  scale = Math.max(1.1, scroller.clientWidth / 1500);
  draw();
  centerOn();

  listen("year", markYear);
  listen("discovered", markDiscovered);
  listen("filter", redraw);
  listen("folding", redraw);

  scroller.addEventListener("scroll", syncRuler, { passive: true });
  slider.addEventListener("input", () => {
    setYear(Number(slider.value));
    ensureVisible();
  });
  const followPointer = (e) => setYear(yearAt(e.clientX));
  ruler.addEventListener("pointerdown", (e) => {
    ruler.setPointerCapture(e.pointerId);
    followPointer(e);
  });
  ruler.addEventListener("pointermove", (e) => {
    if (ruler.hasPointerCapture(e.pointerId)) followPointer(e);
  });
  $("toolbar").addEventListener("click", (e) => {
    const { shift, from, zoom: direction } = e.target.closest("button")?.dataset ?? {};
    if (shift) {
      setYear(state.year + Number(shift));
      ensureVisible();
    } else if (from) viewFrom(Number(from));
    else if (direction) zoom(direction === "in" ? 1.6 : 1 / 1.6);
  });
  track.addEventListener("click", (e) => {
    const zone = e.target.closest("[data-timeline-zone]")?.dataset.timelineZone;
    if (zone) {
      toggleZone(zone);
      track.querySelector(`button[data-timeline-zone="${zone}"]`)?.focus({ preventScroll: true });
    } else if (!e.target.closest("button")) setYear(yearAt(e.clientX));
  });

  // Labels are placed according to text width: start over once the font is loaded.
  document.fonts?.ready.then(redraw);
  let windowWidth = innerWidth;
  addEventListener("resize", () => {
    if (innerWidth === windowWidth) return; // on phones, scrolling changes the height alone
    windowWidth = innerWidth;
    scale = Math.max(scale, scroller.clientWidth / DURATION);
    draw();
    centerOn();
  });
}
