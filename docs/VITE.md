# Vite

## Roll i appen

Vite är utvecklingsserver och byggverktyg för React-frontend. [`vite.config.js`](../vite.config.js) använder `@vitejs/plugin-react` och har ingen ytterligare projektspecifik plugin-konfiguration.

Startpunkten är [`index.html`](../index.html), som laddar `src/main.jsx`. React-applikationen byggs därefter till `dist`; samma mapp används som Capacitors `webDir`.

## Kommandon

Definierade i `package.json`:

| Kommando | Syfte |
|---|---|
| `npm run dev` | Starta lokal Vite-utvecklingsserver med HMR. |
| `npm run build` | Bygga frontend till `dist`. |
| `npm run preview` | Förhandsgranska en färdig Vite-byggnad. |
| `npm run lint` | Köra ESLint över projektet. |

## Anpassning för ny app

- Uppdatera titel och språk i `index.html`.
- Behåll `dist` som Capacitors webbkälla om samma mobilupplägg ska användas.
- Lägg till Vite-konfiguration bara när appen behöver den; nuvarande setup är avsiktligt liten.
- Håll serverhemligheter borta från klientkod. Vite exponerar frontendkod och klientkonfiguration till webbläsaren.
- Dokumentera hur respektive backendmiljös klientkonfiguration tillhandahålls vid utveckling och bygg.
