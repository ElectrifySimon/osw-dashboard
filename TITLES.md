# Titles from prose: the method

Written 2026-12-09 after the offshore-wind long read. The failure it corrects: I treated "titles" as the section headings and left the masthead, deck, rail, figure titles and table captions untouched, then justified it after the fact.

## Step 1. Inventory the slots before writing anything

Count every place a title appears. A long read carries twelve kinds:

| Slot | Count here |
|---|---|
| Browser title | 1 |
| Masthead (h1) | 1 |
| Deck (hero sub) | 1 |
| Lead paragraph | 1 |
| Rail labels | 7 |
| Section headings | 7 |
| Figure numbers + titles + units | 8 x 3 |
| Table captions | 2 |
| Closing heading + CTA label | 2 |
| Footer line | 1 |

Scope is the count. If the count is not written down, the scope will silently shrink to the two slots that are easiest to edit.

## Step 2. Reduce each section to one sentence

Read the section's prose and write: subject, change, magnitude, date. Nothing else. If the section has no magnitude, it is not a data section and its title should be a scope statement, not a finding.

## Step 3. Build the finding

Shape: subject + verb + number + comparator.

- Weak: "The rate"
- Strong: "Meeting the 2030 pathway requires 81 GW a year, against a record of 19.9 GW in 2021"

The comparator is what makes it memorable. A number alone is data; a number against another number is a finding.

## Step 4. Round for recall, keep precision for audit

The masthead and section headings take one significant figure or a plain multiplier: ten times, half, two thirds, four countries.

The body and the figure units keep the exact value: 9.6 times, 62.5%, 71,483 GW, 3.55 US cents.

Rationale: a title is repeated from memory in a corridor. A body figure is checked against a source. Optimise each for its own job. The masthead said "9.6 times" and lost to "ten times" because 9.6 is a spreadsheet output, not a sentence a person says.

Check rounding against the inputs, not against the output. 81 is a rounded 80.6; 8.4 is one year of a series that ran 1.6 to 19.9. Two decimal places were false precision, so ten was the more honest number, not the looser one.

## Step 5. Register pass

Set the voice before writing, not after. For an IGO client:

- Formal, neutral, declarative.
- No metaphor, no irony, no imperative, no rhetorical question.
- Named subject in the masthead.
- Dated and quantified claims only.
- No evaluative verbs ("sets the ceiling") where a factual one exists ("constrains deployment").

## Step 6. Level rules

| Slot | Rule |
|---|---|
| Browser title | Masthead text, no punctuation tricks |
| Masthead | One finding, 6 to 9 words, comparator included |
| Deck | The same claim as a sentence with the numbers in it |
| Rail label | Two words, parallel grammar across all sections, no verbs |
| Section heading | Full finding, 12 to 18 words, provable by the figure underneath |
| Figure title | Only what the chart plots. Never a number the chart does not show |
| Figure unit | Axis description, period, scenario, money basis |
| Table caption | What, by what, end date |
| Closing heading | What the reader gets if they click |
| CTA label | Verb plus object, no "here", no "more" |

## Step 7. Three tests before publishing

1. Repeat test. Read the masthead once, look away, say it. If it does not survive, it is not memorable.
2. Proof test. Does the exhibit under the heading prove the heading? If the chart shows turbines and the title mentions project size, one of them is wrong.
3. Scope test. Number of slots in the inventory equals number of titles changed. Then grep for any title string that still reads as a label.

## Failure modes seen

- Treating "titles" as section headings only, then defending the omission as a design choice.
- Justifying a label rail by saying full sentences are slow to scan. True for the rail, irrelevant to the masthead.
- Choosing the exact ratio because it is defensible under review. Defensibility is not the brief; recall is.
- Letting a figure title carry a statistic that the figure does not plot.
- Writing a heading that describes the topic ("The price") instead of the finding ("Equipment got cheaper; the cost of money now sets the price").
