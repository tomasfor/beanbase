# AWS Amplify i appen

## Vad Amplify tillför

Appen använder Amplify Gen 2 som kodbaserat backendramverk och klient-SDK:

- `amplify/backend.ts` sammanställer Auth och Data-resurser.
- `amplify/auth/resource.ts` definierar autentiseringsresursen.
- `amplify/data/resource.ts` definierar datamodeller, relationer och modellauktorisering.
- `amplify_outputs.json` innehåller genererad konfiguration som frontend behöver för att ansluta till en backendmiljö.
- `aws-amplify` konfigureras i `src/main.jsx`; `generateClient()` ger åtkomst till Data-modellerna.

## Start- och dataflöde

1. Bygg-/utvecklingsmiljön tillhandahåller rätt `amplify_outputs.json`.
2. `src/main.jsx` kör `Amplify.configure(outputs)` innan React-appen renderas.
3. Amplify UI:s `Authenticator` hanterar inloggningen.
4. Offline-dataleverantören använder `generateClient()` för att läsa och skriva modeller via Amplify Data.

Backendens faktiska modeller och regler definieras i källkod, inte i `amplify_outputs.json`. Outputfilen är klientkonfiguration för en provisionerad miljö och ersätter inte backenddefinitionen.

## Ändringar för en ny app

- Byt modell- och auktoriseringsdefinitioner i `amplify/data/resource.ts`.
- Anpassa `amplify/auth/resource.ts` till den nya inloggnings- och identitetspolicyn.
- Kontrollera backendkonfigurationen i `amplify/backend.ts`.
- Tillhandahåll output från rätt målmiljö och undvik att återanvända den här appens miljö av misstag.
- Anpassa data-/offline-lagret. Det nuvarande lagret anropar Amplify Data-modeller direkt och är inte automatiskt kompatibelt med en annan lagring.

`package.json` innehåller inte ett särskilt deploy- eller sandbox-script. Dokumentera därför målmiljö, AWS-konto/region och teamets Amplify CLI-arbetsflöde separat när den nya appen skapas.

## Relaterad dokumentation

- [AWS-översikt](./AWS/README.md)
- [DynamoDB och datamodeller](./AWS/DYNAMODB.md)
- [AWS Auth](./AWS/AUTH.md)
- [AppSync](./AWS/APPSYNC.md)
