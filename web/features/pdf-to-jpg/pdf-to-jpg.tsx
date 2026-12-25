'use client';

import { ToolPage, type ToolOptionsProps } from '@/components/tool-page/tool-page';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { pagesIn, parseRanges, rangeHint } from '@/lib/pdf/page-ranges';
import { readPdf } from '@/lib/pdf/read-pdf';
import { getTool } from '@/lib/tools';
import { drawPages } from './draw-pages';

interface PictureOptions {
  type: 'image/jpeg' | 'image/png';
  dpi: string;
  /** Empty for all pages. */
  pages: string;
}

const types = [
  { value: 'image/jpeg', label: 'JPG' },
  { value: 'image/png', label: 'PNG' },
];
const qualities = [
  { value: '96', label: 'For a screen', help: 'Small files, quick to send.' },
  { value: '150', label: 'Clear', help: 'Good for reading and sharing.' },
  { value: '300', label: 'For printing', help: 'Large files with the most detail.' },
];

export function PdfToJpg() {
  return (
    <ToolPage<PictureOptions>
      tool={getTool('pdf-to-jpg')}
      accept=".pdf,application/pdf"
      acceptLabel="PDF"
      fileNoun="PDF"
      maxFiles={1}
      readFile={readPdf}
      Options={PictureFields}
      defaultOptions={{ type: 'image/jpeg', dpi: '150', pages: '' }}
      describeOptions={({ dpi }) => qualities.find(({ value }) => value === dpi)?.label ?? ''}
      checkOptions={({ pages }, [file]) =>
        isWrong(pages, file.pages) ? rangeHint(file.pages) : undefined
      }
      process={([file], { type, dpi, pages }, job) =>
        drawPages(
          file,
          {
            type,
            dpi: Number(dpi),
            // A page that was typed twice is drawn once.
            pages: parseRanges(pages) && [...new Set(parseRanges(pages)?.flatMap(pagesIn))],
          },
          job,
        )
      }
      verb={{ action: 'Convert', working: 'Converting' }}
      steps={['Drawing the pages']}
      resultNoun="image"
    />
  );
}

const isWrong = (typed: string, pageCount?: number) =>
  typed.trim() !== '' && !parseRanges(typed, pageCount);

function PictureFields({ value, onChange, pages }: ToolOptionsProps<PictureOptions>) {
  return (
    <>
      <Select
        label="Kind of picture"
        help={value.type === 'image/png' ? 'Sharper text, larger files.' : 'Works everywhere.'}
        options={types}
        value={value.type}
        onValueChange={(type) =>
          onChange({ ...value, type: type === 'image/png' ? type : 'image/jpeg' })
        }
      />
      <Select
        label="Quality"
        help={qualities.find((quality) => quality.value === value.dpi)?.help}
        options={qualities}
        value={value.dpi}
        onValueChange={(dpi) => onChange({ ...value, dpi })}
      />
      <Input
        label="Pages"
        autoComplete="off"
        help="Leave it empty for all pages."
        error={isWrong(value.pages, pages) ? rangeHint(pages) : undefined}
        value={value.pages}
        onChange={(event) => onChange({ ...value, pages: event.target.value })}
      />
    </>
  );
}
