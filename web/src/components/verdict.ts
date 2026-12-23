import { AlertTriangle, CheckCircle2, HelpCircle } from 'lucide-react'

/** Label, colours and icon for each verdict. */
export const VERDICT = {
  likely_fake: {
    label: 'Likely fake',
    pill: 'bg-red-50 text-red-700 ring-red-600/20',
    bar: 'bg-red-500',
    Icon: AlertTriangle,
  },
  uncertain: {
    label: 'Uncertain',
    pill: 'bg-amber-50 text-amber-800 ring-amber-600/25',
    bar: 'bg-amber-500',
    Icon: HelpCircle,
  },
  likely_genuine: {
    label: 'Likely genuine',
    pill: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    bar: 'bg-emerald-500',
    Icon: CheckCircle2,
  },
} as const
