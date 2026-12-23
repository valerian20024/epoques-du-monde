# Les époques du monde

An interactive timeline of world history: thirty-two regions aligned on the same time scale, from 3000 BCE to today. The text shown to visitors is in French for now.

The guiding choice: **no region serves as the reference**. There is no "Antiquity" or "Middle Ages" in the background, because that periodisation is European. Each region has its own periods, and the same level of detail.

## Running the site

There is nothing to build. You only need a local server, because the browser blocks the modules and data files of a page opened with a double-click.

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Publishing

Copy to any static host: `index.html`, `favicon.svg`, `css/`, `js/`, `data/` and `fonts/`. The rest is only used for development.

All addresses are relative: the site also works in a subfolder, as on GitHub Pages (`user.github.io/epoques-du-monde/`). It loads nothing from any other site, fonts included.

## Structure

```
index.html            page structure
css/                  style.css, fonts.css
js/
  main.js             entry point
  data.js             loads and links the files in data/
  state.js            page state, and the only way to change it
  timeline.js         ruler, zones, regions, shared events
  map.js              dot map
  controls.js         filters and zone folding
  sheet.js            sheet of an era or an event
  world.js            "The world in…" and snapshots
  chronology.js       detailed list
  discoveries.js      tracking, export and import
  url.js              links to a year or an era
  format.js           formatting of years and texts
data/
  zones.json          the eight zones and the order of the regions
  regions/*.json      one file per region
  events.json         events that affect several regions
  snapshots.json      years suggested at the top of the page
  sources.json        sources cited at the bottom of the page
  map.json            map paths (generated, do not edit by hand)
tools/
  validate.mjs        data checks
  map/                map generator and its settings
fonts/                Inter and Marcellus, with their licenses
LICENSE.md            license of the code
LICENSE-CONTENT.txt   license of the texts and data
```

### How information flows

A click calls a function in `state.js`, which changes the state and then notifies the subscribed modules. Each one updates its own part of the page.

```
click → setYear(1250) → state.year = 1250 → subscribers to "year": timeline, world, url
```

The timeline has two levels of rendering. `draw()` rebuilds everything, on a zoom, a filter or a folding. `markYear()` only changes classes and texts, which keeps the ruler smooth.

## Correcting or adding an era

Each region is a file in `data/regions/`. Years BCE are negative, and there is no year 0. Ids and field names are in English; the values shown to visitors are in French.

```json
{
  "id": "cambodia-angkor",
  "name": "Angkor",
  "start": 802,
  "end": 1431,
  "approximate": true,
  "foreignRule": true,
  "text": "Une ou deux phrases.",
  "debated": "Ce sur quoi les historiens ne s'accordent pas.",
  "dates": [{ "year": 802, "text": "Jayavarman II, roi universel", "label": "Angkor" }]
}
```

| Field | Role |
|---|---|
| `id` | Unique and stable: it is used in links and to track discoveries. Do not change it after publication. |
| `end` | `null` if the era is ongoing. |
| `approximate` | Optional. Displays "vers" (circa). |
| `foreignRule` | Optional. Hatching: the region is dominated, at least in part, by an outside power. Conquering dynasties that settled locally are not concerned. |
| `debated` | Optional. "Point discuté" (debated point) box. |
| `label` | Optional. Short name shown below the timeline, when there is room. |

The order of the eras is free: those that overlap are automatically spread over several lanes.

After any change:

```sh
npm run validate
```

This check finds duplicate ids, dates outside their era and unknown regions. It does not check historical accuracy.

## Adding a region

1. Create `data/regions/xyz.json`, modelled on the others.
2. Add `xyz` to a zone in `data/zones.json`.
3. In `tools/map/settings.json`, give its countries and the position of its name (longitude, latitude).
4. Run `npm install`, `npm run map`, then `npm run validate`.
5. Add it to the shared events that concern it.

## Direct links

| Address | Opens |
|---|---|
| `#1250`, `#-500` | a year |
| `#cambodia-angkor` | an era |
| `#cambodia-angkor/1296` | an era, in a given year |
| `#black-death` | a shared event |

## Roadmap

**1. Foundations**
- [x] Publish on GitHub Pages
- [x] Choose a license
- [x] State clearly how Claude was used

**2. Easier to explore**
- [ ] Tabs: Explore, Chronology, My discoveries, About
- [ ] Search in the chronology
- [ ] Offline use

**3. Reliable**
- [ ] Check the key dates zone by zone, with sources
- [ ] Review by people who know each region

**4. More languages**
- [ ] Move the text into one file per language
- [ ] First translation

**Later**
- [ ] Map that changes with the selected period
- [ ] Python tools and SQLite, if the data outgrows plain files

## How this project was made

Most of the code and historical text was generated by Claude, an AI made by Anthropic, under the direction of valerian20024, who designed the project and made the editorial choices. Mistakes are possible: see [Verification status](#verification-status). Corrections are welcome.

## Verification status

- Most of the **broad frameworks** (start and end of the eras) were compared with the sources cited at the bottom of the page. Those of Europe, Russia and the Middle East follow the usual dates.
- The **key dates** have not yet been checked one by one.

## Credits

- Outlines: [Natural Earth](https://www.naturalearthdata.com/), public domain.
- Fonts: Inter and Marcellus, SIL Open Font License 1.1 (texts in `fonts/`).

## License

You may use, change and share this project for noncommercial purposes. It is source-available rather than open source, because commercial use is not allowed.

| Part | License |
|---|---|
| **Code**: everything not listed below | [PolyForm Noncommercial 1.0.0](LICENSE.md) |
| **Texts and data**: `data/`, and the French texts in `index.html` | [CC BY-NC-SA 4.0](LICENSE-CONTENT.txt) |
| **Fonts**: `fonts/` | SIL Open Font License 1.1 |

The Natural Earth outlines behind the map remain in the public domain.

When you share a copy, include both license files and this notice:

```
Required Notice: Copyright 2026 Valérian Wislez (https://github.com/valerian20024/epoques-du-monde)
```

If you change the texts or data, credit the project, say what you changed, and share your version under CC BY-NC-SA 4.0 too.

This section is a summary. The license files are what applies.
