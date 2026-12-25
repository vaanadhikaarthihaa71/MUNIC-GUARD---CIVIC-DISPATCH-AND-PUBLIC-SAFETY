import express, { Request, Response } from 'express';
import { requireAuth, requireAdmin } from './auth';
import {
  complaintsStore,
  ComplaintValidationError,
  isValidApprovalStatus,
  ComplaintSource,
  UnifiedComplaintRecord,
  EmailDeliveryInfo
} from './complaintsStore';
import { telephonyDb } from './telephony/db';
import {
  DUPLICATE_RADIUS_METERS,
  ImageFingerprint,
  computeImageSha256,
  evaluateImageSimilarity,
  isValidCoordinate,
  isValidHex64Hash,
  sanitizeColorSig
} from './geoAndHash';
import {
  compareDuplicateImagesWithAI,
  VerificationServiceError
} from './aiVerification';
import { getDepartmentForCategory } from './departments';
import {
  detectConfiguredEmailProvider,
  sendOfficerNotification,
  verifyEvidenceToken
} from './emailNotifier';

export const complaintsRouter = express.Router();

// Tracks in-memory telephony complaint IDs confirmed in store to avoid redundant reads per poll
const syncedTelephonyIds = new Set<string>();

function getPublicBaseUrl(req: Request): string {
  if (process.env.WEBHOOK_BASE_URL?.trim()) {
    return process.env.WEBHOOK_BASE_URL.trim().replace(/\/$/, '');
  }
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000').split(',')[0].trim();
  return `${proto}://${host}`;
}

function isSafeImageSrc(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  ) {
    return trimmed;
  }
  return null;
}

