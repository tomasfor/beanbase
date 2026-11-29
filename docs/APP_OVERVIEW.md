# Appöversikt och tekniskt underlag

## Syfte

Det här dokumentet beskriver appen i det här repot som underlag för att bygga en ny app med liknande teknisk grund men med ett annat gränssnitt och en annan lagringslösning. Det skiljer på befintlig funktionalitet, infrastruktur som kan återanvändas och delar som behöver omarbetas.

Detaljerad dokumentation per teknikområde finns i [AWS-översikten](./AWS/README.md), [DynamoDB](./AWS/DYNAMODB.md), [AWS Auth](./AWS/AUTH.md), [AppSync](./AWS/APPSYNC.md), [Amplify](./AMPLIFY.md), [Capacitor](./CAPACITOR.md), [Vite](./VITE.md) och [React](./REACT.md).

## Sammanfattning

Appen, med arbetsnamnet **My Stuff** och projekt-/paketnamnet `stuff`, är en responsiv React-app för att organisera saker i en hierarki:

**Location → Box → Item**

Användaren kan skapa och redigera platser, lådor och föremål, flytta lådor mellan platser och föremål mellan lådor, söka i inventariet samt skapa och skriva ut QR-koder för lådor. Appen körs i webbläsaren och paketeras som Android-app med Capacitor.

Datahanteringen bygger på AWS Amplify:

- **Amplify Auth** hanterar inloggning med e-post.
- **Amplify Data** tillhandahåller backendmodellerna.
- Appen har en egen offline-cache och kö för väntande ändringar i `localStorage`.
- **Capacitor** paketerar webbappen för Android och hanterar länkar direkt till en låda.

## Teknik och projektstruktur

| Del | Nuvarande teknik | Viktiga filer |
|---|---|---|
| Webbgränssnitt | React 19, JavaScript/JSX och Vite | `src/`, `vite.config.js`, `index.html` |
| Navigering | React Router | `src/App.jsx` |
| Inloggning | AWS Amplify Auth och Amplify UI:s `Authenticator` | `amplify/auth/resource.ts`, `src/App.jsx` |
| Backenddata | AWS Amplify Data, schema definierat i kod | `amplify/data/resource.ts`, `amplify/backend.ts` |
| Backendkonfiguration i klienten | Genererad Amplify-output | `amplify_outputs.json`, `src/main.jsx` |
| Offlinefunktion | `localStorage`, optimistiska uppdateringar och synkkö | `src/data/OfflineDataContext.jsx` |
| Mobilapp | Capacitor 8 och Android-projekt | `capacitor.config.ts`, `android/` |
| QR-koder | `qrcode`-paketet; QR leder till en specifik låda | `src/pages/Box.jsx`, `src/pages/Boxes.jsx`, `src/data/boxLinks.js` |
| Styling | CSS per sida samt gemensam CSS | `src/index.css`, `src/App.css`, `src/pages/*.css` |

`package.json` innehåller kommandona `npm run dev`, `npm run build`, `npm run lint` och `npm run preview`. Det finns inget särskilt testkommando eller npm-script för att driftsätta backend definierat där.

## Appens delar och användarflöde

Huvudkomponenten i [`src/App.jsx`](../src/App.jsx) sätter upp autentisering, offline-dataleverantören, navigeringen och appens sidor. Nuvarande rutter är:

| Rutt | Sida | Huvudfunktion |
|---|---|---|
| `/` | Home | Översikt med antal platser, lådor och föremål, nyligen tillagda föremål och genvägar för att lägga till data. |
| `/locations` | Locations | Visar platser och låter användaren expandera en plats för att se dess lådor. |
| `/boxes` | Boxes | Visar och skapar lådor, flyttar dem mellan platser och väljer lådor för utskrift av QR-etiketter. |
| `/box/:id` | Box | Visar och redigerar en låda, dess föremål och QR-kod. Det går även att lägga till föremål direkt här. |
| `/items` | Items | Visar och skapar föremål samt flyttar dem mellan lådor. |
| `/item/:id` | Item | Visar och redigerar ett föremål och dess låda/plats. |
| `/search` | Search | Söker i namn och beskrivningar för lådor och föremål; resultaten kan filtreras. |

