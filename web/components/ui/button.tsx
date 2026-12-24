'use client';

import { RotateCw } from 'lucide-react';
import type { ComponentProps, MouseEvent } from 'react';
import { buttonVariants, type ButtonVariantProps } from '@/components/ui/button-variants';
import { Spinner } from '@/components/ui/spinner';

type ButtonProps = ComponentProps<'button'> &
  ButtonVariantProps & {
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
      className={buttonVariants({ variant, size, error, className })}
    >
      {loading && <Spinner />}
      {error && !loading && <RotateCw aria-hidden="true" />}
      {children}
    </button>
  );
}

export { Button };
