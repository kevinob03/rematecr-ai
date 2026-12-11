import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App } from './app/App.jsx'
import { applyTheme, getInitialTheme } from './app/theme.js'
import { applyAccessibilityPreferences, getInitialAccessibilityPreferences } from './app/accessibility.jsx'
import './app/theme.css'

applyTheme(getInitialTheme())
applyAccessibilityPreferences(getInitialAccessibilityPreferences())

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
