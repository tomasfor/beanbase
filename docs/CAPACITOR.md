# Capacitor och Android

## Roll i projektet

Capacitor paketerar Vite-webbappen som Android-app. Konfigurationen finns i [`capacitor.config.ts`](../capacitor.config.ts):

- `appId`: `stuff.forssmark.se`
- `appName`: `stuff`
- `webDir`: `dist`

Android-projektet ligger i `android/`. Gradle anger samma application ID/namespace, `minSdkVersion` 24 och `targetSdkVersion` 36. Webbinnehållet måste byggas till `dist` för att kunna användas som Capacitors webbkälla.

## App-länkar och QR-koder

Lådans QR-koder använder URL-schemat `stuff.forssmark.se://box/<id>`. Android-manifestet tar emot schemat med host `box`; `AppLinkHandler` i `src/App.jsx` fångar inkommande och start-URL:er och navigerar till motsvarande React Router-rutt.

Om applikations-ID eller länkformat ändras ska alla berörda inställningar ändras samordnat:

1. `capacitor.config.ts`.
2. Android `applicationId` och `namespace`.
3. `android/app/src/main/res/values/strings.xml` och manifestets intent-filter.
4. `src/data/boxLinks.js` och hanteringen i `src/App.jsx`.
5. Eventuella redan tryckta QR-koder och länkarnas bakåtkompatibilitet.

## Byggflöde

Vanlig frontendbyggning är `npm run build`, som skapar `dist`. Synkronisering av uppdaterat webbbygge till Android hanteras av Capacitor CLI, men projektets `package.json` definierar inga egna `cap sync`- eller Android-release-skript. Lägg till ett tydligt teamflöde för webbbygge, native sync, signering och release i den nya appen.

Android-projektet är nuvarande native-plattform. Det finns inga motsvarande iOS-projektfiler i projektroten.
