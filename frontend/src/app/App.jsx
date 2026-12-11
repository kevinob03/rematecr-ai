import { ComparisonProvider } from './comparison.jsx'
import { SessionProvider } from './session.jsx'
import { AppRoutes } from '../routes/AppRoutes.jsx'
import { AccessibilityProvider } from './accessibility.jsx'

export function App() {
  return <AccessibilityProvider>
    <SessionProvider>
      <ComparisonProvider>
        <AppRoutes />
      </ComparisonProvider>
    </SessionProvider>
  </AccessibilityProvider>
}
