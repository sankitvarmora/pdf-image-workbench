import { CircleX } from 'lucide-react';

export function FieldHelp({ id, help, error }: { id: string; help?: string; error?: string }) {
  if (error) {
    return (
      <p
        id={id}
        role="alert"
        className="flex items-start gap-2 text-small font-semibold text-error"
      >
        <CircleX aria-hidden="true" className="mt-0.5 size-4" />
        {error}
      </p>
    );
  }
  if (!help) return null;
  return (
    <p id={id} className="text-small text-ink-muted">
      {help}
    </p>
  );
}