function sanitizeString(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function resolveSource(body: any): ComplaintSource {
  if (body?.bookingSource === 'IVR_BUTTON_PHONE') return 'ivr_softphone';
  if (body?.mode === 'Public Safety') return 'public_safety';
  return 'dispatch';
}

function handleStoreError(res: Response, err: unknown, fallbackMessage: string): void {
  if (err instanceof ComplaintValidationError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  if (err instanceof VerificationServiceError) {
    res.status(err.statusCode).json({ error: err.message, retryable: err.retryable });
    return;
  }
  console.error('[ComplaintsRoutes] Store operation failed:', err instanceof Error ? err.message : String(err));
  res.status(500).json({ error: fallbackMessage });
}

async function syncTelephonyComplaints(): Promise<void> {
  const telephonyRecords = telephonyDb.getComplaints(500);
  for (const tc of telephonyRecords) {
    const id = tc.docketId || tc.id;
    if (!id || syncedTelephonyIds.has(id)) continue;

    const existing = await complaintsStore.getById(id);
    if (!existing) {
      await complaintsStore.upsertFromTelephony(tc);
    }
    syncedTelephonyIds.add(id);
  }
}

function toCitizenRecord(item: UnifiedComplaintRecord, viewerSub?: string) {
  const isOwner = viewerSub ? item.ownerSub === viewerSub : true;
  const isFollowing = viewerSub
    ? !isOwner && Array.isArray(item.followerSubs) && item.followerSubs.includes(viewerSub)
    : false;
  return {
    id: item.id,
    registeredAt: item.registeredAt,
    department: item.department,
    category: item.category,
    location: item.location,
    latitude: item.latitude,
    longitude: item.longitude,
    image: item.image,
    approvalStatus: item.approvalStatus,
    source: item.source,
    emailDeliveryStatus: item.emailDeliveryStatus,
    officerEmail: item.officerEmail,
    followerCount: item.followerCount || 0,
    isFollowing
  };
}

function toAdminRecord(item: UnifiedComplaintRecord) {
  return {
    id: item.id,
    source: item.source,
    registeredAt: item.registeredAt,
    citizenName: item.citizenName,
    citizenPhone: item.citizenPhone,
    department: item.department,
    category: item.category,
    location: item.location,
    latitude: item.latitude,
    longitude: item.longitude,
    image: item.image,
    approvalStatus: item.approvalStatus,
    approvalUpdatedAt: item.approvalUpdatedAt,
    emailDeliveryStatus: item.emailDeliveryStatus,
    emailDeliveryAttempts: item.emailDeliveryAttempts || 0,
    emailDeliveryError: item.emailDeliveryError,
    emailProvider: item.emailProvider,
    officerEmail: item.officerEmail,
    followerCount: item.followerCount || 0
  };
}

interface DuplicateDetectionResponse {
  isDuplicate: boolean;
  existingComplaint?: {
    id: string;
    category: string;
    department: string;
    image: string | null;
    distanceMeters: number;
    registeredAt: number;
    matchType: 'exact_sha256' | 'perceptual_hash' | 'visual_ai';
    similarityScore: number;
    followerCount: number;
  };
  checkedCount: number;
  checkTimeMs: number;
  storageBackend: 'firestore' | 'memory';
}

/**
 * Shared server-side duplicate detector:
 * 1. Spatial index lookup inside 3x3 geoCell neighborhood + exact Haversine <= 50m filter.
 * 2. Exact SHA-256 comparison.
 * 3. Perceptual dHash + aHash + color signature comparison.
 * 4. Borderline pairwise Gemini Vision comparison when an existing nearby image is ambiguous.
 */
async function detectNearbyDuplicate(params: {
  category: string;
  latitude: number;
  longitude: number;
  image: string;
  imageSha256: string;
  dHash?: string;
  aHash?: string;
  colorSig?: number[];
  excludeComplaintId?: string;
}): Promise<DuplicateDetectionResponse> {
  const start = Date.now();
  const nearby = await complaintsStore.findNearbyByCategory(
    params.category,
    params.latitude,
    params.longitude,
    DUPLICATE_RADIUS_METERS
  );

  const candidateFp: ImageFingerprint = {
    sha256: params.imageSha256,
    dHash: isValidHex64Hash(params.dHash) ? params.dHash.toLowerCase() : undefined,
    aHash: isValidHex64Hash(params.aHash) ? params.aHash.toLowerCase() : undefined,
    colorSig: sanitizeColorSig(params.colorSig)
  };

  let bestAiCandidate: {
    record: UnifiedComplaintRecord;
    distanceMeters: number;
    similarityScore: number;
  } | null = null;

  for (const item of nearby) {
    const rec = item.record;
    if (params.excludeComplaintId && rec.id === params.excludeComplaintId) continue;
    if (!rec.image && !rec.imageSha256 && !rec.imageDHash) continue;

    const existingFp: ImageFingerprint = {
      sha256: rec.imageSha256 || (rec.image ? computeImageSha256(rec.image) || '' : ''),
      dHash: rec.imageDHash,
      aHash: rec.imageAHash,
      colorSig: rec.imageColorSig
    };

    const evalRes = evaluateImageSimilarity(candidateFp, existingFp);

    if (evalRes.outcome === 'EXACT_MATCH') {
      return {
        isDuplicate: true,
        existingComplaint: {
          id: rec.id,
          category: rec.category,
          department: rec.department,
          image: rec.image,
          distanceMeters: Math.round(item.distanceMeters * 10) / 10,
          registeredAt: rec.registeredAt,
          matchType: 'exact_sha256',
          similarityScore: 100,
          followerCount: rec.followerCount || 0
        },
        checkedCount: nearby.length,
        checkTimeMs: Date.now() - start,
        storageBackend: complaintsStore.getActiveBackend()
      };
    }

    if (evalRes.outcome === 'PERCEPTUAL_MATCH') {
      return {
        isDuplicate: true,
        existingComplaint: {
          id: rec.id,
          category: rec.category,
          department: rec.department,
          image: rec.image,
          distanceMeters: Math.round(item.distanceMeters * 10) / 10,
          registeredAt: rec.registeredAt,
          matchType: 'perceptual_hash',
          similarityScore: evalRes.similarityScore,
          followerCount: rec.followerCount || 0
        },
        checkedCount: nearby.length,
        checkTimeMs: Date.now() - start,
        storageBackend: complaintsStore.getActiveBackend()
      };
    }

    if (evalRes.outcome === 'NEEDS_AI_CHECK' && rec.image?.startsWith('data:image/')) {
      if (!bestAiCandidate || evalRes.similarityScore > bestAiCandidate.similarityScore) {
        bestAiCandidate = {
          record: rec,
          distanceMeters: item.distanceMeters,
          similarityScore: evalRes.similarityScore
        };
      }
    }
  }

  // Only invoke Gemini Vision pairwise comparison when a genuinely ambiguous nearby candidate exists
  if (bestAiCandidate && bestAiCandidate.record.image && params.image.startsWith('data:image/')) {
    const aiCompare = await compareDuplicateImagesWithAI({
      newImage: params.image,
      existingImage: bestAiCandidate.record.image,
      category: params.category
    });
    if (aiCompare.sameIssue && aiCompare.confidence >= 0.75) {
      return {
        isDuplicate: true,
        existingComplaint: {
          id: bestAiCandidate.record.id,
          category: bestAiCandidate.record.category,
          department: bestAiCandidate.record.department,
          image: bestAiCandidate.record.image,
          distanceMeters: Math.round(bestAiCandidate.distanceMeters * 10) / 10,
          registeredAt: bestAiCandidate.record.registeredAt,
          matchType: 'visual_ai',
          similarityScore: Math.round(aiCompare.confidence * 100),
          followerCount: bestAiCandidate.record.followerCount || 0
        },
        checkedCount: nearby.length,
        checkTimeMs: Date.now() - start,
        storageBackend: complaintsStore.getActiveBackend()
      };
    }
  }

  return {
    isDuplicate: false,
    checkedCount: nearby.length,
    checkTimeMs: Date.now() - start,
    storageBackend: complaintsStore.getActiveBackend()
  };
}

function buildEmailDeliveryDto(info: EmailDeliveryInfo) {
  return {
    status: info.status,
    recipient: info.recipient,
    provider: info.provider || 'none',
    attempts: info.attempts,
    messageId: info.messageId,
    error: info.error,
    sentAt: info.sentAt,
    updatedAt: info.updatedAt
  };
}

// POST /api/complaints/check-duplicate — Shared backend duplicate detection (50m radius + SHA-256 + perceptual hash + AI fallback)
complaintsRouter.post('/complaints/check-duplicate', requireAuth, async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const category = sanitizeString(body.category, 120);
    const latitude = body.latitude;
    const longitude = body.longitude;
    const image = isSafeImageSrc(body.image);

    if (!category) {
      res.status(400).json({ error: 'Complaint category is required for duplicate check.' });
      return;
    }

    if (!isValidCoordinate(latitude, longitude)) {
      res.json({
        isDuplicate: false,
        skippedReason: 'no_gps_coordinates',
        checkedCount: 0,
        checkTimeMs: 0,
        storageBackend: complaintsStore.getActiveBackend()
      });
      return;
    }

    if (!image) {
      res.status(400).json({ error: 'A valid complaint image is required for duplicate check.' });
      return;
    }

    const authoritativeSha256 = computeImageSha256(image);
    if (!authoritativeSha256) {
      res.status(400).json({ error: 'Unable to read uploaded image for duplicate check.' });
      return;
    }

    const result = await detectNearbyDuplicate({
      category,
      latitude,
      longitude,
      image,
      imageSha256: authoritativeSha256,
      dHash: body.imageDHash,
      aHash: body.imageAHash,
      colorSig: body.imageColorSig
    });

    res.json(result);
  } catch (err) {
    handleStoreError(res, err, 'Unable to check for existing complaints right now. Please try again.');
  }
});

