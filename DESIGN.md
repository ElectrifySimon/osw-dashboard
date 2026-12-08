# Design

Specification of record. Change this file before the page.

## Colour

| Role | Light | Dark |
|---|---|---|
| Page | `#f5f5f2` | `#0c1015` |
| Surface | `#ffffff` | `#131a21` |
| Ink | `#12171c` | `#eef2f5` |
| Muted | `#5b666d` | `#95a2ac` |
| Hairline | `#e3e3dd` | `#222c36` |
| Accent | `#0073AB` | `#4EA8D8` |
| Accent soft | `#e7f2f8` | `#13242f` |

IRENA blue is the only accent. Category colour comes from the IRENA technology palette and only where a chart encodes a category: wind offshore `#0073AB`, floating `#00A3CA`, bioenergy `#86BC25`, solar heating `#F4B700`, solar CSP `#EE8700`, geothermal `#B03218`, electricity `#6E368C`, grey `#58585A`.

Status colour is not used. The page reports quantities, not judgement.

## Type

- Display: Montserrat, 600 and 700, headings and the wordmark.
- Interface: Inter, 400 to 650, body, labels, axis text.
- Interface is 14px base, 12 to 13px in cards and tables.
- Every figure column uses tabular numerals.

Scale: h1 22 to 27px, panel title 15.5px, unit line 12px, body 13.5px, table 12.5px, source line 10.5px.

## Space

Unit 4px. Card padding 20px. Grid gap 16px. Section gap 20 to 26px. Radius 14px on cards, 9px on controls, 3px on bar ends.

## Elevation

Two shadows only. Resting: `0 1px 2px rgba(16,24,32,.04), 0 8px 24px -12px rgba(16,24,32,.14)`. Hover: one step stronger. Cards also carry a hairline, because a shadow alone blurs into the background.

## Layout

Twelve-column grid. Panels are half (6), third (4), two-thirds (8) or full (12). Width is declared per panel in the config, never chosen per screenshot.

Overview: 8 + 4, 6 + 6, 4 + 4 + 4.
Resource: 12, 6 + 6, 12.
Technology: 6 + 6, 6 + 6, 6 + 6.
Costs: 8 + 4, 6 + 6, 6 + 6, 4 + 4 + 4.

Breakpoints: 1180px drops five KPI cards to three, 820px stacks every panel to full width, 560px reduces type and drops chrome icons.

## Motion

Sixteen milliseconds of colour on hover. Chart animation 480ms on first paint, none on resize. No entrance animation, no scroll effects.

## Chart frame

- Claim in the title, one sentence, with the number in it.
- Unit, population and period in the grey line under it.
- Source in small type at the foot of the card, above a hairline.
- Frameless axes, horizontal gridlines only, no ticks.
- Legend at the bottom left, circle marks, 7px.
- Tooltip confined to the card.
