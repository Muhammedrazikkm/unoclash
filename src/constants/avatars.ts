export interface AvatarPreset {
  id: string;
  label: string;
  bg: string;
  accent: string;
  glyph: string;
}

export const AVATAR_PRESETS: readonly AvatarPreset[] = [
  { id: 'av-fox', label: 'Crimson Fox', bg: '#7F1D1D', accent: '#FCA5A5', glyph: '🦊' },
  { id: 'av-owl', label: 'Midnight Owl', bg: '#1E3A8A', accent: '#93C5FD', glyph: '🦉' },
  { id: 'av-dragon', label: 'Jade Dragon', bg: '#14532D', accent: '#86EFAC', glyph: '🐉' },
  { id: 'av-bolt', label: 'Solar Bolt', bg: '#713F12', accent: '#FDE047', glyph: '⚡' },
  { id: 'av-wolf', label: 'Shadow Wolf', bg: '#1E293B', accent: '#CBD5E1', glyph: '🐺' },
  { id: 'av-phoenix', label: 'Ember Phoenix', bg: '#7C2D12', accent: '#FDBA74', glyph: '🔥' },
  { id: 'av-star', label: 'Nova Star', bg: '#4C1D95', accent: '#DDD6FE', glyph: '🌟' },
  { id: 'av-shark', label: 'Ocean Shark', bg: '#164E63', accent: '#67E8F9', glyph: '🦈' },
  { id: 'av-lion', label: 'Royal Lion', bg: '#78350F', accent: '#FCD34D', glyph: '🦁' },
  { id: 'av-panda', label: 'Zen Panda', bg: '#064E3B', accent: '#6EE7B7', glyph: '🐼' },
  { id: 'av-cat', label: 'Cyber Cat', bg: '#831843', accent: '#F9A8D4', glyph: '🐱' },
  { id: 'av-eagle', label: 'Storm Eagle', bg: '#312E81', accent: '#A5B4FC', glyph: '🦅' },
  { id: 'av-robot', label: 'Pixel Bot', bg: '#0F172A', accent: '#38BDF8', glyph: '🤖' },
  { id: 'av-alien', label: 'Orbit Visitor', bg: '#365314', accent: '#BEF264', glyph: '👾' },
  { id: 'av-crown', label: 'Ace Crown', bg: '#581C87', accent: '#FDE047', glyph: '👑' },
  { id: 'av-comet', label: 'Frost Comet', bg: '#0C4A6E', accent: '#BAE6FD', glyph: '☄️' },
  { id: 'av-tiger', label: 'Blaze Tiger', bg: '#9A3412', accent: '#FED7AA', glyph: '🐯' },
  { id: 'av-unicorn', label: 'Prism Spark', bg: '#701A75', accent: '#F0ABFC', glyph: '🦄' },
  { id: 'av-octopus', label: 'Deep Kraken', bg: '#134E4A', accent: '#5EEAD4', glyph: '🐙' },
  { id: 'av-hawk', label: 'Raven Wing', bg: '#27272A', accent: '#A1A1AA', glyph: '🪶' },
  { id: 'av-shield', label: 'Titan Shield', bg: '#3730A3', accent: '#C7D2FE', glyph: '🛡️' },
  { id: 'av-gem', label: 'Ruby Gem', bg: '#881337', accent: '#FDA4AF', glyph: '💎' },
  { id: 'av-moon', label: 'Luna Crescent', bg: '#1E1B4B', accent: '#E0E7FF', glyph: '🌙' },
  { id: 'av-clover', label: 'Lucky Clover', bg: '#166534', accent: '#BBF7D0', glyph: '🍀' },
] as const;

export function getAvatarPreset(avatarId: string): AvatarPreset {
  return AVATAR_PRESETS.find((a) => a.id === avatarId) ?? AVATAR_PRESETS[0];
}

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2MB input limit

/**
 * Validates and downscales custom avatar images locally using Canvas (no external upload).
 */
export async function processCustomAvatarFile(
  file: File
): Promise<{ dataUrl?: string; error?: string }> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return { error: 'Please upload a PNG, JPEG, WebP, or GIF image.' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { error: 'Image must be smaller than 2 MB.' };
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve({ error: 'Failed to read image file.' });
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve({ error: 'Invalid or corrupted image.' });
      img.onload = () => {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ error: 'Canvas rendering unavailable.' });
          return;
        }
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
        resolve({ dataUrl: canvas.toDataURL('image/webp', 0.85) });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
