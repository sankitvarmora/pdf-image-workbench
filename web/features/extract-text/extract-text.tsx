'use client';

import { ToolPage, type ToolOptionsProps } from '@/components/tool-page/tool-page';
import { Select } from '@/components/ui/select';
import { imageAccept } from '@/lib/image/formats';
import { readImage } from '@/lib/image/read-image';
import { ocrLanguages } from '@/lib/ocr/read-words';
import { readPdf } from '@/lib/pdf/read-pdf';
import { getTool } from '@/lib/tools';
import { extractText, isPdf } from './extract';
import { TextResult } from './text-result';

interface TextOptions {
  language: string;
}

export function ExtractText() {
  return (
    <ToolPage<TextOptions>
      tool={getTool('extract-text')}
      accept={`${imageAccept},.pdf,application/pdf`}
      acceptLabel="JPG, PNG, WebP or PDF"
      fileNoun="files"
      reorderable
      readFile={async (file) => ((await isPdf(file)) ? readPdf(file) : readImage(file))}
      Options={TextFields}
      defaultOptions={{ language: 'en+hi' }}
      describeOptions={({ language }) =>
        ocrLanguages.find(({ value }) => value === language)?.label ?? ''
      }
      process={(files, { language }, job) => extractText(files, language, job)}
      verb={{ action: 'Read', working: 'Reading' }}
      steps={['Loading the text reader', 'Reading the words']}
      resultNoun="text"
      Result={TextResult}
    />
  );
}

function TextFields({ value, onChange }: ToolOptionsProps<TextOptions>) {
  return (
    <Select
      label="Language of the text"
      help="Choose one language if you can. It’s more accurate."
      options={ocrLanguages}
      value={value.language}
      onValueChange={(language) => onChange({ language })}
    />
  );
}
