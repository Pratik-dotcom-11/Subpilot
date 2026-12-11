import { cva } from 'class-variance-authority'

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background hover:scale-[1.015] active:scale-[0.98] motion-reduce:transform-none motion-reduce:transition-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_16px_rgba(124,58,237,0.34)] hover:bg-[#8B5CF6] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_6px_22px_rgba(124,58,237,0.45)]',
        secondary:
          'border border-border bg-secondary text-secondary-foreground hover:bg-secondary/80 hover:border-border-strong',
        outline:
          'border border-border bg-transparent text-foreground hover:bg-secondary/60 hover:border-border-strong',
        ghost: 'text-muted-foreground hover:bg-secondary/70 hover:text-foreground',
        destructive:
          'bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        default: 'h-9 px-3.5 py-2',
        lg: 'h-10 px-5 text-sm',
        icon: 'h-8.5 w-8.5',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)
