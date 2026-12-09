# Operating notes

## Live

https://electrifysimon.github.io/osw-dashboard/
Passphrase: `osw` (Staticrypt, no remember-me).

## Rebuild after a data change

1. Replace `data/raw/IRENA_OSW_Dashboard_Data_v81.xlsx`. Keep the sheet names; the generator reads them by name.
2. `bash publish.sh`
3. `git add -A && git commit -m "data: <what changed>" && git push origin main`

`publish.sh` now gates two pages, `index.html` and `longread.html`, and ships `data/land.svg` beside them. Figures quoted in the long read are typed into the prose, so a data change that moves one of them needs a matching edit in `longread.tpl.html`. The derived block prints every value the prose uses.

`publish.sh` runs `scripts/build_data.py`, then `build.py`, then Staticrypt. Publishing before staging matters: the script rewrites `index.html`, so `git add -A` first would commit the old ciphertext.

## What the generator expects

Sheet names, case sensitive: `KPIs`, `Chart_Text`, `Texts`, `Settings`, `Sources`, and the series sheets listed in `scripts/build_data.py` (`Capacity`, `Regions`, `Top10`, `Deploy_Gap`, `Additions`, `Turbine`, `Project_Size`, `Site_2025`, `Patents`, `LCOE`, `Cost_Breakdown`, `OM_Country`, `Invest_Gap`, `Potential_Region`, `SIDS_Potential`, `Resource_Map`, `Potential_Table`, `Generation`, `Gen_Top10`, `TIC_Trend`, `CF_Trend`, `OM_Trend`, `Ambition`).

Rows beginning with `Source:` are dropped, as are blank rows. Column order is not assumed except in `Regions`, `Deploy_Gap`, `Ambition` and `Resource_Map`, where the position carries meaning.

## Derived figures

`scripts/build_data.py` prints the `derived` block on every run. It holds the numbers the copy quotes: capacity multiple since the first year, generation growth, LCOE and installed-cost change, share of the pathway built, build-rate ratio, potential sums, turbine growth.

If a new sheet changes the shape of a series, the derived value goes `None` and the page prints `n/a`. That is the intended failure: a blank is visible, a plausible wrong number is not.

## Verification

```bash
python3 -m http.server 8099
python3 /path/to/dashboard-designer/scripts/canon_audit.py http://127.0.0.1:8099/build/index.html --pass compute
python3 /path/to/dashboard-designer/scripts/responsive_qa.py http://127.0.0.1:8099/build/index.html
python3 scripts/probe.py http://127.0.0.1:8099/index.html /tmp/gate osw
```

Pass conditions from the last run: canon audit first card 338px (limit 340), tabs 273px, contrast 18.0 and 5.9, zero horizontal overflow. Responsive QA passes at 320, 390, 414, 600, 768, 1024 and 1440. Gate probe: five tabs, every plot holds an instance, no page errors, fourth KPI opens costs.

## Traps already paid for

| Symptom | Cause | Fix |
|---|---|---|
| Horizontal scrollbar on the overview tab | A wide table inside a third-width card forced the grid track open | `min-width:0` on the table host and `max-width:100%` on the scroll wrapper |
| Endpoint label read `undefined` | `markPoint` data carried a coordinate and no value | Pass `value` alongside `coord` |
| Ten region chips overflowed a narrow card | The overview table was wired to the potential table | Give the overview its own summary renderer |
| Charts blank after a theme switch | Instances hold their own colour constants | Rebuild every instance on the `osw-theme` event |
| Passphrase page opened in dark mode | The gate template shipped `data-theme="dark"` | Default the template to light, dark as an override |
| Long read map lost its landmass and its key | The local server served `build/`, so `data/land.svg` resolved to a path that did not exist | Stage `data/` into `build/` and into `gated/`, and confirm the fetch in a probe |
| Map key sat on top of the source line | The map div had a fixed height, so the key overflowed into the caption | Set the map container to `height:auto` and check key bottom against source top |

## Known limits

- The workbook's regional potential sums to 71,483 GW and the country sheet to 71,481 GW. Both are printed on the data tab with the 2 GW gap named.
- The resource map plots 50 countries and areas from `Resource_Map`, not all 115. The table carries the full set.
- Regional LCOE series are shorter than the global series; the lines connect over missing years and the tooltip shows `n/a`.
- The pathname case matters on Pages: `github.io/osw-dashboard/` with a lowercase repo name.
