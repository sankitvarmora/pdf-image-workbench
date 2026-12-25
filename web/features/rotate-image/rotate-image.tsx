'use client';

import { ToolPage, type ToolOptionsProps } from '@/components/tool-page/tool-page';
import { Select } from '@/components/ui/select';
import { Toggle } from '@/components/ui/toggle';
import { imageAccept, imageAcceptLabel } from '@/lib/image/formats';
import { readImage } from '@/lib/image/read-image';
import { getTool } from '@/lib/tools';
import { runWorker } from '@/lib/worker-job';
import type { RotateSettings } from './rotate';
import type { RotateInput } from './rotate.worker';

const turns: readonly { value: string; turn: RotateSettings['turn']; label: string }[] = [
  { value: '90', turn: 90, label: 'Turn right' },
  { value: '270', turn: 270, label: 'Turn left' },
  { value: '180', turn: 180, label: 'Turn upside down' },
  { value: '0', turn: 0, label: 'Don’t turn' },
];

const turnLabel = ({ turn }: RotateSettings) =>
  turns.find((option) => option.turn === turn)?.label ?? '';

export function RotateImage() {
  return (
    <ToolPage<RotateSettings>
      tool={getTool('rotate-image')}
      accept={imageAccept}
      acceptLabel={imageAcceptLabel}
      fileNoun="images"
      readFile={readImage}
      Options={RotateFields}
      defaultOptions={{ turn: 90, mirror: false }}
      describeOptions={(options) =>
        options.mirror ? `${turnLabel(options)}, mirrored` : turnLabel(options)
      }
      checkOptions={({ turn, mirror }) =>
        turn === 0 && !mirror ? 'Choose a turn, or switch on the mirror image.' : undefined
      }
      process={(files, settings, job) =>
        runWorker<RotateInput, File>(
          new Worker(new URL('./rotate.worker.ts', import.meta.url), { type: 'module' }),
          { files, settings },
          job,
        )
      }
      verb={{ action: 'Rotate', working: 'Rotating' }}
      steps={['Turning your pictures']}
      resultNoun="image"
    />
  );
}

function RotateFields({ value, onChange }: ToolOptionsProps<RotateSettings>) {
  return (
    <>
      <Select
        label="Which way"
        help="Every picture turns the same way."
        options={turns}
        value={String(value.turn)}
        onValueChange={(picked) => {
          const turn = turns.find((option) => option.value === picked)?.turn;
          if (turn !== undefined) onChange({ ...value, turn });
        }}
      />
      <Toggle
        label="Mirror image"
        help="Swaps left and right"
        checked={value.mirror}
        onCheckedChange={(mirror) => onChange({ ...value, mirror })}
      />
    </>
  );
}
