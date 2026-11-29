# BeanBase – Project Definition

## 1. Syfte: Vad ska appen hjälpa användaren att göra?

BeanBase is a personal coffee inventory and brewing journal for specialty coffee enthusiasts.

The purpose is to help users manage their premium coffee inventory, track coffee consumption, document brewing recipes, and understand how different brewing parameters affect the taste of their coffee.

The app should help users:

- Keep track of all purchased coffee beans.
- Monitor how much coffee remains in each bag.
- Automatically track coffee consumption through brewing sessions.
- Record brewing methods, equipment and grinder settings.
- Document water quantities, temperatures and brewing times.
- Rate and evaluate every brewing session.
- Compare recipes and identify the best brewing parameters.
- Track coffee purchases and costs.

**Core idea: A personal knowledge base for better coffee.**

## 2. MVP-funktioner: Vilka är de viktigaste sakerna en användare ska kunna göra?

The first version should focus on five core areas.

### A. Coffee Inventory
- Add new coffee products.
- Edit a bag's details, origins, status, and photos after it has been added.
- Create a separate inventory record for each purchased bag, including when buying the same product again.
- Record roaster, origin, variety and processing method.
- Record roast date and purchase date.
- Record bag weight and purchase price.
- Record purchase date and calculate current-month coffee spending from dated purchases.
- Track remaining coffee automatically.
- View active, finished and archived coffee bags.

### B. Brewing Sessions
- Create a new brewing session.
- Select coffee from inventory.
- Optionally start from a saved recipe.
- Create, edit and reuse saved recipes.
- Record coffee dose in grams.
- Select brewing method and equipment.
- Record grinder and grinder settings.
- Record water amount and temperature.
- Record total brewing time.
- Add tasting notes and flavor characteristics.
- Give each brewing session a rating from 1–10.

### C. Brewing Journal
- View historical brewing sessions.
- Filter by coffee, date and brewing method.
- View all parameters from previous sessions.
- Duplicate a previous brewing session.
- See ratings and tasting notes.

### D. Equipment Management
- Register grinders.
- Register brewers.
- Register kettles, scales and other brewing equipment.
- Configure a default brew setup; prefill new sessions with its equipment and water type, while allowing per-session changes.
- Associate equipment with brewing sessions.

### E. Dashboard & Insights
- Current coffee inventory.
- Total coffee remaining.
- Recent brewing sessions.
- Total coffee consumed.
- Average brewing rating.
- Monthly coffee consumption and brew count.
- Compare average ratings by coffee, brewing method and recipe, showing the number of sessions behind each rating.
- Show monthly purchase spend.

Keep insights to these straightforward summaries for the MVP. Defer statistical analysis of brewing parameters, social features and recipe sharing.

## 3. Data: Vilka typer av objekt ska appen hantera?

The application should use a relational data model.

### Coffee
Represents one individually tracked purchased bag. Buying the same coffee product again creates another Coffee record, so each bag has its own weight, purchase details and status. Product details such as roaster and origin may therefore be repeated across bags.
Origin details are recorded as one or more CoffeeOrigin records per bag.

Fields:
- id
- name
- roaster
- variety
- processing_method
- roast_level
- roast_date
- purchase_date
- initial_weight_grams
- remaining_weight_grams
- purchase_price
- currency
- status
- notes
- image_url

### CoffeeOrigin
Represents one farm or origin contributing to a coffee bag.

Fields:
- id
- coffee_id
- farm
- origin_country (optional)
- origin_region (optional)
- share_percent (optional)

### BrewingSession
Represents one individual coffee brewing event.

Fields:
- id
- coffee_id
- recipe_id (optional; the session may also be created without a saved recipe)
- created_at
- coffee_dose_grams
- brewing_method
- equipment used, associated through BrewingSessionEquipment
- kettle_id
- scale_id
- grinder_setting
- water_amount_grams
- water_temperature_celsius
- water_type
- brew_time_seconds
- rating (1–10)
- acidity
- sweetness
- bitterness
- body
- flavor_notes
- tasting_notes

### Equipment
Represents brewing equipment.

Fields:
- id
- name
- manufacturer
- equipment_type
- model
- notes

Equipment types:
- Grinder
- Brewer
- Kettle
- Scale
- Other

### Default brew setup
Represents one user's configurable defaults for starting a brewing session.

Fields:
- id
- grinder_id
- brewer_id
- kettle_id
- scale_id
- water_type

A new session is prefilled from this setup, and the user can change any value before saving. Record the equipment actually used on each BrewingSession; changing the defaults must not change earlier sessions.

### BrewingSessionEquipment
A join entity associating a brewing session with the equipment actually used. This supports the standard grinder, brewer, kettle and scale as well as optional additional equipment.

Fields:
- brewing_session_id
- equipment_id

### Recipe
Represents a reusable brewing recipe.

