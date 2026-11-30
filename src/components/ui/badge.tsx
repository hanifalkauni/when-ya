import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        emerald: 'bg-emerald-50 text-[#0F766E] border border-emerald-200',
        indigo: 'bg-indigo-50 text-[#4F46E5] border border-indigo-200',
        amber: 'bg-amber-50 text-[#B45309] border border-amber-200',
        rose: 'bg-rose-50 text-[#BE123C] border border-rose-200',
        slate: 'bg-slate-100 text-slate-700 border border-slate-200',
      },
    },
    defaultVariants: {
      variant: 'slate',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
