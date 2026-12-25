import crypto from 'crypto';

export const DUPLICATE_RADIUS_METERS = 50;

// Grid cell size ~0.001 deg (~111m latitude). Querying the 3x3 neighborhood covers
// >= 111m in every direction from any point, guaranteeing full 50m radius recall.
const GEO_CELL_STEP = 0.001;

export interface ImageFingerprint {
  sha256: string;
  dHash?: string;
  aHash?: string;
  colorSig?: number[];
}

export function isValidCoordinate(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Great-circle Haversine distance in metres between two WGS-84 coordinates.
 */
export function getDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dPhi = toRad(lat2 - lat1);
  const dLambda = toRad(lon2 - lon1);

  const a =
    Math.sin(dPhi / 2) * Math.sin(dPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) * Math.sin(dLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function getLngStepForLat(lat: number): number {
  const cosLat = Math.max(0.15, Math.abs(Math.cos((lat * Math.PI) / 180)));
  return GEO_CELL_STEP / cosLat;
}

/**
 * Computes a quantized spatial grid cell string for indexed nearby complaint queries.
 */
export function getGeoCell(lat: number, lng: number): string {
  const latIdx = Math.floor(lat / GEO_CELL_STEP);
  // Use cell center latitude so longitude step is consistent inside the cell band
  const cellCenterLat = (latIdx + 0.5) * GEO_CELL_STEP;
  const lngStep = getLngStepForLat(cellCenterLat);
  const lngIdx = Math.floor(lng / lngStep);
  return `${latIdx}:${lngIdx}`;
}

/**
 * Returns up to 9 neighboring spatial grid cells (3x3) that fully enclose a 50m circle
 * around (lat, lng). Fits within Firestore's `in` query limit (max 30 values).
 */
export function getNeighborGeoCells(lat: number, lng: number): string[] {
  const latIdx = Math.floor(lat / GEO_CELL_STEP);
  const cells = new Set<string>();

  for (let dLat = -1; dLat <= 1; dLat++) {
    const nLatIdx = latIdx + dLat;
    const bandLat = (nLatIdx + 0.5) * GEO_CELL_STEP;
    const lngStep = getLngStepForLat(bandLat);
    const centerLngIdx = Math.floor(lng / lngStep);
    for (let dLng = -1; dLng <= 1; dLng++) {
      cells.add(`${nLatIdx}:${centerLngIdx + dLng}`);
    }
  }

  return Array.from(cells);
}

/**
 * Computes authoritative SHA-256 hex digest directly from an image data URL or raw bytes.
 */
export function computeImageSha256(imageDataUrl: string): string | null {
  if (!imageDataUrl || typeof imageDataUrl !== 'string') return null;
  const trimmed = imageDataUrl.trim();
  if (!trimmed) return null;

  const base64Idx = trimmed.indexOf(';base64,');
  if (base64Idx !== -1 && trimmed.startsWith('data:image/')) {
    const b64 = trimmed.slice(base64Idx + 8);
    if (!b64) return null;
    try {
      const buf = Buffer.from(b64, 'base64');
      if (buf.length === 0) return null;
      return crypto.createHash('sha256').update(buf).digest('hex');
    } catch {
      return null;
    }
  }

  // For HTTP/HTTPS image URLs (unlikely from uploads), hash the normalized URL string
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return crypto.createHash('sha256').update(trimmed).digest('hex');
  }

  return null;
}

export function isValidHex64Hash(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{16}$/i.test(value.trim());
}

export function sanitizeColorSig(value: unknown): number[] | undefined {
  if (!Array.isArray(value) || value.length < 12 || value.length > 64) return undefined;
  const nums: number[] = [];
  for (const item of value) {
    if (typeof item !== 'number' || !Number.isFinite(item)) return undefined;
    nums.push(Math.max(0, Math.min(255, Math.round(item))));
  }
  return nums;
}

const POPCOUNT_NIBBLE = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];

/**
 * Hamming distance between two 16-char (64-bit) hexadecimal perceptual hashes.
 */
export function hammingDistanceHex64(hashA: string, hashB: string): number {
  const a = hashA.toLowerCase();
  const b = hashB.toLowerCase();
  if (a.length !== 16 || b.length !== 16) return 64;
  let dist = 0;
  for (let i = 0; i < 16; i++) {
    const valA = parseInt(a[i], 16);
    const valB = parseInt(b[i], 16);
    if (Number.isNaN(valA) || Number.isNaN(valB)) return 64;
    dist += POPCOUNT_NIBBLE[valA ^ valB];
  }
  return dist;
}