// POST /api/complaints — Creates a verified, non-duplicate complaint and immediately triggers officer email notification
complaintsRouter.post('/complaints', requireAuth, async (req: Request, res: Response) => {
  try {
    const authUser = req.authUser!;
    const body = req.body || {};

    const id = sanitizeString(body.id, 80);
    if (!id) {
      res.status(400).json({ error: 'Complaint ID is required.' });
      return;
    }

    const idempotencyKey = sanitizeString(body.idempotencyKey, 120) || undefined;

    // 1. Idempotency check: prevent duplicate complaint creation AND duplicate emails on retried requests
    if (idempotencyKey) {
      const existingByKey = await complaintsStore.findByIdempotencyKey(idempotencyKey);
      if (existingByKey) {
        const deliveryInfo: EmailDeliveryInfo = {
          status: existingByKey.emailDeliveryStatus || 'pending',
          recipient: existingByKey.officerEmail || getDepartmentForCategory(existingByKey.category, existingByKey.mode).email,
          provider: existingByKey.emailProvider,
          attempts: existingByKey.emailDeliveryAttempts || 0,
          messageId: existingByKey.emailMessageId,
          error: existingByKey.emailDeliveryError,
          sentAt: existingByKey.emailSentAt,
          updatedAt: existingByKey.emailUpdatedAt || Date.now()
        };
        res.status(200).json({
          complaint: authUser.role === 'admin' ? toAdminRecord(existingByKey) : toCitizenRecord(existingByKey),
          emailDelivery: buildEmailDeliveryDto(deliveryInfo),
          idempotentReplay: true,
          storageBackend: complaintsStore.getActiveBackend()
        });
        return;
      }
    }

    const source = resolveSource(body);
    const category = sanitizeString(body.category, 120, 'Other Concern');
    const mode = sanitizeString(body.mode, 80, source === 'public_safety' ? 'Public Safety' : 'City Repair');
    const mappedDept = getDepartmentForCategory(category, mode);
    const departmentName =
      sanitizeString(body?.department?.name, 200) ||
      sanitizeString(body.departmentName, 200) ||
      mappedDept.name;
    const location =
      sanitizeString(body?.location?.manualAddress, 300) ||
      sanitizeString(body.locationAddress, 300) ||
      'Location not provided';

    const rawLat = body?.location?.latitude ?? body?.latitude;
    const rawLng = body?.location?.longitude ?? body?.longitude;
    const hasCoords = isValidCoordinate(rawLat, rawLng);
    const latitude = hasCoords ? Number(rawLat) : undefined;
    const longitude = hasCoords ? Number(rawLng) : undefined;

    const firstImage = Array.isArray(body.images) && body.images.length > 0
      ? isSafeImageSrc(body.images[0])
      : isSafeImageSrc(body.image);

    const imageSha256 = firstImage ? computeImageSha256(firstImage) || undefined : undefined;
    const imageDHash = isValidHex64Hash(body.imageDHash) ? body.imageDHash.toLowerCase() : undefined;
    const imageAHash = isValidHex64Hash(body.imageAHash) ? body.imageAHash.toLowerCase() : undefined;
    const imageColorSig = sanitizeColorSig(body.imageColorSig);

    // 2. Server-side duplicate enforcement (cannot be bypassed by direct POST requests)
    if (
      source !== 'ivr_softphone' &&
      !body.isCompound &&
      hasCoords &&
      firstImage &&
      imageSha256
    ) {
      const dupCheck = await detectNearbyDuplicate({
        category,
        latitude: latitude!,
        longitude: longitude!,
        image: firstImage,
        imageSha256,
        dHash: imageDHash,
        aHash: imageAHash,
        colorSig: imageColorSig,
        excludeComplaintId: id
      });

      if (dupCheck.isDuplicate && dupCheck.existingComplaint) {
        res.status(409).json({
          error: 'This issue appears to have already been reported by another citizen nearby.',
          code: 'DUPLICATE_COMPLAINT',
          existingComplaint: dupCheck.existingComplaint,
          storageBackend: complaintsStore.getActiveBackend()
        });
        return;
      }
    }

    const isSoftphone = source === 'ivr_softphone';
    const citizenName = isSoftphone
      ? sanitizeString(body.reporterName, 120, authUser.name)
      : authUser.name;
    const citizenPhone = isSoftphone
      ? sanitizeString(body.callerPhoneNumber, 40, authUser.mobile)
      : authUser.mobile;

    const ownerDigits = citizenPhone.replace(/\D/g, '');
    const timestamp =
      typeof body.timestamp === 'number' && Number.isFinite(body.timestamp) && body.timestamp > 0
        ? body.timestamp
        : Date.now();

    const provider = detectConfiguredEmailProvider();
    const initialEmailStatus = provider === 'none' ? 'not_configured' : 'pending';
    const initialEmailError =
      provider === 'none'
        ? 'No server email provider is configured (set RESEND_API_KEY, SENDGRID_API_KEY, or EMAIL_WEBHOOK_URL).'
        : undefined;
    const now = Date.now();

    const { saved, created } = await complaintsStore.upsertFromPortal({
      id,
      source,
      registeredAt: timestamp,
      citizenName: citizenName || 'Not provided',
      citizenPhone: citizenPhone || 'Not provided',
      department: departmentName,
      category,
      location,
      latitude,
      longitude,
      image: firstImage,
      imageSha256,
      imageDHash,
      imageAHash,
      imageColorSig,
      idempotencyKey,
      officerEmail: mappedDept.email,
      emailDeliveryStatus: initialEmailStatus,
      emailDeliveryAttempts: 0,
      emailDeliveryError: initialEmailError,
      emailProvider: provider,
      emailUpdatedAt: now,
      ownerSub: authUser.sub,
      ownerPhoneDigits: ownerDigits,
      originalStatus: sanitizeString(body.status, 80, 'Submitted'),
      mode,
      description: sanitizeString(body.description, 2000),
      urgencyLevel: sanitizeString(body.urgencyLevel, 40),
      aiAnalysis: sanitizeString(body.aiAnalysis, 2000),
      departmentCode: sanitizeString(body?.department?.code, 80) || mappedDept.code,
      bookingSource: sanitizeString(body.bookingSource, 60, 'WEB_PORTAL'),
      ivrDocketNumber: sanitizeString(body.ivrDocketNumber, 80) || undefined,
      dialpadTrail: sanitizeString(body.dialpadTrail, 300) || undefined,
      isCompound: Boolean(body.isCompound),
      compoundPairId: sanitizeString(body.compoundPairId, 80) || undefined
    });

    const responseEmailInfo: EmailDeliveryInfo = {
      status: saved.emailDeliveryStatus || initialEmailStatus,
      recipient: saved.officerEmail || mappedDept.email,
      provider: saved.emailProvider || provider,
      attempts: saved.emailDeliveryAttempts || 0,
      messageId: saved.emailMessageId,
      error: saved.emailDeliveryError ?? initialEmailError,
      sentAt: saved.emailSentAt,
      updatedAt: saved.emailUpdatedAt || now
    };

    // 3. Dispatch officer email asynchronously so citizens never wait on email delivery.
    //    Provider status stays 'pending' until the email provider confirms 2xx acceptance.
    if (provider !== 'none' && saved.emailDeliveryStatus !== 'sent') {
      const publicBaseUrl = getPublicBaseUrl(req);
      setImmediate(() => {
        sendOfficerNotification(saved, publicBaseUrl).catch((bgErr) => {
          console.error(
            `[EmailNotifier] Background send failed for #${saved.id}:`,
            bgErr instanceof Error ? bgErr.message : String(bgErr)
          );
        });
      });
    } else if (provider === 'none') {
      console.warn(
        `[EmailNotifier] Provider not configured for complaint #${saved.id} (recipient: ${mappedDept.email}).`
      );
    }

    res.status(created ? 201 : 200).json({
      complaint: authUser.role === 'admin' ? toAdminRecord(saved) : toCitizenRecord(saved),
      emailDelivery: buildEmailDeliveryDto(responseEmailInfo),
      idempotentReplay: !created,
      storageBackend: complaintsStore.getActiveBackend()
    });
  } catch (err) {
    handleStoreError(res, err, 'Failed to save complaint record.');
  }
});

