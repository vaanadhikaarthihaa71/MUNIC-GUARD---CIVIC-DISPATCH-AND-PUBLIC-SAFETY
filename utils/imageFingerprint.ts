/**
 * Client-side image fingerprinting utility.
 * Computes:
 * - SHA-256 exact digest via Web Crypto API
 * - 64-bit dHash (9x8 luminance gradient hash, resilient to resize/recompression)
 * - 64-bit aHash (8x8 average luminance hash)
 * - Compact 48-element (4x4 RGB) spatial color signature
 */

export interface ClientImageFingerprint {
  sha256: string;
  dHash: string;
  aHash: string;
  colorSig: number[];
}

function bytesToHex(bytes: ArrayBuffer): string {
  const arr = new Uint8Array(bytes);
  let hex = '';
  for (let i = 0; i < arr.length; i++) {
    hex += arr[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function bitsToHex64(bits: number[]): string {
  let hex = '';
  for (let i = 0; i < 64; i += 4) {
    const nibble = (bits[i] << 3) | (bits[i + 1] << 2) | (bits[i + 2] << 1) | bits[i + 3];
    hex += nibble.toString(16);
  }
  return hex;
}

function dataUrlToBytes(dataUrl: string): Uint8Array | null {
  const idx = dataUrl.indexOf(';base64,');
  if (idx === -1) return null;
  const b64 = dataUrl.slice(idx + 8);
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image for fingerprinting'));
    img.src = src;
  });
}

function computeDHashFromImage(img: HTMLImageElement): string {
  const canvas = document.createElement('canvas');
  canvas.width = 9;
  canvas.height = 8;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, 9, 8);
  const data = ctx.getImageData(0, 0, 9, 8).data;

  const gray: number[] = [];
  for (let i = 0; i < 9 * 8; i++) {
    const off = i * 4;
    gray.push(0.299 * data[off] + 0.587 * data[off + 1] + 0.114 * data[off + 2]);
  }

  const bits: number[] = [];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const left = gray[y * 9 + x];
      const right = gray[y * 9 + x + 1];
      bits.push(left > right ? 1 : 0);
    }
  }
  return bitsToHex64(bits);
}

function computeAHashFromImage(img: HTMLImageElement): string {
  const canvas = document.createElement('canvas');
  canvas.width = 8;
  canvas.height = 8;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, 8, 8);
  const data = ctx.getImageData(0, 0, 8, 8).data;

  const gray: number[] = [];
  let sum = 0;
  for (let i = 0; i < 64; i++) {
    const off = i * 4;
    const lum = 0.299 * data[off] + 0.587 * data[off + 1] + 0.114 * data[off + 2];
    gray.push(lum);
    sum += lum;
  }
  const avg = sum / 64;
  const bits = gray.map((v) => (v >= avg ? 1 : 0));
  return bitsToHex64(bits);
}

function computeColorSigFromImage(img: HTMLImageElement): number[] {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 4;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return [];
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, 4, 4);
  const data = ctx.getImageData(0, 0, 4, 4).data;

  const sig: number[] = [];
  for (let i = 0; i < 16; i++) {
    const off = i * 4;
    sig.push(data[off], data[off + 1], data[off + 2]);
  }
  return sig;
}

export async function computeImageFingerprint(dataUrl: string): Promise<ClientImageFingerprint> {
  let sha256 = '';
  try {
    const bytes = dataUrlToBytes(dataUrl);
    if (bytes && typeof crypto !== 'undefined' && crypto.subtle) {
      const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
      sha256 = bytesToHex(digest);
    }
  } catch {
    // Server always recomputes authoritative SHA-256 from image bytes
  }

  let dHash = '';
  let aHash = '';
  let colorSig: number[] = [];

  try {
    const img = await loadImageElement(dataUrl);
    dHash = computeDHashFromImage(img);
    aHash = computeAHashFromImage(img);
    colorSig = computeColorSigFromImage(img);
  } catch {
    // Leave empty if canvas decode fails; server can still run SHA-256 and AI comparison
  }

  return { sha256, dHash, aHash, colorSig };
}
