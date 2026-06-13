import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Link, type LinkProps } from 'react-router-dom'
import { ArrowRight } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import { springSnappy } from '@/lib/motion'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

const base =
  'group relative inline-flex items-center justify-center gap-2 rounded-lg font-semibold ' +
  'transition-[color,background-color,border-color,text-decoration-color,fill,stroke,transform] duration-150 ease-out select-none disabled:opacity-50 disabled:pointer-events-none ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-bg'

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-black hover:bg-accent-deep hover:text-white',
  secondary: 'bg-fg text-bg hover:opacity-90',
  outline: 'border border-hairline-strong bg-surface text-fg hover:bg-surface-2',
  ghost: 'text-fg-muted hover:text-fg hover:bg-shell',
  danger: 'bg-danger/15 text-danger hover:bg-danger/25',
}

const sizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-6 text-base',
}

function TrailingIcon({ size }: { size: ButtonSize }) {
  const dim = size === 'lg' ? 'h-4 w-4' : 'h-3.5 w-3.5'
  return (
    <ArrowRight
      weight="bold"
      className={cn('transition-transform duration-200 group-hover:translate-x-0.5', dim)}
    />
  )
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  withIcon?: boolean
  children: ReactNode
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', withIcon = false, className, children, ...rest },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      whileTap={{ scale: 0.97 }}
      transition={springSnappy}
      className={cn(base, variants[variant], sizes[size], className)}
      {...(rest as React.ComponentProps<typeof motion.button>)}
    >
      {children}
      {withIcon && <TrailingIcon size={size} />}
    </motion.button>
  )
})

interface ButtonLinkProps extends Omit<LinkProps, 'children'> {
  variant?: ButtonVariant
  size?: ButtonSize
  withIcon?: boolean
  children: ReactNode
}

export function ButtonLink({
  variant = 'primary',
  size = 'md',
  withIcon = false,
  className,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <Link
      className={cn(base, variants[variant], sizes[size], 'active:scale-[0.97]', className)}
      {...rest}
    >
      {children}
      {withIcon && <TrailingIcon size={size} />}
    </Link>
  )
}
