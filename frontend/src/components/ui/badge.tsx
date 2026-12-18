import type { HTMLAttributes } from 'react'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'outline'
}

export function Badge({
  className = '',
  variant = 'default',
  ...props
}: BadgeProps) {
  const base =
    'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors'
  const variants = {
    default: 'border-teal-500/30 bg-teal-500/15 text-teal-300',
    outline: 'border-slate-700 bg-transparent text-slate-300',
  }
  return (
    <span
      className={`${base} ${variants[variant]} ${className}`.trim()}
      {...props}
    />
  )
}
