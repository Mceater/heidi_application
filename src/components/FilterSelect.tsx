"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface FilterSelectProps<T extends string> {
  value: T
  onValueChange: (value: T) => void
  icon: React.ElementType
  options: { value: T; label: string }[]
  className?: string
}

export function FilterSelect<T extends string>({
  value,
  onValueChange,
  icon: Icon,
  options,
  className = "h-7 text-xs flex-1 min-w-[110px]",
}: FilterSelectProps<T>) {
  return (
    <Select value={value} onValueChange={(v) => onValueChange(v as T)}>
      <SelectTrigger className={className}>
        <Icon className="mr-1 h-3 w-3" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((opt) => (
          <SelectItem key={opt.value} value={opt.value}>
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
