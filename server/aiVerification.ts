import { GoogleGenAI } from '@google/genai';
import {
  CATEGORY_VISUAL_CRITERIA,
  DepartmentInfo,
  getDepartmentForCategory
} from './departments';

// Fast, free-tier eligible vision model benchmarked at ~1.5-2.2s (no thinking overhead).
// Avoids gemini-helium's 20 req/day free-tier ceiling that caused 33s+ retry stalls.
export const PRIMARY_VISION_MODEL = 'gemini-3.5-flash-lite';

export type VerificationStatus = 'PASS' | 'MISMATCH' | 'UNCLEAR';

export class VerificationServiceError extends Error {
  statusCode: number;
  retryable: boolean;
  code?: string;

  constructor(message: string, statusCode = 502, retryable = true, code?: string) {
    super(message);
    this.name = 'VerificationServiceError';
    this.statusCode = statusCode;
    this.retryable = retryable;
    this.code = code;
  }
}

export interface ImageVerificationResult {
  verificationStatus: VerificationStatus;
  analysis: string;
  urgency: 'Low' | 'Medium' | 'High' | 'CRITICAL';
  isFalseAccusation: boolean;
  rejectionReason?: string;
  detectedCategory: string;
  detectedIssue: string;
  department: DepartmentInfo;
  environmentalImpact: {
    wastedResources: string;
    safetyRiskScore: number;
  };
  modelUsed: string;
  analysisTimeMs: number;
}

export interface PairwiseDuplicateResult {
  sameIssue: boolean;
  confidence: number;
  reason: string;
  modelUsed: string;
  analysisTimeMs: number;
}

export interface MultiIssueVerificationResult {
  isCompound: boolean;
  overallSummary: string;
  issueA: {
    category: string;
    detectedIssue: string;
    urgency: 'Low' | 'Medium' | 'High' | 'CRITICAL';
    analysis: string;
    department: DepartmentInfo;
    environmentalImpact: {
      wastedResources: string;
      safetyRiskScore: number;
    };
  };
  issueB: {
    category: string;
    detectedIssue: string;
    urgency: 'Low' | 'Medium' | 'High' | 'CRITICAL';
    analysis: string;
    department: DepartmentInfo;
    environmentalImpact: {
      wastedResources: string;
      safetyRiskScore: number;
    };
  };
  modelUsed: string;
  analysisTimeMs: number;
}

export interface SafetyScanResult {
  text: string;
  safetyStatus: 'SAFE' | 'DANGEROUS';
  safetyScore: number;
  recommendation: string;
  modelUsed: string;
  analysisTimeMs: number;
}

let cachedAiClient: GoogleGenAI | null = null;
let cachedApiKey = '';

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  // Reuse singleton client across requests for connection pooling and lower latency
  if (cachedAiClient && cachedApiKey === apiKey) {
    return cachedAiClient;
  }
  cachedApiKey = apiKey;
  cachedAiClient = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      },
      // Disable hidden 30s+ SDK retries so our bounded retry policy controls latency and quota
      retryOptions: {
        attempts: 1
      }
    }
  });
  return cachedAiClient;
}

function getHttpStatus(err: any): number | undefined {
  const raw = err?.status ?? err?.statusCode ?? err?.error?.code ?? err?.response?.status;
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : undefined;
}

function isNonRetryableAuthOrClientError(err: any): boolean {
  const status = getHttpStatus(err);
  const msg = String(err?.message || '').toUpperCase();
  return (
    status === 400 ||
    status === 401 ||
    status === 403 ||
    status === 404 ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('API_KEY_INVALID') ||
    msg.includes('INVALID_ARGUMENT') ||
    msg.includes('ACCESS_TOKEN_SCOPE_INSUFFICIENT') ||
    msg.includes('INSUFFICIENT AUTHENTICATION SCOPES') ||
    msg.includes('MODEL_NOT_FOUND')
  );
}

