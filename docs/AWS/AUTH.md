# AWS Auth

## Nuvarande upplägg

[`amplify/auth/resource.ts`](../../amplify/auth/resource.ts) konfigurerar Amplify Auth med e-post som inloggningsmetod. Amplify sköter provisionering och klientkoppling för identitetsresursen. Appen lägger inte in ett eget inloggningsformulär: [`src/App.jsx`](../../src/App.jsx) använder `Authenticator` från `@aws-amplify/ui-react`.

Efter autentisering renderas dataleverantören med ett användar-ID från Amplify-användaren. Det ID:t används för att välja lokal cache:

```text
stuff:inventory:<userId>
```

Det här nyckelvalet avgränsar lokal cache i webbläsaren. Det är inte en backend-auktoriseringsregel.

## Nuvarande begränsning: åtkomst per användare

`Location`, `Box` och `Item` använder `allow.authenticated()`. Schemat anger inte att användaren bara får läsa eller ändra poster som tillhör just den användaren. Datamodellerna saknar dessutom ägarfält.

Innan auth-konfigurationen kopieras till en ny app behöver följande beslutas:

- Ska varje konto ha privat data?
- Ska användare kunna dela poster med andra?
- Behövs grupper eller organisationskonton?
- Vad ska hända med lokalt cachad data vid utloggning eller kontobyte?
- Hur ska återställning av lösenord och eventuell verifiering gå till?

För privat data behöver auktorisering och modellens ägarskapsfält implementeras i backend. Det räcker inte att filtrera listan i React eller lägga användar-ID i `localStorage`-nyckeln.

## Klientflöde

1. `Amplify.configure(...)` körs i `src/main.jsx`.
2. `Authenticator` hanterar inloggnings- och registreringsvyn.
3. Appen visar det autentiserade gränssnittet och skapar en `OfflineDataProvider` för användaren.
4. Dataanrop görs därefter med Amplify Data-klienten.

Kontrollera i målmiljön vilka Auth-inställningar som behöver justeras, till exempel tillåtna inloggningsmetoder, verifiering och lösenordspolicy. De är inte explicit definierade i projektets nuvarande `resource.ts`.
