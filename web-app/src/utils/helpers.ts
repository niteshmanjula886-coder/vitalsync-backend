import type { User } from '../types/auth';
import { extractApiError, resolveMediaUrl } from '../services/api';

export { extractApiError };

export function getDisplayName(user?: User | null): string {
  if (!user) return 'Member';
  const full = user.full_name?.trim();
  if (full) return full;
  const name = user.name?.trim();
  if (name) return name;
  return user.email.split('@')[0] || 'Member';
}

export function getUserInitials(user?: User | null): string {
  const display = getDisplayName(user);
  const parts = display.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return display.slice(0, 2).toUpperCase() || 'VS';
}

export function resolveBackendAssetUrl(url?: string | null): string | null {
  return resolveMediaUrl(url);
}