function isQuotaOrRateLimitError(err: any): { isQuota: boolean; isDailyQuota: boolean } {
  const status = getHttpStatus(err);
  const msg = String(err?.message || '').toLowerCase();
  const isQuota =
    status === 429 ||
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('quota');
  const isDailyQuota =
    isQuota &&
    (msg.includes('per day') || msg.includes('daily') || msg.includes('rpd'));
  return { isQuota, isDailyQuota };
}

function extractInlineImageBlocks(
  images: string[],
  maxCount = 1
): Array<{ type: 'image'; mime_type: string; data: string }> {
  const blocks: Array<{ type: 'image'; mime_type: string; data: string }> = [];
  for (const img of images.slice(0, maxCount)) {
    if (typeof img !== 'string') continue;
    const match = img.match(/^data:(image\/[^;]+);base64,(.+)$/);
    if (!match) continue;
    blocks.push({
      type: 'image',
      mime_type: match[1],
      data: match[2]
    });
  }
  return blocks;
}

function parseJsonObject(text: string): Record<string, any> | null {
  const trimmed = (text || '').trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

/**
 * Executes a single Gemini Interactions API call with strict timeout and
 * bounded retries (max 2 retries for temporary failures only).
 * Never retries invalid credentials, malformed requests, or daily free-tier quota exhaustion.
 */
async function runInteractionWithRetry(
  ai: GoogleGenAI,
  payload: any,
  timeoutMs = 9500,
  maxRetries = 2
): Promise<string> {
  const maxAttempts = 1 + Math.max(0, Math.min(2, maxRetries));
  let lastErr: any = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const callPromise = ai.interactions.create(
        {
          model: PRIMARY_VISION_MODEL,
          store: false,
          generation_config: {
            thinking_level: 'minimal'
          },
          ...payload
        },
        {
          retries: { strategy: 'none' },
          timeout_ms: timeoutMs
        }
      );

      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new VerificationServiceError(
                'Image verification took too long to respond. Please try again.',
                504,
                true,
                'TIMEOUT'
              )
            ),
          timeoutMs
        );
      });

      const interaction: any = await Promise.race([callPromise, timeoutPromise]);
      const outputText = typeof interaction?.output_text === 'string' ? interaction.output_text : '';
      if (!outputText.trim()) {
        throw new VerificationServiceError(
          'Verification service returned an empty response. Please try again.',
          502,
          true,
          'EMPTY_RESPONSE'
        );
      }
      return outputText;
    } catch (err: any) {
      lastErr = err;

      // Permanent auth / credential / request errors: fail immediately without retrying
      if (isNonRetryableAuthOrClientError(err)) {
        const status = getHttpStatus(err);
        if (status === 400) {
          throw new VerificationServiceError(
            'The uploaded image could not be processed. Please try a different JPEG or PNG photo.',
            400,
            false,
            'INVALID_IMAGE'
          );
        }
        throw new VerificationServiceError(
          'Image verification service credentials are invalid or unauthorized. Please contact the administrator.',
          503,
          false,
          'AUTH_ERROR'
        );
      }

      const { isQuota, isDailyQuota } = isQuotaOrRateLimitError(err);
      if (isDailyQuota) {
        throw new VerificationServiceError(
          'The verification service has reached its free-tier daily limit. Please try again later.',
          429,
          false,
          'DAILY_QUOTA_EXCEEDED'
        );
      }

      if (attempt < maxAttempts) {
        // Short backoff; slightly longer for transient per-minute 429 limits
        const delayMs = isQuota ? 750 * attempt : 350 * attempt;
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }

      if (isQuota) {
        throw new VerificationServiceError(
          'The verification service is temporarily busy due to free-tier rate limits. Please wait a few seconds and try again.',
          429,
          true,
          'RATE_LIMITED'
        );
      }
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  if (lastErr instanceof VerificationServiceError) {
    throw lastErr;
  }
  const msg = String(lastErr?.message || '');
  if (msg.toLowerCase().includes('timeout') || msg.toLowerCase().includes('timed out')) {
    throw new VerificationServiceError(
      'Image verification took too long to respond. Please try again.',
      504,
      true,
      'TIMEOUT'
    );
  }
  throw new VerificationServiceError(
    'Unable to verify the uploaded image right now. Please try again in a moment.',
    502,
    true,
    'UPSTREAM_ERROR'
  );
}

