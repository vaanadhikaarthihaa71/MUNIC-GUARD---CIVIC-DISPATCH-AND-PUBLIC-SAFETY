import { CallComplaintRecord } from './telephony/types';
import { getFirestoreDb, isFirestoreConfigured } from './firebaseAdmin';
import { getDistanceMeters, getGeoCell, getNeighborGeoCells, isValidCoordinate } from './geoAndHash';

export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';
export type ComplaintSource = 'telephony' | 'dispatch' | 'public_safety' | 'ivr_softphone';
export type EmailDeliveryStatus = 'pending' | 'sent' | 'failed' | 'not_configured';

export interface EmailDeliveryInfo {
  status: EmailDeliveryStatus;
  recipient: string;
  provider?: string;
  attempts: number;
  messageId?: string;
  error?: string;
  sentAt?: number;
  updatedAt: number;
}

export interface UnifiedComplaintRecord {
  id: string;
  source: ComplaintSource;
  registeredAt: number;
  citizenName: string;
  citizenPhone: string;
  department: string;
  category: string;
  location: string;
  latitude?: number;
  longitude?: number;
  geoCell?: string;
  image: string | null;
  imageSha256?: string;
  imageDHash?: string;
  imageAHash?: string;
  imageColorSig?: number[];
  idempotencyKey?: string;
  approvalStatus: ApprovalStatus;
  approvalUpdatedAt?: number;
  approvalUpdatedBy?: string;
  // Officer email notification delivery tracking
  officerEmail?: string;
  emailDeliveryStatus?: EmailDeliveryStatus;
  emailDeliveryAttempts?: number;
  emailDeliveryError?: string;
  emailProvider?: string;
  emailMessageId?: string;
  emailSentAt?: number;
  emailUpdatedAt?: number;
  // Duplicate-issue followers (other citizens tracking the same nearby complaint)
  followerSubs?: string[];
  followerCount?: number;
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

export interface NearbyComplaintMatch {
  record: UnifiedComplaintRecord;
  distanceMeters: number;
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
  const geoCell =
    isValidCoordinate(record.latitude, record.longitude)
      ? getGeoCell(record.latitude!, record.longitude!)
      : record.geoCell;

