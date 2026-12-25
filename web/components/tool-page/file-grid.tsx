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
import { FileText, Image as ImageIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { FileThumbnail, FileThumbnailSlot } from '@/components/file-thumbnail';
import { countPages, formatBytes } from '@/lib/format';
import { useLanguage } from '@/lib/i18n/use-language';

export interface ToolFile {
  id: string;
  file: File;
  status: 'loading' | 'ready' | 'error';
  /** Why the file can't be used, when it isn't damaged. */
  error?: string;
  pages?: number;
  preview?: Blob;
}

const gridClasses = 'grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-3 xl:grid-cols-4';

/** The file thumbnails. With `onReorder` they can be moved by mouse, touch and keyboard. */
export function FileGrid({
  files,
  onRemove,
  onReorder,
  children,
}: {
  files: readonly ToolFile[];
  onRemove: (id: string) => void;
  onReorder?: (files: ToolFile[]) => void;
  /** An extra cell after the files, such as "Add more". */
  children?: ReactNode;
}) {
  if (!onReorder) {
    return (
      <ul className={gridClasses}>
        {files.map((item) => (
          <li key={item.id}>
            <Thumbnail item={item} onRemove={() => onRemove(item.id)} />
          </li>
        ))}
        {children && <li>{children}</li>}
      </ul>
    );
  }
  return (
    <SortableGrid files={files} onRemove={onRemove} onReorder={onReorder}>
      {children}
    </SortableGrid>
  );
}

function SortableGrid({
  files,
  onRemove,
  onReorder,
  children,
}: {
  files: readonly ToolFile[];
  onRemove: (id: string) => void;
  onReorder: (files: ToolFile[]) => void;
  children?: ReactNode;
}) {
  const id = useId();
  const { t } = useLanguage();
  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  // The first "over" event is the file on its own place. It would cut off "Picked up".
  const hasMoved = useRef(false);
  const activeIndex = files.findIndex((item) => item.id === activeId);
  const active = files[activeIndex];

  const nameOf = (key: UniqueIdentifier) => files.find((item) => item.id === key)?.file.name;
  const placeOf = (key: UniqueIdentifier) =>
    `${files.findIndex((item) => item.id === key) + 1} of ${files.length}`;
  const announcements: Announcements = {
    onDragStart: ({ active }) => {
      hasMoved.current = false;
      return t(`Picked up ${nameOf(active.id)}, place ${placeOf(active.id)}.`);
    },
    onDragOver: ({ active, over }) => {
      if (!over || (over.id === active.id && !hasMoved.current)) return undefined;
      hasMoved.current = true;
      return t(`${nameOf(active.id)} moved to place ${placeOf(over.id)}.`);
    },
    onDragEnd: ({ active, over }) =>
      t(`${nameOf(active.id)} dropped at place ${placeOf((over ?? active).id)}.`),
    onDragCancel: ({ active }) =>
      t(`Move cancelled. ${nameOf(active.id)} is back at place ${placeOf(active.id)}.`),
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
            'Press Space to pick up the file. Use the arrow keys to move it, Space to drop it, or Escape to cancel.',
          ),
        },
      }}
      onDragStart={({ active }) => setActiveId(active.id)}
      onDragCancel={() => setActiveId(null)}
      onDragEnd={({ active, over }) => {
        setActiveId(null);
        if (!over || over.id === active.id) return;
        const from = files.findIndex((item) => item.id === active.id);
        const to = files.findIndex((item) => item.id === over.id);
        onReorder(arrayMove([...files], from, to));
      }}
    >
      <SortableContext items={files.map((item) => item.id)} strategy={rectSortingStrategy}>
        <ul className={gridClasses}>
          {files.map((item, index) => (
            <SortableItem
              key={item.id}
              item={item}
              position={index + 1}
              onRemove={() => onRemove(item.id)}
            />
          ))}
          {children && <li>{children}</li>}
        </ul>
      </SortableContext>
      <DragOverlay dropAnimation={null}>
        {active && <Thumbnail item={active} position={activeIndex + 1} dragging onRemove={noop} />}
      </DragOverlay>
    </DndContext>
  );
}

const noop = () => {};

function SortableItem({
  item,
  position,
  onRemove,
}: {
  item: ToolFile;
  position: number;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, isDragging } =
    useSortable({ id: item.id, transition: null });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform) }}
      className="relative"
    >
      <Thumbnail
        item={item}
        position={position}
        onRemove={onRemove}
        handleProps={{ ...attributes, ...listeners, ref: setActivatorNodeRef }}
      />
      {/* On top, not in place of the thumbnail: the handle must keep keyboard focus. */}
      {isDragging && (
        <div className="absolute inset-0">
          <FileThumbnailSlot />
        </div>
      )}
    </li>
  );
}

function Thumbnail({
  item,
  position,
  dragging = false,
  onRemove,
  handleProps = dragging ? {} : undefined,
}: {
  item: ToolFile;
  position?: number;
  dragging?: boolean;
  onRemove: () => void;
  handleProps?: ComponentProps<'button'>;
}) {
  const { file, status, pages } = item;
  const { t } = useLanguage();
  const size = formatBytes(file.size);
  const isImage = file.type.startsWith('image/');
  const PlainIcon = isImage ? ImageIcon : FileText;
  return (
    <FileThumbnail
      name={file.name}
      details={pages === undefined ? size : `${t(countPages(pages))}, ${size}`}
      state={dragging ? 'dragging' : status === 'ready' ? 'default' : status}
      errorLabel={item.error}
      kind={isImage ? 'image' : 'pdf'}
      position={position}
      onRemove={onRemove}
      handleProps={handleProps}
    >
      {item.preview ? (
        <PreviewImage blob={item.preview} />
      ) : (
        <PlainIcon aria-hidden="true" className="size-13 stroke-[1.25] text-ink-muted" />
      )}
    </FileThumbnail>
  );
}

function PreviewImage({ blob }: { blob: Blob }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    if (ref.current) ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return (
    // The picture is a local blob, so there is nothing for next/image to optimise.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      alt=""
      draggable={false}
      className="max-h-full max-w-full border border-disabled-line object-contain"
    />
  );
}