/**
 * Verifies the primary uploaded complaint image against the selected section and category.
 * Returns PASS, MISMATCH, or UNCLEAR. Never silently bypasses errors.
 */
export async function verifyComplaintImage(params: {
  mode: string;
  category?: string;
  images: string[];
  description?: string;
}): Promise<ImageVerificationResult> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new VerificationServiceError(
      'Image verification is temporarily unavailable because the AI service is not configured. Please try again later.',
      503,
      false,
      'NOT_CONFIGURED'
    );
  }

  // Send only the single primary image that is also hashed for duplicate checks
  const imageBlocks = extractInlineImageBlocks(params.images, 1);
  if (imageBlocks.length === 0) {
    throw new VerificationServiceError('Please upload a valid image file to verify.', 400, false, 'NO_IMAGE');
  }

  const selectedCategory = (params.category || '').trim() || 'Other Concern';
  const isAutoDetect = params.mode === 'Upload & Route';
  const criteria = CATEGORY_VISUAL_CRITERIA[selectedCategory] || CATEGORY_VISUAL_CRITERIA['Other Concern'];
  const noteText = (params.description || '').trim().slice(0, 140);

  // Compact prompt minimizes input/output tokens while preserving PASS/MISMATCH/UNCLEAR accuracy
  const prompt = isAutoDetect
    ? `Civic/safety photo check.${noteText ? ` Note:"${noteText}".` : ''} Rules: heavily blurry/dark/unreadable -> UNCLEAR (not MISMATCH); genuine public issue -> PASS; clearly unrelated -> MISMATCH. If PASS, pick detectedCategory. issue max 12 words.`
    : `Category: ${selectedCategory} (${criteria}).${noteText ? ` Note:"${noteText}".` : ''} Rules: heavily blurry/dark/motion-streaked/unreadable -> ALWAYS return UNCLEAR (not MISMATCH); genuine match (allow angle/lighting/weather variation) -> PASS; clearly visible unrelated subject -> MISMATCH. issue max 12 words, calm and non-accusatory.`;

  const schemaProperties: Record<string, any> = {
    status: { type: 'string', enum: ['PASS', 'MISMATCH', 'UNCLEAR'] },
    issue: { type: 'string' },
    urgency: { type: 'string', enum: ['Low', 'Medium', 'High', 'CRITICAL'] }
  };
  if (isAutoDetect) {
    schemaProperties.detectedCategory = {
      type: 'string',
      enum: [
        'Road/Pavement',
        'Sewage/Drainage',
        'Street Lamp',
        'Water Tank',
        'Violent Action',
        'Theft/Robbery',
        'Vandalism',
        'Suspicious Activity',
        'Other Concern'
      ]
    };
  }

  // Request low-resolution vision encoding (~266 tokens vs ~1064) — cuts prefill tokens by 75%
  const lowResImageBlock = { ...imageBlocks[0], resolution: 'low' as const };

  const start = Date.now();
  const outputText = await runInteractionWithRetry(
    ai,
    {
      input: [lowResImageBlock, { type: 'text', text: prompt }],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: schemaProperties,
          required: ['status', 'issue', 'urgency']
        }
      }
    },
    8000,
    2
  );
  const analysisTimeMs = Date.now() - start;

  const parsed = parseJsonObject(outputText);
  const rawStatus = parsed?.status || parsed?.verificationStatus;
  if (!parsed || !['PASS', 'MISMATCH', 'UNCLEAR'].includes(rawStatus)) {
    throw new VerificationServiceError(
      'Unable to complete image verification right now. Please try again.',
      502,
      true,
      'INVALID_RESPONSE'
    );
  }

  const verificationStatus = rawStatus as VerificationStatus;
  const resolvedCategory = isAutoDetect
    ? (parsed.detectedCategory || 'Other Concern')
    : selectedCategory;
  const department = getDepartmentForCategory(resolvedCategory, params.mode);
  const shortIssue = String(parsed.issue || parsed.detectedIssue || `${resolvedCategory} report`).trim();

  const isMismatch = verificationStatus === 'MISMATCH';
  const defaultRejection = isMismatch
    ? "The uploaded image doesn't appear to show the issue selected. Please check your selection or upload a relevant image to continue."
    : verificationStatus === 'UNCLEAR'
      ? 'The uploaded image is not clear enough to verify the issue. Please upload a clearer, well-lit photo to continue.'
      : undefined;
  const urgency = ['Low', 'Medium', 'High', 'CRITICAL'].includes(parsed.urgency) ? parsed.urgency : 'Medium';
  const derivedRiskScore =
    verificationStatus !== 'PASS'
      ? 0
      : urgency === 'CRITICAL'
        ? 90
        : urgency === 'High'
          ? 75
          : urgency === 'Medium'
            ? 50
            : 25;

  return {
    verificationStatus,
    analysis:
      verificationStatus === 'PASS'
        ? shortIssue || `Image matches the ${resolvedCategory} category and is ready for review.`
        : defaultRejection || '',
    urgency,
    isFalseAccusation: isMismatch,
    rejectionReason: verificationStatus === 'PASS' ? undefined : defaultRejection,
    detectedCategory: resolvedCategory,
    detectedIssue: shortIssue,
    department,
    environmentalImpact: {
      wastedResources: verificationStatus === 'PASS' ? 'Requires department inspection' : 'N/A',
      safetyRiskScore: derivedRiskScore
    },
    modelUsed: PRIMARY_VISION_MODEL,
    analysisTimeMs
  };
}

