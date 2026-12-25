'use client';

import { Crop, Pencil, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { DownloadState } from '@/components/download-state';
import { EditorTool } from '@/components/editor/editor-frame';
import { FileDropzone } from '@/components/file-dropzone';
import {
  FileThumbnail,
  FileThumbnailSlot,
  type FileThumbnailState,
} from '@/components/file-thumbnail';
import { HomeDropzone } from '@/components/home/home-dropzone';
import { ToolSearch } from '@/components/home/tool-search';
import { LanguageLink } from '@/components/language-link';
import { NextTools } from '@/components/next-tools';
import { OptionsPanel } from '@/components/options-panel';
import { ProgressState } from '@/components/progress-state';
import { ToolCard, type ToolCardState } from '@/components/tool-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Swatches } from '@/components/ui/swatches';
import { Toggle } from '@/components/ui/toggle';
import { inkColors } from '@/features/edit-pdf/items';
import { serverSteps } from '@/lib/server-job';
import { tools } from '@/lib/tools';

const noop = () => {};
const [mergePdf, , compressPdf, , protectPdf] = tools;
const cardStates: ToolCardState[] = ['default', 'disabled', 'loading', 'error'];
const thumbnailStates: FileThumbnailState[] = [
  'default',
  'dragging',
  'disabled',
  'loading',
  'error',
];
const accept = '.pdf,.jpg,.jpeg,.png,.heic,application/pdf,image/jpeg,image/png,image/heic';
const dropzone = { accept, acceptLabel: 'PDF, JPG, PNG or HEIC', onFiles: noop };
const steps = ['Reading the pages', 'Shrinking the pictures', 'Writing the new file'];
const result = { headline: '75% smaller', before: '8.4 MB', after: '2.1 MB' };

export function Gallery() {
  return (
    <div className="mx-auto max-w-page space-y-16 px-5 py-12 md:px-8 lg:px-16">
      <h1 className="text-h2">Components</h1>

      <Group title="ToolCard" columns="sm:grid-cols-2 lg:grid-cols-4">
        {cardStates.map((state) => (
          <ToolCard key={state} tool={mergePdf} state={state} />
        ))}
      </Group>

      <Group title="FileDropzone" columns="lg:grid-cols-2">
        <LiveDropzone />
        <FileDropzone {...dropzone} initialDragCount={3} />
        <FileDropzone {...dropzone} disabledReason="You can add more once this one is done." />
        <FileDropzone
          {...dropzone}
          adding={[
            { id: '1', name: 'lease-agreement.pdf', progress: 100 },
            { id: '2', name: 'floor-plan-with-a-very-long-file-name-final-v2.pdf', progress: 62 },
            { id: '3', name: 'photos.pdf', progress: 8 },
          ]}
          onCancelFile={noop}
          onCancelAll={noop}
        />
        <FileDropzone
          {...dropzone}
          error={{
            title: "notes.pages can't be opened",
            message: 'Export it as a PDF, then add it again.',
          }}
        />
      </Group>

      <Group title="Home page: HomeDropzone and ToolSearch" columns="lg:grid-cols-2">
        <div className="min-w-0 bg-primary p-5">
          <HomeDropzone />
        </div>
        <div className="min-w-0 bg-primary p-5 text-on-primary">
          <ToolSearch />
        </div>
      </Group>

      <Group title="FileThumbnail" columns="min-[360px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
        {thumbnailStates.map((state, index) => (
          <FileThumbnail
            key={state}
            name={index === 0 ? 'lease-agreement-signed-final.pdf' : 'cover-letter.pdf'}
            details="12 pages, 8.4 MB"
            state={state}
            position={index + 1}
            handleProps={{}}
            onRemove={noop}
          >
            <SamplePage />
          </FileThumbnail>
        ))}
        <FileThumbnailSlot />
      </Group>

      <Group title="ProgressState" columns="lg:grid-cols-2">
        <ProgressState
          status="waiting"
          category="pdf"
          icon={compressPdf.icon}
          title="Ready to compress"
          fileName="lease-agreement.pdf"
          details="12 pages, 8.4 MB"
          actionLabel="Compress PDF"
          onStart={noop}
          onChangeFile={noop}
        />
        <ProgressState
          status="processing"
          title="Compressing"
          fileName="lease-agreement.pdf"
          percent={62}
          steps={steps}
          currentStep={1}
          onCancel={noop}
        />
        <ProgressState
          status="processing"
          title="Compressing"
          fileName="No real percentage"
          steps={steps}
          currentStep={0}
          onCancel={noop}
        />
        <ProgressState
          status="processing"
          title="Uploading"
          fileName="Tool on our server"
          percent={35}
          steps={serverSteps('Converting to PDF')}
          currentStep={0}
          onCancel={noop}
        />
        <ProgressState
          status="error"
          title="Compressing stopped at 62%"
          fileName="lease-agreement.pdf"
          percent={62}
          message="Page 8 is damaged. Skip it, or choose another file."
          actionLabel="Skip page 8"
          onAction={noop}
          onChooseAnother={noop}
          focusTitle={false}
        />
      </Group>

      <Group title="DownloadState" columns="lg:grid-cols-2">
        {(['ready', 'saving', 'saved'] as const).map((status) => (
          <DownloadState
            key={status}
            status={status}
            fileName="lease-agreement-small.pdf"
            noun="PDF"
            result={result}
            onDownload={noop}
            anotherLabel="Compress another"
            onAnother={noop}
            focusTitle={false}
          />
        ))}
        <DownloadState
          status="ready"
          fileName="marksheets-small.pdf"
          noun="PDF"
          result={{
            ...result,
            note: 'We couldn’t get it under 100 KB. This is the smallest we can make it.',
          }}
          onDownload={noop}
          anotherLabel="Compress another"
          onAnother={noop}
          focusTitle={false}
        />
      </Group>

      <Group title="NextTools" columns="lg:grid-cols-2">
        <NextTools tools={[mergePdf, compressPdf, protectPdf]} noun="PDF" onPick={noop} />
      </Group>

      <Group title="LanguageLink" columns="lg:grid-cols-2">
        <LanguageLink tool={mergePdf} language="en" className="text-primary" />
        <LanguageLink tool={mergePdf} language="hi" className="text-primary" />
      </Group>

      <Group title="Fields" columns="md:grid-cols-2 lg:grid-cols-4">
        <Input label="Password" help="Add a file first" disabled />
        <Input label="Password" help="Checking the password" loading defaultValue="secret" />
        <Input label="Width" error="Enter a number above 0." defaultValue="0" />
        <Select label="Page size" options={[]} loadingLabel="Loading sizes" />
        <Select label="Page size" options={[]} placeholder="None" error="Choose a page size." />
        <Select label="Page size" options={[]} placeholder="None" disabled />
        <Toggle label="Off, disabled" checked={false} disabled />
        <Toggle label="On, disabled" checked disabled />
        <Toggle label="Loading" checked loading />
        <Toggle label="Error" checked={false} error="Not saved. Try again." />
      </Group>

      <Group title="Editor: tools, Slider, Swatches and Modal" columns="md:grid-cols-2">
        <EditorParts />
      </Group>

      <Group title="OptionsPanel" columns="lg:grid-cols-[1fr_21rem]">
        <div className="min-h-80 border border-line p-6 text-ink-muted">The files go here.</div>
        <SampleOptions />
      </Group>
    </div>
  );
}

function Group({
  title,
  columns,
  children,
}: {
  title: string;
  columns: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h2 className="mb-6 text-h3">{title}</h2>
      <div className={`grid grid-cols-1 items-start gap-5 ${columns}`}>{children}</div>
    </section>
  );
}

function EditorParts() {
  const [amount, setAmount] = useState(20);
  const [color, setColor] = useState(inkColors[1].value);
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <div className="flex">
        <EditorTool icon={Pencil} label="Draw" active onClick={noop} />
        <EditorTool icon={Crop} label="Crop" active={false} onClick={noop} />
        <EditorTool icon={Trash2} label="Delete" disabled onClick={noop} />
      </div>
      <Slider label="Brightness" min={-100} max={100} value={amount} onChange={setAmount} />
      <Swatches label="Color" colors={inkColors} value={color} onPick={setColor} />
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Open a modal
      </Button>
      {isOpen && (
        <Modal
          title="Remove all files?"
          onClose={() => setOpen(false)}
          footer={<Button onClick={() => setOpen(false)}>Keep files</Button>}
        >
          <p>You can add them again.</p>
        </Modal>
      )}
    </>
  );
}

