# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Two co-players of one shared Anno 117: Pax Romana game on console. They use the planner equally on a phone beside the TV while playing (quick glances, one hand) and on a laptop/desktop for longer planning sessions.

## Product Purpose
Praefectus is a production planner for Anno 117. It turns what the players have built and the population they house into per-minute supply and demand, so they can see which production chains fall short and which buildings to add. Success: opening the app mid-game answers "what's short and what do I build" in one glance.

## Positioning
Planned against the players' own shared save: real built counts, real residences, real trade routes, synced between both players. It is not a generic calculator of ideal ratios.

## Operating Context
- Five bottom tabs on phone: Cadenas (chains), Casas (residences/needs), Obra (build list), Rutas (trade routes), Isla (island, with Región and Imperio views). On desktop (≥1024px) they become a sidebar.
- Spanish UI. Rates in t/min. Regions: Latium, Albion (and Egypt DLC in progress on a separate branch).
- PWA installed on iPhone Safari; Firebase Hosting; Firestore sync of the shared game.

## Capabilities and Constraints
- Every existing function stays: chain targets, alternative recipes, needs toggles, routes editing, island create/rename/delete, export/import, settings.
- Data is never lost, modified or reset by UI work. Visual changes only; no schema changes.
- Testing is local and isolated; production deploys need explicit approval.
- Do not invent data the game data does not provide: satisfaction, ship names, unlock thresholds, stock, construction costs.
- Game art is not copied into the repo beyond the icons already in use.

## Brand Commitments
- Name: Praefectus. Anno 117 / Roman setting.
- Bottom tab set and its order are fixed.

## Evidence on Hand
- Real data from the players' export (kept outside the repo) for testing only.
- Product icons in `public/icons/`, empire illustration `public/img/empire.webp`.

## Product Principles
1. Shortage first: what falls short and what to build is always the first thing seen.
2. Density over decoration: never trade information per screen for bigger cards.
3. Legibility over flavour: data is set in plain, high-contrast type; no decorative faces on numbers or labels.
4. Phone and desktop are equal citizens.

## Accessibility & Inclusion
Touch targets at least 44×44 px; respect prefers-reduced-motion; state never conveyed by colour alone.
