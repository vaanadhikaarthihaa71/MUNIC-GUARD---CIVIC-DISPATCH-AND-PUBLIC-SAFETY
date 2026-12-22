import express, { Request, Response } from 'express';
import { requireAuth, requireAdmin } from './auth';
import {
  complaintsStore,
  isValidApprovalStatus,
  ComplaintSource,
  UnifiedComplaintRecord
} from './complaintsStore';
import { telephonyDb } from './telephony/db';

export const complaintsRouter = express.Router();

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

function syncTelephonyComplaints(): void {
  const telephonyRecords = telephonyDb.getComplaints(500);
  for (const tc of telephonyRecords) {
    const id = tc.docketId || tc.id;
    if (!complaintsStore.getById(id)) {
      complaintsStore.upsertFromTelephony(tc);
    }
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
complaintsRouter.post('/complaints', requireAuth, (req: Request, res: Response) => {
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

  const saved = complaintsStore.upsertFromPortal({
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
});

// GET /api/complaints/my — Strictly returns only the authenticated citizen's own complaints
complaintsRouter.get('/complaints/my', requireAuth, (req: Request, res: Response) => {
  syncTelephonyComplaints();
  const authUser = req.authUser!;
  const items = complaintsStore.getForCitizen(authUser.sub, authUser.mobile);
  res.json({
    complaints: items.map(toCitizenRecord)
  });
});

// GET /api/admin/complaints — Admin-only unified list from Telephony + Dispatch + Public Safety
complaintsRouter.get('/admin/complaints', requireAdmin, (_req: Request, res: Response) => {
  syncTelephonyComplaints();
  const items = complaintsStore.getAll();
  res.json({
    complaints: items.map(toAdminRecord)
  });
});

// PATCH /api/admin/complaints/:id/approval — Admin-only authority approval update
complaintsRouter.patch('/admin/complaints/:id/approval', requireAdmin, (req: Request, res: Response) => {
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

  syncTelephonyComplaints();
  const updated = complaintsStore.updateApprovalStatus(id, approvalStatus, req.authUser!.name);
  if (!updated) {
    res.status(404).json({ error: 'Complaint not found.' });
    return;
  }

  res.json({
    complaint: toAdminRecord(updated)
  });
});