/**
 * Cosine similarity between two compact RGB color signature vectors (0..1).
 */
export function cosineSimilarity(vecA?: number[], vecB?: number[]): number | null {
  if (!vecA || !vecB || vecA.length !== vecB.length || vecA.length === 0) return null;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    magA += vecA[i] * vecA[i];
    magB += vecB[i] * vecB[i];
  }
  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

export type DuplicateEvalOutcome = 'EXACT_MATCH' | 'PERCEPTUAL_MATCH' | 'NEEDS_AI_CHECK' | 'NOT_MATCH';

export interface DuplicateEvalResult {
  outcome: DuplicateEvalOutcome;
  similarityScore: number; // 0..100
  dHashDistance?: number;
  aHashDistance?: number;
  colorSimilarity?: number;
}

/**
 * Multi-signal image similarity evaluator combining exact SHA-256, 64-bit dHash,
 * 64-bit aHash, and spatial color signature.
 */
export function evaluateImageSimilarity(
  candidate: ImageFingerprint,
  existing: ImageFingerprint
): DuplicateEvalResult {
  if (candidate.sha256 && existing.sha256 && candidate.sha256 === existing.sha256) {
    return {
      outcome: 'EXACT_MATCH',
      similarityScore: 100,
      dHashDistance: 0,
      aHashDistance: 0,
      colorSimilarity: 1
    };
  }

  const hasDHash = isValidHex64Hash(candidate.dHash) && isValidHex64Hash(existing.dHash);
  const hasAHash = isValidHex64Hash(candidate.aHash) && isValidHex64Hash(existing.aHash);
  const colorSim = cosineSimilarity(candidate.colorSig, existing.colorSig);

  if (!hasDHash && !hasAHash) {
    return {
      outcome: 'NEEDS_AI_CHECK',
      similarityScore: 0,
      colorSimilarity: colorSim ?? undefined
    };
  }

  const dDist = hasDHash ? hammingDistanceHex64(candidate.dHash!, existing.dHash!) : 64;
  const aDist = hasAHash ? hammingDistanceHex64(candidate.aHash!, existing.aHash!) : 64;
  const bestBitSim = Math.round(((64 - Math.min(dDist, aDist)) / 64) * 100);
  const combinedScore = Math.round(
    (hasDHash && hasAHash ? ((64 - dDist) * 0.55 + (64 - aDist) * 0.45) / 64 : bestBitSim / 100) *
      100
  );

  // Strong perceptual match: resized, recompressed, minor lighting/watermark tweaks.
  // Color signature guards against flat/uniform images with unrelated colors colliding.
  const colorOk = colorSim === null || colorSim >= 0.90;
  if (dDist <= 8 && colorOk) {
    return {
      outcome: 'PERCEPTUAL_MATCH',
      similarityScore: Math.max(88, combinedScore),
      dHashDistance: dDist,
      aHashDistance: aDist,
      colorSimilarity: colorSim ?? undefined
    };
  }

  if (dDist <= 12 && aDist <= 10 && colorOk) {
    return {
      outcome: 'PERCEPTUAL_MATCH',
      similarityScore: Math.max(82, combinedScore),
      dHashDistance: dDist,
      aHashDistance: aDist,
      colorSimilarity: colorSim ?? undefined
    };
  }

  // Borderline similarity (e.g. slight crop, different angle of the exact same hazard):
  // let Gemini Vision verify pairwise only when a real nearby same-category candidate exists.
  if ((dDist <= 22 && (colorSim === null || colorSim >= 0.80)) || (aDist <= 14 && (colorSim === null || colorSim >= 0.88))) {
    return {
      outcome: 'NEEDS_AI_CHECK',
      similarityScore: combinedScore,
      dHashDistance: dDist,
      aHashDistance: aDist,
      colorSimilarity: colorSim ?? undefined
    };
  }

  return {
    outcome: 'NOT_MATCH',
    similarityScore: combinedScore,
    dHashDistance: dDist,
    aHashDistance: aDist,
    colorSimilarity: colorSim ?? undefined
  };
}
