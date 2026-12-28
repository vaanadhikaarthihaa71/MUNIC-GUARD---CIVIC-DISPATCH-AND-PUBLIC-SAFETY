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
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 leading-tight">
            Evidence &amp; <span className="text-blue-700">Records</span>
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Your submitted complaints and authority review status.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadMyComplaints()}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700 text-xs font-semibold text-slate-700 transition-all disabled:opacity-60 shrink-0 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-blue-700 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200/80 text-red-800 text-xs font-medium">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="mg-card p-10 text-center text-slate-600">
          <div className="inline-flex items-center gap-2 text-xs font-medium">
            <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
            <span>Loading your complaints...</span>
          </div>
        </div>
      ) : records.length === 0 ? (
        <div className="mg-card p-10 text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center mx-auto">
            <FileText className="w-5 h-5 text-blue-700" />
          </div>
          <p className="text-sm font-semibold text-slate-900">No complaints submitted yet</p>
          <p className="text-xs text-slate-600">
            Complaints you register will appear here with their current status.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {records.map((record) => {
            const status: ApprovalStatus = record.approvalStatus || 'Pending';
            return (
              <div
                key={record.id}
                className="mg-card p-5 space-y-3.5 hover:border-blue-200 hover:shadow-[0_6px_20px_-6px_rgba(29,78,216,0.1)] transition-all duration-200"
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-600 font-mono tabular-nums">
                    <Calendar className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                    <span>{formatDate(record.registeredAt)}</span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[10px] font-semibold whitespace-nowrap ${statusBadgeClasses[status] || statusBadgeClasses.Pending}`}
                  >
                    <StatusIcon status={status} />
                    <span>{statusLabels[status] || statusLabels.Pending}</span>
                  </span>
                </div>

                {record.image && !brokenImageIds.has(record.id) ? (
                  <button
                    type="button"
                    onClick={() => setPreviewImage(record.image)}
                    className="block w-full rounded-xl overflow-hidden border border-slate-200 hover:border-blue-300 transition-colors"
                  >
                    <img
                      src={record.image}
                      alt={record.department}
                      className="w-full h-40 object-cover"
                      onError={() => markImageBroken(record.id)}
                    />
                  </button>
                ) : record.image ? (
                  <div className="w-full h-24 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center gap-2 text-[11px] text-slate-500">
                    <FileText className="w-4 h-4 shrink-0" />
                    <span>Image unavailable</span>
                  </div>
                ) : null}

                <div className="space-y-1.5 text-xs">
                  <div className="flex items-start gap-2">
                    <Building2 className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" />
                    <span className="font-semibold text-slate-900">
                      {record.department || record.category || 'Municipal Department'}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" />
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
          className="fixed inset-0 z-[100] bg-slate-900/60 flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative max-w-lg w-full mg-modal overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="absolute top-3 right-3 w-9 h-9 rounded-xl bg-white/95 hover:bg-blue-50 text-slate-800 flex items-center justify-center border border-slate-200 shadow-sm transition-colors"
              aria-label="Close image preview"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={previewImage}
              alt="Complaint evidence"
              className="w-full max-h-[80vh] object-contain bg-slate-50"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default ReportList;
