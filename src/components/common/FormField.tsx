import { useId, type ReactNode } from 'react'
import { Input, type InputProps } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

interface FormFieldProps extends InputProps {
  label: string
  hint?: string
  error?: string
  leadingAddon?: ReactNode
  trailingAddon?: ReactNode
  containerClassName?: string
}

export function FormField({
  label,
  hint,
  error,
  leadingAddon,
  trailingAddon,
  containerClassName,
  className,
  id,
  required,
  ...inputProps
}: FormFieldProps) {
  const generatedId = useId()
  const fieldId = id ?? generatedId
  const errorId = `${fieldId}-error`
  const hintId = `${fieldId}-hint`

  return (
    <div className={cn('space-y-1.5', containerClassName)}>
      <Label htmlFor={fieldId} className="flex items-center gap-1">
        <span>{label}</span>
        {required && (
          <span aria-hidden="true" className="text-destructive">
            *
          </span>
        )}
      </Label>
      <div className="relative flex items-center">
        {leadingAddon && (
          <div className="pointer-events-none absolute left-3 text-muted-foreground">
            {leadingAddon}
          </div>
        )}
        <Input
          id={fieldId}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
          className={cn(
            leadingAddon && 'pl-9',
            trailingAddon && 'pr-9',
            error && 'border-destructive focus-visible:ring-destructive',
            className,
          )}
          {...inputProps}
        />
        {trailingAddon && (
          <div className="absolute right-3 flex items-center text-muted-foreground">
            {trailingAddon}
          </div>
        )}
      </div>
      {error ? (
        <p id={errorId} className="text-xs font-medium text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
