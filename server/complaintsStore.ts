import fs from 'fs';
import path from 'path';
import { CallComplaintRecord } from './telephony/types';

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

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.resolve(DATA_DIR, 'munic_guard_complaints.json');

const complaintsById = new Map<string, UnifiedComplaintRecord>();

function normalizeDigits(phone?: string | null): string {
  if (!phone) return '';
  return String(phone).replace(/\D/g, '');
}

function loadFromDisk(): void {
  try {
    if (!fs.existsSync(STORE_FILE)) return;
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (item && typeof item.id === 'string' && item.id.trim()) {
          complaintsById.set(item.id, {
            ...item,
            approvalStatus: isValidApprovalStatus(item.approvalStatus) ? item.approvalStatus : 'Pending',
            ownerPhoneDigits: item.ownerPhoneDigits || normalizeDigits(item.citizenPhone)
          });
        }
      }
    }
  } catch (err) {
    console.warn('[ComplaintsStore] Failed to load persisted complaints:', err);
  }
}

function persistToDisk(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const serialized = JSON.stringify(Array.from(complaintsById.values()), null, 2);
    const tmpFile = `${STORE_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpFile, serialized, 'utf8');
    fs.renameSync(tmpFile, STORE_FILE);
  } catch (err) {
    console.warn('[ComplaintsStore] Failed to persist complaints to disk:', err);
  }
}

export function isValidApprovalStatus(value: unknown): value is ApprovalStatus {
  return value === 'Pending' || value === 'Approved' || value === 'Rejected';
}

// Hydrate once on module import
loadFromDisk();

export const complaintsStore = {
  getAll(): UnifiedComplaintRecord[] {
    return Array.from(complaintsById.values())
      .sort((a, b) => b.registeredAt - a.registeredAt)
      .map((item) => ({ ...item }));
  },

  getById(id: string): UnifiedComplaintRecord | null {
    const found = complaintsById.get(id);
    return found ? { ...found } : null;
  },

  getForCitizen(ownerSub: string, citizenMobile?: string): UnifiedComplaintRecord[] {
    const userDigits = normalizeDigits(citizenMobile);
    const matchDigits = userDigits.length >= 10 ? userDigits.slice(-10) : userDigits;

    return Array.from(complaintsById.values())
      .filter((item) => {
        if (item.ownerSub && item.ownerSub === ownerSub) return true;
        // Also match telephony complaints logged with the citizen's exact mobile number
        if (matchDigits && matchDigits.length >= 10 && item.ownerPhoneDigits) {
          const itemDigits = item.ownerPhoneDigits.length >= 10
            ? item.ownerPhoneDigits.slice(-10)
            : item.ownerPhoneDigits;
          return itemDigits === matchDigits;
        }
        return false;
      })
      .sort((a, b) => b.registeredAt - a.registeredAt)
      .map((item) => ({ ...item }));
  },

  upsertFromPortal(record: Omit<UnifiedComplaintRecord, 'approvalStatus' | 'approvalUpdatedAt' | 'approvalUpdatedBy'>): UnifiedComplaintRecord {
    const existing = complaintsById.get(record.id);
    const saved: UnifiedComplaintRecord = {
      ...record,
      ownerPhoneDigits: record.ownerPhoneDigits || normalizeDigits(record.citizenPhone),
      // Never reset or allow overriding an existing authority approval status
      approvalStatus: existing?.approvalStatus || 'Pending',
      approvalUpdatedAt: existing?.approvalUpdatedAt,
      approvalUpdatedBy: existing?.approvalUpdatedBy
    };
    complaintsById.set(saved.id, saved);
    persistToDisk();
    return { ...saved };
  },

  upsertFromTelephony(complaint: CallComplaintRecord): UnifiedComplaintRecord {
    const id = complaint.docketId || complaint.id;
    const existing = complaintsById.get(id);
    const phone = complaint.callerNumber || '';
    const digits = normalizeDigits(phone);

    const saved: UnifiedComplaintRecord = {
      id,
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
      ownerSub: existing?.ownerSub || (digits ? `phone:${digits}` : `telephony:${id}`),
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

    complaintsById.set(id, saved);
    persistToDisk();
    return { ...saved };
  },

  updateApprovalStatus(id: string, status: ApprovalStatus, updatedBy: string): UnifiedComplaintRecord | null {
    const existing = complaintsById.get(id);
    if (!existing) return null;

    // Only update approval metadata; preserve original AI analysis and classification untouched
    const updated: UnifiedComplaintRecord = {
      ...existing,
      approvalStatus: status,
      approvalUpdatedAt: Date.now(),
      approvalUpdatedBy: updatedBy
    };

    complaintsById.set(id, updated);
    persistToDisk();
    return { ...updated };
  }
};
