# AWS AppSync

## Roll i appen

Appen anropar inte AppSync GraphQL-endpoints eller handskrivna resolvers direkt. API- och modelloperationerna exponeras genom Amplify Data, och klienten skapas med `generateClient()` i [`src/data/OfflineDataContext.jsx`](../../src/data/OfflineDataContext.jsx).

Datamodellen ligger i [`amplify/data/resource.ts`](../../amplify/data/resource.ts). Amplify använder den för att skapa Data API:t och tillhörande backendresurser. Frontend arbetar med modellmetoder som:

- `list` för att hämta modellposter.
- `get` för att kontrollera en post vid synk av en väntande skapelse.
- `create` för att skapa poster.
- `update` för att uppdatera poster.

## Paginering och klientfiltrering

Listningshjälparen anropar `list({ nextToken })` tills ingen `nextToken` återstår. Därefter kombineras alla poster lokalt. Exempelvis filtreras lådor och föremål på relationens ID i React.

Det är enkelt för den nuvarande appens begränsade datamängd, men innebär att hela datamängden hämtas till klienten. För en ny app med större eller känsligare datamängder bör man granska vilka filter, index, auktoriseringsregler och serverbaserade frågor som behövs.

## Anpassning

Ändringar i modeller och relationer görs först i Amplify-schemat och behöver därefter verifieras mot klientens operationer och genererade backend. Om API:t ersätts av en annan lagring eller API behöver dataåtkomstlagret och offline-synken ändras tillsammans.

Se även [AWS-översikten](./README.md), [DynamoDB](./DYNAMODB.md) och [Amplify](../AMPLIFY.md).
