# Offshore wind

A single-page dashboard on offshore wind: what is installed, where the resource sits, how the technology is changing, and what it costs.

Live: https://electrifysimon.github.io/osw-dashboard/ (passphrase `ofw`)

## What it shows

Five views, twenty-five panels.

| View | Panels |
|---|---|
| Overview | Installed capacity trend, regional split, generation, top generating markets, build rate against the 2030 pathway, pathway progress, latest-year table |
| Resource | Bubble map of technical potential for the top 50 countries and areas, potential by World Bank region, potential of Small Island Developing States, full country table with search and region filter |
| Technology | Annual additions, turbine size with percentile band, average project size, patent activity by component, top ten markets, component cards |
| Costs | LCOE trend by region, installed cost breakdown, installed cost trend, capacity factor trend, O&M trend, O&M by country, investment gap, cost of capital, market table |
| Data and notes | Definitions, sources, data-quality checks |

## One data layer

`data/osw.json` holds every number on the page. It is generated from the IRENA workbook in `data/raw/` by `scripts/build_data.py`, which also computes the `derived` block: growth multiples, percentage changes, sums, the share of the pathway built. `build.py` inlines that JSON into the page as a single object.

No figure in the copy is typed. Every chart title is assembled at render from the same series it plots, so a data refresh moves the words with the numbers.

## Build and publish

```bash
python3 scripts/build_data.py   # workbook -> data/osw.json
python3 build.py                # -> build/index.html
bash publish.sh                 # -> gated/index.html, encrypted, then index.html
```

`publish.sh` runs the first two steps, gates the result with Staticrypt using `gate-template.html`, and copies the encrypted page to the repo root. The passphrase lives in the `OSW_PASS` environment variable, defaulting to `ofw`.

Run publish before `git add`. The script rewrites `index.html`, so staging first would commit the previous build.

## Layout

- `index.tpl.html` — markup, tokens, styles. One `{{DATA}}` slot.
- `assets/app.js` — panels, charts, tables, map, theme, tabs.
- `vendor/` — ECharts and the two typefaces.
- `scripts/probe.py` — Playwright check: counts per tab, page errors, theme switch, card navigation.
- `data/raw/IRENA_OSW_Dashboard_Data_v81.xlsx` — the source workbook, unchanged.

## Type and colour

Montserrat for display, Inter for everything else, both self-hosted. IRENA blue `#0073AB` is the only accent. Technology colours from the IRENA palette appear only where a chart encodes categories.

## Verification

```bash
python3 -m http.server 8099
python3 scripts/probe.py http://127.0.0.1:8099/build/index.html /tmp/osw
```

Pass condition: five tabs, every plot holds an ECharts instance, no page errors, theme toggle repaints chrome and charts, fourth KPI card opens the costs view.

Latest run: 25 panels, 0 errors, first card at 338px, responsive QA passes at seven widths from 320 to 1440.
