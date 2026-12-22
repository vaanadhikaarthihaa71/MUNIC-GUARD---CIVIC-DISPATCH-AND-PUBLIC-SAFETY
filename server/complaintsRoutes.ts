import express, { Request, Response } from 'express';
import { requireAuth, requireAdmin } from './auth';
import {
  complaintsStore,
  ComplaintValidationError,
  isValidApprovalStatus,
  ComplaintSource,
  UnifiedComplaintRecord
} from './complaintsStore';
import { telephonyDb } from './telephony/db';

export const complaintsRouter = express.Router();

// Tracks in-memory telephony complaint IDs confirmed in Firestore to avoid redundant reads per poll
const syncedTelephonyIds = new Set<string>();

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

function toCitizenRecord(item: UnifiedComplaintRecord) {
  return {
    id: item.id,
    registeredAt: item.registeredAt,
    department: item.department,
    category: item.category,
    location: item.location,
    image: item.image,
    approvalStatus: item.approvalStatus,
    source: item.source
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
    image: item.image,
    approvalStatus: item.approvalStatus,
    approvalUpdatedAt: item.approvalUpdatedAt
  };
}

// POST /api/complaints — Authenticated citizen/admin registers a complaint from Dispatch, Public Safety, or Softphone
complaintsRouter.post('/complaints', requireAuth, async (req: Request, res: Response) => {
  try {
    const authUser = req.authUser!;
    const body = req.body || {};

    const id = sanitizeString(body.id, 80);
    if (!id) {
      res.status(400).json({ error: 'Complaint ID is required.' });
      return;
    }

    const source = resolveSource(body);
    const departmentName =
      sanitizeString(body?.department?.name, 200) ||
      sanitizeString(body.departmentName, 200) ||
      sanitizeString(body.category, 120, 'General Civic Issue');
    const category = sanitizeString(body.category, 120, 'Other Concern');
    const location =
      sanitizeString(body?.location?.manualAddress, 300) ||
      sanitizeString(body.locationAddress, 300) ||
      'Location not provided';

    const firstImage = Array.isArray(body.images) && body.images.length > 0
      ? isSafeImageSrc(body.images[0])
      : isSafeImageSrc(body.image);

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

    const saved = await complaintsStore.upsertFromPortal({
      id,
      source,
      registeredAt: timestamp,
      citizenName: citizenName || 'Not provided',
      citizenPhone: citizenPhone || 'Not provided',
      department: departmentName,
      category,
      location,
      image: firstImage,
      ownerSub: authUser.sub,
      ownerPhoneDigits: ownerDigits,
      originalStatus: sanitizeString(body.status, 80, 'Submitted'),
      mode: sanitizeString(body.mode, 80),
      description: sanitizeString(body.description, 2000),
      urgencyLevel: sanitizeString(body.urgencyLevel, 40),
      aiAnalysis: sanitizeString(body.aiAnalysis, 2000),
      departmentCode: sanitizeString(body?.department?.code, 80),
      bookingSource: sanitizeString(body.bookingSource, 60, 'WEB_PORTAL'),
      ivrDocketNumber: sanitizeString(body.ivrDocketNumber, 80) || undefined,
      dialpadTrail: sanitizeString(body.dialpadTrail, 300) || undefined,
      isCompound: Boolean(body.isCompound),
      compoundPairId: sanitizeString(body.compoundPairId, 80) || undefined
    });

    res.status(201).json({
      complaint: authUser.role === 'admin' ? toAdminRecord(saved) : toCitizenRecord(saved)
    });
  } catch (err) {
    handleStoreError(res, err, 'Failed to save complaint record.');
  }
});

// GET /api/complaints/my — Strictly returns only the authenticated citizen's own complaints
complaintsRouter.get('/complaints/my', requireAuth, async (req: Request, res: Response) => {
  try {
    await syncTelephonyComplaints();
    const authUser = req.authUser!;
    const items = await complaintsStore.getForCitizen(authUser.sub, authUser.mobile);
    res.json({
      complaints: items.map(toCitizenRecord)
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
      complaints: items.map(toAdminRecord)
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
