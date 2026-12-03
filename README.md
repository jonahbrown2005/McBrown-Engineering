# McBrown Engineering

McBrown Engineering helps engineers compare material alternatives early in a project. Enter a US ZIP code, strength and procurement requirements, and project priorities to see which materials pass screening, how they rank, and which assumptions need verification.

[Watch the two-minute product demonstration](public/product-demo.mp4)

## What the tool compares

- **Steel and aluminum:** seven catalog entries screened by yield strength, category, cost, procurement time, and optional service life. Materials with unverified required properties are flagged for review.
- **Concrete:** five ready-mix classes from 3,000 to 8,000 psi, screened by nominal 28-day compressive strength. A supported durability scenario can be shared across classes. Higher strength alone does not establish longer service life.
- **Regional planning:** project location and optional quantity inform price, preparation, transit, and freight estimates. An independent supplier directory searches published contact records within 50 miles, expanding to 75 miles when fewer than five distinct supplier names qualify.
- **Results:** a ranked comparison, reasons for rejection or conditional eligibility, interactive charts, a score breakdown, and an optional AI explanation. Imperial and metric views preserve the underlying quantities.

## Run locally

Use Node.js 22.12 or newer, pnpm, and Python 3.10 or newer. Clone the repository and install the dependencies:

```sh
git clone https://github.com/jonahbrown2005/McBrown-Engineering.git
cd McBrown-Engineering
python -m pip install openai duckdb
pnpm install --frozen-lockfile
```

Copy `.env.example` to `.env` and set `RCD_LLM_API_KEY` to your own authorized Clemson credential. An existing server environment variable also works. If Python is in a virtual environment or goes by another executable name, set `RCD_PYTHON` to that interpreter's absolute path. Keep credentials out of frontend variables and source files.

```sh
pnpm dev
```

Open [the local website](http://127.0.0.1:8765/), choose a material mode, and select **Load Example Project** followed by **Run Optimization**. To serve the production build locally, stop the development server and run:

```sh
pnpm build
pnpm start
```

The server binds to loopback. The React frontend requires the Node backend and Python bridge for AI and geographic requests. Publishing the repository does not deploy a hosted application.

## How ranking works

1. **Screen within a material mode.** Filter by category, then check strength and project constraints. A price or lead-time range crossing a limit is conditional. A range entirely above the limit fails. Missing required information goes to the verification list.
2. **Compare eligible materials.** Use the most likely price and lead time and the representative service-life estimate. For lower-is-better criteria, the normalized score is `100 × (max − value) / (max − min)`. For life, it is `100 × (value − min) / (max − min)`. Equal known values receive 100. Missing life receives no criterion score.
3. **Apply the priorities.** Normalize the selected weights to sum to one and compute the weighted sum. If comparable life estimates are unavailable, redistribute their weight proportionally across cost and lead time, or equally if both were zero. An explicit minimum life remains a screening requirement. The results show the effective weights.
4. **Interpret the result.** A score of 100 means the material was best or tied for best on every weighted criterion among eligible options. A sole eligible material is labeled explicitly. Ties use material ID for a stable display order.

## AI and geographic data

The server uses the Python OpenAI client with Clemson's endpoint (`https://llm.rcd.clemson.edu/v1`) and the model `qwen3.8-27b-fp8`. It validates structured estimates before scoring. Project-specific estimates are cached locally. When commercial estimation fails, the interface identifies cached or illustrative reference data. The AI explanation uses verified result statements; the scoring engine determines the ranking.

ZIP locations come from [Zippopotam.us](https://www.zippopotam.us/). Supplier discovery uses [Overture Maps Places](https://docs.overturemaps.org/guides/places/) through DuckDB. It requires network access to the public release catalog, data files, and the DuckDB HTTP extension. First searches can take longer than cached queries. Listings include public contacts and approximate straight-line distances. [Overture attribution](https://docs.overturemaps.org/attribution/)

## Project layout and verification

| Path | Purpose |
| --- | --- |
| `src/` | React and TypeScript dashboard, charts, inputs and results |
| `shared/` | Material catalog, unit conversions, screening and deterministic scoring |
| `server/` | Local HTTP service, Clemson integration, durability estimates and supplier search |
| `public/` | Team logo, product demonstration and poster |
| `tests/` | Scoring regressions, service checks and browser workflows |

Run `pnpm test` and `pnpm build` for the JavaScript tests, TypeScript checks and production build. Run `python tests/test_bridge.py` and `python tests/test_suppliers.py` for Python service checks. With the site running, `node tests/browser.mjs` exercises the live interface; set `CHROME_PATH` if Chrome or Edge is installed outside the recognized Windows locations. Live tests may call Clemson and public data services.

The original metal reference case scores ASTM A36 at 67.0, ASTM A572 Grade 50 at 64.8 and 6061-T6 plate at 49.5. Regional estimates can produce different rankings.

## Engineering use

Prices and procurement ranges are preliminary estimates, not supplier quotes or delivery commitments. Service life depends on exposure, design, construction quality and maintenance. Confirm availability and specifications with suppliers, and have a qualified engineer verify structural adequacy, durability and code compliance before selection.


