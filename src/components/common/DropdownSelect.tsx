import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import type { SelectOption } from '@/types'

interface DropdownSelectProps<TValue extends string> {
  value: TValue
  onValueChange: (value: TValue) => void
  options: readonly SelectOption<TValue>[]
  placeholder?: string
  disabled?: boolean
  ariaLabel?: string
  className?: string
}

export function DropdownSelect<TValue extends string>({
  value,
  onValueChange,
  options,
  placeholder = 'Select an option',
  disabled,
  ariaLabel,
  className,
}: DropdownSelectProps<TValue>) {
  return (
    <Select value={value} onValueChange={(v) => onValueChange(v as TValue)} disabled={disabled}>
      <SelectTrigger aria-label={ariaLabel} className={cn(className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
