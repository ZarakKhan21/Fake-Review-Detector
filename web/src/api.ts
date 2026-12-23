export type Verdict = 'likely_fake' | 'uncertain' | 'likely_genuine'

export interface Signal {
  phrase: string
  weight: number
}

export interface Highlight {
  start: number
  end: number
  weight: number
}

export interface Prediction {
  fake_probability: number
  verdict: Verdict
  word_count: number
  towards_fake: Signal[]
  towards_genuine: Signal[]
  highlights: Highlight[]
}

export interface BatchRow {
  row: number
  text: string
  fake_probability: number
  verdict: Verdict
}

export interface BatchResult {
  column: string
  total: number
  counts: Partial<Record<Verdict, number>>
  results: BatchRow[]
}

export interface StoreReview {
  id: number
  category: string
  rating: number
  text: string
  is_fake: boolean
  fake_probability: number
  verdict: Verdict
}

export interface StoreTotals {
  reviews: number
  flagged: number
  actual_fake: number
  caught: number
  false_alarms: number
}

export interface StoreCategory extends StoreTotals {
  category: string
  flagged_share: number
}

export interface StoreData {
  totals: StoreTotals
  categories: StoreCategory[]
  reviews: StoreReview[]
}

export interface Scores {
  accuracy: number
  precision: number
  recall: number
  f1: number
  train_seconds?: number
}

export interface ModelInfo {
  dataset: string
  rows_after_dedup: number
  train_size: number
  test_size: number
  best_model: string
  test_scores: Scores
  confusion_matrix: { labels: string[]; matrix: number[][] }
  all_models: Record<string, Scores>
  thresholds: { likely_fake_from: number; likely_genuine_until: number }
}

export interface HistoryItem {
  id: number
  preview: string
  fake_probability: number
  verdict: Verdict
  created_at: string
}

export interface Examples {
  genuine: string
  fake: string
}

const BASE = import.meta.env.VITE_API_URL ?? ''

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${BASE}${path}`, init)
  } catch {
    throw new Error('Could not reach the server. Check that the API is running.')
  }
  if (res.status === 204) return undefined as T
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    const detail = body?.detail
    const message =
      typeof detail === 'string'
        ? detail
        : Array.isArray(detail)
          ? 'Please enter between 3 words and 5,000 characters.'
          : `Something went wrong (error ${res.status}).`
    throw new Error(message)
  }
  return body as T
}

export const api = {
  predict: (text: string) =>
    request<Prediction>('/api/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    }),
  predictBatch: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return request<BatchResult>('/api/predict-batch', { method: 'POST', body: form })
  },
  store: () => request<StoreData>('/api/store'),
  model: () => request<ModelInfo>('/api/model'),
  examples: () => request<Examples>('/api/examples'),
  history: (limit = 8) => request<HistoryItem[]>(`/api/history?limit=${limit}`),
  clearHistory: () => request<void>('/api/history', { method: 'DELETE' }),
}

/** Format a 0–1 value as a percentage. Extremes show as "<1%" / ">99%" so the
 *  app never claims certainty the model does not have. */
export function percent(p: number, digits = 0): string {
  if (digits === 0 && p > 0 && p < 0.005) return '<1%'
  if (digits === 0 && p < 1 && p >= 0.995) return '>99%'
  return `${(p * 100).toFixed(digits)}%`
}
