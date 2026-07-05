import type { VenuePhoto } from '@/assets/photos';

interface PhotoProps {
  photo: VenuePhoto;
  className?: string | undefined;
  /** Display-width hint for the browser, e.g. "(min-width: 900px) 33vw, 100vw". */
  sizes?: string;
  /** The LCP hero image loads eagerly with high priority; everything else lazily. */
  eager?: boolean;
}

/** WebP-first venue photo with JPEG fallback and intrinsic dimensions (no CLS). */
export function Photo({ photo, className, sizes = '100vw', eager = false }: PhotoProps) {
  const webpSrcSet = photo.smallWebp
    ? `${photo.smallWebp} ${photo.smallWidth ?? 800}w, ${photo.webp} ${photo.width}w`
    : `${photo.webp} ${photo.width}w`;
  return (
    <picture>
      <source type="image/webp" srcSet={webpSrcSet} sizes={sizes} />
      <img
        className={className}
        src={photo.jpg}
        alt={photo.alt}
        width={photo.width}
        height={photo.height}
        loading={eager ? 'eager' : 'lazy'}
        decoding={eager ? 'sync' : 'async'}
        fetchPriority={eager ? 'high' : 'auto'}
      />
    </picture>
  );
}
