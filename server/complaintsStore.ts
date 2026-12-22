import { CallComplaintRecord } from './telephony/types';
import { getFirestoreDb } from './firebaseAdmin';

export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';
export type ComplaintSource = 'telephony' | 'dispatch' | 'public_safety' | 'ivr_softphone';

export interface UnifiedComplaintRecord {
  id: string;
  source: ComplaintSource;
  registeredAt: number;
  citizenName: string;
  citizenPhone: string;
  department: string;
  category: string;
  location: string;
  image: string | null;
  approvalStatus: ApprovalStatus;
  approvalUpdatedAt?: number;
  approvalUpdatedBy?: string;
  // Internal ownership & preserved metadata
  ownerSub: string;
  ownerPhoneDigits: string;
  originalStatus?: string;
  mode?: string;
  description?: string;
  urgencyLevel?: string;
  aiAnalysis?: string;
  departmentCode?: string;
  recordingUrl?: string;
  callId?: string;
  bookingSource?: string;
  ivrDocketNumber?: string;
  dialpadTrail?: string;
  isCompound?: boolean;
  compoundPairId?: string;
}

interface FirestoreComplaintDoc extends UnifiedComplaintRecord {
  ownerPhoneLast10: string;
}

export class ComplaintValidationError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'ComplaintValidationError';
    this.statusCode = statusCode;
  }
}

export const COMPLAINTS_COLLECTION = 'complaints';
// Safe ceiling below Firestore's hard 1 MiB (1,048,576 byte) per-document limit
const MAX_FIRESTORE_DOC_BYTES = 950_000;

function normalizeDigits(phone?: string | null): string {
  if (!phone) return '';
  return String(phone).replace(/\D/g, '');
}

function getLast10Digits(digits: string): string {
  if (!digits) return '';
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

function assertValidDocId(id: string): string {
  const trimmed = typeof id === 'string' ? id.trim() : '';
  if (
    !trimmed ||
    trimmed === '.' ||
    trimmed === '..' ||
    trimmed.includes('/') ||
    Buffer.byteLength(trimmed, 'utf8') > 1500
  ) {
    throw new ComplaintValidationError('Invalid complaint ID format.', 400);
  }
  return trimmed;
}

function assertWithinFirestoreSizeLimit(doc: FirestoreComplaintDoc): void {
  const approxBytes = Buffer.byteLength(JSON.stringify(doc), 'utf8');
  if (approxBytes > MAX_FIRESTORE_DOC_BYTES) {
    if (doc.image && doc.image.length > 0) {
      throw new ComplaintValidationError(
        'Complaint image exceeds the maximum storage size limit for a single record. Please upload a smaller or compressed image.',
        413
      );
    }
    throw new ComplaintValidationError(
      'Complaint data exceeds the maximum storage size limit for a single record.',
      413
    );
  }
}

function stripUndefinedFields<T extends Record<string, any>>(obj: T): Partial<T> {
  const cleaned: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      cleaned[key] = value;
    }
  }
  return cleaned as Partial<T>;
}

function toFirestoreDoc(record: UnifiedComplaintRecord): Partial<FirestoreComplaintDoc> {
  const ownerPhoneDigits = record.ownerPhoneDigits || normalizeDigits(record.citizenPhone);
  const fullDoc: FirestoreComplaintDoc = {
    ...record,
    ownerPhoneDigits,
    ownerPhoneLast10: getLast10Digits(ownerPhoneDigits)
  };
  assertWithinFirestoreSizeLimit(fullDoc);
  return stripUndefinedFields(fullDoc);
}

function fromFirestoreDoc(raw: Record<string, any> | undefined, docId: string): UnifiedComplaintRecord {
  const data = { ...(raw || {}) };
  delete data.ownerPhoneLast10;

  const citizenPhone = typeof data.citizenPhone === 'string' ? data.citizenPhone : '';
  const ownerPhoneDigits =
    typeof data.ownerPhoneDigits === 'string' && data.ownerPhoneDigits
      ? data.ownerPhoneDigits
      : normalizeDigits(citizenPhone);

  return {
    ...(data as UnifiedComplaintRecord),
    id: typeof data.id === 'string' && data.id.trim() ? data.id : docId,
    registeredAt:
      typeof data.registeredAt === 'number' && Number.isFinite(data.registeredAt)
        ? data.registeredAt
        : 0,
    image: typeof data.image === 'string' ? data.image : null,
    approvalStatus: isValidApprovalStatus(data.approvalStatus) ? data.approvalStatus : 'Pending',
    ownerPhoneDigits
  };
}

function getCollection() {
  return getFirestoreDb().collection(COMPLAINTS_COLLECTION);
}

export function isValidApprovalStatus(value: unknown): value is ApprovalStatus {
  return value === 'Pending' || value === 'Approved' || value === 'Rejected';
}

