import type { ButtonHTMLAttributes } from 'react'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'outline' | 'ghost'
  size?: 'sm' | 'md'
}

export function Button({
  className = '',
  variant = 'default',
  size = 'md',
  type = 'button',
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center rounded-lg font-medium transition-colors focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50'
  const variants = {
    default:
      'border border-teal-500/40 bg-teal-500/15 text-teal-300 hover:bg-teal-500/25',
    outline:
      'border border-slate-700 bg-transparent text-slate-200 hover:border-teal-500/40 hover:text-teal-300',
    ghost: 'text-slate-300 hover:bg-navy-800 hover:text-slate-100',
  }
  const sizes = {
    sm: 'h-7 px-2.5 text-xs',
    md: 'h-9 px-4 text-sm',
  }
  return (
    <button
      type={type}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`.trim()}
      {...props}
    />
  )
}
