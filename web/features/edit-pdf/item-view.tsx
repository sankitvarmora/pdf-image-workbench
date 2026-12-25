'use client';

import { useEffect, useRef } from 'react';
import { itemPath, lineHeight, textFont, toSvgPath, type PageItem } from './items';

/** How an item looks on the page. It fills its parent, which is as large as the item. */
export function ItemView({ item, scale }: { item: PageItem; scale: number }) {
  switch (item.type) {
    case 'text':
      return (
        <span
          className="block whitespace-pre"
          style={{
            font: `${item.size * scale}px/${lineHeight} ${textFont}`,
            color: item.color,
          }}
        >
          {item.text}
        </span>
      );
    case 'marker':
      return (
        <span
          className="block size-full mix-blend-multiply"
          style={{ backgroundColor: item.color }}
        />
      );
    case 'picture':
      return <PictureView picture={item.picture} />;
    default: {
      const isBox = item.type === 'shape' && item.shape === 'rectangle';
      return (
        <svg
          viewBox={`0 0 ${item.width} ${item.height}`}
          preserveAspectRatio="none"
          className="block size-full overflow-visible"
        >
          <path
            d={toSvgPath(itemPath(item))}
            fill="none"
            stroke={item.color}
            strokeWidth={item.thickness}
            strokeLinecap={isBox ? 'butt' : 'round'}
            strokeLinejoin={isBox ? 'miter' : 'round'}
          />
        </svg>
      );
    }
  }
}

function PictureView({ picture }: { picture: Blob }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(picture);
    if (ref.current) ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [picture]);
  return (
    // The picture is a local blob, so there is nothing for next/image to optimise.
    // eslint-disable-next-line @next/next/no-img-element
    <img ref={ref} alt="" draggable={false} className="block size-full" />
  );
}
