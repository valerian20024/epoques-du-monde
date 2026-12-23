/** The dot map: one SVG path per region, with HTML names on top. */
import { data, erasIn, shortName, zoneOf } from "./data.js";
import { escapeHtml } from "./format.js";
import { openEra } from "./sheet.js";
import { expandZone, listen, readStorage, state, writeStorage } from "./state.js";

const svg = document.getElementById("map-svg");
const labels = document.getElementById("map-labels");
const frame = document.getElementById("map-frame");
const box = document.getElementById("map-box");
const buttons = document.getElementById("map-size");
const MAX_SIZE = 4;
let size = 1; // 1 = full width

function draw() {
  const { map, regions, regionById } = data;
  const [left, top, width, height] = map.viewBox;
  svg.setAttribute("viewBox", map.viewBox.join(" "));

  const areas = regions.map((r) => {
    const path = map.regions[r.id];
    // The second path, wide and invisible, enlarges the area to touch.
    return `<g data-map-region="${r.id}" tabindex="0" role="button" aria-label="${escapeHtml(r.name)}" style="--c:${r.color}">
      <title>${escapeHtml(r.name)}</title><path class="dots" d="${path}"/><path class="hit-area" d="${path}"/></g>`;
  });
  const leaderLines = map.leaderLines.map(({ region, to }) => {
    const [labelX, labelY] = map.labels[region];
    return `<path class="leader-line" data-filter-region="${region}" style="--c:${regionById.get(region).color}"
      d="M${labelX + 46} ${labelY}L${to.join(" ")}"/>`;
  });
  svg.innerHTML = `<path class="outside-timeline" d="${map.outsideTimeline}"/>${areas.join("")}${leaderLines.join("")}`;

  const label = (region, text, [px, py]) => `<span class="tinted" data-filter-region="${region.id}"
    style="--c:${region.color};left:${(((px - left) / width) * 100).toFixed(1)}%;top:${(
      ((py - top) / height) *
      100
    ).toFixed(1)}%">${escapeHtml(text).replace(" et Venezuela", "<br>et Venezuela")}</span>`;
  labels.innerHTML =
    regions.map((r) => label(r, shortName(r), map.labels[r.id])).join("") +
    map.extraLabels.map((l) => label(regionById.get(l.region), l.name, l.position)).join("");
}

function open(group) {
  const region = data.regionById.get(group.dataset.mapRegion);
  const era =
    erasIn(region, state.year)[0] ?? region.eras.find((e) => e.start > state.year) ?? region.eras[0];
  expandZone(zoneOf(region).id);
  openEra(era.id, { opener: group });
}

function setSize(newSize) {
  const middle = (position, visible, total) => (position + visible / 2) / total;
  const cx = middle(frame.scrollLeft, frame.clientWidth, box.offsetWidth);
  const cy = middle(frame.scrollTop, frame.clientHeight, box.offsetHeight);
  size = Math.min(MAX_SIZE, Math.max(1, newSize));
  box.style.width = `${size * 100}%`;
  frame.classList.toggle("enlarged", size > 1);
  frame.scrollLeft = cx * box.offsetWidth - frame.clientWidth / 2;
  frame.scrollTop = cy * box.offsetHeight - frame.clientHeight / 2;
  buttons.querySelector("[data-size=out]").disabled = size <= 1;
  buttons.querySelector("[data-size=in]").disabled = size >= MAX_SIZE;
}

/** With a mouse, the enlarged map is moved by dragging it; with a finger, native scrolling is enough. */
function enableDragging() {
  let start = null;
  let hasDragged = false;
  frame.addEventListener("pointerdown", (e) => {
    hasDragged = false;
    if (e.pointerType === "mouse" && e.button === 0 && size > 1) {
      start = { x: e.clientX, y: e.clientY, left: frame.scrollLeft, top: frame.scrollTop };
    }
  });
  addEventListener("pointermove", (e) => {
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) + Math.abs(dy) > 5) hasDragged = true;
    if (!hasDragged) return;
    frame.classList.add("dragging");
    frame.scrollLeft = start.left - dx;
    frame.scrollTop = start.top - dy;
  });
  addEventListener("pointerup", () => {
    start = null;
    frame.classList.remove("dragging");
  });
  // Releasing after a drag must not open a sheet.
  frame.addEventListener(
    "click",
    (e) => {
      if (!hasDragged) return;
      e.stopPropagation();
      e.preventDefault();
      hasDragged = false;
    },
    true,
  );
}

export function startMap() {
  draw();
  setSize(Number(readStorage("map-size", 1)) || 1);
  enableDragging();

  listen("filter", () => {
    for (const g of svg.querySelectorAll("[data-map-region]")) {
      g.classList.toggle("filtered-out", state.hidden.has(g.dataset.mapRegion));
    }
  });
  buttons.addEventListener("click", (e) => {
    const choice = e.target.closest("button")?.dataset.size;
    if (!choice) return;
    setSize({ in: size * 1.4, out: size / 1.4, all: 1 }[choice]);
    writeStorage("map-size", size);
  });
  svg.addEventListener("click", (e) => {
    const group = e.target.closest("[data-map-region]");
    if (group) open(group);
  });
  svg.addEventListener("keydown", (e) => {
    const group = e.target.closest("[data-map-region]");
    if (!group || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    open(group);
  });
}
