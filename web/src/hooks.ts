import { useEffect, useState } from 'react'

/** Load data once when the component mounts. */
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    load()
      .then((d) => alive && setData(d))
      .catch((e: Error) => alive && setError(e.message))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return { data, error }
}

export type Route = 'check' | 'bulk' | 'store' | 'model'
const ROUTES: Route[] = ['check', 'bulk', 'store', 'model']

function parse(hash: string): { route: Route; params: URLSearchParams } {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?')
  const route = (ROUTES as string[]).includes(path) ? (path as Route) : 'check'
  return { route, params: new URLSearchParams(query) }
}

/** Tiny hash router: #/check, #/bulk, #/store, #/model (with optional ?query). */
export function useHashRoute() {
  const [state, setState] = useState(() => parse(window.location.hash))
  useEffect(() => {
    const onChange = () => {
      setState(parse(window.location.hash))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return state
}
