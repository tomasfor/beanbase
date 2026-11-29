import { Amplify } from 'aws-amplify'
import { generateClient } from 'aws-amplify/data'

const outputModules = import.meta.glob('../amplify_outputs.json', {
  eager: true,
  import: 'default',
})

export const amplifyOutputs = Object.values(outputModules)[0] ?? null
export const isAmplifyConfigured = Boolean(amplifyOutputs?.auth?.user_pool_id)

if (isAmplifyConfigured) {
  Amplify.configure(amplifyOutputs)
}

export const dataClient = isAmplifyConfigured ? generateClient() : null
