'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import { RotateCw } from 'lucide-react';
import type { ComponentProps, MouseEvent } from 'react';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex cursor-pointer items-center justify-center gap-2.5 rounded-sm border border-transparent font-semibold whitespace-nowrap transition-colors duration-120 disabled:cursor-not-allowed disabled:text-disabled-ink aria-busy:cursor-progress [&_svg]:size-5',
  {
    variants: {
      variant: {
        primary:
          'bg-primary text-on-primary hover:bg-primary-hover active:bg-primary-active disabled:border-disabled-line disabled:bg-disabled',
        secondary:
          'border-control text-ink hover:border-ink hover:bg-sunken active:border-ink active:bg-line disabled:border-line disabled:bg-transparent',
        ghost:
          'text-primary hover:bg-primary-tint active:bg-primary-tint-strong disabled:bg-transparent',
      },
      size: {
        lg: 'min-h-14 px-7 text-body-lg',
        md: 'min-h-12 px-5 text-body',
        sm: 'min-h-11 px-4 text-label',
        icon: 'size-11 text-ink hover:bg-sunken active:bg-line',
      },
      error: { true: '', false: '' },
    },
    compoundVariants: [
      {
        variant: 'primary',
        error: true,
        class: 'bg-error text-on-status hover:bg-error active:bg-error',
      },
      {
        variant: 'secondary',
        error: true,
        class: 'border-error text-error hover:border-error active:border-error',
      },
      { variant: 'ghost', error: true, class: 'text-error' },
    ],
    defaultVariants: { variant: 'primary', size: 'md', error: false },
  },
);

type ButtonProps = ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    /** Shows a spinner and ignores presses. Change the label too, such as "Compressing". */
    loading?: boolean;
  };

function Button({
  className,
  variant,
  size,
  error,
  loading = false,
  type = 'button',
  onClick,
  children,
  ...props
}: ButtonProps) {
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    if (loading) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  }

  return (
    <button
      {...props}
      type={type}
      aria-busy={loading || undefined}
      onClick={handleClick}
      className={cn(buttonVariants({ variant, size, error }), className)}
    >
      {loading && <Spinner />}
      {error && !loading && <RotateCw aria-hidden="true" />}
      {children}
    </button>
  );
}

export { Button, buttonVariants };
