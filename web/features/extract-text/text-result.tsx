'use client';

import { Check, Copy } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { fieldClasses } from '@/components/ui/field';
import { useLanguage } from '@/lib/i18n/use-language';
import { cn } from '@/lib/utils';

/** The words themselves, to look over and copy. */
export function TextResult({ output }: { output: File }) {
  const { t } = useLanguage();
  const id = useId();
  const [text, setText] = useState('');
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    let isCurrent = true;
    void output.text().then((content) => {
      if (isCurrent) setText(content.trim());
    });
    return () => {
      isCurrent = false;
    };
  }, [output]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label htmlFor={id} className="text-label font-semibold">
          {t('The words we found')}
        </label>
        <Button variant="secondary" onClick={copy}>
          {status === 'copied' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {t(status === 'copied' ? 'Copied' : 'Copy text')}
        </Button>
      </div>
      <textarea
        id={id}
        readOnly
        value={text}
        className={cn(fieldClasses, 'block h-80 resize-y py-3')}
      />
      <p role="status" className="text-small text-ink-muted">
        {status === 'copied' && t('The text is copied. Paste it where you need it.')}
        {status === 'failed' &&
          t('Your browser didn’t let us copy it. Select the text and copy it yourself.')}
        {status === 'idle' && t('Check names and numbers. The reader can make mistakes.')}
      </p>
    </section>
  );
}