/**
 * Pairwise Gemini vision comparison used ONLY when an existing nearby complaint
 * (same category, <= 50m) has borderline perceptual hash similarity.
 */
export async function compareDuplicateImagesWithAI(params: {
  newImage: string;
  existingImage: string;
  category: string;
}): Promise<PairwiseDuplicateResult> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new VerificationServiceError(
      'Unable to complete nearby duplicate verification because the AI service is not configured.',
      503,
      false,
      'NOT_CONFIGURED'
    );
  }

  const newBlocks = extractInlineImageBlocks([params.newImage], 1);
  const existingBlocks = extractInlineImageBlocks([params.existingImage], 1);
  if (newBlocks.length === 0 || existingBlocks.length === 0) {
    return {
      sameIssue: false,
      confidence: 0,
      reason: 'Missing inline image bytes for pairwise comparison',
      modelUsed: PRIMARY_VISION_MODEL,
      analysisTimeMs: 0
    };
  }

  const start = Date.now();
  const outputText = await runInteractionWithRetry(
    ai,
    {
      system_instruction:
        'Compare two photos taken within 50 metres for the same complaint category. Decide if they show the exact same specific physical issue/incident (even if resized, recompressed, cropped, or slightly different angle). Do NOT mark two distinct hazards as the same issue. Return JSON only.',
      input: [
        { type: 'text', text: `Category: ${params.category}\nExisting report image:` },
        existingBlocks[0],
        { type: 'text', text: 'Newly uploaded image:' },
        newBlocks[0],
        {
          type: 'text',
          text: 'Same specific issue/incident? Return sameIssue, confidence (0-1), and brief reason.'
        }
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            sameIssue: { type: 'boolean' },
            confidence: { type: 'number' },
            reason: { type: 'string' }
          },
          required: ['sameIssue', 'confidence', 'reason']
        }
      }
    },
    9500,
    2
  );
  const analysisTimeMs = Date.now() - start;

  const parsed = parseJsonObject(outputText);
  if (!parsed || typeof parsed.sameIssue !== 'boolean') {
    throw new VerificationServiceError(
      'Unable to complete image comparison right now. Please try again.',
      502,
      true,
      'INVALID_RESPONSE'
    );
  }

  return {
    sameIssue: parsed.sameIssue,
    confidence:
      typeof parsed.confidence === 'number' && Number.isFinite(parsed.confidence)
        ? Math.max(0, Math.min(1, parsed.confidence))
        : 0,
    reason: String(parsed.reason || '').trim(),
    modelUsed: PRIMARY_VISION_MODEL,
    analysisTimeMs
  };
}

