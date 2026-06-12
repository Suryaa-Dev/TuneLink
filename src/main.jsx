import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import { AuthProvider } from '@/context/AuthContext.jsx'
import { setupServiceWorker } from './registerSW.js'
import './styles/globals.css'

// Service worker: registers in production, self-cleans in development.
// See registerSW.js for why this matters.
setupServiceWorker()

// NOTE: QueryClientProvider lives inside App.jsx (with its own QueryClient
// + defaultOptions). Don't duplicate it here — having two separate
// QueryClient instances/providers in the tree is redundant and easy to
// get out of sync.
ReactDOM.createRoot(document.getElementById('root')).render(
  <AuthProvider>
    <App />
  </AuthProvider>
)
