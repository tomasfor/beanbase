# React

## Roll i appen

Frontend använder React 19 med JavaScript och JSX. [`src/main.jsx`](../src/main.jsx) importerar globala stilar, konfigurerar Amplify och renderar `<App />` i `StrictMode`.

[`src/App.jsx`](../src/App.jsx) sätter upp React Router, autentisering, offline-datakontext och sidrutter. Sidor finns i `src/pages/`, med CSS per sida. Datahooken [`useOfflineData`](../src/data/useOfflineData.js) ger sidorna tillgång till modeller och operationer från en gemensam React Context-provider.

## Mönster som används

- **Komponenter per sida:** exempelvis `Home`, `Locations`, `Boxes`, `Box`, `Items`, `Item` och `Search`.
- **Klientnavigering:** React Router hanterar URL:er och parametrar som `/box/:id`.
- **Delad data:** `OfflineDataProvider` håller cache, laddningstillstånd, anslutningsstatus och synkkö.
- **Lokal UI-state:** `useState` används för formulär, dialoger, val och redigeringslägen.
- **Respons på livscykel/nät:** hooks samordnar uppdateringar och anslutningstillstånd.

## Anpassning för ny app

Ett annat UI innebär sannolikt att sidor, rutter, komponenter, formulär och CSS byts ut, medan dataåtkomsten hålls skild från presentationen. Den nuvarande providern innehåller samtidigt Amplify-anrop, `localStorage`-persistens och synklogik. Om lagringen byts bör den separationen förbättras, så att React-sidorna inte behöver känna till vilken backend som används.

Projektet använder JSX och inga TypeScript-filer för appens React-komponenter. Om ny app behöver starkare typkontroll bör TypeScript-migrering planeras separat och lint/build-konfigurationen uppdateras.
