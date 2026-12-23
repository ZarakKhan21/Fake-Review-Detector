import { Check, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, percent } from '../api'
import { Card, ErrorNote, Loading, PageHeader, ProbabilityBar, Stars, Stat, VerdictPill } from '../components/ui'
import { useLoad } from '../hooks'

export default function StorePage() {
  const { data, error } = useLoad(api.store)
  const [category, setCategory] = useState('all')
  const [flaggedOnly, setFlaggedOnly] = useState(false)

  const reviews = useMemo(() => {
    if (!data) return []
    return data.reviews
      .filter((r) => category === 'all' || r.category === category)
      .filter((r) => !flaggedOnly || r.verdict === 'likely_fake')
      .sort((a, b) => b.fake_probability - a.fake_probability)
  }, [data, category, flaggedOnly])

  if (error) return <ErrorNote message={error} />
  if (!data) return <Loading label="Scanning store reviews…" />

  const t = data.totals
  const chart = data.categories.map((c) => ({
    name: c.category,
    'Flagged by model': Math.round((c.flagged / c.reviews) * 100),
    'Actually fake': Math.round((c.actual_fake / c.reviews) * 100),
  }))

  return (
    <>
      <PageHeader title="Store review scan">
        A demo store with {t.reviews} reviews across {data.categories.length} product categories, taken from the
        test set, so the model never saw them during training. Because we know which reviews are really fake, you
        can see exactly where it is right and where it is wrong.
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Reviews scanned" value={t.reviews} />
        <Stat label="Flagged as likely fake" value={t.flagged} hint={percent(t.flagged / t.reviews)} />
        <Stat label="Actually fake" value={t.actual_fake} hint="ground truth" />
        <Stat label="Fakes caught" value={`${t.caught} / ${t.actual_fake}`} hint={percent(t.caught / t.actual_fake)} />
        <Stat label="False alarms" value={t.false_alarms} hint="genuine reviews flagged" />
      </div>

      <Card className="mt-6">
        <h2 className="font-semibold text-stone-900">Share of fake reviews by category</h2>
        <p className="mt-1 text-sm text-stone-500">How much of each category the model flags, next to the real share.</p>
        <div className="mt-4 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} margin={{ top: 4, right: 8, left: -16, bottom: 0 }} barGap={2}>
              <CartesianGrid vertical={false} stroke="#e7e5e4" />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#57534e' }} tickLine={false} axisLine={{ stroke: '#d6d3d1' }} interval={0} />
              <YAxis unit="%" tick={{ fontSize: 12, fill: '#78716c' }} tickLine={false} axisLine={false} />
              <Tooltip formatter={(v) => `${v}%`} cursor={{ fill: '#f5f5f4' }} />
              <Legend wrapperStyle={{ fontSize: 13 }} />
              <Bar dataKey="Flagged by model" fill="#b45309" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              <Bar dataKey="Actually fake" fill="#a8a29e" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="mt-6 !p-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-stone-200 p-4">
          <h2 className="mr-auto font-semibold text-stone-900">Reviews ({reviews.length})</h2>
          <label className="flex items-center gap-2 text-sm text-stone-600">
            <span className="sr-only">Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm focus:ring-2 focus:ring-amber-600/30 focus:outline-none"
            >
              <option value="all">All categories</option>
              {data.categories.map((c) => (
                <option key={c.category}>{c.category}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm text-stone-700">
            <input
              type="checkbox"
              checked={flaggedOnly}
              onChange={(e) => setFlaggedOnly(e.target.checked)}
              className="size-4 accent-stone-900"
            />
            Flagged only
          </label>
        </div>
        <ul className="divide-y divide-stone-100">
          {reviews.map((r) => {
            const correct = (r.verdict === 'likely_fake') === r.is_fake && r.verdict !== 'uncertain'
            return (
              <li key={r.id} className="grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:gap-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500">
                    <span className="font-medium text-stone-700">{r.category}</span>
                    <Stars rating={r.rating} />
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-stone-700">{r.text}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3 sm:flex-col sm:items-end sm:gap-2">
                  <VerdictPill verdict={r.verdict} />
                  <ProbabilityBar p={r.fake_probability} verdict={r.verdict} />
                  <span
                    className={`inline-flex items-center gap-1 text-xs ${correct ? 'text-stone-500' : 'font-medium text-red-700'}`}
                    title={correct ? 'Model was right' : 'Model was wrong or unsure'}
                  >
                    {correct ? <Check aria-hidden className="size-3.5" /> : <X aria-hidden className="size-3.5" />}
                    Actually {r.is_fake ? 'fake' : 'genuine'}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
        {reviews.length === 0 && <p className="p-6 text-center text-sm text-stone-500">No reviews match these filters.</p>}
      </Card>
    </>
  )
}