  const fullDoc: FirestoreComplaintDoc = {
    ...record,
    geoCell,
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

// ---------------------------------------------------------------------------
// Shared server-side in-memory store with secondary indexes.
// Used ONLY when FIREBASE_SERVICE_ACCOUNT_BASE64 is not configured in the
// runtime environment so cross-user backend duplicate checks still operate
// across separate browsers/devices without falling back to browser storage.
// ---------------------------------------------------------------------------
const memoryById = new Map<string, UnifiedComplaintRecord>();
const memoryByIdempotencyKey = new Map<string, string>();
const memoryByCategoryAndCell = new Map<string, Set<string>>();
let loggedMemoryFallbackNotice = false;

function indexMemoryRecord(record: UnifiedComplaintRecord): void {
  if (record.idempotencyKey) {
    memoryByIdempotencyKey.set(record.idempotencyKey, record.id);
  }
  if (record.category && record.geoCell) {
    const key = `${record.category}::${record.geoCell}`;
    let set = memoryByCategoryAndCell.get(key);
    if (!set) {
      set = new Set<string>();
      memoryByCategoryAndCell.set(key, set);
    }
    set.add(record.id);
  }
}

function useMemoryBackend(): boolean {
  if (!isFirestoreConfigured()) {
    if (!loggedMemoryFallbackNotice) {
      loggedMemoryFallbackNotice = true;
      console.warn(
        '[ComplaintsStore] FIREBASE_SERVICE_ACCOUNT_BASE64 is not set — using shared server-side in-memory complaint store with geoCell/idempotency indexes. Data resets on server restart.'
      );
    }
    return true;
  }
  return false;
}

export const complaintsStore = {
  getActiveBackend(): 'firestore' | 'memory' {
    return isFirestoreConfigured() ? 'firestore' : 'memory';
  },

  async getAll(): Promise<UnifiedComplaintRecord[]> {
    if (useMemoryBackend()) {
      return Array.from(memoryById.values())
        .sort((a, b) => b.registeredAt - a.registeredAt)
        .map((r) => ({ ...r }));
    }
    const snapshot = await getCollection().orderBy('registeredAt', 'desc').get();
    return snapshot.docs.map((doc) => fromFirestoreDoc(doc.data(), doc.id));
  },

  async getById(id: string): Promise<UnifiedComplaintRecord | null> {
    const docId = assertValidDocId(id);
    if (useMemoryBackend()) {
      const rec = memoryById.get(docId);
      return rec ? { ...rec } : null;
    }
    const snap = await getCollection().doc(docId).get();
    if (!snap.exists) return null;
    return fromFirestoreDoc(snap.data(), snap.id);
  },

  async findByIdempotencyKey(key: string): Promise<UnifiedComplaintRecord | null> {
    const trimmed = typeof key === 'string' ? key.trim() : '';
    if (!trimmed) return null;

    if (useMemoryBackend()) {
      const existingId = memoryByIdempotencyKey.get(trimmed);
      if (!existingId) return null;
      const rec = memoryById.get(existingId);
      return rec ? { ...rec } : null;
    }

    const snap = await getCollection().where('idempotencyKey', '==', trimmed).limit(1).get();
    if (snap.empty) return null;
    const doc = snap.docs[0];
    return fromFirestoreDoc(doc.data(), doc.id);
  },

  /**
   * Indexed nearby complaint lookup using the 3x3 geoCell neighborhood around (lat, lng),
   * followed by exact Haversine distance filtering against radiusMeters (default 50m).
   */
  async findNearbyByCategory(
    category: string,
    lat: number,
    lng: number,
    radiusMeters = 50
  ): Promise<NearbyComplaintMatch[]> {
    if (!category || !isValidCoordinate(lat, lng)) {
      return [];
    }

    const neighborCells = getNeighborGeoCells(lat, lng);
    const candidates: UnifiedComplaintRecord[] = [];

    if (useMemoryBackend()) {
      const seen = new Set<string>();
      for (const cell of neighborCells) {
        const ids = memoryByCategoryAndCell.get(`${category}::${cell}`);
        if (!ids) continue;
        for (const id of ids) {
          if (seen.has(id)) continue;
          seen.add(id);
          const rec = memoryById.get(id);
          if (rec) candidates.push({ ...rec });
        }
      }
    } else {
      // Uses composite index (category ASC, geoCell ASC) with `in` over <= 9 cells
      const snap = await getCollection()
        .where('category', '==', category)
        .where('geoCell', 'in', neighborCells)
        .get();
      for (const doc of snap.docs) {
        candidates.push(fromFirestoreDoc(doc.data(), doc.id));
      }
    }

    const matches: NearbyComplaintMatch[] = [];
    for (const record of candidates) {
      if (!isValidCoordinate(record.latitude, record.longitude)) continue;
      const distanceMeters = getDistanceMeters(lat, lng, record.latitude!, record.longitude!);
      if (distanceMeters <= radiusMeters) {
        matches.push({ record, distanceMeters });
      }
    }

    matches.sort((a, b) => a.distanceMeters - b.distanceMeters);
    return matches;
  },

  async getForCitizen(ownerSub: string, citizenMobile?: string): Promise<UnifiedComplaintRecord[]> {
    const userDigits = normalizeDigits(citizenMobile);
    const matchDigits = getLast10Digits(userDigits);

    if (useMemoryBackend()) {
      const matched: UnifiedComplaintRecord[] = [];
      for (const rec of memoryById.values()) {
        const recLast10 = getLast10Digits(rec.ownerPhoneDigits || normalizeDigits(rec.citizenPhone));
        const isOwner = rec.ownerSub === ownerSub || (matchDigits.length >= 10 && recLast10 === matchDigits);
        const isFollower = Array.isArray(rec.followerSubs) && rec.followerSubs.includes(ownerSub);
        if (isOwner || isFollower) {
          matched.push({ ...rec });
        }
      }
      return matched.sort((a, b) => b.registeredAt - a.registeredAt);
    }

    const col = getCollection();
    const queries = [
      col.where('ownerSub', '==', ownerSub).get(),
      col.where('followerSubs', 'array-contains', ownerSub).get()
    ];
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

  async followComplaint(
    id: string,
    userSub: string
  ): Promise<{ record: UnifiedComplaintRecord; alreadyFollowing: boolean } | null> {
    const docId = assertValidDocId(id);

    if (useMemoryBackend()) {
      const existing = memoryById.get(docId);
      if (!existing) return null;
      const currentFollowers = Array.isArray(existing.followerSubs) ? [...existing.followerSubs] : [];
      const alreadyFollowing = currentFollowers.includes(userSub) || existing.ownerSub === userSub;
      if (!alreadyFollowing) {
        currentFollowers.push(userSub);
      }
      const updated: UnifiedComplaintRecord = {
        ...existing,
        followerSubs: currentFollowers,
        followerCount: currentFollowers.length
      };
      memoryById.set(docId, updated);
      return { record: { ...updated }, alreadyFollowing };
    }

    const db = getFirestoreDb();
    const docRef = db.collection(COMPLAINTS_COLLECTION).doc(docId);

    return await db.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      if (!snap.exists) return null;

      const existing = fromFirestoreDoc(snap.data(), docId);
      const currentFollowers = Array.isArray(existing.followerSubs) ? [...existing.followerSubs] : [];
      const alreadyFollowing = currentFollowers.includes(userSub) || existing.ownerSub === userSub;
      if (!alreadyFollowing) {
        currentFollowers.push(userSub);
        tx.update(docRef, {
          followerSubs: currentFollowers,
          followerCount: currentFollowers.length
        });
      }

      return {
        record: {
          ...existing,
          followerSubs: currentFollowers,
          followerCount: currentFollowers.length
        },
        alreadyFollowing
      };
    });
  },

  async upsertFromPortal(
    record: Omit<UnifiedComplaintRecord, 'approvalStatus' | 'approvalUpdatedAt' | 'approvalUpdatedBy'>
  ): Promise<{ saved: UnifiedComplaintRecord; created: boolean }> {
    const docId = assertValidDocId(record.id);
    const ownerPhoneDigits = record.ownerPhoneDigits || normalizeDigits(record.citizenPhone);
    const geoCell = isValidCoordinate(record.latitude, record.longitude)
      ? getGeoCell(record.latitude!, record.longitude!)
      : record.geoCell;

    const candidate: UnifiedComplaintRecord = {
      ...record,
      id: docId,
      geoCell,
      ownerPhoneDigits,
      approvalStatus: 'Pending'
    };

    // Validate document size before writing
    const previewDoc = toFirestoreDoc(candidate);
    void previewDoc;

    if (useMemoryBackend()) {
      const existing = memoryById.get(docId) || null;
      const saved: UnifiedComplaintRecord = {
        ...candidate,
        approvalStatus: existing?.approvalStatus || 'Pending',
        approvalUpdatedAt: existing?.approvalUpdatedAt,
        approvalUpdatedBy: existing?.approvalUpdatedBy,
        // Preserve email delivery state across idempotent upserts
        emailDeliveryStatus: existing?.emailDeliveryStatus ?? candidate.emailDeliveryStatus ?? 'pending',
        emailDeliveryAttempts: existing?.emailDeliveryAttempts ?? candidate.emailDeliveryAttempts ?? 0,
        emailDeliveryError: existing?.emailDeliveryError ?? candidate.emailDeliveryError,
        emailProvider: existing?.emailProvider ?? candidate.emailProvider,
        emailMessageId: existing?.emailMessageId ?? candidate.emailMessageId,
        emailSentAt: existing?.emailSentAt ?? candidate.emailSentAt,
        emailUpdatedAt: existing?.emailUpdatedAt ?? candidate.emailUpdatedAt
      };
      memoryById.set(docId, saved);
      indexMemoryRecord(saved);
      return { saved: { ...saved }, created: !existing };
    }

    const db = getFirestoreDb();
    const docRef = db.collection(COMPLAINTS_COLLECTION).doc(docId);

    return await db.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      const existing = snap.exists ? fromFirestoreDoc(snap.data(), docId) : null;

      const saved: UnifiedComplaintRecord = {
        ...candidate,
        approvalStatus: existing?.approvalStatus || 'Pending',
        approvalUpdatedAt: existing?.approvalUpdatedAt,
        approvalUpdatedBy: existing?.approvalUpdatedBy,
        emailDeliveryStatus: existing?.emailDeliveryStatus ?? candidate.emailDeliveryStatus ?? 'pending',
        emailDeliveryAttempts: existing?.emailDeliveryAttempts ?? candidate.emailDeliveryAttempts ?? 0,
        emailDeliveryError: existing?.emailDeliveryError ?? candidate.emailDeliveryError,
        emailProvider: existing?.emailProvider ?? candidate.emailProvider,
        emailMessageId: existing?.emailMessageId ?? candidate.emailMessageId,
        emailSentAt: existing?.emailSentAt ?? candidate.emailSentAt,
        emailUpdatedAt: existing?.emailUpdatedAt ?? candidate.emailUpdatedAt
      };

      const firestorePayload = toFirestoreDoc(saved);
      tx.set(docRef, firestorePayload);
      return { saved: fromFirestoreDoc(firestorePayload, docId), created: !existing };
    });
  },

