# AWS i appen

## Översikt

Appens AWS-backend definieras med AWS Amplify Gen 2. I dagsläget använder appen:

- **Amplify Auth** för inloggning med e-post.
- **Amplify Data** för API och datamodeller.
- En AppSync-baserad Data-klient och hanterad lagring bakom modellerna.

Frontendens AWS-koppling konfigureras i `src/main.jsx` genom `Amplify.configure(outputs)`, där `outputs` importeras från `amplify_outputs.json`. Datakoden anropar Amplify-klienten i stället för AWS-tjänster direkt.

| AWS-område | Roll i appen | Dokumentation |
|---|---|---|
| Data och persistent lagring | `Location`, `Box` och `Item` modelleras med Amplify Data. Modellerna lagras i den hanterade backend som Amplify skapar, normalt med DynamoDB som datalager. | [DynamoDB](./DYNAMODB.md) |
| API | Amplify Data exponerar modelloperationer genom ett AppSync API. | [AppSync](./APPSYNC.md) |
| Identitet | Amplify Auth konfigurerar e-postbaserad autentisering. AWS-identitetsresursen hanteras av Amplify. | [Auth](./AUTH.md) |
| Backenddefinition | Backendresurserna samlas och provisioneras genom Amplify-projektet. | [Amplify](../AMPLIFY.md) |

## Flöde

1. Amplify-konfigurationen läses in när webbappen startar.
2. Amplify Auth visar inloggningsflödet och tillhandahåller autentiserad användarkontext.
3. `OfflineDataProvider` hämtar modeller via Amplify Data-klienten.
4. Klienten sparar även en lokal cache och köar ändringar i `localStorage`.
5. När nätverket är tillgängligt skickas väntande ändringar genom modellernas API-operationer.

Offline-cachen är frontendlogik, inte AWS-lagring. AWS-backenden är fortfarande källan för synkroniserad data.

## Säkerhets- och miljöaspekter

- Alla tre modeller anger `allow.authenticated()`. Det är inte samma sak som ägarbaserad åtkomst: schemat har ingen `owner`-regel eller filtrering per användare.
- Cache-nyckeln är användarspecifik, men det begränsar inte i sig vad backend tillåter en autentiserad användare att läsa.
- `amplify_outputs.json` kopplar klienten till en backendmiljö. Kontrollera miljön innan lokal utveckling, bygg eller release så att appen inte av misstag använder fel backend.
- Lägg inte hemligheter eller långlivade AWS-nycklar i frontend. Klientkonfigurationen identifierar resurser; användarautentisering och backendens åtkomstregler ska styra åtkomst.
- Region, konton, deploy-kommandon och miljöhantering behöver dokumenteras för den nya appens faktiska AWS-miljö. De är inte fastställda i appens npm-skript.

## Vid skapande av en ny app

Bestäm först datalagring, datadelning, autentisering och offlinekrav. Om nya appen ska använda en annan databas eller lagring behöver både Amplify-modeller/API och klientens data-/synklager ses över. Byt inte enbart modellnamnen och anta att backendens behörigheter eller offlinebeteende därmed är korrekt.
