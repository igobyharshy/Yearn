import { lazy, Suspense } from 'react'
import { useMedia } from '@/lib/platform'
import { Field } from './Field'

export interface DateFieldProps { label: string; /** YYYY-MM-DD, or nothing. */ value: string; onChange: (value: string) => void; min?: string; max?: string; help?: string; error?: string | null; optional?: boolean; className?: string }

const load = () => import('./DatePicker')
const Picker = lazy(load)
// On a computer it is ready before anyone opens a dialog, so the field does not change while they look at it.
if (matchMedia('(pointer: fine)').matches) setTimeout(() => void load().catch(() => {}), 1000)
export const rangeWords = (min: string | undefined, value: string) => (min && value < min ? 'That day has passed.' : 'That day is still to come.')

/** A day. A phone opens its own date picker, which people know. A computer gets one you can type in or pick from. */
export function DateField(props: DateFieldProps) {
  const mouse = useMedia('(pointer: fine)')
  const { value, onChange, min, max, error, optional: _optional, ...rest } = props
  const outside = !!value && ((!!min && value < min) || (!!max && value > max))
  const native = <Field {...rest} type="date" value={value} onChange={onChange} min={min} max={max} error={error ?? (outside ? rangeWords(min, value) : null)} />
  return mouse ? <Suspense fallback={native}><Picker {...props} /></Suspense> : native
}
