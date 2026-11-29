# BeanBase Amplify setup

BeanBase uses Amplify Gen 2 for Cognito authentication, Amplify Data for the
AppSync/DynamoDB API, and Amplify Storage for coffee-bag photos. Data models and
photo objects are owner/identity scoped; client-side filtering is not used as
an access-control mechanism.

## Provision a development backend

1. Install the project dependencies:

   ```sh
   npm install
   ```

2. Configure AWS credentials locally using the AWS CLI or your normal
   credential provider. The identity used for the sandbox needs permission to
   provision Amplify, Cognito, AppSync, DynamoDB, and related deployment
   resources.

3. Start the Amplify sandbox from the project root:

   ```sh
   npm run sandbox
   ```

   The first run may ask to create or select an Amplify app. The sandbox
   provisions the resources described by `amplify/` and generates
   `amplify_outputs.json` in the project root.

4. In another terminal, start the app:

   ```sh
   npm run dev
   ```

   When the generated output includes a Cognito user pool, BeanBase displays
   the Amplify Authenticator. Create an account and add coffee bags and brew
   sessions; they are stored in the signed-in user's owned records.

5. Check the frontend build:

   ```sh
   npm run build
   ```

`amplify_outputs.json` is ignored by Git because it is generated per backend
environment. Do not copy outputs from another app or environment. Local
development without generated outputs continues to use sample data only; it
does not persist changes.

## Data and access notes

- `amplify/data/resource.ts` defines Coffee, CoffeeOrigin, BrewingSession,
  Recipe, Equipment, BrewingSessionEquipment, and DefaultBrewSetup.
- Every model has an owner authorization rule and the API defaults to Cognito
  user-pool authorization.
- Remaining inventory shown in the app is calculated from bag weight minus
  recorded brew doses, rather than a second client-side database update.
- Equipment can be added in Settings and assigned to separate Siphon and Drip
  coffee default setups. The selected grinder's setting type controls that
  method's grind-size input.
- Coffee bags can have multiple related farm origins. Farm shares are optional.
- Each coffee bag can have up to five photos, with a 10 MB per-photo limit.
  Photos are stored privately in S3 under the signed-in user's identity and
  their storage paths are saved on the Coffee record.
- Restart `npm run sandbox` after changing the data or storage resources so
  `amplify_outputs.json` reflects the current backend. Existing environments
  must deploy the updated schema and storage permissions before photo uploads
  will work.
- An unset per-method default setup stays empty; the app does not seed defaults.
- Recipe management and recipe-based brew flow are not connected yet.

Use separate AWS environments for development and production. Review the
generated backend and authorization behavior in the target environment before
releasing it to users.