// GET /api/complaints/:id/email-status — Poll honest background officer email delivery status
complaintsRouter.get('/complaints/:id/email-status', requireAuth, async (req: Request, res: Response) => {
  try {
    const id = sanitizeString(req.params.id, 80);
    if (!id) {
      res.status(400).json({ error: 'Complaint ID is required.' });
      return;
    }

    const record = await complaintsStore.getById(id);
    if (!record) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const authUser = req.authUser!;
    if (authUser.role !== 'admin' && record.ownerSub !== authUser.sub) {
      res.status(403).json({ error: 'Not authorized to view notification status for this complaint.' });
      return;
    }

    const info: EmailDeliveryInfo = {
      status: record.emailDeliveryStatus || (detectConfiguredEmailProvider() === 'none' ? 'not_configured' : 'pending'),
      recipient: record.officerEmail || getDepartmentForCategory(record.category, record.mode).email,
      provider: record.emailProvider || detectConfiguredEmailProvider(),
      attempts: record.emailDeliveryAttempts || 0,
      messageId: record.emailMessageId,
      error: record.emailDeliveryError,
      sentAt: record.emailSentAt,
      updatedAt: record.emailUpdatedAt || record.registeredAt
    };

    res.json({
      complaintId: record.id,
      emailDelivery: buildEmailDeliveryDto(info)
    });
  } catch (err) {
    handleStoreError(res, err, 'Failed to check officer email delivery status.');
  }
});

