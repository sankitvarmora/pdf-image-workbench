'use client';

import { ToolPage, type ToolOptionsProps } from '@/components/tool-page/tool-page';
import { Select } from '@/components/ui/select';
import { imageAccept, imageAcceptLabel } from '@/lib/image/formats';
import { readImage } from '@/lib/image/read-image';
import { getTool } from '@/lib/tools';
import { upscale, type UpscaleSettings } from './upscale';

const scales = [
  { value: '2', label: '2 times', help: 'For pictures up to 4 megapixels.' },
  { value: '4', label: '4 times', help: 'For small pictures, up to 1 megapixel.' },
];

export function UpscaleImage() {
  return (
    <ToolPage<UpscaleSettings>
      tool={getTool('upscale-image')}
      accept={imageAccept}
      acceptLabel={imageAcceptLabel}
      fileNoun="image"
      maxFiles={1}
      readFile={readImage}
      Options={UpscaleFields}
      defaultOptions={{ scale: '2' }}
      describeOptions={({ scale }) => scales.find(({ value }) => value === scale)?.label ?? ''}
      process={([file], settings, job) => upscale(file, settings, job)}
      verb={{ action: 'Upscale', working: 'Upscaling' }}
      steps={['Loading the tool', 'Adding detail']}
      resultNoun="image"
    />
  );
}

function UpscaleFields({ value, onChange }: ToolOptionsProps<UpscaleSettings>) {
  return (
    <Select
      label="How much larger"
      help={scales.find((option) => option.value === value.scale)?.help}
      options={scales}
      value={value.scale}
      onValueChange={(scale) => onChange({ scale: scale === '4' ? scale : '2' })}
    />
  );
}
