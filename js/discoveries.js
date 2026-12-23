/** Tracking of discovered eras, and its backup in a file. */
import { data } from "./data.js";
import { escapeHtml } from "./format.js";
import { addDiscoveries, listen, state } from "./state.js";

const $ = (id) => document.getElementById(id);
const FORMAT = "epoques-du-monde/discoveries";

function render() {
  $("discoveries-total").textContent = `${state.discovered.size} / ${data.eraById.size} époques`;
  $("discoveries-list").innerHTML = data.regions
    .map((region) => {
      const total = region.eras.length;
      const discovered = region.eras.filter((e) => state.discovered.has(e.id)).length;
      return `<div class="progress" style="--c:${region.color}"><span>${escapeHtml(region.name)}</span>
        <span>${discovered} / ${total}</span><div><i style="width:${(discovered / total) * 100}%"></i></div></div>`;
    })
    .join("");
}

function announce(message) {
  $("discoveries-message").textContent = message;
}

function exportFile() {
  const content = JSON.stringify({ format: FORMAT, version: 1, eras: [...state.discovered] }, null, 2);
  const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: "mes-decouvertes.json" });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The discoveries in the file are added to those on the device, without erasing anything. */
async function importFile(file) {
  try {
    const content = JSON.parse(await file.text());
    if (content.format !== FORMAT || !Array.isArray(content.eras)) throw new Error("unknown format");
    const added = addDiscoveries(content.eras);
    announce(
      added
        ? `${added} découverte${added > 1 ? "s" : ""} ajoutée${added > 1 ? "s" : ""}.`
        : "Rien de nouveau dans ce fichier.",
    );
  } catch {
    announce("Ce fichier n'est pas une sauvegarde de découvertes.");
  }
}

export function startDiscoveries() {
  render();
  listen("discovered", render);
  $("export").addEventListener("click", exportFile);
  $("import").addEventListener("click", () => $("import-file").click());
  $("import-file").addEventListener("change", async (e) => {
    if (e.target.files[0]) await importFile(e.target.files[0]);
    e.target.value = ""; // allows the same file to be loaded again
  });
}
