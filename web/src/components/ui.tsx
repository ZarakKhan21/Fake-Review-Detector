import { Loader2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { percent, type Verdict } from '../api'
import { VERDICT } from './verdict'


export function VerdictPill({ verdict, size = 'sm' }: { verdict: Verdict; size?: 'sm' | 'lg' }) {
  const v = VERDICT[verdict]
  const big = size === 'lg'
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium ring-1 ring-inset whitespace-nowrap ${v.pill} ${
        big ? 'px-3 py-1 text-sm' : 'px-2 py-0.5 text-xs'
      }`}
    >
      <v.Icon aria-hidden className={big ? 'size-4' : 'size-3.5'} />
      {v.label}
    </span>
  )
}

/** Small horizontal bar showing a fake probability. */
export function ProbabilityBar({ p, verdict }: { p: number; verdict: Verdict }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-stone-200" aria-hidden>
        <div className={`h-full rounded-full ${VERDICT[verdict].bar}`} style={{ width: `${p * 100}%` }} />
      </div>
      <span className="w-10 text-right text-sm tabular-nums text-stone-700">{percent(p)}</span>
    </div>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6 ${className}`}>
      {children}
    </section>
  )
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4">
      <div className="text-sm text-stone-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums text-stone-900">{value}</div>
      {hint && <div className="mt-1 text-xs text-stone-500">{hint}</div>}
    </div>
  )
}

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">{title}</h1>
      {children && <p className="mt-2 max-w-3xl text-stone-600">{children}</p>}
    </header>
  )
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      {message}
    </div>
  )
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-2 py-10 text-stone-500">
      <Loader2 aria-hidden className="size-5 animate-spin" />
      {label}
    </div>
  )
}

export function Stars({ rating }: { rating: number }) {
  return (
    <span className="text-amber-500" aria-label={`${rating} out of 5 stars`}>
      {'★'.repeat(rating)}
      <span className="text-stone-300">{'★'.repeat(5 - rating)}</span>
    </span>
  )
}
