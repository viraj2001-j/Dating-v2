import { useEffect, useState } from 'react';
import { getAuthToken } from '../lib/api';

interface AuthImageProps {
  photoId: string | null | undefined;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

/**
 * Fetches protected images via in-memory Authorization: Bearer header
 * and falls back cleanly to a refined typographic initial surface.
 */
export function AuthImage({ photoId, alt, className = '', fallbackLabel = '?' }: AuthImageProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!photoId) {
      setSrc(null);
      setFailed(false);
      return;
    }
    let active = true;
    let objectUrl: string | null = null;
    const token = getAuthToken();

    fetch(`/api/photos/${photoId}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => {
        if (!res.ok) throw new Error('Image unavailable');
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
        setFailed(false);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photoId]);

  const initial = (fallbackLabel || alt || '?').trim().charAt(0).toUpperCase() || '?';

  if (!photoId || failed || !src) {
    return (
      <div
        className={`flex items-center justify-center bg-[#E9F0ED] text-[#1E4A3E] font-display select-none ${className}`}
        aria-label={alt}
      >
        <span className="text-3xl font-medium opacity-80">{initial}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      className={`object-cover ${className}`}
      onError={() => setFailed(true)}
    />
  );
}