/**
 * Dual-issue image decomposition using the fast free-tier Interactions API.
 * Strictly fails with an honest error if Gemini is unavailable (no fabricated results).
 */
export async function analyzeMultiIssueWithAI(params: {
  images: string[];
  description?: string;
}): Promise<MultiIssueVerificationResult> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new VerificationServiceError(
      'Image analysis service is not configured. Please try again later.',
      503,
      false,
      'NOT_CONFIGURED'
    );
  }

  const imageBlocks = extractInlineImageBlocks(params.images, 1);
  if (imageBlocks.length === 0) {
    throw new VerificationServiceError('Please upload a valid image file for dual-issue analysis.', 400, false, 'NO_IMAGE');
  }

  const noteText = (params.description || '').trim().slice(0, 240);
  const start = Date.now();
  const outputText = await runInteractionWithRetry(
    ai,
    {
      system_instruction:
        'You analyze civic complaint photos containing two distinct municipal issues requiring split routing. Be accurate to what is visible. Return JSON only.',
      input: [
        ...imageBlocks,
        {
          type: 'text',
          text: `Inspect this image${noteText ? ` (note: "${noteText}")` : ''} and identify two distinct civic issues for separate departments (issueA and issueB). Set isCompound=false if only one or no civic issue is visible.`
        }
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            isCompound: { type: 'boolean' },
            overallSummary: { type: 'string' },
            issueA: {
              type: 'object',
              properties: {
                category: { type: 'string', enum: ['Road/Pavement', 'Sewage/Drainage', 'Street Lamp', 'Water Tank', 'Other Concern'] },
                detectedIssue: { type: 'string' },
                urgency: { type: 'string', enum: ['Low', 'Medium', 'High', 'CRITICAL'] },
                analysis: { type: 'string' },
                wastedResources: { type: 'string' },
                safetyRiskScore: { type: 'number' }
              },
              required: ['category', 'detectedIssue', 'urgency', 'analysis', 'safetyRiskScore']
            },
            issueB: {
              type: 'object',
              properties: {
                category: { type: 'string', enum: ['Road/Pavement', 'Sewage/Drainage', 'Street Lamp', 'Water Tank', 'Other Concern'] },
                detectedIssue: { type: 'string' },
                urgency: { type: 'string', enum: ['Low', 'Medium', 'High', 'CRITICAL'] },
                analysis: { type: 'string' },
                wastedResources: { type: 'string' },
                safetyRiskScore: { type: 'number' }
              },
              required: ['category', 'detectedIssue', 'urgency', 'analysis', 'safetyRiskScore']
            }
          },
          required: ['isCompound', 'overallSummary', 'issueA', 'issueB']
        }
      }
    },
    10000,
    1
  );
  const analysisTimeMs = Date.now() - start;

  const parsed = parseJsonObject(outputText);
  if (!parsed || !parsed.issueA || !parsed.issueB) {
    throw new VerificationServiceError('Unable to complete dual-issue analysis right now. Please try again.', 502, true);
  }

  const catA = String(parsed.issueA.category || 'Other Concern');
  const catB = String(parsed.issueB.category || 'Other Concern');

  return {
    isCompound: Boolean(parsed.isCompound),
    overallSummary: String(parsed.overallSummary || '').trim(),
    issueA: {
      category: catA,
      detectedIssue: String(parsed.issueA.detectedIssue || `${catA} issue`).trim(),
      urgency: ['Low', 'Medium', 'High', 'CRITICAL'].includes(parsed.issueA.urgency) ? parsed.issueA.urgency : 'Medium',
      analysis: String(parsed.issueA.analysis || '').trim(),
      department: getDepartmentForCategory(catA),
      environmentalImpact: {
        wastedResources: String(parsed.issueA.wastedResources || 'Requires inspection').trim(),
        safetyRiskScore:
          typeof parsed.issueA.safetyRiskScore === 'number' && Number.isFinite(parsed.issueA.safetyRiskScore)
            ? Math.max(1, Math.min(100, Math.round(parsed.issueA.safetyRiskScore)))
            : 50
      }
    },
    issueB: {
      category: catB,
      detectedIssue: String(parsed.issueB.detectedIssue || `${catB} issue`).trim(),
      urgency: ['Low', 'Medium', 'High', 'CRITICAL'].includes(parsed.issueB.urgency) ? parsed.issueB.urgency : 'Medium',
      analysis: String(parsed.issueB.analysis || '').trim(),
      department: getDepartmentForCategory(catB),
      environmentalImpact: {
        wastedResources: String(parsed.issueB.wastedResources || 'Requires inspection').trim(),
        safetyRiskScore:
          typeof parsed.issueB.safetyRiskScore === 'number' && Number.isFinite(parsed.issueB.safetyRiskScore)
            ? Math.max(1, Math.min(100, Math.round(parsed.issueB.safetyRiskScore)))
            : 50
      }
    },
    modelUsed: PRIMARY_VISION_MODEL,
    analysisTimeMs
  };
}

