'use client';

import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Check,
  Copy,
  FilePlus,
  GripVertical,
  RotateCcw,
  RotateCw,
  SquareCheck,
  Trash2,
} from 'lucide-react';
import { memo, useId, useState, type ComponentProps } from 'react';
import { EditorFrame, EditorTool } from '@/components/editor/editor-frame';
import { PageImage } from '@/components/editor/page-image';
import type { EditorProps } from '@/components/tool-page/tool-page';
import { Button } from '@/components/ui/button';
import { countPages } from '@/lib/format';
import { useLanguage } from '@/lib/i18n/use-language';
import { usePageImages, type PageImages } from '@/lib/pdf/use-page-images';
import { cn } from '@/lib/utils';
import {
  addBlank,
  pagesOf,
  removePages,
  repeatPages,
  turnPages,
  type OrganizedPage,
  type OrganizeOptions,
} from './pages';

/** Twice as wide as on the page, so it's sharp on phones. */
const imageWidth = 300;

/** All pages as cards, to move, turn, copy and delete. */
export function PageOrganizer({
  file,
  pages: pageCount = 0,
  value,
  onChange,
  action,
  note,
}: EditorProps<OrganizeOptions>) {
  const { t } = useLanguage();
  const images = usePageImages(file, imageWidth);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const pages = pagesOf(value, pageCount);
  // A chosen page can be gone after an undo.
  const chosen = new Set(pages.map(({ id }) => id).filter((id) => picked.has(id)));
  const hasAll = chosen.size === pages.length && pages.length > 0;

  const change = (next: readonly OrganizedPage[]) => onChange({ pages: next });
  const none = chosen.size === 0;

  return (
    <EditorFrame
      action={action}
      note={note}
      tools={
        <>
          <EditorTool
            icon={SquareCheck}
            label={hasAll ? 'Select none' : 'Select all'}
            onClick={() => setPicked(new Set(hasAll ? [] : pages.map(({ id }) => id)))}
          />
          <EditorTool
            icon={RotateCcw}
            label="Rotate left"
            disabled={none}
            onClick={() => change(turnPages(pages, chosen, -90))}
          />
          <EditorTool
            icon={RotateCw}
            label="Rotate right"
            disabled={none}
            onClick={() => change(turnPages(pages, chosen, 90))}
          />
          <EditorTool
            icon={Copy}
            label="Copy"
            disabled={none}
            onClick={() => change(repeatPages(pages, chosen))}
          />
          <EditorTool
            icon={Trash2}
            label="Delete"
            disabled={none}
            onClick={() => change(removePages(pages, chosen))}
          />
          <EditorTool
            icon={FilePlus}
            label="Blank page"
            onClick={() => change(addBlank(pages, chosen))}
          />
        </>
      }
    >
      <div className="mx-auto min-h-[60dvh] max-w-page px-5 pt-6 pb-12 md:px-8 lg:px-16">
        <div className="mb-5 flex flex-wrap items-baseline gap-x-4">
          <h2 className="text-h3">{t(countPages(pages.length))}</h2>
          <p role="status" className="text-ink-muted">
            {t(none ? 'Drag to change the order' : `${chosen.size} selected`)}
          </p>
        </div>
        <SortablePages
          pages={pages}
          chosen={chosen}
          images={images}
          onToggle={(id) => {
            const next = new Set(chosen);
            if (!next.delete(id)) next.add(id);
            setPicked(next);
          }}
          onTurn={(id) => change(turnPages(pages, new Set([id]), 90))}
          onDelete={(id) => change(removePages(pages, new Set([id])))}
          onReorder={change}
        />
      </div>
    </EditorFrame>
  );
}

