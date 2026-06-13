import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  leftIcon?: ReactNode
  rightSlot?: ReactNode
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, leftIcon, rightSlot, ...rest },
  ref,
) {
  return (
    <div className="relative flex items-center">
      {leftIcon && (
        <span className="pointer-events-none absolute left-3.5 flex text-fg-subtle">
          {leftIcon}
        </span>
      )}
      <input
        ref={ref}
        className={cn(
          'h-11 w-full rounded-lg border border-hairline bg-surface text-sm text-fg',
          'placeholder:text-fg-subtle transition-colors duration-200',
          'focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30',
          leftIcon ? 'pl-10' : 'pl-3.5',
          rightSlot ? 'pr-10' : 'pr-3.5',
          className,
        )}
        {...rest}
      />
      {rightSlot && <span className="absolute right-3 flex text-fg-subtle">{rightSlot}</span>}
    </div>
  )
})