/**
 * 360-degree safety scan using the fast free-tier Interactions API.
 * Never fabricates a "SAFE" verdict if Gemini fails.
 */
export async function analyzeSafetyScanWithAI(frames: string[]): Promise<SafetyScanResult> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new VerificationServiceError(
      'Safety scan service is not configured. Please try again later.',
      503,
      false,
      'NOT_CONFIGURED'
    );
  }

  const targetFrames =
    frames.length > 3
      ? [frames[0], frames[Math.floor(frames.length / 2)], frames[frames.length - 1]]
      : frames;
  const imageBlocks = extractInlineImageBlocks(targetFrames, 3);
  if (imageBlocks.length === 0) {
    throw new VerificationServiceError('No valid scan frames were provided.', 400, false, 'NO_IMAGE');
  }

  const start = Date.now();
  const outputText = await runInteractionWithRetry(
    ai,
    {
      system_instruction:
        'You assess environment safety from mobile camera sweep frames. Be honest and concise. Return JSON only.',
      input: [
        ...imageBlocks,
        {
          type: 'text',
          text: 'Inspect these frames for visible threats, aggressive behavior, obstructions, or hazards. Return safetyStatus (SAFE or DANGEROUS), safetyScore (0-100), recommendation, and a concise 1-sentence summary.'
        }
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            safetyStatus: { type: 'string', enum: ['SAFE', 'DANGEROUS'] },
            safetyScore: { type: 'number' },
            recommendation: { type: 'string' },
            summary: { type: 'string' }
          },
          required: ['safetyStatus', 'safetyScore', 'recommendation', 'summary']
        }
      }
    },
    9500,
    1
  );
  const analysisTimeMs = Date.now() - start;

  const parsed = parseJsonObject(outputText);
  if (!parsed || !['SAFE', 'DANGEROUS'].includes(parsed.safetyStatus)) {
    throw new VerificationServiceError('Unable to complete safety scan right now. Please try again.', 502, true);
  }

  const safetyStatus = parsed.safetyStatus as 'SAFE' | 'DANGEROUS';
  const safetyScore =
    typeof parsed.safetyScore === 'number' && Number.isFinite(parsed.safetyScore)
      ? Math.max(0, Math.min(100, Math.round(parsed.safetyScore)))
      : safetyStatus === 'DANGEROUS'
        ? 30
        : 85;
  const summary = String(parsed.summary || '').trim();
  const recommendation = String(
    parsed.recommendation || (safetyStatus === 'DANGEROUS' ? 'MOVE ON IMMEDIATELY' : 'SAFE TO STAY')
  ).trim();

  return {
    text: `STATUS: ${safetyStatus}. RECOMMENDATION: ${recommendation}. ${summary}`.trim(),
    safetyStatus,
    safetyScore,
    recommendation,
    modelUsed: PRIMARY_VISION_MODEL,
    analysisTimeMs
  };
}
