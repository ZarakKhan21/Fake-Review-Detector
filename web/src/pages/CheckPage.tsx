import { History, Loader2, Sparkles, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { api, percent, type Examples, type Highlight, type HistoryItem, type Prediction, type Signal } from '../api'
import { Card, ErrorNote, PageHeader, ProbabilityBar, VerdictPill } from '../components/ui'
import { VERDICT } from '../components/verdict'

const MAX_CHARS = 5000

export default function CheckPage({ params }: { params: URLSearchParams }) {
  const [text, setText] = useState('')
  const [checkedText, setCheckedText] = useState('')
  const [result, setResult] = useState<Prediction | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [examples, setExamples] = useState<Examples | null>(null)
  const [history, setHistory] = useState<HistoryItem[]>([])
  const resultRef = useRef<HTMLDivElement>(null)

  const refreshHistory = useCallback(() => {
    api.history().then(setHistory).catch(() => {})
  }, [])

  const analyse = useCallback(
    async (value: string) => {
      setBusy(true)
      setError(null)
      try {
        const r = await api.predict(value)
        setResult(r)
        setCheckedText(value.trim())
        refreshHistory()
        if (window.innerWidth < 1024) resultRef.current?.scrollIntoView({ behavior: 'smooth' })
      } catch (e) {
        setError((e as Error).message)
      } finally {
        setBusy(false)
      }
    },
    [refreshHistory],
  )

  // Load examples and history; #/check?example=fake runs an example straight away.
  const exampleParam = params.get('example')
  useEffect(() => {
    refreshHistory()
    api
      .examples()
      .then((ex) => {
        setExamples(ex)
        if (exampleParam === 'fake' || exampleParam === 'genuine') {
          setText(ex[exampleParam])
          void analyse(ex[exampleParam])
        }
      })
      .catch(() => {})
  }, [exampleParam, analyse, refreshHistory])

  const words = text.trim() ? text.trim().split(/\s+/).length : 0
  const canSubmit = words >= 3 && text.length <= MAX_CHARS && !busy

  return (
    <>
      <PageHeader title="Check a review">
        Paste a product review to see how likely it is to be computer-generated, and which words
        drove the decision.
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (canSubmit) void analyse(text)
            }}
          >
            <label htmlFor="review" className="block text-sm font-medium text-stone-800">
              Review text
            </label>
            <textarea
              id="review"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={9}
              maxLength={MAX_CHARS}
              placeholder="e.g. I bought this for my daughter and she loves it. The stitching came loose after a month, but customer service sent a replacement quickly."
              className="mt-2 w-full resize-y rounded-xl border border-stone-300 bg-stone-50/50 p-3 text-[15px] leading-relaxed text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:bg-white focus:ring-2 focus:ring-amber-600/20 focus:outline-none"
              aria-describedby="review-hint"
            />
            <div id="review-hint" className="mt-1.5 flex justify-between text-xs text-stone-500">
              <span>{words < 3 ? 'At least 3 words' : `${words} words`}</span>
              <span className="tabular-nums">
                {text.length.toLocaleString()} / {MAX_CHARS.toLocaleString()}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={!canSubmit}
                className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-stone-800 focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-stone-300"
              >
                {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Sparkles aria-hidden className="size-4" />}
                {busy ? 'Analysing…' : 'Analyse review'}
              </button>
              {examples && (
                <>
                  <span className="ml-1 text-sm text-stone-500">or try:</span>
                  {(['genuine', 'fake'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setText(examples[k])
                        void analyse(examples[k])
                      }}
                      className="rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-700 transition hover:border-stone-400 hover:bg-stone-50 focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:outline-none"
                    >
                      {k === 'fake' ? 'A fake review' : 'A genuine review'}
                    </button>
                  ))}
                </>
              )}
            </div>
          </form>
          {error && (
            <div className="mt-4">
              <ErrorNote message={error} />
            </div>
          )}
        </Card>

        <div ref={resultRef} aria-live="polite">
          {result ? <Result result={result} text={checkedText} /> : <EmptyResult />}
        </div>
      </div>

      {history.length > 0 && (
        <Card className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-semibold text-stone-900">
              <History aria-hidden className="size-4 text-stone-500" /> Recent checks
            </h2>
            <button
              onClick={() => api.clearHistory().then(() => setHistory([]))}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm text-stone-500 hover:bg-stone-100 hover:text-stone-800"
            >
              <Trash2 aria-hidden className="size-3.5" /> Clear
            </button>
          </div>
          <ul className="divide-y divide-stone-100">
            {history.map((h) => (
              <li key={h.id} className="flex items-center gap-4 py-2.5">
                <p className="min-w-0 flex-1 truncate text-sm text-stone-700">{h.preview}</p>
                <ProbabilityBar p={h.fake_probability} verdict={h.verdict} />
                <span className="hidden sm:block">
                  <VerdictPill verdict={h.verdict} />
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  )
}

function EmptyResult() {
  return (
    <Card className="flex h-full min-h-64 flex-col items-center justify-center border-dashed text-center">
      <Sparkles aria-hidden className="size-8 text-stone-300" />
      <p className="mt-3 font-medium text-stone-700">Your result will appear here</p>
      <p className="mt-1 max-w-xs text-sm text-stone-500">
        You'll get a fake-probability score and the words that pushed the decision either way.
      </p>
    </Card>
  )
}

function Result({ result, text }: { result: Prediction; text: string }) {
  const p = result.fake_probability
  const headline =
    result.verdict === 'likely_fake'
      ? 'This review looks computer-generated.'
      : result.verdict === 'likely_genuine'
        ? 'This review looks human-written.'
        : 'The model is not sure about this one.'

  return (
    <Card className="h-full">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-4xl font-semibold tabular-nums text-stone-900">{percent(p)}</div>
          <div className="text-sm text-stone-500">probability of being fake</div>
        </div>
        <VerdictPill verdict={result.verdict} size="lg" />
      </div>

      <Meter p={p} />
      <p className="mt-4 font-medium text-stone-800">{headline}</p>

      <h3 className="mt-5 text-sm font-semibold text-stone-900">Why</h3>
      <HighlightedText text={text} highlights={result.highlights} />
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-500">
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-sm bg-red-200" /> sounds machine-written
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-sm bg-emerald-200" /> sounds human-written
        </span>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <SignalList title="Pushed towards fake" signals={result.towards_fake} tone="fake" />
        <SignalList title="Pushed towards genuine" signals={result.towards_genuine} tone="genuine" />
      </div>

      <p className="mt-5 border-t border-stone-100 pt-4 text-xs leading-relaxed text-stone-500">
        A screening aid, not proof. The model was trained to spot reviews generated by GPT-2; spelling and
        punctuation patterns also count towards the score but are not listed above.
      </p>
    </Card>
  )
}

function Meter({ p }: { p: number }) {
  return (
    <div className="mt-5">
      <div
        className="relative h-3 rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-red-500"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(p * 100)}
        aria-label="Fake probability"
      >
        <div
          className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-stone-900 shadow transition-[left] duration-500"
          style={{ left: percent(p, 1) }}
        />
      </div>
      <div className="mt-1.5 flex justify-between text-xs text-stone-500">
        <span>Genuine</span>
        <span>Uncertain</span>
        <span>Fake</span>
      </div>
    </div>
  )
}

function HighlightedText({ text, highlights }: { text: string; highlights: Highlight[] }) {
  const max = Math.max(0.05, ...highlights.map((h) => Math.abs(h.weight)))
  const parts: ReactNode[] = []
  let at = 0
  for (const h of highlights) {
    if (h.start > at) parts.push(text.slice(at, h.start))
    const strength = Math.min(1, Math.abs(h.weight) / max)
    const colour = h.weight > 0 ? '239 68 68' : '16 185 129' // red-500 / emerald-500
    parts.push(
      <mark
        key={h.start}
        title={`${h.weight > 0 ? '+' : ''}${h.weight.toFixed(3)}`}
        className="rounded-sm px-0.5 text-stone-900"
        style={{ backgroundColor: `rgb(${colour} / ${(0.12 + 0.48 * strength).toFixed(2)})` }}
      >
        {text.slice(h.start, h.end)}
      </mark>,
    )
    at = h.end
  }
  if (at < text.length) parts.push(text.slice(at))

  return (
    <p className="mt-2 max-h-64 overflow-y-auto rounded-xl bg-stone-50 p-3 text-[15px] leading-7 whitespace-pre-wrap text-stone-700">
      {parts}
    </p>
  )
}

function SignalList({ title, signals, tone }: { title: string; signals: Signal[]; tone: 'fake' | 'genuine' }) {
  const v = tone === 'fake' ? VERDICT.likely_fake : VERDICT.likely_genuine
  return (
    <div>
      <h4 className="text-xs font-semibold tracking-wide text-stone-500 uppercase">{title}</h4>
      {signals.length ? (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {signals.map((s) => (
            <li key={s.phrase} className={`rounded-md px-2 py-0.5 text-sm ring-1 ring-inset ${v.pill}`}>
              {s.phrase}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-stone-400">No strong word signals.</p>
      )}
    </div>
  )
}