export const complaintsStore = {
  async getAll(): Promise<UnifiedComplaintRecord[]> {
    const snapshot = await getCollection().orderBy('registeredAt', 'desc').get();
    return snapshot.docs.map((doc) => fromFirestoreDoc(doc.data(), doc.id));
  },

  async getById(id: string): Promise<UnifiedComplaintRecord | null> {
    const docId = assertValidDocId(id);
    const snap = await getCollection().doc(docId).get();
    if (!snap.exists) return null;
    return fromFirestoreDoc(snap.data(), snap.id);
  },

  async getForCitizen(ownerSub: string, citizenMobile?: string): Promise<UnifiedComplaintRecord[]> {
    const col = getCollection();
    const userDigits = normalizeDigits(citizenMobile);
    const matchDigits = getLast10Digits(userDigits);

    const queries = [col.where('ownerSub', '==', ownerSub).get()];
    // Also match telephony complaints logged with the citizen's exact mobile number
    if (matchDigits && matchDigits.length >= 10) {
      queries.push(col.where('ownerPhoneLast10', '==', matchDigits).get());
    }

    const snapshots = await Promise.all(queries);
    const matched = new Map<string, UnifiedComplaintRecord>();
    for (const snap of snapshots) {
      for (const doc of snap.docs) {
        if (!matched.has(doc.id)) {
          matched.set(doc.id, fromFirestoreDoc(doc.data(), doc.id));
        }
      }
    }

    return Array.from(matched.values()).sort((a, b) => b.registeredAt - a.registeredAt);
  },

  async upsertFromPortal(
    record: Omit<UnifiedComplaintRecord, 'approvalStatus' | 'approvalUpdatedAt' | 'approvalUpdatedBy'>
  ): Promise<UnifiedComplaintRecord> {
    const docId = assertValidDocId(record.id);
    const db = getFirestoreDb();
    const docRef = db.collection(COMPLAINTS_COLLECTION).doc(docId);

    // Validate image/document size before starting the transaction
    const previewDoc = toFirestoreDoc({
      ...record,
      id: docId,
      ownerPhoneDigits: record.ownerPhoneDigits || normalizeDigits(record.citizenPhone),
      approvalStatus: 'Pending'
    });
    void previewDoc;

    return await db.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      const existing = snap.exists ? fromFirestoreDoc(snap.data(), docId) : null;

      const saved: UnifiedComplaintRecord = {
        ...record,
        id: docId,
        ownerPhoneDigits: record.ownerPhoneDigits || normalizeDigits(record.citizenPhone),
        // Never reset or allow overriding an existing authority approval status
        approvalStatus: existing?.approvalStatus || 'Pending',
        approvalUpdatedAt: existing?.approvalUpdatedAt,
        approvalUpdatedBy: existing?.approvalUpdatedBy
      };

      const firestorePayload = toFirestoreDoc(saved);
      tx.set(docRef, firestorePayload);
      return fromFirestoreDoc(firestorePayload, docId);
    });
  },

  async upsertFromTelephony(complaint: CallComplaintRecord): Promise<UnifiedComplaintRecord> {
    const docId = assertValidDocId(complaint.docketId || complaint.id);
    const db = getFirestoreDb();
    const docRef = db.collection(COMPLAINTS_COLLECTION).doc(docId);
    const phone = complaint.callerNumber || '';
    const digits = normalizeDigits(phone);

    return await db.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      const existing = snap.exists ? fromFirestoreDoc(snap.data(), docId) : null;

      const saved: UnifiedComplaintRecord = {
        id: docId,
        source: 'telephony',
        registeredAt: complaint.createdAt || Date.now(),
        citizenName: existing?.citizenName || 'Telephony Caller',
        citizenPhone: phone || 'Not provided',
        department: complaint.departmentName || complaint.category || 'Municipal Helpline',
        category: complaint.category || 'General',
        location: complaint.locationAddress || 'Reported via Telephony Voice Call',
        image: existing?.image || null,
        // Never reset or allow overriding an existing authority approval status
        approvalStatus: existing?.approvalStatus || 'Pending',
        approvalUpdatedAt: existing?.approvalUpdatedAt,
        approvalUpdatedBy: existing?.approvalUpdatedBy,
        ownerSub: existing?.ownerSub || (digits ? `phone:${digits}` : `telephony:${docId}`),
        ownerPhoneDigits: digits,
        originalStatus: complaint.status,
        mode: complaint.mode,
        description: complaint.description,
        urgencyLevel: complaint.urgencyLevel,
        departmentCode: complaint.departmentCode,
        recordingUrl: complaint.recordingUrl,
        callId: complaint.callId,
        bookingSource: 'IVR_BUTTON_PHONE',
        ivrDocketNumber: complaint.docketId
      };

      const firestorePayload = toFirestoreDoc(saved);
      tx.set(docRef, firestorePayload);
      return fromFirestoreDoc(firestorePayload, docId);
    });
  },

  async updateApprovalStatus(
    id: string,
    status: ApprovalStatus,
    updatedBy: string
  ): Promise<UnifiedComplaintRecord | null> {
    const docId = assertValidDocId(id);
    const db = getFirestoreDb();
    const docRef = db.collection(COMPLAINTS_COLLECTION).doc(docId);

    return await db.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      if (!snap.exists) return null;

      const existing = fromFirestoreDoc(snap.data(), docId);
      const updatedAt = Date.now();

      // Only update approval metadata; preserve original AI analysis and classification untouched
      tx.update(docRef, {
        approvalStatus: status,
        approvalUpdatedAt: updatedAt,
        approvalUpdatedBy: updatedBy
      });

      return {
        ...existing,
        approvalStatus: status,
        approvalUpdatedAt: updatedAt,
        approvalUpdatedBy: updatedBy
      };
    });
  }
};
