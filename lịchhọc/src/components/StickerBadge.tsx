import { isSafeImageSrc } from '../engine/mediaUtils';

interface StickerBadgeProps {
  emoji?: string;
  customSticker?: string;
  sizeClass?: string;
  imgSizeClass?: string;
  className?: string;
}

/**
 * Renders either an uploaded custom sticker image (IndexedDB Blob URL or compressed dataURL)
 * or falls back cleanly to the selected emoji sticker.
 */
export function StickerBadge({
  emoji,
  customSticker,
  sizeClass = 'text-xl sm:text-[22px]',
  imgSizeClass = 'w-7 h-7 sm:w-8 sm:h-8',
  className = '',
}: StickerBadgeProps) {
  if (isSafeImageSrc(customSticker)) {
    return (
      <img
        src={customSticker}
        alt=""
        aria-hidden="true"
        draggable={false}
        className={`${imgSizeClass} object-contain shrink-0 select-none pointer-events-none drop-shadow-[0_1px_1px_rgba(15,23,42,0.12)] ${className}`}
      />
    );
  }
  if (emoji) {
    return (
      <span
        className={`${sizeClass} leading-none shrink-0 select-none ${className}`}
        aria-hidden="true"
      >
        {emoji}
      </span>
    );
  }
  return null;
}