Gränssnittet är för närvarande på engelska. Sidor och komponenter har till största delen sidvis CSS, medan skalet och globala stilar ligger i `App.css` och `index.css`.

### QR-koder och applänkar

QR-koderna innehåller en app-länk med formatet `stuff.forssmark.se://box/<id>`. Android-manifestet deklarerar en länkhanterare för box-rutter. I Capacitor-appen fångar `AppLinkHandler` både en inkommande `appUrlOpen`-händelse och eventuell startlänk och navigerar vidare till `/box/:id`.

Om appens namn eller paket-ID ändras behöver länkschemat samordnas i [`src/data/boxLinks.js`](../src/data/boxLinks.js), Capacitor-/Android-konfigurationen och länköppningen i appen. QR-koder som redan tryckts med det gamla schemat kommer inte automatiskt att peka om.

## Datamodell

Modellerna definieras i [`amplify/data/resource.ts`](../amplify/data/resource.ts):

| Modell | Fält | Relationer |
|---|---|---|
| `Location` | `name` (obligatoriskt), `description` | Har många `Box`-poster. |
| `Box` | `name` (obligatoriskt), `description`, `locationId` | Tillhör en `Location`; har många `Item`-poster. |
| `Item` | `name` (obligatoriskt), `description`, `boxId` | Tillhör en `Box`. |

`locationId` och `boxId` är valfria i schemat. UI:t kräver däremot en plats när en låda skapas från lådlistan och en låda när ett föremål skapas från föremålslistan. Vid redigering kan relationen tas bort. Modellen innehåller inga kategorier, bilder, bilagor eller andra objektlagrade filer.

## Dataflöde och offlinebeteende

[`src/data/OfflineDataContext.jsx`](../src/data/OfflineDataContext.jsx) är den centrala data- och synkkomponenten. Sidorna använder hooken [`useOfflineData`](../src/data/useOfflineData.js) för att läsa modeller och anropa `createRecord` eller `updateRecord`.

1. Efter inloggning skapas en `OfflineDataProvider` för användaren.
2. Providern läser cache och väntande operationer från `localStorage`, med nycklar som innehåller användar-ID.
3. När nätverket är tillgängligt hämtas samtliga sidor av `Location`, `Box` och `Item` från Amplify Data.
4. Skapande och uppdateringar appliceras omedelbart lokalt och sparas samtidigt i en kö. UI:t kan därmed visa ändringen innan servern bekräftat den.
5. Synkkön skickar operationerna i ordning. Vid nätverksfel behålls väntande ändringar och synkförsök görs om med ökande fördröjning.
6. Statuskomponenten visar offline-/synkstatus och antal väntande ändringar.

Cachen är en JSON-serialiserad ögonblicksbild i webbläsarens `localStorage`, inte en separat databas. När en användare är offline kan appen visa tidigare cachad data och köa ändringar. Om appen saknar cache och inte kan nå backend visas ett fel om att inventariet inte kunde laddas.

Synken försöker göra en köad skapelse idempotent genom att först hämta posten med dess ID och sedan skapa eller uppdatera. Köade uppdateringar av samma post slås i vissa fall ihop. Koden exponerar ingen borttagningsoperation och det finns inget gränssnitt för att ta bort poster.

## Autentisering och åtkomst

[`amplify/auth/resource.ts`](../amplify/auth/resource.ts) aktiverar inloggning med e-post. Appen använder Amplify UI:s standardkomponent `Authenticator`; det finns inget projektspecifikt autentiseringsflöde beskrivet i koden.

Alla tre datamodellerna använder `allow.authenticated()`. Det innebär att backendregeln i det här schemat tillåter autentiserade användare, men modellerna innehåller ingen ägarregel (`owner`) eller annan per-användare-filtrering. Den lokala cache-nyckeln är däremot användarspecifik. Lokal uppdelning ska därför inte förväxlas med isolering av data i backend.