// POST /api/complaints/:id/retry-email — Safely retry failed officer notification without creating another complaint
complaintsRouter.post('/complaints/:id/retry-email', requireAuth, async (req: Request, res: Response) => {
  try {
    const id = sanitizeString(req.params.id, 80);
    if (!id) {
      res.status(400).json({ error: 'Complaint ID is required.' });
      return;
    }

    const record = await complaintsStore.getById(id);
    if (!record) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const authUser = req.authUser!;
    if (authUser.role !== 'admin' && record.ownerSub !== authUser.sub) {
      res.status(403).json({ error: 'Not authorized to retry notification for this complaint.' });
      return;
    }

    const emailDelivery = await sendOfficerNotification(record, getPublicBaseUrl(req));
    res.json({
      complaintId: record.id,
      emailDelivery: buildEmailDeliveryDto(emailDelivery)
    });
  } catch (err) {
    handleStoreError(res, err, 'Failed to retry officer email notification.');
  }
});

// GET /api/complaints/:id/evidence?sig=... — Signed image access link included in officer notification emails
complaintsRouter.get('/complaints/:id/evidence', async (req: Request, res: Response) => {
  try {
    const id = sanitizeString(req.params.id, 80);
    const sig = sanitizeString(req.query.sig, 200);
    if (!id || !sig || !verifyEvidenceToken(id, sig)) {
      res.status(403).json({ error: 'Invalid or expired evidence link.' });
      return;
    }

    const record = await complaintsStore.getById(id);
    if (!record || !record.image) {
      res.status(404).json({ error: 'Evidence image not found.' });
      return;
    }

    if (record.image.startsWith('data:image/')) {
      const match = record.image.match(/^data:(image\/[^;]+);base64,(.+)$/);
      if (!match) {
        res.status(404).json({ error: 'Evidence image format unavailable.' });
        return;
      }
      const buffer = Buffer.from(match[2], 'base64');
      res.setHeader('Content-Type', match[1]);
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.send(buffer);
      return;
    }

    res.redirect(302, record.image);
  } catch (err) {
    handleStoreError(res, err, 'Unable to load evidence image.');
  }
});

