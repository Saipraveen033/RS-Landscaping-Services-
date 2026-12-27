import React, { useState } from 'react';
import { Leaf } from 'lucide-react';
import { cn, isSafeUrl } from '../lib/utils';

interface MediaImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function MediaImage({ src, alt, className, fallbackLabel }: MediaImageProps) {
  const [failed, setFailed] = useState(false);
  const validSrc = src && isSafeUrl(src) && !failed ? src : '';

  if (!validSrc) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center bg-gradient-to-br from-[#EDF3EE] to-[#DCE7DF] text-[#143A28] p-6 text-center',
          className
        )}
        role="img"
        aria-label={alt}
      >
        <Leaf className="w-7 h-7 opacity-60 mb-2" />
        <span className="text-xs font-medium text-[#2A4235] line-clamp-2 max-w-[180px]">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={validSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn('object-cover', className)}
      loading="lazy"
      decoding="async"
    />
  );
}
