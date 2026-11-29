import { type ClientSchema, a, defineData } from '@aws-amplify/backend';

const schema = a.schema({
  Coffee: a
    .model({
      name: a.string().required(),
      roaster: a.string().required(),
      variety: a.string(),
      processingMethod: a.string(),
      roastLevel: a.string(),
      roastDate: a.date(),
      purchaseDate: a.date(),
      initialWeightGrams: a.float().required(),
      purchasePrice: a.float(),
      currency: a.string(),
      status: a.enum(['active', 'finished', 'archived']),
      notes: a.string(),
      imagePaths: a.string().array(),
      brewingSessions: a.hasMany('BrewingSession', 'coffeeId'),
      origins: a.hasMany('CoffeeOrigin', 'coffeeId'),
    })
    .authorization((allow) => [allow.owner()]),

  CoffeeOrigin: a
    .model({
      coffeeId: a.id().required(),
      coffee: a.belongsTo('Coffee', 'coffeeId'),
      farm: a.string().required(),
      originCountry: a.string(),
      originRegion: a.string(),
      sharePercent: a.float(),
    })
    .authorization((allow) => [allow.owner()]),

  BrewingSession: a
    .model({
      coffeeId: a.id().required(),
      coffee: a.belongsTo('Coffee', 'coffeeId'),
      recipeId: a.id(),
      recipe: a.belongsTo('Recipe', 'recipeId'),
      coffeeDoseGrams: a.float().required(),
      brewingMethod: a.string().required(),
      grinderSetting: a.string(),
      waterAmountGrams: a.float(),
      waterType: a.string(),
      brewTimeSeconds: a.integer(),
      rating: a.integer(),
      acidity: a.integer(),
      sweetness: a.integer(),
      bitterness: a.integer(),
      body: a.integer(),
      flavorNotes: a.string(),
      tastingNotes: a.string(),
      equipment: a.hasMany('BrewingSessionEquipment', 'brewingSessionId'),
    })
    .authorization((allow) => [allow.owner()]),

  Equipment: a
    .model({
      name: a.string().required(),
      manufacturer: a.string(),
      equipmentType: a.enum(['Grinder', 'Brewer', 'Kettle', 'Scale', 'Other']),
      grindSettingType: a.enum(['clicks', 'dial']),
      model: a.string(),
      notes: a.string(),
      sessionLinks: a.hasMany('BrewingSessionEquipment', 'equipmentId'),
    })
    .authorization((allow) => [allow.owner()]),

  BrewingSessionEquipment: a
    .model({
      brewingSessionId: a.id().required(),
      brewingSession: a.belongsTo('BrewingSession', 'brewingSessionId'),
      equipmentId: a.id().required(),
      equipment: a.belongsTo('Equipment', 'equipmentId'),
    })
    .authorization((allow) => [allow.owner()]),

  Recipe: a
    .model({
      name: a.string().required(),
      brewingMethod: a.string().required(),
      coffeeDoseGrams: a.float(),
      waterAmountGrams: a.float(),
      grinderSetting: a.string(),
      brewTimeSeconds: a.integer(),
      instructions: a.string(),
      notes: a.string(),
      brewingSessions: a.hasMany('BrewingSession', 'recipeId'),
    })
    .authorization((allow) => [allow.owner()]),

  DefaultBrewSetup: a
    .model({
      brewingMethod: a.string(),
      grinderId: a.id(),
      brewerId: a.id(),
      kettleId: a.id(),
      scaleId: a.id(),
      waterType: a.string(),
    })
    .authorization((allow) => [allow.owner()]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});
