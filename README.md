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
Instagram/foto-import gebruikt standaard Cloudflare Workers AI (gratis laag, geen sleutel nodig, werkt alleen online of via `wrangler dev --remote`). Als de kwaliteit tegenvalt: `npx wrangler secret put ANTHROPIC_API_KEY`, dan wordt automatisch Claude gebruikt.
Nog te doen: winkelprijzen, vaste voorkeuren, v2 hergebruik-suggesties.
