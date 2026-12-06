import { useEffect, useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';
import { BRAND } from '../../config/brand';

export default function ImageWithFallback({
  src,
  alt,
  className = '',
  width,
  height,
  priority = false,
  fallbackSrc = BRAND.fallbackMenuImage,
}) {
  const [imgSrc, setImgSrc] = useState(src || fallbackSrc);
  const [failedCompletely, setFailedCompletely] = useState(false);

  useEffect(() => {
    setImgSrc(src || fallbackSrc);
    setFailedCompletely(false);
  }, [src, fallbackSrc]);

  if (failedCompletely || !imgSrc) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-[#F3EDE2] text-[#6B5B53] ${className}`}
      >
        <UtensilsCrossed className="h-7 w-7" aria-hidden="true" />
        <span className="mt-2 px-3 text-center text-xs font-medium">Foto sedang tidak tersedia</span>
      </div>
    );
  }

  return (
    <img
      src={imgSrc}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      fetchPriority={priority ? 'high' : undefined}
      onError={() => {
        if (imgSrc !== fallbackSrc && fallbackSrc) {
          setImgSrc(fallbackSrc);
        } else {
          setFailedCompletely(true);
        }
      }}
      className={className}
    />
  );
}
