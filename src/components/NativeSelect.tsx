import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

// A native <select> (so iPhone shows its own picker) styled to match the dark
// theme. Without appearance-none, Safari draws it as a light grey box.
export function NativeSelect({ className, children, ...props }: React.ComponentProps<'select'>) {
  return (
    <span className={cn('relative block', className)}>
      {/* 16px text stops iPhone Safari zooming in on focus. */}
      <select
        {...props}
        className="h-10 w-full appearance-none rounded-lg border border-border bg-background pr-8 pl-3 text-base text-foreground focus:border-primary focus:outline-none"
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
    </span>
  )
}
