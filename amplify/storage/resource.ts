import { defineStorage } from '@aws-amplify/backend';

export const storage = defineStorage({
  name: 'beanbaseCoffeePhotos',
  access: (allow) => ({
    'coffee-bags/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write', 'delete']),
    ],
  }),
});
