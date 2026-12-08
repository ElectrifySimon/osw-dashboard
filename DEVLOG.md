# Devlog

## v1, 8 December 2026

Source: `OSW_Dashboard_IRENA_v81.html`, a single 860 KB file with Chart.js, an embedded Montserrat subset, an embedded workbook and its own sheet parser. Nineteen canvases across four sections, no tabs, no gate.

Rebuilt on the house shell rather than adapted in place. The workbook stayed the data source; the renderer changed.

**What carried over**

- All 25 chart definitions, their titles, units and source labels, read from `Chart_Text`.
- The KPI set, trimmed to five for the strip and kept in full inside the panels.
- The workbook's own consistency notes, surfaced on the data tab.
- Montserrat, extracted from the original file so the IRENA type choice survives.

**What changed**

- Chart.js to ECharts. Twenty-five panels from one config array instead of hand-written canvases.
- One JSON data layer inlined at build, replacing the in-browser xlsx parser. The workbook is now a build input, not a runtime dependency.
- Five tabbed views with a sticky strip, instead of one long scroll with prev and next buttons.
- Claim titles computed at render, so the sentence moves when the numbers do.
- Staticrypt gate with the house passcode template.

**Verification**

| Check | Result |
|---|---|
| Page errors | 0 |
| Panels with an ECharts instance | 25 of 25 |
| Tabs | 5, roving tabindex, arrow keys |
| First card offset | 338px, limit 340 |
| Horizontal overflow | 0 at 1440 and at seven widths from 320 |
| Contrast, ink and muted | 18.0 and 5.9 |
| Theme switch | chrome and charts repaint |
| Card navigation | fourth card opens costs |
| Gate | passphrase `ofw` unlocks the page |

**Open**

- A CSV export beside the JSON one, for readers who want the country table in Excel.
- The resource map shows the top 50 by potential. A choropleth over all 115 would need geometry; the bubble map avoids a 300 KB basemap for one panel.
- Regional LCOE series start later than the global one. Worth checking whether the workbook holds the earlier years.
