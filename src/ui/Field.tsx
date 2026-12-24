import { type ReactNode, useState } from 'react'
import { FieldError, Input, Label, Text, TextArea, TextField, type TextFieldProps } from 'react-aria-components'
import Hide from '~icons/material-symbols/visibility-off-outline-rounded'
import Show from '~icons/material-symbols/visibility-outline-rounded'
import { IconButton } from './Button'
import { cx } from './cx'
import styles from './Field.module.css'

/**
 * Material 3 outlined text field. The label sits in the outline, so it is never mistaken for an answer. `autoFocus` is for
 * a real keyboard: on a phone it would hold the sheet back until the screen keyboard is up, and then cover half of it.
 */
export function Field({ label, help, error, multiline, rows = 3, className, trailing, inputClassName, placeholder, min, max, autoFocus, ...props }:
  Omit<TextFieldProps, 'className' | 'children'> & {
    label: string; help?: ReactNode; error?: string | null; multiline?: boolean; rows?: number; className?: string
    inputClassName?: string; trailing?: ReactNode; placeholder?: string; min?: string; max?: string
  }) {
  const [revealed, setRevealed] = useState(false)
  const secret = props.type === 'password'
  return (
    <TextField {...props} autoFocus={autoFocus && matchMedia('(pointer: fine)').matches} type={secret && revealed ? 'text' : props.type} isInvalid={!!error || props.isInvalid} className={cx(styles.field, multiline && styles.multiline, className)}>
      <div className={styles.box}>
        {multiline
          ? <TextArea className={cx(styles.input, inputClassName)} rows={rows} placeholder={placeholder ?? ' '} />
          : <Input className={cx(styles.input, inputClassName)} placeholder={placeholder ?? ' '} min={min} max={max} />}
        <Label className={styles.label}>{label}</Label>
        {secret && (
          <IconButton label={revealed ? 'Hide password' : 'Show password'} onPress={() => setRevealed((v) => !v)} excludeFromTabOrder={false}>
            {revealed ? <Hide /> : <Show />}
          </IconButton>
        )}
        {trailing}
        <fieldset className={styles.outline} aria-hidden><legend><span>{label}</span></legend></fieldset>
      </div>
      {error ? <FieldError className={styles.error}>{error}</FieldError> : help && <Text slot="description" className={styles.help}>{help}</Text>}
    </TextField>
  )
}
