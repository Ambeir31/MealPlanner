# UI-ontwerpregels (altijd toepassen)

Geldt voor elke UI die ik bouw, inclusief de mealplanner en de running coach-app, nieuw én bestaand.

1. **Genest afgeronde hoeken**: binnenstraal = buitenstraal − opvulling.
   `--r-outer: 20px; --pad: 8px; --r-inner: calc(var(--r-outer) - var(--pad));` (minimaal 0)
2. **Randen**: alfakleuren, geen massieve hex. `border: 1px solid rgb(0 0 0 / 0.12);` (donker: `rgb(255 255 255 / 0.12)`)
3. **Paletten**: in OKLCH, niet HSL. `--accent: oklch(0.62 0.19 255);`
4. **Kleurverloop**: interpolatie in OKLCH. `linear-gradient(90deg in oklch, blue, orange)`
5. **Pictogrammen**: lijnbreedte (`stroke-width`) afgestemd op het tekstgewicht ernaast (bv. 1.5 bij 400, 2 bij 500–600, 2.5 bij 700).
6. **Carrousels**: randen vervagen met
   `mask-image: linear-gradient(90deg, transparent, black 15% 85%, transparent);` (+ `-webkit-mask-image`)
7. **Pictogramwissels**: uitgaand icoon laten vervagen met `filter: blur(4px)` + opacity/scale tijdens de overgang.
8. **Donkere modus**: diepte tonen met lichtere oppervlakken (hoger = lichter), niet met schaduwen.
9. **Volle hoogte secties**: `100dvh` (met `100vh` alleen als fallback ervoor), nooit enkel `100vh` (breekt in Safari).
10. **Productfoto's op witte achtergrond**: `mix-blend-mode: multiply;` zodat het wit verdwijnt.
