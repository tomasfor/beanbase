import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Authenticator } from '@aws-amplify/ui-react'
import '@aws-amplify/ui-react/styles.css'
import App from './App.jsx'
import { isAmplifyConfigured } from './amplify.js'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isAmplifyConfigured ? (
      <Authenticator>
        {({ signOut, user }) => <App user={user} onSignOut={signOut} />}
      </Authenticator>
    ) : (
      <App />
    )}
  </StrictMode>,
)
