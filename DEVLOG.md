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
| Gate | passphrase `osw` unlocks the page |

**Open**

- A CSV export beside the JSON one, for readers who want the country table in Excel.
- The resource map shows the top 50 by potential. A choropleth over all 115 would need geometry; the bubble map avoids a 300 KB basemap for one panel.
- Regional LCOE series start later than the global one. Worth checking whether the workbook holds the earlier years.

## v1.1, 9 December 2026

Added the long read: `longread.html`, eight sections, six figures, 1,630 words of prose.

**The argument.** The pathway sets 494 GW; the build rate decides whether it arrives. Sections run from the fleet and its concentration, through the 81 GW a year requirement, the resource, the cost of capital, the hours the machines run, the logistics of a 10 MW nacelle, six objections, and the three numbers that set the decade.

**What it adds to the build**

- `data/land.svg`, a single projected path from a 177-feature country outline, 48 KB, drawn at 7.5% ink so the bubbles carry the colour.
- A second Staticrypt pass in `publish.sh`, so the two pages share one passphrase and one template.
- A `Long read` link in the dashboard masthead, and a back link on the article.

**Prose gate**

Measured with the pipeline scripts on the prose only, figures and headings stripped: 1,637 words, 73 sentences, mean 22.4, p90 34, longest 39, fragments 8.2%, colons and semicolons 2.4 per 1,000. Overlap check 0 runs of six shared words. Two rewrite rounds were needed to reach the band: the first draft ran at a mean of 19.2 with a 42-word maximum, fixed by merging fourteen pairs and splitting three long sentences.

**Figure QA**

Vision review drove three rounds on the map. First pass: unlabelled bubble cloud, no scale key, no landmass, 3/10. Second: land plus labels plus key, but the key collided with the source line and the colour ramp was invisible at that size, 5/10. Third: single hue, area and shade both scale with potential, nine labels with a collision filter, key separated, 7/10. The claim moved to what the map actually shows: four countries hold half the potential.

**Open**

- The article is 1,630 words against the 2,000 the section plan assumed, because the merge pass compressed the short sentences rather than adding new material.
- Only nine of the top 50 bubbles are labelled. A leader-line pass would allow more without crowding Europe.
- The long read and the dashboard duplicate the figure pipeline. One shared chart module would halve the code.

## v1.2, 9 December 2026

Editing pass on the long read after a review called the text unedited. Six defects, all structural rather than verbal.

- Section 06 had no heading. Added one on turbine and project size; its lead no longer repeats the numbers the chart states.
- Section 05 carried the turbine-size claim but plotted capacity factor. Heading now matches its figure.
- Figures ran 1 to 5, then 7, 8, 6. Relabelled in document order; the investment chart is Figure 8.
- The investment chart sat outside the two-column grid in section 07 and rendered full bleed. Moved inside the column.
- The "factories, ports and contracts two to five years ahead" argument appeared three times. Kept in the answer block and section 02, replaced in section 07 with the three actors (ministry, port authority, bank).
- Source labels rendered "SOURCE IRENA" with no colon. Now "Source:" followed by a space, on all eight figures.

Also: the 185-word cost paragraph in section 04 split in two, the regional potential list turned into an argument (two regions hold 61%), the about block de-meta'd, the last eyebrow removed, and every text block set to one measure so nothing in a section column steps in from the others.

## v1.3, 9 December 2026

Title ladder applied to both pages, audited with `title_audit.py` on the built files.

- Brand is now a breadcrumb, identical on both pages: `Energy · Offshore wind · 2025`.
- Long read masthead is a narrative claim, `Offshore wind must build at 10x its current pace`, 9 words, one number, no colon. One standfirst under it carries the evidence.
- Section headings rewritten as findings with two numbers or a comparator. Rail kicker 04 is `Economics`, because `Levelised cost` trips the verb list.
- Eight figure titles cut to 8 to 14 words, each with a verb, a number and a comparator. No chart repeats its section's number.
- All 27 dashboard card titles rewritten to the same contract; `per cent` replaced by `%`.
- Bug fixed: the floating-potential card read `7,144%`, from multiplying an already-percent value by 100. It now reads 71%.
- `<title>` tags use a middot, no em dash.

Long read audit: PASS. Dashboard audit: one finding, `missing rung: section`, which is the accepted shape of a tabbed dashboard.

## v1.4, 9 December 2026

Chart-system pass. `chart_audit.py` returns 0 cards on this markup (cards are `figure.act-figure` and `div.plot`), so the audit ran against the rendered ECharts options instead, queried through `[_echarts_instance_]`.

Long read, all seven ECharts figures rebuilt on the token set:

- Grid clearance: top 40, bottom 22, right 26 minimum, 52 on the band charts. Nothing touches the canvas edge.
- Unit label at the plot's top-left as `graphic` text, derived from the unit line. Every centred and end-anchored axis name removed.
- Change over time: 1.8 stroke, no point symbols. The end value stays labelled.
- Ranked horizontal bars carry no vertical gridlines; bars are neutral except the point that carries the claim.
- Category labels wrap at 168 px, never ellipsis.
- Band charts: two-act key row at the bottom-left, anchored ramp, 1.8 average line.
- Colour moved to `#0073a7` main, `#f3913a` accent, `#0b7c7f` third, `#c3ccd4` neutral.
- Canvas text is rebuilt after `document.fonts.ready`, so the webfont lands in the labels.

Dashboard: the region donut is gone, replaced by a ranked bar chart sorted largest first with value and share labels. Patents use the six-step blue ramp rather than five neutrals. Single-series charts carry the main hue. Clearance fixed on ten cards (bottom 4 and 6 raised to 22, right 18 raised to 26, top 34 to 40). LCOE lines lose their point symbols. Footer source groups are h3, so they stop reading as document sections.

## v1.5, 9 December 2026

Simulator tab. The MARINEWIND LCOE tool from the University of York is ported client side, no server, no iframe.

- `assets/sim.js` holds the model: Weibull wind to the IEA 15 MW power curve, capacity factor, then the cost, WACC and ROE calculations the original runs, 1,000 Monte Carlo paths.
- Fidelity check: with a seeded RNG and identical parameters, the port returns LCOE 226.378 against the original's 226.370, WACC 8.68493 against 8.68493, ROE 11.32428 against 11.32426. The small LCOE gap is the median index convention on an even sample.
- Inputs: ten market presets, then farm, finance, cost and resource. Four variables carry a `fixed` switch, exactly as the original does; they start off so the spread is the model's own.
- Outputs: median with the 5th and 95th percentile, sLCOE, WACC and ROE, a histogram of the 1,000 paths, the real WACC path with its band, and the eight markets with complete presets ranked.
- The unit label on each chart sits on the plot's left edge, not the card edge.
- MARINEWIND is credited once, in the tab footer. No method prose on the page.
