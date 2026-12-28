import { useState } from 'react';
import { Icon } from './Icon';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle = 'ClaimFlow Healthcare Claims',
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-3 rounded-md bg-gradient-to-br from-light-primary-container via-light-secondary-container to-info-container dark:from-dark-primary-container dark:via-dark-secondary-container dark:to-dark-surface-container p-8 text-center text-light-on-primary-container dark:text-dark-on-primary-container ${className}`}
        role="img"
        aria-label={alt}
      >
        <Icon name="health_and_safety" className="text-[44px]" />
        <span className="font-headline text-title-md">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
