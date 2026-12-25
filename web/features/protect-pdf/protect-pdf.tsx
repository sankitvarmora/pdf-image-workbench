'use client';

import qpdf from '@neslinesli93/qpdf-wasm/package.json';
import { ToolPage, type ToolOptionsProps } from '@/components/tool-page/tool-page';
import { Input } from '@/components/ui/input';
import { Toggle } from '@/components/ui/toggle';
import { useLanguage } from '@/lib/i18n/use-language';
import { readPdf } from '@/lib/pdf/read-pdf';
import { getTool } from '@/lib/tools';
import { runWorker } from '@/lib/worker-job';
import { checkPassword, differentHint, shortHint } from './password';
import type { ProtectInput } from './protect.worker';

interface ProtectOptions {
  password: string;
  again: string;
  isVisible: boolean;
}

/** Put there by scripts/copy-engines.mjs. */
const engine = `${process.env.NEXT_PUBLIC_ASSETS_URL ?? ''}/qpdf/${qpdf.version}/qpdf.wasm`;
export function ProtectPdf() {
  return (
    <ToolPage<ProtectOptions>
      tool={getTool('protect-pdf')}
      accept=".pdf,application/pdf"
      acceptLabel="PDF"
      fileNoun="PDF"
      maxFiles={1}
      readFile={readPdf}
      Options={ProtectFields}
      defaultOptions={{ password: '', again: '', isVisible: false }}
      describeOptions={({ password }) => (password ? 'Password typed' : 'Choose a password')}
      checkOptions={({ password, again, isVisible }) =>
        checkPassword(password, isVisible ? undefined : again)
      }
      process={([file], { password }, job) =>
        runWorker<ProtectInput, File>(
          new Worker(new URL('./protect.worker.ts', import.meta.url), { type: 'module' }),
          // From the page's address, because a worker has its own.
          { file, password, engine: new URL(engine, window.location.href).href },
          job,
        )
      }
      verb={{ action: 'Protect', working: 'Protecting' }}
      steps={['Reading the pages', 'Locking the file']}
      resultNoun="PDF"
    />
  );
}

function ProtectFields({ value, onChange }: ToolOptionsProps<ProtectOptions>) {
  const { t } = useLanguage();
  const type = value.isVisible ? 'text' : 'password';
  return (
    <>
      <Input
        label="Password"
        type={type}
        autoComplete="new-password"
        autoCapitalize="none"
        spellCheck={false}
        help={shortHint}
        value={value.password}
        onChange={(event) => onChange({ ...value, password: event.target.value })}
      />
      {!value.isVisible && (
        <Input
          label="Type it again"
          type="password"
          autoComplete="new-password"
          error={value.again && !value.password.startsWith(value.again) ? differentHint : undefined}
          value={value.again}
          onChange={(event) => onChange({ ...value, again: event.target.value })}
        />
      )}
      <Toggle
        label="Show the password"
        checked={value.isVisible}
        onCheckedChange={(isVisible) => onChange({ ...value, isVisible })}
      />
      <p className="text-label">
        {t('Keep the password somewhere safe. Nobody can open the file without it, not even us.')}
      </p>
    </>
  );
}
