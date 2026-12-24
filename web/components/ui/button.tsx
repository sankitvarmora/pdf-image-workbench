'use client';

import type { VariantProps } from 'class-variance-authority';
import { RotateCw } from 'lucide-react';
import type { ComponentProps, MouseEvent } from 'react';
import { buttonVariants } from '@/components/ui/button-variants';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';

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

export { Button };