  async upsertFromTelephony(complaint: CallComplaintRecord): Promise<UnifiedComplaintRecord> {
    const docId = assertValidDocId(complaint.docketId || complaint.id);
    const phone = complaint.callerNumber || '';
    const digits = normalizeDigits(phone);

    if (useMemoryBackend()) {
      const existing = memoryById.get(docId) || null;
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
      memoryById.set(docId, saved);
      indexMemoryRecord(saved);
      return { ...saved };
    }

    const db = getFirestoreDb();
    const docRef = db.collection(COMPLAINTS_COLLECTION).doc(docId);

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

  async updateEmailDelivery(
    id: string,
    delivery: EmailDeliveryInfo
  ): Promise<UnifiedComplaintRecord | null> {
    const docId = assertValidDocId(id);

    if (useMemoryBackend()) {
      const existing = memoryById.get(docId);
      if (!existing) return null;
      const updated: UnifiedComplaintRecord = {
        ...existing,
        officerEmail: delivery.recipient,
        emailDeliveryStatus: delivery.status,
        emailDeliveryAttempts: delivery.attempts,
        emailDeliveryError: delivery.error,
        emailProvider: delivery.provider,
        emailMessageId: delivery.messageId,
        emailSentAt: delivery.sentAt,
        emailUpdatedAt: delivery.updatedAt
      };
      memoryById.set(docId, updated);
      return { ...updated };
    }

    const db = getFirestoreDb();
    const docRef = db.collection(COMPLAINTS_COLLECTION).doc(docId);

    return await db.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      if (!snap.exists) return null;
      const existing = fromFirestoreDoc(snap.data(), docId);

      const patch = stripUndefinedFields({
        officerEmail: delivery.recipient,
        emailDeliveryStatus: delivery.status,
        emailDeliveryAttempts: delivery.attempts,
        emailDeliveryError: delivery.error,
        emailProvider: delivery.provider,
        emailMessageId: delivery.messageId,
        emailSentAt: delivery.sentAt,
        emailUpdatedAt: delivery.updatedAt
      });

      tx.update(docRef, patch);
      return {
        ...existing,
        ...patch
      };
    });
  },

  async updateApprovalStatus(
    id: string,
    status: ApprovalStatus,
    updatedBy: string
  ): Promise<UnifiedComplaintRecord | null> {
    const docId = assertValidDocId(id);

    if (useMemoryBackend()) {
      const existing = memoryById.get(docId);
      if (!existing) return null;
      const updatedAt = Date.now();
      const updated: UnifiedComplaintRecord = {
        ...existing,
        approvalStatus: status,
        approvalUpdatedAt: updatedAt,
        approvalUpdatedBy: updatedBy
      };
      memoryById.set(docId, updated);
      return { ...updated };
    }

    const db = getFirestoreDb();
    const docRef = db.collection(COMPLAINTS_COLLECTION).doc(docId);

    return await db.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      if (!snap.exists) return null;

      const existing = fromFirestoreDoc(snap.data(), docId);
      const updatedAt = Date.now();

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
