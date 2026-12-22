import React, { useState, useEffect, useCallback } from 'react';
import { Report, CitizenComplaintRecord, ApprovalStatus } from '../types';
import {
  MapPin,
  Building2,
  Calendar,
  Loader2,
  RefreshCw,
  AlertCircle,
  Clock,
  CheckCircle2,
  XCircle,
  FileText,
  X
} from 'lucide-react';

interface ReportListProps {
  reports?: Report[];
  onUpdateReport?: (report: Report) => void;
  onResetDemoData?: () => void;
  authToken?: string | null;
  refreshTrigger?: number;
  onUnauthorized?: () => void;
}

const formatDate = (timestamp: number): string => {
  try {
    return new Date(timestamp).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '—';
  }
};

const statusBadgeClasses: Record<ApprovalStatus, string> = {
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Rejected: 'bg-rose-50 text-rose-800 border-rose-200'
};

const statusLabels: Record<ApprovalStatus, string> = {
  Pending: 'Pending Authority Approval',
  Approved: 'Approved',
  Rejected: 'Rejected'
};

const StatusIcon: React.FC<{ status: ApprovalStatus }> = ({ status }) => {
  if (status === 'Approved') return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
  if (status === 'Rejected') return <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />;
  return <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
};

const ReportList: React.FC<ReportListProps> = ({
  authToken,
  refreshTrigger = 0,
  onUnauthorized
}) => {
  const [records, setRecords] = useState<CitizenComplaintRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [brokenImageIds, setBrokenImageIds] = useState<Set<string>>(() => new Set());

  const markImageBroken = (id: string) => {
    setBrokenImageIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const loadMyComplaints = useCallback(async (silent = false) => {
    if (!authToken) {
      setRecords([]);
      setLoading(false);
      return;
    }

    if (!silent) setRefreshing(true);
    setError(null);

    try {
      const res = await fetch('/api/complaints/my', {
        headers: {
          Authorization: `Bearer ${authToken}`
        }
      });

      if (res.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Unable to load your complaint records.');
      }

      setRecords(Array.isArray(data.complaints) ? data.complaints : []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load your complaint records.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [authToken, onUnauthorized]);

  useEffect(() => {
    loadMyComplaints();
  }, [loadMyComplaints, refreshTrigger]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black italic uppercase tracking-tighter text-slate-900 leading-tight">
            Evidence &amp; Records
          </h2>
          <p className="text-[11px] text-slate-500 font-medium mt-1">
            Your submitted complaints and authority review status.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadMyComplaints()}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-[10px] font-bold text-slate-700 transition-colors disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center text-slate-500">
          <div className="inline-flex items-center gap-2 text-xs font-medium">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
            <span>Loading your complaints...</span>
          </div>
        </div>
      ) : records.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center space-y-2">
          <div className="w-11 h-11 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto">
            <FileText className="w-5 h-5 text-slate-400" />
          </div>
          <p className="text-sm font-bold text-slate-800">No complaints submitted yet</p>
          <p className="text-xs text-slate-500">
            Complaints you register will appear here with their current status.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {records.map((record) => {
            const status: ApprovalStatus = record.approvalStatus || 'Pending';
            return (
              <div
                key={record.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-mono">
                    <Calendar className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                    <span>{formatDate(record.registeredAt)}</span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-bold whitespace-nowrap ${statusBadgeClasses[status] || statusBadgeClasses.Pending}`}
                  >
                    <StatusIcon status={status} />
                    <span>{statusLabels[status] || statusLabels.Pending}</span>
                  </span>
                </div>

                {record.image && !brokenImageIds.has(record.id) ? (
                  <button
                    type="button"
                    onClick={() => setPreviewImage(record.image)}
                    className="block w-full rounded-xl overflow-hidden border border-slate-200 hover:border-indigo-300 transition-colors"
                  >
                    <img
                      src={record.image}
                      alt={record.department}
                      className="w-full h-40 object-cover"
                      onError={() => markImageBroken(record.id)}
                    />
                  </button>
                ) : record.image ? (
                  <div className="w-full h-24 rounded-xl border border-dashed border-slate-200 bg-slate-50 flex items-center justify-center gap-2 text-[11px] text-slate-400">
                    <FileText className="w-4 h-4 shrink-0" />
                    <span>Image unavailable</span>
                  </div>
                ) : null}

                <div className="space-y-1.5 text-xs">
                  <div className="flex items-start gap-2">
                    <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span className="font-semibold text-slate-900">
                      {record.department || record.category || 'Municipal Department'}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span className="text-slate-600">{record.location || 'Location not provided'}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {previewImage && (
        <div
          className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative max-w-lg w-full bg-slate-900 rounded-3xl overflow-hidden border border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="absolute top-3 right-3 w-8 h-8 rounded-full bg-slate-950/80 text-white flex items-center justify-center border border-slate-700"
              aria-label="Close image preview"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={previewImage}
              alt="Complaint evidence"
              className="w-full max-h-[80vh] object-contain bg-slate-950"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default ReportList;