Fields:
- id
- name
- brewing_method
- coffee_dose_grams
- water_amount_grams
- water_temperature_celsius
- grinder_setting
- brew_time_seconds
- instructions
- notes

### Relationships

- One coffee bag can have many brewing sessions.
- One brewing session belongs to one coffee bag.
- Equipment and brewing sessions have a many-to-many relationship through BrewingSessionEquipment.
- One recipe can be used for many brewing sessions.
- A brewing session may reference one recipe; its actual brew parameters are saved on the session so later recipe edits do not rewrite history.
- Equipment, recipes and the default brew setup belong to the user. The default setup references the user's equipment.

### Important business logic

Coffee inventory must be updated automatically when a brewing session is saved.

Example:

- Initial coffee weight: 250 g
- Brewing session 1: 18 g
- Brewing session 2: 20 g
- Brewing session 3: 15 g
- Remaining weight: 197 g

The inventory should never be updated manually when a brewing session is recorded.

If a brewing session is edited or deleted, the inventory balance must be recalculated or adjusted accordingly.

## 4. Användare och åtkomst: Krävs inloggning?

For the MVP, BeanBase should be designed as a personal application.

Requirements:

- User authentication should be supported.
- Each user has a private coffee inventory.
- Each user has a private brewing journal.
- Equipment and recipes belong to the user.
- Users cannot access other users' data.
- Data should be associated with a unique user ID.

Initially, there is no need for social features, shared inventories or public profiles.

However, the data model should allow multiple users in the future.

Reuse the existing app's Amplify Auth/Cognito sign-in flow. Do not copy its current broad `allow.authenticated()` data authorization unchanged: BeanBase must enforce per-user ownership in the backend so one signed-in user cannot read or modify another user's records. A user ID in a local cache key or client-side filtering is not sufficient.

## 5. Plattformar: Webb, Android, iOS?

**Recommendation: Responsive Web Application / PWA.**

The first version should be a responsive web application that works well on:

- Desktop browsers.
- Mobile browsers.
- Tablets.

The application should be optimized for mobile because users will often record brewing sessions while preparing coffee.

A Progressive Web App (PWA) would be a good option, allowing users to install BeanBase on their phones.

Native Android and iOS applications are not required for the MVP.

## 6. Lagring och offline: Amplify/AWS eller något annat?

**Recommendation: Continue with AWS Amplify.**

If Amplify/AWS has been used successfully in previous projects, it is reasonable to reuse that infrastructure.

Suggested architecture:

- AWS Amplify for application infrastructure.
- Amazon Cognito for authentication.
- AWS AppSync / Amplify Data for API and data access.
- Amazon DynamoDB for application data.
- Amazon S3 for coffee bag images and other uploaded files.

The existing AWS documentation describes the starter inventory app. Its sign-in flow is reusable, but its current data authorization and inventory schema are not the BeanBase target design.

Requirements:

- Cloud-based data storage.
- Automatic synchronization.
- Secure user-specific data access.
- Database relationships through IDs.
- Support for future expansion.

### Offline support

Offline functionality is desirable but not essential for the first MVP.

The architecture should ideally support:
- Viewing previously loaded inventory.
- Recording a brewing session offline.
- Synchronizing changes when internet access returns.

If full offline synchronization adds too much complexity, prioritize a reliable online experience first.

## 7. Utseende: Skisser, referensappar, varumärke och språk

### Brand

Application name: **BeanBase**

Tagline: **Track. Brew. Perfect.**

The brand should communicate:
- Premium specialty coffee.
- Precision.
- Simplicity.
- Quality.
- A personal coffee journal.

### Visual direction

The design should feel like a premium specialty coffee product.

Suggested visual style:
- Minimalist interface.
- Warm neutral colors.
- Off-white and cream backgrounds.
- Dark coffee-brown typography.
- Subtle green or earthy accents.
- Clean typography.
- High-quality coffee photography.
- Clear charts and data visualizations.

Avoid making the application look like a generic warehouse management system.

It should feel more like a combination of a specialty coffee journal and a modern inventory application.

### Language

- Primary language: English.
- All interface labels and data fields should initially be in English.
- Architecture should allow localization in the future.

### Main navigation

1. Dashboard
2. Inventory
3. Brew
4. Journal
5. Insights
6. Settings

### UX priorities

- Recording a brewing session should be fast and intuitive.
- Start sessions with the user's configurable default equipment setup and allow quick changes.
- Start a session from a saved recipe, while preserving the actual session parameters as a historical snapshot.
- Automatically calculate coffee-to-water ratios.
- Automatically deduct consumed coffee from inventory.
- Make previous brewing sessions easy to find and compare.

---

# Final Product Vision

BeanBase is a personal coffee management platform that connects coffee inventory with brewing data.

It should not just tell users how much coffee they have left.

It should help them understand their coffee, remember successful recipes, experiment with brewing parameters, and consistently improve their coffee experience.

**Every bag has a story. Every brew is a data point.**