// POST /api/complaints/:id/follow — Follow an existing nearby duplicate complaint instead of creating a duplicate
complaintsRouter.post('/complaints/:id/follow', requireAuth, async (req: Request, res: Response) => {
  try {
    const id = sanitizeString(req.params.id, 80);
    if (!id) {
      res.status(400).json({ error: 'Complaint ID is required.' });
      return;
    }

    const result = await complaintsStore.followComplaint(id, req.authUser!.sub);
    if (!result) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    res.json({
      complaintId: result.record.id,
      followerCount: result.record.followerCount || 0,
      isFollowing: true,
      alreadyFollowing: result.alreadyFollowing,
      complaint: toCitizenRecord(result.record, req.authUser!.sub)
    });
  } catch (err) {
    handleStoreError(res, err, 'Unable to follow this complaint right now.');
  }
});

// GET /api/complaints/my — Returns authenticated citizen's own and followed complaints
complaintsRouter.get('/complaints/my', requireAuth, async (req: Request, res: Response) => {
  try {
    await syncTelephonyComplaints();
    const authUser = req.authUser!;
    const items = await complaintsStore.getForCitizen(authUser.sub, authUser.mobile);
    res.json({
      complaints: items.map((item) => toCitizenRecord(item, authUser.sub)),
      storageBackend: complaintsStore.getActiveBackend()
    });
  } catch (err) {
    handleStoreError(res, err, 'Unable to load your complaint records.');
  }
});

// GET /api/admin/complaints — Admin-only unified list from Telephony + Dispatch + Public Safety
complaintsRouter.get('/admin/complaints', requireAdmin, async (_req: Request, res: Response) => {
  try {
    await syncTelephonyComplaints();
    const items = await complaintsStore.getAll();
    res.json({
      complaints: items.map(toAdminRecord),
      storageBackend: complaintsStore.getActiveBackend()
    });
  } catch (err) {
    handleStoreError(res, err, 'Failed to load complaints.');
  }
});

// PATCH /api/admin/complaints/:id/approval — Admin-only authority approval update
complaintsRouter.patch('/admin/complaints/:id/approval', requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = sanitizeString(req.params.id, 80);
    const approvalStatus = req.body?.approvalStatus;

    if (!id) {
      res.status(400).json({ error: 'Complaint ID is required.' });
      return;
    }
    if (!isValidApprovalStatus(approvalStatus)) {
      res.status(400).json({ error: 'Approval status must be Pending, Approved, or Rejected.' });
      return;
    }

    await syncTelephonyComplaints();
    const updated = await complaintsStore.updateApprovalStatus(id, approvalStatus, req.authUser!.name);
    if (!updated) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    res.json({
      complaint: toAdminRecord(updated)
    });
  } catch (err) {
    handleStoreError(res, err, 'Failed to update approval status.');
  }
});