function LiveDropzone() {
  const [names, setNames] = useState<string[]>([]);
  return (
    <div data-testid="live-dropzone">
      <FileDropzone {...dropzone} onFiles={(files) => setNames(files.map((file) => file.name))} />
      <p className="mt-2 text-small text-ink-muted">
        Added: {names.length > 0 ? names.join(', ') : 'nothing yet'}
      </p>
    </div>
  );
}

function SamplePage() {
  return (
    <div className="h-full w-27 space-y-2 border border-control p-4">
      <div className="mb-4 h-2 w-3/5 bg-ink" />
      <div className="h-1 bg-control" />
      <div className="h-1 bg-control" />
      <div className="h-1 w-2/3 bg-control" />
    </div>
  );
}

function SampleOptions() {
  const [name, setName] = useState('merged');
  const [size, setSize] = useState('keep');
  const [bookmarks, setBookmarks] = useState(true);
  const [numbers, setNumbers] = useState(false);
  return (
    <OptionsPanel
      summary={`${name}.pdf, ${size === 'keep' ? 'original page sizes' : 'A4 pages'}`}
      action={
        <Button size="lg" className="w-full">
          <mergePdf.icon aria-hidden="true" />
          Merge 7 files
        </Button>
      }
    >
      <Input
        label="Save as"
        suffix=".pdf"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <Select
        label="Page size"
        value={size}
        onValueChange={setSize}
        options={[
          { value: 'keep', label: 'Keep each page as it is' },
          { value: 'a4', label: 'A4' },
        ]}
      />
      <Toggle
        label="Keep bookmarks"
        help="Links in each file's outline"
        checked={bookmarks}
        onCheckedChange={setBookmarks}
      />
      <Toggle
        label="Add page numbers"
        help="At the bottom of every page"
        checked={numbers}
        onCheckedChange={setNumbers}
      />
    </OptionsPanel>
  );
}
