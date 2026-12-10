# Bench-Bench web

Static Next.js site. Reads `../results/leaderboard.json` at build time and falls back to `fixtures/sample.json` if it is missing.

```sh
npm install
npm run dev     # http://localhost:3000
npm run build   # static site in out/
```
