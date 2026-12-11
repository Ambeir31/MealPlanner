# MealPlanner

Gedeelde weekplanner voor avondeten en lunch, met automatische boodschappenlijst per winkel (PWA op Cloudflare Workers + D1).

## Lokaal draaien
```
npm install
npm run db:init   # lokale database aanmaken
npm run dev       # http://localhost:8787
npm test
```

## Online zetten
```
npx wrangler d1 create mealplanner   # zet het database_id in wrangler.toml
npx wrangler d1 execute mealplanner --remote --file=schema.sql
npm run deploy
```

## Status
v1 klaar: huishouden met deelcode, recepten (handmatig + URL-import), weekplan met afwisselingswaarschuwing, beoordelingen per persoon, boodschappenlijst per winkel/afdeling met afvinken en live verversen.
Instagram/foto-import via AI werkt zodra `ANTHROPIC_API_KEY` is ingesteld (`npx wrangler secret put ANTHROPIC_API_KEY`; lokaal in `.dev.vars`).
Nog te doen: winkelprijzen, vaste voorkeuren, v2 hergebruik-suggesties.
