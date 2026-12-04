import { useEffect, useState } from 'react';
import type { User } from '../types/auth';
import { getDisplayName, getUserInitials, resolveBackendAssetUrl } from '../utils/helpers';

export function UserAvatar({
  user,
  sizeClass = 'w-9 h-9 text-xs rounded-full',
}: {
  user?: User | null;
  sizeClass?: string;
}) {
  const src = resolveBackendAssetUrl(
    user?.avatar_url || user?.profile_image_url || user?.image_url || user?.profile_image
  );
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const displayName = getDisplayName(user);
  const initials = getUserInitials(user);

  if (src && !imgError) {
    return (
      <img
        src={src}
        alt={displayName}
        loading="lazy"
        decoding="async"
        onError={() => setImgError(true)}
        className={`${sizeClass} object-cover border border-[var(--vs-border)] shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} bg-[var(--vs-primary)] text-white flex items-center justify-center font-bold shrink-0`}
      aria-label={displayName}
    >
      {initials}
    </div>
  );
}
