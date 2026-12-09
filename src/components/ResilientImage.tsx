import { useEffect, useState } from 'react';
import { Home } from 'lucide-react';

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  onClick?: () => void;
}

export function ResilientImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
  onClick,
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        onClick={onClick}
        className={`flex flex-col items-center justify-center bg-[#EBE5DC] text-[#6B655D] select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <Home className="w-6 h-6 mb-2 opacity-50" strokeWidth={1.25} />
        <span className="text-xs tracking-wide px-4 text-center">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      onClick={onClick}
      className={className}
      loading="lazy"
    />
  );
}
