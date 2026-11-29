# CivScore parameter files

Every value that drives a CivScore result lives in one of the files below. Edit them directly, then verify with:

```bash
npm run check:parameters
```

It prints `✓` per valid file, or the exact field that is wrong and why. `npm test` runs the same checks plus the full engine tests.

GitHub links point to the `perf/cache-hub-sphere` branch; once merged, replace it with `main`.

## Files

| File | What it controls | Review | Edit |
|---|---|---|---|
| [config/civscore-parameters.json](../config/civscore-parameters.json) | Scoring scale: M and K bands, empirical maximum, theoretical range, energy formula constants, population interval, CV component ranges, reference estimate | [View](https://github.com/Civilisation-one/WEBSITE/blob/perf/cache-hub-sphere/config/civscore-parameters.json) | [Edit on GitHub](https://github.com/Civilisation-one/WEBSITE/edit/perf/cache-hub-sphere/config/civscore-parameters.json) |
| [data/civscore-energy.json](../data/civscore-energy.json) | Each country's primary energy use (TWh/year) and year, with source and licence; feeds country K_E and the country average | [View](https://github.com/Civilisation-one/WEBSITE/blob/perf/cache-hub-sphere/data/civscore-energy.json) | [Edit on GitHub](https://github.com/Civilisation-one/WEBSITE/edit/perf/cache-hub-sphere/data/civscore-energy.json) |
| [data/civscore-global-energy.json](../data/civscore-global-energy.json) | World primary energy per year, 1965–2024; feeds the global K_E graph | [View](https://github.com/Civilisation-one/WEBSITE/blob/perf/cache-hub-sphere/data/civscore-global-energy.json) | [Edit on GitHub](https://github.com/Civilisation-one/WEBSITE/edit/perf/cache-hub-sphere/data/civscore-global-energy.json) |
| [data/civscore-nodes.json](../data/civscore-nodes.json) | The 200 country nodes: names, capitals, ISO codes, coordinates, status | [View](https://github.com/Civilisation-one/WEBSITE/blob/perf/cache-hub-sphere/data/civscore-nodes.json) | [Edit on GitHub](https://github.com/Civilisation-one/WEBSITE/edit/perf/cache-hub-sphere/data/civscore-nodes.json) |
| [lib/kkf/types.ts](../lib/kkf/types.ts) | The 10 Kowalski domains and 7 technology domains (code; changing them affects the engine's type checks) | [View](https://github.com/Civilisation-one/WEBSITE/blob/perf/cache-hub-sphere/lib/kkf/types.ts) | [Edit on GitHub](https://github.com/Civilisation-one/WEBSITE/edit/perf/cache-hub-sphere/lib/kkf/types.ts) |
| [lib/connectors/statistics.ts](../lib/connectors/statistics.ts) | The 39 statistics connector entries, wave priorities and status labels | [View](https://github.com/Civilisation-one/WEBSITE/blob/perf/cache-hub-sphere/lib/connectors/statistics.ts) | [Edit on GitHub](https://github.com/Civilisation-one/WEBSITE/edit/perf/cache-hub-sphere/lib/connectors/statistics.ts) |

Rules enforced by the checks are in [lib/kkf/parameters.ts](../lib/kkf/parameters.ts) and [scripts/check-parameters.ts](../scripts/check-parameters.ts).

## `config/civscore-parameters.json` fields

| Field | Current value | Meaning |
|---|---|---|
| `kowalski.empiricalMax` | 2 | Highest measurable M. Bands must end here. |
| `kowalski.minimumDomainCoverage` | 1 | Share of the 10 domains needed before an M score is published (1 = all). |
| `kowalski.bands` | 0–0.5–1–1.5–2 | Fragmented, Structured, Integrated, Wisdom. Each band includes its lower bound. |
| `theoretical.min` / `max` | 2.01 / 6.66 | Speculative M range, display only. Must stay above `empiricalMax`. |
| `theoretical.bands` | 2–3–4–5–6–6.66 | Extraterrestrial … Creator. |
| `kardashev.displayMax` | 6.66 | K values are clipped to 0–6.66 for display; raw values are kept. |
| `kardashev.zeroPointLog10Watts` | 6 | K_E = 0 at 10⁶ W (1 MW). |
| `kardashev.log10WattsPerUnit` | 10 | +1 K_E per 10¹⁰ × more power. |
| `kardashev.hoursPerYear` | 8766 | Converts TWh/year to average watts (365.25 days). |
| `kardashev.bands` | 0–0.7–1–1.5–2 | Pre-industrial … Stellar. |
| `kardashev.referenceEstimate` | 0.63 | Shown on the framework page. The sourced 2024 world value is 0.730; review this. |
| `population.minimumSample` | 2 | Fewest complete individuals for a population M. |
| `population.intervalZ` | 1.96 | z-value for the population M 95% interval. |
| `cvComponents.scores` | 10 ranges | Defined component ranges; not calculated yet. |

## What the checks reject

- Bands with gaps or overlaps, out of order, not starting at 0 (or at `empiricalMax` for theoretical bands), or not ending at the stated maximum.
- A theoretical range that overlaps empirical M.
- Duplicate ids, non-numeric or inverted min/max, `hoursPerYear` outside 8760–8784, `minimumSample` below 2.
- Energy records that are zero, negative, for an unknown country, or missing source details; non-consecutive years in the global series.
- Duplicate node codes or impossible coordinates.

An invalid parameters file also stops the site from building, with the same messages, so a bad value cannot reach the live page.
