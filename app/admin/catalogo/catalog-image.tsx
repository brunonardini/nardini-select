'use client';

import Image, { type ImageLoaderProps } from 'next/image';

import { imageUrl, nearestWidth } from '@/lib/catalog/logic/images';

/** Picks the stored derivative nearest to the width next/image asks for. */
function catalogLoader({ src, width }: ImageLoaderProps): string {
  return imageUrl(src, nearestWidth(width));
}

/** A product photo from the guarded image route. */
export function CatalogImage({
  blobKey,
  alt,
  width,
  height,
  sizes,
  className,
}: {
  blobKey: string;
  alt: string;
  width: number;
  height: number;
  sizes: string;
  className?: string;
}) {
  return (
    <Image
      loader={catalogLoader}
      src={blobKey}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      className={className}
    />
  );
}
