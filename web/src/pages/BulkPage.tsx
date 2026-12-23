import { Download, FileUp, Loader2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { api, percent, type BatchResult, type Verdict } from '../api'
import { Card, ErrorNote, PageHeader, ProbabilityBar, Stat, VerdictPill } from '../components/ui'
import { VERDICT } from '../components/verdict'

type Filter = 'all' | Verdict

export default function BulkPage() {
  const [result, setResult] = useState<BatchResult | null>(null)
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')
  const input = useRef<HTMLInputElement>(null)

  async function upload(file: File) {
    setBusy(true)
    setError(null)
    setFileName(file.name)
    try {
      setResult(await api.predictBatch(file))
      setFilter('all')
    } catch (e) {
      setResult(null)
      setError((e as Error).message)
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  const rows = useMemo(() => {
    if (!result) return []
    const list = filter === 'all' ? result.results : result.results.filter((r) => r.verdict === filter)
    return [...list].sort((a, b) => b.fake_probability - a.fake_probability)
  }, [result, filter])

  return (
    <>
      <PageHeader title="Check many reviews">
        Upload a CSV file with a column named <code className="rounded bg-stone-100 px-1">review</code> (or{' '}
        <code className="rounded bg-stone-100 px-1">text</code>). Up to 2,000 reviews and 2 MB per file.
      </PageHeader>

      <Card>
        <label
          htmlFor="csv"
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            const f = e.dataTransfer.files[0]
            if (f) void upload(f)
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition focus-within:ring-2 focus-within:ring-amber-600 ${
            dragging ? 'border-amber-600 bg-amber-50' : 'border-stone-300 hover:border-stone-400 hover:bg-stone-50'
          }`}
        >
          {busy ? (
            <Loader2 aria-hidden className="size-8 animate-spin text-stone-400" />
          ) : (
            <FileUp aria-hidden className="size-8 text-stone-400" />
          )}
          <span className="mt-3 font-medium text-stone-800">
            {busy ? `Checking ${fileName}…` : 'Drop a CSV file here, or click to choose one'}
          </span>
          <span className="mt-1 text-sm text-stone-500">.csv files only</span>
          <input
            ref={input}
            id="csv"
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void upload(f)
            }}
          />
        </label>
        <p className="mt-3 text-sm text-stone-500">
          No file handy?{' '}
          <a href="/sample-reviews.csv" download className="font-medium text-amber-800 underline underline-offset-2">
            Download a sample CSV
          </a>{' '}
          with 30 reviews from the test set.
        </p>
      </Card>

      {error && (
        <div className="mt-6">
          <ErrorNote message={error} />
        </div>
      )}

      {result && (
        <div className="mt-6" aria-live="polite">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Reviews checked" value={result.total.toLocaleString()} hint={`from column “${result.column}”`} />
            {(['likely_fake', 'uncertain', 'likely_genuine'] as const).map((v) => {
              const n = result.counts[v] ?? 0
              return <Stat key={v} label={VERDICT[v].label} value={n.toLocaleString()} hint={percent(n / result.total)} />
            })}
          </div>

          <Card className="mt-4 !p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 p-4">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter results">
                {(['all', 'likely_fake', 'uncertain', 'likely_genuine'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    aria-pressed={filter === f}
                    className={`rounded-lg px-3 py-1.5 text-sm transition ${
                      filter === f ? 'bg-stone-900 text-white' : 'text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    {f === 'all' ? 'All' : VERDICT[f].label}
                  </button>
                ))}
              </div>
              <button
                onClick={() => downloadCsv(result, fileName)}
                className="inline-flex items-center gap-2 rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-50"
              >
                <Download aria-hidden className="size-4" /> Download results
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-stone-50 text-xs tracking-wide text-stone-500 uppercase">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Row</th>
                    <th className="px-4 py-2.5 font-medium">Review</th>
                    <th className="px-4 py-2.5 font-medium">Fake probability</th>
                    <th className="px-4 py-2.5 font-medium">Verdict</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {rows.map((r) => (
                    <tr key={r.row} className="align-top">
                      <td className="px-4 py-3 text-stone-500 tabular-nums">{r.row}</td>
                      <td className="max-w-xl px-4 py-3 text-stone-700">
                        <p className="line-clamp-2" title={r.text}>
                          {r.text}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <ProbabilityBar p={r.fake_probability} verdict={r.verdict} />
                      </td>
                      <td className="px-4 py-3">
                        <VerdictPill verdict={r.verdict} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length === 0 && <p className="p-6 text-center text-sm text-stone-500">No reviews in this group.</p>}
            </div>
          </Card>
        </div>
      )}
    </>
  )
}

function downloadCsv(result: BatchResult, fileName: string) {
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`
  const lines = [
    'row,review,fake_probability,verdict',
    ...result.results.map((r) => [r.row, esc(r.text), r.fake_probability, r.verdict].join(',')),
  ]
  const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName.replace(/\.csv$/i, '') + '-checked.csv'
  a.click()
  URL.revokeObjectURL(url)
}
