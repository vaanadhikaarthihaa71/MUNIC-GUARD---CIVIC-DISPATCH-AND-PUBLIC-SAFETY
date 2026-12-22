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
  Pending: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  Approved: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  Rejected: 'bg-rose-500/15 text-rose-300 border-rose-500/40'
};

const statusLabels: Record<ApprovalStatus, string> = {
  Pending: 'Pending Authority Approval',
  Approved: 'Approved',
  Rejected: 'Rejected'
};

const StatusIcon: React.FC<{ status: ApprovalStatus }> = ({ status }) => {
  if (status === 'Approved') return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
  if (status === 'Rejected') return <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />;
  return <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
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
    <div className="h-screen w-full bg-slate-950 text-white flex flex-col overflow-y-auto">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 bg-slate-950/95 backdrop-blur-xl border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center shadow-lg shadow-indigo-600/30 shrink-0">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black italic uppercase tracking-tighter leading-none">
                Munic Guard Admin Portal
              </h1>
              <p className="text-[10px] font-mono text-indigo-300 uppercase tracking-widest mt-1">
                {adminName} &bull; Authority Review Dashboard
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {view === 'complaints' ? (
              <>
                <button
                  type="button"
                  onClick={() => fetchComplaints()}
                  disabled={refreshing}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 transition-colors disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={() => setView('telephony')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-xs font-bold text-indigo-200 transition-colors"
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
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Complaints</span>
              </button>
            )}

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-rose-950 border border-slate-700 hover:border-rose-500/50 text-xs font-bold text-slate-300 hover:text-rose-200 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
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
            {/* Compact Status Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl px-4 py-3">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Total</span>
                <p className="text-2xl font-black text-white mt-0.5">{complaints.length}</p>
              </div>
              <div className="bg-slate-900 border border-amber-500/30 rounded-2xl px-4 py-3">
                <span className="text-[10px] font-mono uppercase tracking-wider text-amber-300">Pending Authority Approval</span>
                <p className="text-2xl font-black text-amber-300 mt-0.5">{pendingCount}</p>
              </div>
              <div className="bg-slate-900 border border-emerald-500/30 rounded-2xl px-4 py-3">
                <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">Approved</span>
                <p className="text-2xl font-black text-emerald-300 mt-0.5">{approvedCount}</p>
              </div>
              <div className="bg-slate-900 border border-rose-500/30 rounded-2xl px-4 py-3">
                <span className="text-[10px] font-mono uppercase tracking-wider text-rose-300">Rejected</span>
                <p className="text-2xl font-black text-rose-300 mt-0.5">{rejectedCount}</p>
              </div>
            </div>

            {/* Alerts */}
            {error && (
              <div className="flex items-center gap-2 p-3 rounded-2xl bg-rose-950/70 border border-rose-500/40 text-rose-200 text-xs font-medium">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {toast && (
              <div className="flex items-center gap-2 p-3 rounded-2xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 text-xs font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{toast}</span>
              </div>
            )}

            {/* Central Complaint Management Table (Strictly 7 Columns) */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[820px]">
                  <thead>
                    <tr className="bg-slate-950/80 border-b border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-400">
                      <th className="py-3.5 px-4 whitespace-nowrap">Date of Complaint Registration</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Citizen Name</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Citizen Phone Number</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Complaint Department</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Location</th>
                      <th className="py-3.5 px-4 whitespace-nowrap text-center">Image</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Approval of Authority</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 text-xs">
                    {loading ? (
                      <tr>
                        <td colSpan={7} className="py-16 text-center text-slate-400">
                          <div className="inline-flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                            <span>Loading complaints...</span>
                          </div>
                        </td>
                      </tr>
                    ) : complaints.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-16 text-center text-slate-400">
                          No complaints have been registered yet.
                        </td>
                      </tr>
                    ) : (
                      complaints.map((item) => (
                        <tr
                          key={item.id}
                          className="hover:bg-slate-800/40 transition-colors align-middle"
                        >
                          <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[11px] text-slate-300">
                            {formatDate(item.registeredAt)}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-white">
                            {item.citizenName || 'Not provided'}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[11px] text-indigo-200">
                            {item.citizenPhone || 'Not provided'}
                          </td>
                          <td className="py-3.5 px-4 text-slate-200">
                            {item.department || item.category || 'Not specified'}
                          </td>
                          <td className="py-3.5 px-4 text-slate-300 max-w-[240px]">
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
                                className="inline-flex rounded-xl overflow-hidden border border-slate-700 hover:border-indigo-400 transition-colors"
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
                              <span className="inline-flex items-center gap-1 text-[10px] text-slate-500 font-mono">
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
                                className={`text-[11px] font-bold px-2.5 py-1.5 rounded-xl border bg-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer disabled:opacity-50 ${statusStyles[item.approvalStatus] || statusStyles.Pending}`}
                              >
                                <option value="Pending" className="bg-slate-950 text-amber-300">
                                  Pending Authority Approval
                                </option>
                                <option value="Approved" className="bg-slate-950 text-emerald-300">
                                  Approved
                                </option>
                                <option value="Rejected" className="bg-slate-950 text-rose-300">
                                  Rejected
                                </option>
                              </select>
                              {updatingId === item.id && (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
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
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative max-w-3xl w-full bg-slate-900 border border-slate-700 rounded-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="absolute top-3 right-3 w-9 h-9 rounded-full bg-slate-950/80 hover:bg-slate-800 border border-slate-700 text-white flex items-center justify-center"
              aria-label="Close image preview"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={previewImage.src}
              alt={previewImage.alt}
              className="w-full max-h-[80vh] object-contain bg-slate-950"
            />
          </div>
        </div>
      )}
    </div>
  );
};
