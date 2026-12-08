import { ComparisonProvider } from './comparison.jsx'
import { SessionProvider } from './session.jsx'
import { AppRoutes } from '../routes/AppRoutes.jsx'

export function App() {
  return <SessionProvider>
    <ComparisonProvider>
      <AppRoutes />
    </ComparisonProvider>
  </SessionProvider>
}
