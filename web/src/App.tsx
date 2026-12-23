import { BarChart3, Brain, FileSpreadsheet, ScanSearch, ShieldCheck } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Loading } from './components/ui'
import { type Route, useHashRoute } from './hooks'
import CheckPage from './pages/CheckPage'

// Pages other than the checker load on first visit (the chart library is large).
const BulkPage = lazy(() => import('./pages/BulkPage'))
const StorePage = lazy(() => import('./pages/StorePage'))
const ModelPage = lazy(() => import('./pages/ModelPage'))

const NAV: { route: Route; label: string; short: string; Icon: typeof ScanSearch }[] = [
  { route: 'check', label: 'Check a review', short: 'Check', Icon: ScanSearch },
  { route: 'bulk', label: 'Bulk CSV', short: 'Bulk', Icon: FileSpreadsheet },
  { route: 'store', label: 'Store scan', short: 'Store', Icon: BarChart3 },
  { route: 'model', label: 'The model', short: 'Model', Icon: Brain },
]

export default function App() {
  const { route, params } = useHashRoute()

  return (
    <div className="min-h-screen bg-stone-100/60 text-stone-900">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:shadow"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <a href="#/check" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="grid size-8 place-items-center rounded-lg bg-stone-900 text-amber-400">
              <ShieldCheck aria-hidden className="size-5" />
            </span>
            Fake Review Detector
          </a>
          <nav aria-label="Main" className="grid w-full grid-cols-4 gap-1 sm:flex sm:w-auto">
            {NAV.map(({ route: r, label, short, Icon }) => (
              <a
                key={r}
                href={`#/${r}`}
                aria-current={route === r ? 'page' : undefined}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm whitespace-nowrap transition sm:px-3 ${
                  route === r ? 'bg-stone-900 text-white' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                }`}
              >
                <Icon aria-hidden className="size-4 shrink-0" />
                <span className="sm:hidden">{short}</span>
                <span className="hidden sm:inline">{label}</span>
              </a>
            ))}
          </nav>
        </div>
      </header>

      <main id="main" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <Suspense fallback={<Loading />}>
          {route === 'check' && <CheckPage params={params} />}
          {route === 'bulk' && <BulkPage />}
          {route === 'store' && <StorePage />}
          {route === 'model' && <ModelPage />}
        </Suspense>
      </main>

      <footer className="border-t border-stone-200 py-6 text-center text-sm text-stone-500">
        Built with React, FastAPI and scikit-learn · Dataset: Salminen et al. (2022)
      </footer>
    </div>
  )
}
