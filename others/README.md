# Others (new pages)

Static pages, no backend. Everything is relative-pathed, so it works under `/Usman-Portfolio/` on GitHub Pages.

## Folder structure
```
others/
  index.html            Hub (cards + search)
  assets/o.css, o.js    Shared design system, top bar, footer, helpers (toast, PDF writer)
  speed-test/           Internet speed test (Cloudflare public speed endpoints, CORS, no key)
  salary/               Pakistan salary and tax calculator
    tax-config.json     ALL tax slabs live here
  world-time/           World clock + meeting planner
  game/                 Rickshaw Rush (canvas game)
  mini-tools/           11 in-browser tools (js/t-*.js, one file per group)
  scripts/fetch_news.py + ai-news/news.json   LEFTOVER, see below
```
The only existing file changed is `ui.js`: one entry `['others/index.html', 'Others']` was added to the `more` array. That one array feeds the desktop "More" dropdown, the mobile menu and the footer.

## Update tax slabs (next budget)
Edit only `salary/tax-config.json`: change `taxYear`, `financialYear`, `effectiveFrom`, `lastUpdated`, the `slabs` (each slab: `from`, `to`, `fixed`, `rate`) and the `sources`. No code change is needed.

## Not built (stopped on request)
Cricket, Releases countdown, AI News dashboard, Pakistan Elections and Picnic Points were not built, so no GitHub Actions are needed yet.
`scripts/fetch_news.py` and `ai-news/news.json` are a finished aggregator and a sample output for the AI News page that was not built. Delete them if you do not want them.

## Test locally
```
python -m http.server 8123
```
then open http://localhost:8123/others/