function SortablePages({
  pages,
  chosen,
  images,
  onToggle,
  onTurn,
  onDelete,
  onReorder,
}: {
  pages: readonly OrganizedPage[];
  chosen: ReadonlySet<string>;
  images: PageImages;
  onToggle: (id: string) => void;
  onTurn: (id: string) => void;
  onDelete: (id: string) => void;
  onReorder: (pages: readonly OrganizedPage[]) => void;
}) {
  const id = useId();
  const { t } = useLanguage();
  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const placeOf = (key: UniqueIdentifier) => pages.findIndex((page) => page.id === key) + 1;
  const place = (key: UniqueIdentifier) => `${placeOf(key)} of ${pages.length}`;
  const activePlace = activeId === null ? 0 : placeOf(activeId);
  const announcements: Announcements = {
    onDragStart: ({ active }) => t(`Picked up page ${placeOf(active.id)}.`),
    onDragOver: ({ over }) => (over ? t(`Moved to place ${place(over.id)}.`) : undefined),
    onDragEnd: ({ active, over }) => t(`Dropped at place ${place((over ?? active).id)}.`),
    onDragCancel: ({ active }) =>
      t(`Move cancelled. The page is back at place ${place(active.id)}.`),
  };

  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable: t(
            'Press Space to pick up the page. Use the arrow keys to move it, Space to drop it, or Escape to cancel.',
          ),
        },
      }}
      onDragStart={({ active }) => setActiveId(active.id)}
      onDragCancel={() => setActiveId(null)}
      onDragEnd={({ active, over }) => {
        setActiveId(null);
        if (!over || over.id === active.id) return;
        onReorder(arrayMove([...pages], placeOf(active.id) - 1, placeOf(over.id) - 1));
      }}
    >
      <SortableContext items={pages.map((page) => page.id)} strategy={rectSortingStrategy}>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-6">
          {pages.map((page, index) => (
            <SortablePage
              key={page.id}
              page={page}
              place={index + 1}
              images={images}
              isChosen={chosen.has(page.id)}
              onToggle={onToggle}
              onTurn={onTurn}
              onDelete={onDelete}
            />
          ))}
        </ul>
      </SortableContext>
      <DragOverlay dropAnimation={null}>
        {activePlace > 0 && (
          <PageCard page={pages[activePlace - 1]} place={activePlace} images={images} isMoving />
        )}
      </DragOverlay>
    </DndContext>
  );
}

interface PageCardProps {
  page: OrganizedPage;
  place: number;
  images: PageImages;
  isChosen?: boolean;
  isMoving?: boolean;
  onToggle?: (id: string) => void;
  onTurn?: (id: string) => void;
  onDelete?: (id: string) => void;
  handleProps?: ComponentProps<'button'>;
}

function SortablePage(props: PageCardProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, isDragging } =
    useSortable({ id: props.page.id, transition: null });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform) }}
      className={cn(isDragging && 'opacity-40')}
    >
      <PageCard
        {...props}
        handleProps={{ ...attributes, ...listeners, ref: setActivatorNodeRef }}
      />
    </li>
  );
}

const PageCard = memo(function PageCard({
  page: { id, index, turn, isBlank },
  place,
  images,
  isChosen = false,
  isMoving = false,
  onToggle,
  onTurn,
  onDelete,
  handleProps,
}: PageCardProps) {
  const { t } = useLanguage();
  return (
    <article
      aria-label={t(`Page ${place}`)}
      className={cn(
        'rounded-md border inset-ring',
        isChosen
          ? 'border-primary bg-primary-tint inset-ring-primary'
          : 'border-line bg-surface inset-ring-transparent',
        isMoving && '-rotate-3 border-transparent shadow-drag motion-reduce:rotate-0',
      )}
    >
      <div className="grid h-13 grid-cols-[2.75rem_1fr_2.75rem] items-center px-1">
        <button
          type="button"
          role="checkbox"
          aria-checked={isChosen}
          aria-label={t(`Select page ${place}`)}
          onClick={() => onToggle?.(id)}
          className="group flex size-11 cursor-pointer items-center justify-center rounded-sm"
        >
          <span
            className={cn(
              'flex size-6 items-center justify-center rounded-sm border',
              isChosen
                ? 'border-primary bg-primary text-on-primary'
                : 'border-control bg-surface group-hover:border-ink',
            )}
          >
            {isChosen && <Check aria-hidden="true" className="size-4 stroke-2" />}
          </span>
        </button>
        <span className="heading text-center text-h4">{place}</span>
        <button
          type="button"
          aria-label={t(`Move page ${place}`)}
          {...handleProps}
          className="flex size-11 cursor-grab touch-none items-center justify-center rounded-sm text-ink-muted hover:bg-sunken hover:text-ink"
        >
          <GripVertical aria-hidden="true" className="size-5" />
        </button>
      </div>
      <div className="flex h-50 items-center justify-center overflow-hidden px-4">
        {isBlank ? (
          <span className="h-full w-32 border border-disabled-line bg-surface" />
        ) : (
          // A turned page is as high as it was wide, so make it fit both ways.
          <PageImage
            images={images}
            index={index}
            turn={turn}
            className={cn('w-full', turn % 180 === 0 ? 'h-full' : 'h-36')}
          />
        )}
      </div>
      <div className="mt-3 flex min-h-12 items-center border-t border-line pr-1 pl-3">
        <p className="min-w-0 flex-1 truncate text-small text-ink-muted">
          {isBlank ? t('Blank') : index + 1 !== place && t(`Was ${index + 1}`)}
        </p>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t(`Rotate page ${place}`)}
          onClick={() => onTurn?.(id)}
        >
          <RotateCw aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t(`Delete page ${place}`)}
          onClick={() => onDelete?.(id)}
          className="hover:text-error"
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    </article>
  );
});
