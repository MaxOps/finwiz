# FinWIZ — Global Futures Market Map

Interactive futures performance dashboard built with React, TypeScript, Tailwind CSS, and D3. Visualizes 56 futures contracts across 7 asset classes using Treemap, Circle Pack, and Dendrogram layouts, paired with a contract inspector, market breadth summary, and a sortable/searchable ledger with CSV export.

## Prerequisites

- **Node.js** 20+ (required for built-in `fetch` and `AbortSignal.timeout` in the Vite quote proxy)
- **npm** 10+

## Running Locally

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Start the development server**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) in your browser.

   No API keys are required. Live market quotes are fetched server-side through the built-in Vite middleware endpoint at `/api/yahoo/chart` to avoid browser CORS restrictions. If Yahoo Finance is unreachable or offline, the app automatically falls back to the baseline reference quotes in `src/data/futures.ts`.

## Available Scripts

| Command           | Description                                                |
| ----------------- | ---------------------------------------------------------- |
| `npm run dev`     | Starts the Vite dev server on `http://localhost:3000`      |
| `npm run build`   | Builds the production bundle into `dist/`                  |
| `npm run preview` | Serves the production build locally with the quote proxy   |
| `npm run lint`    | Runs TypeScript type-checking (`tsc --noEmit`)             |
| `npm run clean`   | Removes build artifacts (`dist/`)                          |

## Project Structure

```text
├── index.html                        # HTML entry, fonts, and theme pre-init
├── vite.config.ts                    # Vite config and /api/yahoo/chart proxy
└── src/
    ├── App.tsx                       # Main dashboard state, breadth metrics, and layout
    ├── index.css                     # Tailwind CSS v4 setup and theme tokens
    ├── data/futures.ts               # Futures contracts dataset and color scale
    ├── services/yahooQuotes.ts       # Batched live quote fetcher
    └── components/
        ├── FuturesMapCanvas.tsx      # D3 Treemap, Circle Pack, and Dendrogram views
        ├── CategorySidebar.tsx       # Contract inspector and asset class filter
        └── ContractsTable.tsx        # Sortable contracts ledger and CSV export
```
