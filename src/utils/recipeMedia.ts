import type { Recipe } from '../types/models';

const CURATED_IMAGES_BY_SLUG: Record<string, string> = {
  'pho-bo-ha-noi':
    'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=1200&q=85',
  'goi-ngo-sen-chay':
    'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=1200&q=85',
  'bun-cha-ha-noi':
    'https://images.unsplash.com/photo-1555126634-323283e090fa?auto=format&fit=crop&w=1200&q=85',
};

const FALLBACK_GALLERY = [
  'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1498837167922-ddd27525d352?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1476224203421-9ac39bcb3327?auto=format&fit=crop&w=1200&q=85',
];

function isPlaceholderUrl(url: string | null | undefined): boolean {
  if (!url) return true;
  return (
    url.includes('res.cloudinary.com/demo/') ||
    url.includes('example.com') ||
    url.trim().length === 0
  );
}

/**
 * Resolves a reliable editorial food photo for a recipe:
 * uses the recipe's real uploaded URL if provided, otherwise falls back to curated photography.
 */
export function getRecipeThumbnail(recipe: Pick<Recipe, 'slug' | 'thumbnailUrl'>): string {
  if (recipe.thumbnailUrl && !isPlaceholderUrl(recipe.thumbnailUrl)) {
    return recipe.thumbnailUrl;
  }
  if (CURATED_IMAGES_BY_SLUG[recipe.slug]) {
    return CURATED_IMAGES_BY_SLUG[recipe.slug];
  }
  let hash = 0;
  for (let i = 0; i < recipe.slug.length; i++) {
    hash = (hash * 31 + recipe.slug.charCodeAt(i)) % FALLBACK_GALLERY.length;
  }
  return FALLBACK_GALLERY[Math.abs(hash)];
}

export function getUserInitials(displayName: string): string {
  return displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

const REGION_LABELS_VI: Record<string, string> = {
  'Northern Vietnam': 'Miền Bắc Việt Nam',
  'Central Vietnam': 'Miền Trung Việt Nam',
  'Southern Vietnam': 'Miền Nam Việt Nam',
  Asian: 'Châu Á',
  Western: 'Âu – Mỹ',
};

export function formatRegionLabel(region: string | null | undefined, lang: 'vi' | 'en'): string {
  if (!region) return '';
  if (lang === 'vi') {
    return REGION_LABELS_VI[region] ?? region;
  }
  return region;
}

export function slugifyLabel(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Converts YouTube or Vimeo URLs into a safe iframe embed URL.
 * Returns null if the URL is not a recognized embeddable video link.
 */
export function getEmbedVideoUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return `https://www.youtube-nocookie.com/embed/${id}`;
      }
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const watchId = parsed.searchParams.get('v');
      if (watchId && /^[a-zA-Z0-9_-]{6,20}$/.test(watchId)) {
        return `https://www.youtube-nocookie.com/embed/${watchId}`;
      }
      const parts = parsed.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts') && parts[1] && /^[a-zA-Z0-9_-]{6,20}$/.test(parts[1])) {
        return `https://www.youtube-nocookie.com/embed/${parts[1]}`;
      }
    }

    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const parts = parsed.pathname.split('/').filter(Boolean);
      const id = parts[parts.length - 1];
      if (id && /^\d+$/.test(id)) {
        return `https://player.vimeo.com/video/${id}`;
      }
    }
  } catch {
    return null;
  }
  return null;
}