För en ny app bör ägarskap och delning bestämmas uttryckligen innan backendmodellen kopieras. Om datat ska vara privat per konto behöver både auktoriseringsregler och datafrågor utformas för det, inte bara cache-nyckeln.

## Infrastruktur och lokal utveckling

- [`amplify/backend.ts`](../amplify/backend.ts) samlar Amplify Auth- och Data-resurserna.
- [`src/main.jsx`](../src/main.jsx) konfigurerar Amplify med den genererade `amplify_outputs.json` innan React-appen startas.
- [`capacitor.config.ts`](../capacitor.config.ts) pekar Capacitor mot Vites byggmapp `dist`.
- Android-inställningarna finns under `android/`; nuvarande `minSdkVersion` är 24 och `targetSdkVersion` är 36.
- `amplify_outputs.json` behövs av frontend för att hitta den konfigurerade Amplify-backenden. Den ingår i repot; dess innehåll bör hanteras som genererad miljökonfiguration och uppdateras från rätt backendmiljö.

Grundläggande frontendkommandon:

```sh
npm install
npm run dev
npm run lint
npm run build
```

Byggresultatet i `dist` används även som Capacitors webbkälla. Backendens provisionering/driftsättning och synkronisering av Amplify-output är inte dokumenterad som npm-script i det här repot; följ den valda Amplify-miljöns arbetsflöde innan en ny app byggs eller publiceras.

## Underlag för en ny app

### Delar som kan återanvändas om infrastrukturen ska vara liknande

- React/Vite-grund, bygg- och lintkonfiguration.
- React Router som route-system.
- Amplify Auth-flöde om e-postinloggning fortfarande passar.
- Amplify backend-organisationen med en koddefinierad backend och genererad klientkonfiguration.
- Capacitor-/Android-skalet om även den nya appen ska distribueras som Android-app.
- En tydlig gräns mellan UI och dataåtkomst, som kan förbättras ytterligare i den nya lösningen.

### Delar som ska bytas eller ses över

- **Domän och gränssnitt:** byt sidor, rutter, texter, komponenter, validering och CSS. Nuvarande sidor och labels är bundna till platser, lådor och föremål.
- **Datamodell:** ersätt `Location`, `Box` och `Item` med den nya appens begrepp och relationer.
- **Lagring:** välj först vilken lagring som ska ersätta eller komplettera Amplify Data. Ändra därefter både backend-/klientintegration och offline-cache/synk. Det är inte tillräckligt att enbart byta schema eftersom offlinekön i dag anropar `client.models` direkt.
- **Offlinepolicy:** avgör vilka data som ska cachas, hur konflikter hanteras, om ändringar ska kunna köas offline och vad som händer vid utloggning eller byte av konto. Nuvarande kö hanterar endast skapande och uppdatering.
- **Åtkomstmodell:** avgör om data ska delas eller vara privat per användare och implementera motsvarande backendregler.
- **Varumärke och mobilidentitet:** uppdatera appnamn, ikoner, Android application ID/namespace samt eventuellt URL-scheme och hantering av applänkar.
- **Konfiguration och miljöer:** säkerställ att den nya appen pekar på avsedd backend och inte av misstag använder denna apps miljökonfiguration.

Ett praktiskt första steg är att skriva ner den nya appens entiteter, relationer, ägarskap/delning och offlinekrav. Därefter kan man byta data- och lagringslager bakom ett tydligt API och bygga det nya UI:t ovanpå det. Om både backend och lokalt lager byts samtidigt bör synk- och offlinebeteendet testas separat från gränssnittet.

## Kända avgränsningar i nuvarande app

- Datamodellen har bara de tre inventarieentiteterna.
- Offlinepersistensen använder webbläsarens `localStorage`; det finns ingen särskild lokal databas i koden.
- Synkhanteringen stöder skapande och uppdatering, men inte borttagning.
- Backendreglerna uttrycker autentiserad åtkomst men ingen modellbaserad ägarisolering.
- Ingen testsuite eller testscript framgår av `package.json`.
- README:n beskriver Vite-mallen snarare än appens faktiska funktionalitet; det här dokumentet kompletterar den som teknisk översikt.
