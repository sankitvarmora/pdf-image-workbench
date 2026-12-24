'use client';

import { File as FileIcon } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { CategoryTile } from '@/components/category-tile';
import { FileDropzone } from '@/components/file-dropzone';
import { dropzoneId } from '@/components/layout/choose-file-link';
import { Button } from '@/components/ui/button';
import { isAccepted, type FileProblem } from '@/lib/accept-files';
import { categoryClasses } from '@/lib/category-classes';
import { formatBytes } from '@/lib/format';
import { passFiles } from '@/lib/pending-files';
import { toolHref, toolsForFile, type FileKind } from '@/lib/tools';
import { cn } from '@/lib/utils';

const acceptByKind: Record<FileKind, string> = {
  pdf: '.pdf,application/pdf',
  image: '.jpg,.jpeg,.png,image/jpeg,image/png',
  heic: '.heic,.heif,image/heic,image/heif',
};
const accept = Object.values(acceptByKind).join(',');
const kinds: readonly FileKind[] = ['pdf', 'image', 'heic'];

// Our own files in public/samples, so loading one sends nothing from the person.
const samples = [
  { label: 'Sample PDF', name: 'sample.pdf', type: 'application/pdf' },
  { label: 'Sample photo', name: 'sample-photo.jpg', type: 'image/jpeg' },
];

const maxSuggestions = 6;

/** Takes any file and suggests tools for it. The tool gets the file, and it is never sent. */
export function HomeDropzone() {
  const [file, setFile] = useState<File>();
  const [error, setError] = useState<FileProblem>();
  const rootRef = useRef<HTMLDivElement>(null);

  async function openSample({ name, type }: (typeof samples)[number]) {
    try {
      const response = await fetch(`/samples/${name}`);
      if (!response.ok) throw new Error(`Status ${response.status}`);
      setFile(new File([await response.blob()], name, { type }));
    } catch {
      setError({
        title: "The sample didn't open",
        message: 'Check your connection, or choose a file of your own.',
      });
    }
  }

  return (
    <div
      ref={rootRef}
      id={dropzoneId}
      tabIndex={-1}
      className="scroll-mt-5 rounded-lg bg-surface p-3.5 text-ink outline-none md:p-4"
    >
      {file ? (
        <Suggestions
          file={file}
          onReset={() => {
            setFile(undefined);
            rootRef.current?.focus();
          }}
        />
      ) : (
        <FileDropzone
          size="lg"
          accept={accept}
          acceptLabel="PDF, JPG, PNG or HEIC"
          multiple={false}
          title="Drop any PDF or image here"
          help="We’ll suggest the right tools for it. PDF, JPG, PNG or HEIC."
          onFiles={([first]) => setFile(first)}
          error={error}
          onDismissError={() => setError(undefined)}
          footer={
            <>
              <p className="text-ink-muted">No file handy? Try one of ours.</p>
              <div className="flex flex-wrap gap-x-3">
                {samples.map((sample) => (
                  <button
                    key={sample.name}
                    type="button"
                    onClick={() => openSample(sample)}
                    className="min-h-touch cursor-pointer font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </>
          }
        />
      )}
    </div>
  );
}

function Suggestions({ file, onReset }: { file: File; onReset: () => void }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  // The drop zone that had focus is gone.
  useEffect(() => headingRef.current?.focus(), []);

  const kind = kinds.find((item) => isAccepted(file, acceptByKind[item]));
  const suggested = kind ? toolsForFile(kind).slice(0, maxSuggestions) : [];

  return (
    <div className="flex min-h-80 flex-col items-start justify-center gap-6 rounded-lg border-2 border-line p-5 md:min-h-122 md:p-9">
      <div className="w-full min-w-0">
        <h2 ref={headingRef} tabIndex={-1} className="text-h3 outline-none md:text-h2">
          Pick a tool
        </h2>
        <p className="mt-2 flex items-center gap-2 text-ink-muted">
          <FileIcon aria-hidden="true" className="size-5" />
          <span className="truncate" title={file.name}>
            {file.name}
          </span>
          <span className="flex-none">{formatBytes(file.size)}</span>
        </p>
      </div>
      <ul className="grid w-full gap-3 sm:grid-cols-2">
        {suggested.map((tool) => (
          <li key={tool.slug}>
            <Link
              href={toolHref(tool)}
              onNavigate={() => {
                if (tool.status === 'live') passFiles(tool.slug, [file]);
              }}
              className={cn(
                'flex min-h-15 items-center gap-3 rounded-md border border-line p-2 font-semibold inset-ring inset-ring-transparent transition-colors duration-120',
                categoryClasses[tool.category].card,
              )}
            >
              <CategoryTile
                category={tool.category}
                icon={tool.icon}
                className="size-11 [&_svg]:size-6"
              />
              {tool.name}
            </Link>
          </li>
        ))}
      </ul>
      <Button variant="secondary" onClick={onReset}>
        Choose another file
      </Button>
    </div>
  );
}
