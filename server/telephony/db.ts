/**
 * server/telephony/db.ts
 *
 * In-Memory Persistence Stub for Munic Guard Dedicated Phone Numbers & Call Logs
 * Replaces native better-sqlite3 for AI Studio container compatibility.
 * Note: Data is stored in memory and resets when the server restarts.
 */

import { ProvisionedNumberRecord, CallLogRecord, CallComplaintRecord, TelephonyStats } from './types';
import { complaintsStore } from '../complaintsStore';

// In-memory tables keyed by primary/unique identifiers
const numbersById = new Map<string, ProvisionedNumberRecord>();
const callLogsBySid = new Map<string, CallLogRecord>();
const complaintsByDocket = new Map<string, CallComplaintRecord>();

// Compatibility stub matching basic SQLite handle shape
export const db = {
  prepare: () => ({
    get: () => null,
    all: () => [],
    run: () => ({ changes: 0 })
  })
};

function cloneNumber(record: ProvisionedNumberRecord): ProvisionedNumberRecord {
  return {
    ...record,
    capabilities: record.capabilities
      ? { ...record.capabilities }
      : { voice: true, sms: true },
    voiceUrl: record.voiceUrl || ''
  };
}

export const telephonyDb = {
  // Return the single active Munic Guard number stored in memory, if any
  getActiveNumber(): ProvisionedNumberRecord | null {
    const active = Array.from(numbersById.values())
      .filter((n) => n.status === 'active')
      .sort((a, b) => b.purchasedAt - a.purchasedAt);
    return active.length > 0 ? cloneNumber(active[0]) : null;
  },

  // Return history of all provisioned/released numbers
  getAllNumbers(): ProvisionedNumberRecord[] {
    return Array.from(numbersById.values())
      .sort((a, b) => b.purchasedAt - a.purchasedAt)
      .map(cloneNumber);
  },

  // Save a newly purchased or adopted Munic Guard number
  saveNumber(record: ProvisionedNumberRecord): void {
    // Enforce UNIQUE(phone_number) like SQLite INSERT OR REPLACE
    for (const [id, existing] of numbersById.entries()) {
      if (existing.phoneNumber === record.phoneNumber && id !== record.id) {
        numbersById.delete(id);
      }
    }
    numbersById.set(record.id, cloneNumber({
      ...record,
      voiceUrl: record.voiceUrl || '',
      capabilities: record.capabilities ?? { voice: true, sms: true }
    }));
  },

  // Update the stored voice webhook URL for an active number
  updateVoiceUrl(providerNumberId: string, voiceUrl: string): boolean {
    let updated = false;
    for (const [id, existing] of numbersById.entries()) {
      if (existing.providerNumberId === providerNumberId && existing.status === 'active') {
        numbersById.set(id, { ...existing, voiceUrl });
        updated = true;
      }
    }
    return updated;
  },

  // Mark ONLY the targeted Munic Guard number as released
  releaseNumber(providerNumberId: string): boolean {
    let released = false;
    for (const [id, existing] of numbersById.entries()) {
      if (existing.providerNumberId === providerNumberId && existing.status === 'active') {
        numbersById.set(id, { ...existing, status: 'released' });
        released = true;
      }
    }
    return released;
  },

  // Call Logs
  createCallLog(call: CallLogRecord): void {
    callLogsBySid.set(call.callSid, {
      id: call.id,
      callSid: call.callSid,
      fromNumber: call.fromNumber || '',
      toNumber: call.toNumber || '',
      direction: call.direction,
      status: call.status,
      duration: call.duration || 0,
      recordingUrl: call.recordingUrl || undefined,
      transcript: call.transcript || undefined,
      category: call.category || 'General',
      ivrDigits: call.ivrDigits || undefined,
      priority: call.priority || 'Normal',
      createdAt: call.createdAt
    });
  },

  updateCallLog(callSid: string, updates: Partial<CallLogRecord>): void {
    const existing = callLogsBySid.get(callSid);
    if (!existing) return;

    callLogsBySid.set(callSid, {
      ...existing,
      ...updates,
      callSid
    });
  },

  getCallLogs(filters?: { category?: string; priority?: string; limit?: number }): CallLogRecord[] {
    let rows = Array.from(callLogsBySid.values());

    if (filters?.category && filters.category !== 'all') {
      rows = rows.filter((r) => r.category === filters.category);
    }
    if (filters?.priority && filters.priority !== 'all') {
      rows = rows.filter((r) => r.priority === filters.priority);
    }

    rows.sort((a, b) => b.createdAt - a.createdAt);
    return rows.slice(0, filters?.limit || 100).map((r) => ({ ...r }));
  },

  // Complaints from Telephony
  async createComplaint(complaint: CallComplaintRecord): Promise<void> {
    const saved: CallComplaintRecord = {
      ...complaint,
      subcategory: complaint.subcategory || undefined,
      recordingUrl: complaint.recordingUrl || undefined
    };
    complaintsByDocket.set(saved.docketId, saved);
    // Mirror into unified Firestore complaints store for Admin Portal visibility
    await complaintsStore.upsertFromTelephony(saved);
  },

  getComplaints(limit = 100): CallComplaintRecord[] {
    return Array.from(complaintsByDocket.values())
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, limit)
      .map((r) => ({ ...r }));
  },

  // Stats Analytics
  getStats(mode: 'live' | 'mock', providerName: string, hasCredentials: boolean): TelephonyStats {
    const logs = Array.from(callLogsBySid.values());
    const totalCalls = logs.length;
    const answeredCalls = logs.filter((c) => c.status === 'completed').length;
    const missedCalls = logs.filter((c) =>
      ['no-answer', 'busy', 'failed', 'canceled'].includes(c.status)
    ).length;
    const totalComplaints = complaintsByDocket.size;
    const emergencyAlerts = logs.filter(
      (c) => c.priority === 'CRITICAL' || c.category === 'Emergency Assistance'
    ).length;

    return {
      totalCalls,
      answeredCalls,
      missedCalls,
      totalComplaints,
      emergencyAlerts,
      activeNumber: this.getActiveNumber(),
      mode,
      providerName,
      hasCredentials
    };
  }
};
