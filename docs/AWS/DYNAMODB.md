# DynamoDB och appens data

## Nuvarande användning

Appen deklarerar inte DynamoDB-tabeller, nycklar eller index direkt i sin frontend. I stället beskriver [`amplify/data/resource.ts`](../../amplify/data/resource.ts) tre modeller med Amplify Data:

- `Location`: namn och beskrivning.
- `Box`: namn, beskrivning och valfri relation till en plats.
- `Item`: namn, beskrivning och valfri relation till en låda.

Amplify Data provisionerar den hanterade datainfrastrukturen för modellerna, med DynamoDB som persistent datalager. Applikationskoden pratar med `client.models.Location`, `client.models.Box` och `client.models.Item`; den använder inte DynamoDB SDK eller tabellnamn direkt.

Relationerna i schemat är:

```text
Location 1 ── * Box 1 ── * Item
```

`Location` och `Box` deklarerar `hasMany`; `Box` och `Item` deklarerar motsvarande `belongsTo`. Främmande nycklar heter `locationId` respektive `boxId`. Båda är valfria i schemat.

## Läsa och skriva

[`src/data/OfflineDataContext.jsx`](../../src/data/OfflineDataContext.jsx) är nuvarande dataåtkomstlager:

- Listningar går via Amplify Data-modellernas `list`-operation.
- Listningar följer `nextToken` tills alla sidor hämtats.
- Skapande och uppdatering går via `create` och `update`.
- Frontendens egna ID:n skapas med `crypto.randomUUID()`.
- Ändringar sparas lokalt och skickas till API:t via en synkkö.

Det finns ingen borttagningsoperation i datalagret. Det finns inte heller en särskild DynamoDB-query för varje skärmbild: providern laddar alla tre modellerna och sidorna filtrerar relationer i klienten. En större datamängd kan därför kräva en annan fråge-/indexstrategi och mer selektiva listningar.

## Åtkomst och modellering

Modellerna använder `allow.authenticated()`, inte en ägarregel. DynamoDB:s underliggande lagring gör inte automatiskt dessa poster privata per inloggad användare bara för att cachen är uppdelad lokalt. Bestäm om data ska vara:

- privat för en enskild användare,
- delad inom en grupp,
- eller tillgänglig för alla autentiserade användare.

Utforma sedan Amplify-auktorisering, modellrelationer och klientfrågor efter det beslutet. Lägg inte till `owner` eller gruppregler utan att också kontrollera hur data ska kunna delas och hur befintliga poster migreras.

## Om den nya appen ska använda en annan lagring

Nuvarande kod är kopplad till Amplify-modellernas API inuti offlineprovidern. Att byta DynamoDB-underlag eller lagring innebär därför att kontrollera:

1. Modell- och relationsdefinitioner.
2. CRUD-operationer och paginering.
3. ID-format och eventuell migrering.
4. Cacheformat och versionshantering.
5. Köade operationer, återförsök och konflikthantering.
6. Åtkomstregler och datadelning.
7. Testning av online-, offline- och återanslutningsflöden.

Om flera lagringslösningar ska kunna användas är ett UI-oberoende repository-/data-API lämpligt; i dag används `client.models` direkt av offlineprovidern.
