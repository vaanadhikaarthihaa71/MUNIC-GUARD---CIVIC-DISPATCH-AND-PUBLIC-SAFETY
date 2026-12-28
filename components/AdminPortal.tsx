import React, { useState, useEffect, useCallback } from 'react';
import {
  Shield,
  RefreshCw,
  LogOut,
  PhoneIncoming,
  ArrowLeft,
  Image as ImageIcon,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Clock,
  XCircle
} from 'lucide-react';
import { AdminComplaintRecord, ApprovalStatus, Report } from '../types';
import { TelephonyDashboard } from './TelephonyDashboard';
import { BrandLockup } from './BrandLockup';

interface AdminPortalProps {
  adminName: string;
  authToken: string;
  onLogout: () => void;
  onSyncReport?: (newReport: Report) => void;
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

const statusStyles: Record<ApprovalStatus, string> = {
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Rejected: 'bg-red-50 text-red-800 border-red-200'
};

const statusLabels: Record<ApprovalStatus, string> = {
  Pending: 'Pending Authority Approval',
  Approved: 'Approved',
  Rejected: 'Rejected'
};

const StatusIcon: React.FC<{ status: ApprovalStatus }> = ({ status }) => {
  if (status === 'Approved') return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
  if (status === 'Rejected') return <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />;
  return <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
};

export const AdminPortal: React.FC<AdminPortalProps> = ({
  adminName,
  authToken,
  onLogout,
  onSyncReport
}) => {
  const [view, setView] = useState<'complaints' | 'telephony'>('complaints');
  const [complaints, setComplaints] = useState<AdminComplaintRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<{ src: string; alt: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [brokenImageIds, setBrokenImageIds] = useState<Set<string>>(() => new Set());

  const markImageBroken = (id: string) => {
    setBrokenImageIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const fetchComplaints = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/complaints', {
        headers: {
          Authorization: `Bearer ${authToken}`
        }
      });

      if (res.status === 401 || res.status === 403) {
        onLogout();
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to load complaints.');
      }

      setComplaints(Array.isArray(data.complaints) ? data.complaints : []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load complaints right now.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [authToken, onLogout]);

  useEffect(() => {
    fetchComplaints();
    const interval = setInterval(() => fetchComplaints(true), 10000);
    return () => clearInterval(interval);
  }, [fetchComplaints]);

  const handleApprovalChange = async (id: string, nextStatus: ApprovalStatus) => {
    setUpdatingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/complaints/${encodeURIComponent(id)}/approval`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({ approvalStatus: nextStatus })
      });

      if (res.status === 401 || res.status === 403) {
        onLogout();
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.complaint) {
        throw new Error(data?.error || 'Failed to update approval status.');
      }

      setComplaints((prev) =>
        prev.map((item) => (item.id === id ? data.complaint : item))
      );
      setToast(`Complaint status updated to ${statusLabels[nextStatus]}.`);
      setTimeout(() => setToast(null), 2500);
    } catch (err: any) {
      setError(err?.message || 'Unable to update status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const pendingCount = complaints.filter((c) => c.approvalStatus === 'Pending').length;
  const approvedCount = complaints.filter((c) => c.approvalStatus === 'Approved').length;
  const rejectedCount = complaints.filter((c) => c.approvalStatus === 'Rejected').length;

  return (
    <div className="h-screen w-full bg-slate-50/70 text-slate-900 flex flex-col overflow-y-auto">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <BrandLockup
            variant="inline"
            size="sm"
            subtitle={`Admin Portal · ${adminName}`}
          />

          <div className="flex items-center gap-2 flex-wrap">
            {view === 'complaints' ? (
              <>
                <button
                  type="button"
                  onClick={() => fetchComplaints()}
                  disabled={refreshing}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-blue-50/70 border border-slate-200 hover:border-blue-300 text-xs font-semibold text-slate-700 hover:text-blue-700 transition-all disabled:opacity-60 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-blue-700 ${refreshing ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={() => setView('telephony')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-xs font-semibold text-white transition-all shadow-sm"
                >
                  <PhoneIncoming className="w-3.5 h-3.5" />
                  <span>Telephony Console</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setView('complaints');
                  fetchComplaints();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-xs font-semibold text-white transition-all shadow-sm"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Complaints</span>
              </button>
            )}

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-red-50 border border-slate-200 hover:border-red-200 text-xs font-semibold text-slate-700 hover:text-red-700 transition-all shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-7 space-y-6">
        {view === 'telephony' ? (
          <div className="max-w-3xl mx-auto">
            <TelephonyDashboard
              authToken={authToken}
              onUnauthorized={onLogout}
              onSyncReport={(rep) => {
                if (onSyncReport) onSyncReport(rep);
                fetchComplaints(true);
              }}
              onOpenHistory={() => {
                setView('complaints');
                fetchComplaints();
              }}
            />
          </div>
        ) : (
          <>
            <div className="flex items-end justify-between gap-3 pb-3 border-b border-slate-200">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                  Authority <span className="text-blue-700">Review Dashboard</span>
                </h1>
                <p className="text-xs text-slate-600 mt-1">
                  Review citizen submissions and update department approval status.
                </p>
              </div>
            </div>

            {/* Compact Status Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div className="mg-card px-5 py-4 hover:border-blue-200 transition-colors">
                <span className="text-[11px] font-semibold text-slate-500">Total Complaints</span>
                <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">{complaints.length}</p>
              </div>
              <div className="mg-card px-5 py-4 hover:border-amber-200 transition-colors">
                <span className="text-[11px] font-semibold text-slate-500">Pending Approval</span>
                <p className="text-2xl font-bold text-amber-700 tabular-nums mt-1.5">{pendingCount}</p>
              </div>
              <div className="mg-card px-5 py-4 hover:border-emerald-200 transition-colors">
                <span className="text-[11px] font-semibold text-slate-500">Approved</span>
                <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-1.5">{approvedCount}</p>
              </div>
              <div className="mg-card px-5 py-4 hover:border-red-200 transition-colors">
                <span className="text-[11px] font-semibold text-slate-500">Rejected</span>
                <p className="text-2xl font-bold text-red-700 tabular-nums mt-1.5">{rejectedCount}</p>
              </div>
            </div>

            {/* Alerts */}
            {error && (
              <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200/80 text-red-800 text-xs font-medium">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {toast && (
              <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{toast}</span>
              </div>
            )}

            {/* Central Complaint Management Table (Strictly 7 Columns) */}
            <div className="mg-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[820px]">
                  <thead>
                    <tr className="bg-blue-50/70 border-b border-slate-200 text-[11px] font-semibold text-blue-900">
                      <th className="py-3.5 px-4 whitespace-nowrap">Date of Complaint Registration</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Citizen Name</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Citizen Phone Number</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Complaint Department</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Location</th>
                      <th className="py-3.5 px-4 whitespace-nowrap text-center">Image</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Approval of Authority</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {loading ? (
                      <tr>
                        <td colSpan={7} className="py-16 text-center text-slate-600">
                          <div className="inline-flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
                            <span>Loading complaints...</span>
                          </div>
                        </td>
                      </tr>
                    ) : complaints.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-16 text-center text-slate-500">
                          No complaints have been registered yet.
                        </td>
                      </tr>
                    ) : (
                      complaints.map((item) => (
                        <tr
                          key={item.id}
                          className="hover:bg-blue-50/40 transition-colors align-middle"
                        >
                          <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[11px] text-slate-600 tabular-nums">
                            {formatDate(item.registeredAt)}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-slate-900">
                            {item.citizenName || 'Not provided'}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[11px] text-blue-800 tabular-nums">
                            {item.citizenPhone || 'Not provided'}
                          </td>
                          <td className="py-3.5 px-4 text-slate-800 font-medium">
                            {item.department || item.category || 'Not specified'}
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 max-w-[240px]">
                            <span className="line-clamp-2">{item.location || 'Not provided'}</span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            {item.image && !brokenImageIds.has(item.id) ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewImage({
                                    src: item.image!,
                                    alt: `Complaint ${item.id}`
                                  })
                                }
                                className="inline-flex rounded-xl overflow-hidden border border-slate-200 hover:border-blue-400 transition-colors"
                                title="Click to preview image"
                              >
                                <img
                                  src={item.image}
                                  alt={`Complaint ${item.id}`}
                                  className="w-12 h-12 object-cover"
                                  onError={() => markImageBroken(item.id)}
                                />
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] text-slate-400 font-mono">
                                <ImageIcon className="w-3.5 h-3.5" />
                                <span>{item.image ? 'Unavailable' : 'None'}</span>
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <StatusIcon status={item.approvalStatus} />
                              <select
                                aria-label={`Approval status for ${item.citizenName}`}
                                value={item.approvalStatus}
                                disabled={updatingId === item.id}
                                onChange={(e) =>
                                  handleApprovalChange(item.id, e.target.value as ApprovalStatus)
                                }
                                className={`text-[11px] font-semibold px-3 py-1.5 rounded-lg border focus:outline-none focus:ring-2 focus:ring-blue-100 cursor-pointer disabled:opacity-50 ${statusStyles[item.approvalStatus] || statusStyles.Pending}`}
                              >
                                <option value="Pending" className="bg-white text-amber-800">
                                  Pending Authority Approval
                                </option>
                                <option value="Approved" className="bg-white text-emerald-800">
                                  Approved
                                </option>
                                <option value="Rejected" className="bg-white text-red-800">
                                  Rejected
                                </option>
                              </select>
                              {updatingId === item.id && (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" />
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </main>

      {/* Image Preview Modal */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative max-w-3xl w-full mg-modal overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="absolute top-3 right-3 w-9 h-9 rounded-xl bg-white/95 hover:bg-blue-50 border border-slate-200 text-slate-800 flex items-center justify-center shadow-sm transition-colors"
              aria-label="Close image preview"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={previewImage.src}
              alt={previewImage.alt}
              className="w-full max-h-[80vh] object-contain bg-slate-50"
            />
          </div>
        </div>
      )}
    </div>
  );
};
