import { type CalendarDate, parseDate } from '@internationalized/date'
import {
  Button, Calendar, CalendarCell, CalendarGrid, CalendarGridBody, CalendarGridHeader, CalendarHeaderCell, CalendarHeading, DateInput, DatePicker, DateSegment, Dialog,
  FieldError, Group, Label, Popover, Text,
} from 'react-aria-components'
import Open from '~icons/material-symbols/calendar-today-outline-rounded'
import Clear from '~icons/material-symbols/close-rounded'
import Next from '~icons/material-symbols/chevron-right-rounded'
import Previous from '~icons/material-symbols/chevron-left-rounded'
import { useMedia } from '@/lib/platform'
import { IconButton } from './Button'
import { cx } from './cx'
import styles from './DateField.module.css'
import { Field } from './Field'
import field from './Field.module.css'

export interface DateFieldProps { label: string; /** YYYY-MM-DD, or nothing. */ value: string; onChange: (value: string) => void; min?: string; max?: string; help?: string; error?: string | null; optional?: boolean; className?: string }

/** A day. A phone opens its own date picker, which people know. A computer gets one you can type in or pick from. */
export function DateField(props: DateFieldProps) {
  const mouse = useMedia('(pointer: fine)')
  if (mouse) return <Picker {...props} />
  const { value, onChange, min, max, error, optional: _optional, ...rest } = props
  const outside = !!value && ((!!min && value < min) || (!!max && value > max))
  return <Field {...rest} type="date" value={value} onChange={onChange} min={min} max={max} error={error ?? (outside ? rangeWords(min, value) : null)} />
}

const rangeWords = (min: string | undefined, value: string) => (min && value < min ? 'That day has passed.' : 'That day is still to come.')
const parse = (iso?: string): CalendarDate | undefined => { try { return iso ? parseDate(iso) : undefined } catch { return undefined } }

function Picker({ label, value, onChange, min, max, help, error, optional, className }: DateFieldProps) {
  return (
    <DatePicker className={cx(field.field, styles.picker, className)} value={parse(value) ?? null} onChange={(d) => onChange(d?.toString() ?? '')}
      minValue={parse(min)} maxValue={parse(max)} isInvalid={!!error || undefined} shouldForceLeadingZeros={false}>
      <Group className={cx(field.box, styles.box)}>
        <DateInput className={styles.input!}>{(segment) => <DateSegment segment={segment} className={styles.segment!} />}</DateInput>
        <Label className={cx(field.label, styles.label)}>{label}</Label>
        {optional && value && <IconButton slot={null} label={`Clear ${label.toLowerCase()}`} onPress={() => onChange('')}><Clear /></IconButton>}
        <Button className={styles.open!} aria-label="Open calendar"><Open /></Button>
        <fieldset className={field.outline} aria-hidden><legend><span>{label}</span></legend></fieldset>
      </Group>
      <FieldError className={field.error!}>{({ isInvalid, validationErrors }) => isInvalid && (error ?? (validationErrors.length ? rangeWords(min, value) : ''))}</FieldError>
      {help && !error && <Text slot="description" className={field.help!}>{help}</Text>}
      <Popover className={styles.popover!} placement="bottom end" offset={4}>
        <Dialog className={styles.dialog!}>
          <Calendar className={styles.calendar!}>
            <header>
              <Button slot="previous" className={styles.step!}><Previous /></Button>
              <CalendarHeading className="title-m" />
              <Button slot="next" className={styles.step!}><Next /></Button>
            </header>
            <CalendarGrid weekdayStyle="narrow">
              <CalendarGridHeader>{(day) => <CalendarHeaderCell className={cx('label-m', styles.weekday)}>{day}</CalendarHeaderCell>}</CalendarGridHeader>
              <CalendarGridBody>{(date) => <CalendarCell date={date} className={styles.cell!} />}</CalendarGridBody>
            </CalendarGrid>
          </Calendar>
        </Dialog>
      </Popover>
    </DatePicker>
  )
}
