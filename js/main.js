/** Entry point: loads the data, then starts each part of the page. */
import { startChronology } from "./chronology.js";
import { startControls } from "./controls.js";
import { loadData } from "./data.js";
import { startDiscoveries } from "./discoveries.js";
import { startMap } from "./map.js";
import { startSheet } from "./sheet.js";
import { restoreState } from "./state.js";
import { startTimeline } from "./timeline.js";
import { startUrl } from "./url.js";
import { startWorld } from "./world.js";

try {
  await loadData();
  restoreState();
  startChronology();
  startControls();
  startTimeline();
  startMap();
  startWorld();
  startDiscoveries();
  startSheet();
  startUrl();
} catch (error) {
  console.error(error);
  const alert = document.getElementById("alert");
  alert.textContent =
    "La frise n'a pas pu se charger. Rechargez la page ; si cela continue, regardez la console du navigateur.";
  alert.hidden = false;
}
