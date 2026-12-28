import React, { useState, useEffect } from 'react';
import { 
  Phone, PhoneCall, PhoneIncoming, PhoneOff, AlertTriangle, 
  CheckCircle2, Copy, Trash2, RefreshCw, Volume2, ShieldAlert, 
  HelpCircle, Settings, Play, Check, ExternalLink, ArrowRight,
  Radio, Clock, Filter, Search, UserCheck
} from 'lucide-react';
import { Report } from '../types';

interface TelephonyNumber {
  id: string;
  provider: string;
  phoneNumber: string;
  country: string;
  status: string;
  purchasedAt: number;
  providerNumberId: string;
  isMock: boolean;
  capabilities?: { voice: boolean; sms: boolean };
  voiceUrl?: string;
}

interface ExistingAccountNumber {
  sid: string;
  phoneNumber: string;
  friendlyName: string;
  voiceUrl?: string;
  capabilities: { voice: boolean; sms: boolean };
}

interface CallLog {
  id: string;
  callSid: string;
  fromNumber: string;
  toNumber: string;
  direction: string;
  status: string;
  duration: number;
  recordingUrl?: string;
  transcript?: string;
  category: string;
  ivrDigits?: string;
  priority: 'Normal' | 'High' | 'CRITICAL';
  createdAt: number;
}

interface CallComplaint {
  id: string;
  callId: string;
  docketId: string;
  callerNumber: string;
  category: string;
  subcategory?: string;
  mode: string;
  description: string;
  recordingUrl?: string;
  urgencyLevel: 'Low' | 'Medium' | 'High' | 'CRITICAL';
  locationAddress: string;
  status: string;
  departmentCode: string;
  departmentName: string;
  createdAt: number;
}

interface TelephonyStats {
  totalCalls: number;
  answeredCalls: number;
  missedCalls: number;
  totalComplaints: number;
  emergencyAlerts: number;
  activeNumber: TelephonyNumber | null;
  mode: 'live' | 'mock';
  providerName: string;
  hasCredentials: boolean;
}

interface AvailableNumber {
  phoneNumber: string;
  friendlyName: string;
  locality?: string;
  region?: string;
  country: string;
  capabilities: { voice: boolean; sms: boolean };
}

interface TelephonyDashboardProps {
  onSyncReport?: (newReport: Report) => void;
  onOpenHistory?: () => void;
  authToken?: string | null;
  onUnauthorized?: () => void;
}

export const TelephonyDashboard: React.FC<TelephonyDashboardProps> = ({
  onSyncReport,
  onOpenHistory,
  authToken,
  onUnauthorized
}) => {
  const [stats, setStats] = useState<TelephonyStats | null>(null);
  const [calls, setCalls] = useState<CallLog[]>([]);
  const [complaints, setComplaints] = useState<CallComplaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [copied, setCopied] = useState(false);

  // Number Provisioning State (US default, IN optional)
  const [selectedCountry, setSelectedCountry] = useState('US');
  const [voiceWebhookInput, setVoiceWebhookInput] = useState('');
  const [activeWebhookInput, setActiveWebhookInput] = useState('');
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [startupCheck, setStartupCheck] = useState<any>(null);
  const [existingOtherNumbers, setExistingOtherNumbers] = useState<ExistingAccountNumber[]>([]);
  const [availableNumbers, setAvailableNumbers] = useState<AvailableNumber[]>([]);
  const [searchingNumbers, setSearchingNumbers] = useState(false);
  const [purchasingNumber, setPurchasingNumber] = useState<string | null>(null);
  const [adoptingSid, setAdoptingSid] = useState<string | null>(null);
  const [releasingNumber, setReleasingNumber] = useState(false);
  const [showNumberPicker, setShowNumberPicker] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // In-App Confirmation Modal State (avoids window.confirm inside iframes)
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    isDanger: boolean;
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Filters
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Simulator State
  const [showSimulator, setShowSimulator] = useState(false);
  const [simPhone, setSimPhone] = useState('+1 415 555 0199');
  const [simDigit, setSimDigit] = useState('1');
  const [simCategory, setSimCategory] = useState('Road/Pavement');
  const [simDescription, setSimDescription] = useState('Large crater and asphalt rupture causing severe bicycle traffic hazard near Periyar bus stand.');
  const [simLocation, setSimLocation] = useState('Periyar Central Bus Stand Junction, Ward 12');
  const [simulating, setSimulating] = useState(false);

  // Setup Guide Modal
  const [showSetupGuide, setShowSetupGuide] = useState(false);
  const [statusInfo, setStatusInfo] = useState<any>(null);

  const getAuthHeaders = (includeJson = false): HeadersInit => {
    const headers: Record<string, string> = {};
    if (includeJson) headers['Content-Type'] = 'application/json';
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    return headers;
  };

  const fetchTelephonyData = async (isSilent = false) => {
    if (!authToken) return;
    if (!isSilent) setRefreshing(true);
    try {
      const headers = getAuthHeaders();
      const [statsRes, callsRes, complaintsRes, statusRes, startupRes] = await Promise.all([
        fetch('/api/telephony/stats', { headers }),
        fetch('/api/telephony/calls', { headers }),
        fetch('/api/telephony/complaints', { headers }),
        fetch('/api/telephony/status', { headers }),
        fetch('/api/telephony/startup-check', { headers })
      ]);

      if ([statsRes, callsRes, complaintsRes, statusRes, startupRes].some((r) => r.status === 401 || r.status === 403)) {
        if (onUnauthorized) onUnauthorized();
        return;
      }

      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData);
        if (statsData?.activeNumber) {
          setActiveWebhookInput(statsData.activeNumber.voiceUrl || '');
        }
      }
      if (callsRes.ok) {
        const callsData = await callsRes.json();
        setCalls(callsData.calls || []);
      }
      if (complaintsRes.ok) {
        const complaintsData = await complaintsRes.json();
        setComplaints(complaintsData.complaints || []);
      }
      if (statusRes.ok) {
        const sData = await statusRes.json();
        setStatusInfo(sData);
      }
      if (startupRes.ok) {
        const scData = await startupRes.json();
        setStartupCheck(scData);
      }
    } catch (err) {
      console.error('Failed to fetch telephony data', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchTelephonyData();
    const interval = setInterval(() => {
      fetchTelephonyData(true);
    }, 8000);
    return () => clearInterval(interval);
  }, [authToken]);

  const handleCopyNumber = (num: string) => {
    navigator.clipboard?.writeText(num)?.catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Step 2a-2c: Check existing account numbers before searching available numbers
  const handleGetMunicGuardNumber = async () => {
    setSearchingNumbers(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    setExistingOtherNumbers([]);
    setAvailableNumbers([]);
    setShowNumberPicker(false);

    try {
      const res = await fetch('/api/telephony/number/inspect', {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({ country: selectedCountry })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to inspect or search Twilio numbers');

      if (data.outcome === 'found_munic_guard') {
        setSuccessMessage(data.message);
        await fetchTelephonyData();
        return;
      }

      if (data.outcome === 'found_other_numbers') {
        setExistingOtherNumbers(data.otherNumbers || []);
        setSuccessMessage(data.message);
        return;
      }

      if (data.outcome === 'available_numbers') {
        setAvailableNumbers(data.numbers || []);
        setShowNumberPicker(true);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error checking Twilio numbers');
    } finally {
      setSearchingNumbers(false);
    }
  };

  const handleAdoptExistingNumber = async (sid: string, phoneNumber: string) => {
    setAdoptingSid(sid);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/telephony/number/adopt', {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          sid,
          country: selectedCountry,
          voiceUrl: voiceWebhookInput.trim()
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to assign existing number');

      setExistingOtherNumbers([]);
      setSuccessMessage(`Existing number ${phoneNumber} is now assigned to Munic Guard.`);
      await fetchTelephonyData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Error adopting existing number');
    } finally {
      setAdoptingSid(null);
    }
  };

  const executePurchaseNumber = async (phoneNumber: string) => {
    setPurchasingNumber(phoneNumber);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/telephony/number/purchase', {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          phoneNumber,
          country: selectedCountry,
          voiceUrl: voiceWebhookInput.trim()
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to purchase number');

      setSuccessMessage(`Dedicated number ${phoneNumber} successfully provisioned for Munic Guard!`);
      setShowNumberPicker(false);
      await fetchTelephonyData();
      setTimeout(() => setSuccessMessage(null), 5000);
    } catch (err: any) {
      setErrorMessage(err.message || 'Error purchasing number');
    } finally {
      setPurchasingNumber(null);
    }
  };

  const requestPurchaseNumber = (phoneNumber: string) => {
    setConfirmDialog({
      title: 'Confirm Number Purchase',
      message: `Purchase ${phoneNumber} exclusively for Munic Guard? It will be saved with friendlyName "Munic Guard".`,
      confirmLabel: 'Confirm Purchase',
      isDanger: false,
      onConfirm: () => executePurchaseNumber(phoneNumber)
    });
  };

  const handleSaveWebhookUrl = async () => {
    if (!stats?.activeNumber) return;
    setSavingWebhook(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/telephony/number/webhook', {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          providerNumberId: stats.activeNumber.providerNumberId,
          voiceUrl: activeWebhookInput.trim()
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to update Voice webhook URL');
      setSuccessMessage(data.message);
      await fetchTelephonyData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Error updating Voice webhook URL');
    } finally {
      setSavingWebhook(false);
    }
  };

  const executeReleaseNumber = async () => {
    if (!stats?.activeNumber) return;
    setReleasingNumber(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/telephony/number/release', {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({ providerNumberId: stats.activeNumber.providerNumberId })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to release number');

      setSuccessMessage(data.message || 'Munic Guard virtual number released successfully.');
      await fetchTelephonyData();
      setTimeout(() => setSuccessMessage(null), 5000);
    } catch (err: any) {
      setErrorMessage(err.message || 'Error releasing number');
    } finally {
      setReleasingNumber(false);
    }
  };

  const handleReleaseNumber = () => {
    if (!stats?.activeNumber) return;
    setConfirmDialog({
      title: 'Release Munic Guard Number',
      message: `Release ${stats.activeNumber.phoneNumber}? Only the number named "Munic Guard" will be released via the Twilio API and updated in your records.`,
      confirmLabel: 'Release Number',
      isDanger: true,
      onConfirm: executeReleaseNumber
    });
  };

  const handleRunSimulator = async () => {
    setSimulating(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/telephony/simulate-call', {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          fromNumber: simPhone,
          digit: simDigit,
          complaintCategory: simCategory,
          voiceDescription: simDescription,
          location: simLocation,
          recordingDuration: Math.floor(18 + Math.random() * 25)
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Simulation failed');

      setSuccessMessage(`Test call simulation completed! Call logged (SID: ${data.callSid}) and docket ${data.docketId} created.`);
      setShowSimulator(false);
      await fetchTelephonyData();

      // Sync into Munic Guard Reports state so it appears in the Excel Sheet!
      if (onSyncReport && data.complaint) {
        const c = data.complaint;
        const newReport: Report = {
          id: c.docketId,
          mode: c.mode as any,
          category: c.category as any,
          description: c.description,
          images: [],
          location: {
            manualAddress: c.locationAddress
          },
          status: 'Submitted' as any,
          timestamp: c.createdAt,
          urgencyLevel: c.urgencyLevel,
          reporterName: 'Telephony Caller',
          bookingSource: 'IVR_BUTTON_PHONE',
          callerPhoneNumber: c.callerNumber,
          ivrDocketNumber: c.docketId,
          dialpadTrail: `Dialed dedicated number -> Keypad Option ${simDigit} -> Voice Recorded`,
          aiAnalysis: `Telephony grievance logged via dedicated hotline. Audio recording verified and stored.`,
          department: {
            name: c.departmentName,
            code: c.departmentCode,
            email: 'helpline@municguard.gov.in',
            designation: 'Municipal Intake Officer',
            jurisdiction: 'IVR Telephony Grievance Section'
          }
        };
        onSyncReport(newReport);
      }

      setTimeout(() => setSuccessMessage(null), 5000);
    } catch (err: any) {
      setErrorMessage(err.message || 'Error during call simulation');
    } finally {
      setSimulating(false);
    }
  };

  const emergencyCalls = calls.filter(c => c.priority === 'CRITICAL' || c.category === 'Emergency Assistance');

  const filteredCalls = calls.filter(c => {
    if (categoryFilter !== 'all' && c.category !== categoryFilter) return false;
    if (priorityFilter !== 'all' && c.priority !== priorityFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchNum = c.fromNumber?.toLowerCase().includes(q);
      const matchSid = c.callSid?.toLowerCase().includes(q);
      const matchCat = c.category?.toLowerCase().includes(q);
      const matchTrans = c.transcript?.toLowerCase().includes(q);
      if (!matchNum && !matchSid && !matchCat && !matchTrans) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-12">
      {/* Top Banner & Control Center Header */}
      <div className="mg-card text-slate-900 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-lg text-[9.5px] font-mono font-semibold uppercase tracking-wider bg-blue-50 text-blue-800 border border-blue-100">
                Cloud Telephony IVR
              </span>
              {stats?.mode === 'mock' ? (
                <span className="px-2.5 py-0.5 rounded-lg text-[9.5px] font-mono font-semibold uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                  Mock / Sandbox Mode
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-lg text-[9.5px] font-mono font-semibold uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                  Live Carrier API
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold uppercase tracking-tight mt-2.5 text-slate-900">
              Munic <span className="text-blue-700">Guard</span> Telephony
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 max-w-md">
              Automated virtual hotline for non-smartphone citizens, rural callers, and voice grievance dispatch.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setShowSimulator(true)}
              className="bg-blue-700 hover:bg-blue-800 text-white font-semibold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-colors shadow-xs"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Test IVR Call</span>
            </button>

            <button
              onClick={() => setShowSetupGuide(true)}
              className="bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-700 font-semibold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 border border-slate-200 transition-colors"
              title="Provider Webhook & Twilio Setup Guide"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Setup Guide</span>
            </button>

            <button
              onClick={() => fetchTelephonyData()}
              disabled={refreshing}
              className="p-2 rounded-xl bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200 transition-colors"
              title="Refresh Telephony Logs"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-blue-700' : ''}`} />
            </button>
          </div>
        </div>

        {/* Notifications & Alert Feedbacks */}
        {errorMessage && (
          <div className="mt-4 p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <strong>Telephony Alert:</strong> {errorMessage}
            </div>
            <button onClick={() => setErrorMessage(null)} className="text-red-600 hover:text-red-900 font-bold">&times;</button>
          </div>
        )}

        {successMessage && (
          <div className="mt-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <strong>Success:</strong> {successMessage}
            </div>
            <button onClick={() => setSuccessMessage(null)} className="text-emerald-600 hover:text-emerald-900 font-bold">&times;</button>
          </div>
        )}
      </div>

      {/* Section 0: Startup Check (Twilio API Key & Account Status) */}
      <div className="mg-card p-5 sm:p-6 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-tight text-slate-900">Munic Guard Number Setup — Startup Check</h3>
            <p className="text-xs text-slate-500">
              {startupCheck?.mockMode
                ? 'MOCK_MODE=true is active — Twilio calls are skipped and unique simulated numbers are generated for free.'
                : startupCheck?.account
                ? 'Twilio API Key verified via client.api.accounts(TWILIO_ACCOUNT_SID).fetch().'
                : 'Checks TWILIO_ACCOUNT_SID (AC...), TWILIO_API_KEY_SID (SK...), and TWILIO_API_KEY_SECRET.'}
            </p>
          </div>
          <a
            href="/number-setup/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-blue-700 hover:underline flex items-center gap-1 whitespace-nowrap"
          >
            <span>Open HTML/JS Setup Page</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        {/* Env Var Validation Feedback */}
        {startupCheck?.env?.checks && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            {(['TWILIO_ACCOUNT_SID', 'TWILIO_API_KEY_SID', 'TWILIO_API_KEY_SECRET'] as const).map((key) => {
              const state = startupCheck.env.checks[key];
              const isOk = state === 'ok';
              return (
                <div key={key} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <div className="font-mono text-[11px] font-bold text-slate-800">{key}</div>
                  <div className={`text-[11px] font-semibold mt-0.5 ${isOk ? 'text-emerald-700' : startupCheck.mockMode ? 'text-amber-700' : 'text-red-700'}`}>
                    {isOk
                      ? 'Valid'
                      : state === 'wrong_prefix'
                      ? key === 'TWILIO_ACCOUNT_SID'
                        ? 'Wrong prefix (must start with AC)'
                        : 'Wrong prefix (must start with SK)'
                      : startupCheck.mockMode
                      ? 'Missing (skipped in MOCK_MODE)'
                      : 'Missing in .env'}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Startup Account Status or Missing Env Error */}
        {startupCheck?.account ? (
          <div className="flex flex-wrap items-center gap-5 pt-2 border-t border-slate-100 text-xs text-slate-700">
            <div>
              <span className="text-slate-400">Account:</span>{' '}
              <strong className="text-slate-900">{startupCheck.account.friendlyName}</strong>
            </div>
            <div>
              <span className="text-slate-400">Status:</span>{' '}
              <strong className="uppercase text-emerald-700">{startupCheck.account.status}</strong>
            </div>
            <div>
              <span className="text-slate-400">Type:</span>{' '}
              <strong className="text-slate-900">{startupCheck.account.type}</strong>
            </div>
          </div>
        ) : startupCheck?.error && !startupCheck?.mockMode ? (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
            <strong>Startup Check:</strong> {startupCheck.error} To test the full UI without Twilio credentials, set <code className="font-mono bg-red-100 px-1 rounded">MOCK_MODE=true</code> in <code className="font-mono bg-red-100 px-1 rounded">.env</code>.
          </div>
        ) : null}
      </div>

      {/* Section 1: Dedicated Number Provisioning Card */}
      <div className="mg-card p-5 sm:p-6 relative overflow-hidden">
        <div className="flex flex-col gap-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
              <span>{stats?.activeNumber ? 'Active Munic Guard Number' : 'No Active Virtual Number'}</span>
              <span aria-hidden="true">/</span>
              <span>Provider: {stats?.providerName || 'Twilio API Key'}</span>
            </div>

            {stats?.activeNumber ? (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-3xl font-black text-slate-900 tracking-tight font-mono tabular-nums">
                      {stats.activeNumber.phoneNumber}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 mt-1.5 font-mono">
                      <span>Voice: {stats.activeNumber.capabilities?.voice !== false ? 'Enabled' : 'No'}</span>
                      <span>&bull;</span>
                      <span>SMS: {stats.activeNumber.capabilities?.sms !== false ? 'Enabled' : 'No'}</span>
                      <span>&bull;</span>
                      <span>Country: {stats.activeNumber.country}</span>
                      <span>&bull;</span>
                      <span>Purchased: {new Date(stats.activeNumber.purchasedAt).toLocaleDateString()}</span>
                      <span>&bull;</span>
                      <span className="truncate max-w-[180px]">SID: {stats.activeNumber.providerNumberId}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyNumber(stats.activeNumber!.phoneNumber)}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 border border-slate-200 transition-colors"
                    >
                      {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-600" />}
                      <span>{copied ? 'Copied!' : 'Copy Number'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleReleaseNumber}
                      disabled={releasingNumber}
                      className="bg-red-50 hover:bg-red-100 text-red-700 font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 border border-red-200 transition-colors"
                      title="Release ONLY the number named Munic Guard"
                    >
                      <Trash2 className="w-4 h-4 text-red-600" />
                      <span>{releasingNumber ? 'Releasing...' : 'Release Number'}</span>
                    </button>
                  </div>
                </div>

                {/* Optional Voice Webhook URL editor (HTTP POST) */}
                <div className="pt-4 border-t border-slate-100">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Voice webhook URL (optional, HTTP POST)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="url"
                      value={activeWebhookInput}
                      onChange={(e) => setActiveWebhookInput(e.target.value)}
                      placeholder="https://your-domain.com/api/telephony/voice/incoming"
                      className="flex-1 min-w-[200px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-mono text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={handleSaveWebhookUrl}
                      disabled={savingWebhook}
                      className="bg-blue-700 hover:bg-blue-800 text-white font-semibold px-4 py-2 rounded-xl text-xs transition-colors"
                    >
                      {savingWebhook ? 'Saving...' : 'Save Webhook'}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-bold uppercase tracking-tight text-slate-900">
                    Provision Dedicated Virtual Number for Munic Guard
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Checks your Twilio account first for an existing &ldquo;Munic Guard&rdquo; or trial number before searching available numbers.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Country</label>
                    <select
                      value={selectedCountry}
                      onChange={(e) => setSelectedCountry(e.target.value)}
                      className="w-full bg-white border border-slate-200 text-slate-800 font-semibold rounded-xl text-xs px-3.5 py-2.5"
                    >
                      <option value="US">United States (+1) — Default Prototype</option>
                      <option value="IN">India (+91) — Optional (Regulatory Bundle)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Voice webhook URL (optional, HTTP POST)
                    </label>
                    <input
                      type="url"
                      value={voiceWebhookInput}
                      onChange={(e) => setVoiceWebhookInput(e.target.value)}
                      placeholder="Leave empty or enter https://.../incoming"
                      className="w-full bg-white border border-slate-200 text-slate-800 rounded-xl text-xs px-3.5 py-2.5 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={handleGetMunicGuardNumber}
                    disabled={searchingNumbers}
                    className="bg-blue-700 hover:bg-blue-800 text-white font-semibold px-5 py-2.5 rounded-xl text-xs flex items-center gap-2 transition-colors shadow-xs"
                  >
                    {searchingNumbers ? <RefreshCw className="w-4 h-4 animate-spin" /> : <PhoneIncoming className="w-4 h-4" />}
                    <span>{searchingNumbers ? 'Checking Twilio Account...' : 'Get Munic Guard Number'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Step 2b: Existing other/trial numbers found on Twilio account */}
        {existingOtherNumbers.length > 0 && (
          <div className="mt-6 pt-5 border-t border-slate-100 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-tight text-slate-800">
              Existing Phone Number Found on Twilio Account (No Need to Buy a New One)
            </h4>
            <div className="grid grid-cols-1 gap-2.5">
              {existingOtherNumbers.map((num) => (
                <div
                  key={num.sid}
                  className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 flex items-center justify-between gap-3 flex-wrap"
                >
                  <div>
                    <div className="font-mono font-bold text-sm text-slate-900">{num.phoneNumber}</div>
                    <div className="text-[11px] text-slate-600">
                      Current Name: {num.friendlyName || 'Unnamed'} &middot; Voice: {num.capabilities.voice ? 'Yes' : 'No'} &middot; SMS: {num.capabilities.sms ? 'Yes' : 'No'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAdoptExistingNumber(num.sid, num.phoneNumber)}
                    disabled={adoptingSid === num.sid}
                    className="bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition-colors"
                  >
                    {adoptingSid === num.sid ? 'Assigning...' : 'Use this number for Munic Guard'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Step 2c: Selectable Available Numbers (limit 5) */}
        {showNumberPicker && (
          <div className="mt-6 pt-5 border-t border-slate-100">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-bold uppercase tracking-tight text-slate-700">
                Available Voice-Capable Local Numbers ({selectedCountry})
              </h4>
              <button
                type="button"
                onClick={() => setShowNumberPicker(false)}
                className="text-xs text-slate-500 hover:text-slate-700 font-bold"
              >
                Close &times;
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {availableNumbers.map((num) => (
                <div
                  key={num.phoneNumber}
                  className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200 hover:border-blue-300 flex items-center justify-between gap-3 transition-colors"
                >
                  <div>
                    <div className="font-mono font-bold text-sm text-slate-900">
                      {num.friendlyName || num.phoneNumber}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {[num.locality, num.region, num.country].filter(Boolean).join(', ')} &middot; Voice: {num.capabilities.voice ? 'Yes' : 'No'} &middot; SMS: {num.capabilities.sms ? 'Yes' : 'No'}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => requestPurchaseNumber(num.phoneNumber)}
                    disabled={Boolean(purchasingNumber)}
                    className="bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition-colors shrink-0"
                  >
                    {purchasingNumber === num.phoneNumber ? 'Buying...' : 'Buy this number'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Section 2: Key Telephony Analytics Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="mg-card p-4 hover:border-blue-300 transition-colors">
          <div className="flex items-center justify-between text-slate-500 mb-1.5">
            <span className="text-[10px] font-mono font-bold uppercase">Total Inbound</span>
            <PhoneIncoming className="w-4 h-4 text-blue-700" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {stats?.totalCalls ?? calls.length}
          </div>
          <div className="text-[9.5px] text-slate-500 mt-1">All helpline calls</div>
        </div>

        <div className="mg-card p-4 hover:border-emerald-300 transition-colors">
          <div className="flex items-center justify-between text-slate-600 mb-1.5">
            <span className="text-[10px] font-mono font-bold uppercase">Answered</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 font-mono tabular-nums">
            {stats?.answeredCalls ?? calls.filter(c => c.status === 'completed').length}
          </div>
          <div className="text-[9.5px] text-emerald-700 mt-1">IVR completed</div>
        </div>

        <div className="mg-card p-4 hover:border-amber-300 transition-colors">
          <div className="flex items-center justify-between text-slate-600 mb-1.5">
            <span className="text-[10px] font-mono font-bold uppercase">Missed / Drops</span>
            <PhoneOff className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-amber-700 font-mono tabular-nums">
            {stats?.missedCalls ?? calls.filter(c => c.status !== 'completed').length}
          </div>
          <div className="text-[9.5px] text-slate-500 mt-1">No input or hangup</div>
        </div>

        <div className="mg-card p-4 hover:border-blue-300 transition-colors">
          <div className="flex items-center justify-between text-slate-600 mb-1.5">
            <span className="text-[10px] font-mono font-bold uppercase">Complaints</span>
            <Volume2 className="w-4 h-4 text-blue-700" />
          </div>
          <div className="text-2xl font-bold text-blue-700 font-mono tabular-nums">
            {stats?.totalComplaints ?? complaints.length}
          </div>
          <div className="text-[9.5px] text-slate-500 mt-1">Voice complaints filed</div>
        </div>

        <div className="col-span-2 sm:col-span-1 bg-red-50/80 p-4 rounded-2xl border border-red-200 shadow-xs hover:border-red-300 transition-colors">
          <div className="flex items-center justify-between text-red-700 mb-1.5">
            <span className="text-[10px] font-mono font-bold uppercase">Emergency SOS</span>
            <ShieldAlert className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-2xl font-bold text-red-700 font-mono tabular-nums">
            {stats?.emergencyAlerts ?? emergencyCalls.length}
          </div>
          <div className="text-[9.5px] text-red-800 font-semibold mt-1">Keypad Option 3 Alerts</div>
        </div>
      </div>

      {/* Section 3: Prominent Emergency Alerts Section */}
      {emergencyCalls.length > 0 && (
        <div className="bg-red-50/80 text-slate-900 rounded-2xl p-5 border border-red-200 shadow-xs">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600"></span>
              <h3 className="text-sm font-bold uppercase tracking-tight text-red-900 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-red-600" />
                <span>High-Priority Emergency Voice Alerts ({emergencyCalls.length})</span>
              </h3>
            </div>
            <span className="text-[9.5px] font-mono font-semibold text-red-800 bg-white px-2.5 py-0.5 rounded-lg border border-red-200">
              Immediate Action Required
            </span>
          </div>

          <div className="space-y-3">
            {emergencyCalls.slice(0, 3).map((alert) => (
              <div 
                key={alert.id}
                className="bg-white border border-red-200/80 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-bold text-slate-900 text-sm tabular-nums">
                      Caller: {alert.fromNumber || 'Unlisted'}
                    </span>
                    <span className="text-slate-400 text-xs">&bull;</span>
                    <span className="text-xs text-slate-600 tabular-nums">
                      {new Date(alert.createdAt).toLocaleTimeString()} ({new Date(alert.createdAt).toLocaleDateString()})
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-red-600 text-white text-[9px] font-bold">
                      CRITICAL
                    </span>
                  </div>
                  <p className="text-xs text-slate-700">
                    {alert.transcript || 'Emergency message recorded. Urgent field team response recommended.'}
                  </p>
                  {alert.recordingUrl && (
                    <div className="pt-2">
                      <audio controls src={alert.recordingUrl} className="h-8 max-w-xs w-full" preload="none" />
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => {
                      if (onOpenHistory) onOpenHistory();
                    }}
                    className="bg-red-600 hover:bg-red-700 text-white font-semibold text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-colors shadow-xs"
                  >
                    <span>View in Incident Records</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <p className="text-[10.5px] text-red-800 mt-3">
            * Note: Callers pressing Option 3 receive an immediate voice prompt reminding them to also dial national emergency dispatch 112 if life is in imminent danger.
          </p>
        </div>
      )}

      {/* Section 4: Interactive Test Call Simulator (Modal / Collapsible) */}
      {showSimulator && (
        <div className="mg-card text-slate-900 p-6">
          <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-base font-bold uppercase tracking-tight text-slate-900 flex items-center gap-2">
                <Radio className="w-5 h-5 text-blue-700" />
                <span>Munic Guard Helpline Test Simulator</span>
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Simulate an incoming call without dialing from a mobile device. Tests keypad selection, voice note recording, and complaint logging.
              </p>
            </div>
            <button
              onClick={() => setShowSimulator(false)}
              className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-500 hover:text-slate-900 font-bold text-lg flex items-center justify-center transition-colors"
            >
              &times;
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">
                Caller Phone Number (Simulated)
              </label>
              <input
                type="text"
                value={simPhone}
                onChange={(e) => setSimPhone(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 font-mono"
                placeholder="+91 98401 12345"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">
                IVR DTMF Keypad Selection
              </label>
              <select
                value={simDigit}
                onChange={(e) => setSimDigit(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 font-semibold"
              >
                <option value="1">Press 1 – Municipal Complaint (Roads, Water, Lighting, Drainage)</option>
                <option value="2">Press 2 – Public Safety Issue (Suspicious, Vandalism, Hazard)</option>
                <option value="3">Press 3 – Emergency Assistance (Critical SOS Alert)</option>
                <option value="4">Press 4 – Speak to Support / Inquiry</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">
                Grievance Category
              </label>
              <select
                value={simCategory}
                onChange={(e) => setSimCategory(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 font-semibold"
              >
                <option value="Road/Pavement">Road/Pavement (Potholes, broken tarmac)</option>
                <option value="Street Lamp">Street Lamp (Broken light pole, dark street)</option>
                <option value="Water Tank">Water Tank / Pipeline Leakage</option>
                <option value="Sewage/Drainage">Sewage Overflow / Blocked Gutter</option>
                <option value="Suspicious Activity">Public Safety / Suspicious Activity</option>
                <option value="Other Concern">Other Municipal Grievance</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">
                Location Landmark (Mentioned by Caller)
              </label>
              <input
                type="text"
                value={simLocation}
                onChange={(e) => setSimLocation(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900"
                placeholder="e.g. Gandhi Main Road Junction, Ward 12"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-slate-700 font-semibold mb-1.5">
                Caller Voice Transcript / Description
              </label>
              <textarea
                value={simDescription}
                onChange={(e) => setSimDescription(e.target.value)}
                rows={2}
                className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 text-xs"
                placeholder="Describe the complaint spoken into the phone..."
              />
            </div>
          </div>

          <div className="mt-5 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowSimulator(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleRunSimulator}
              disabled={simulating}
              className="bg-blue-700 hover:bg-blue-800 text-white font-semibold px-6 py-2.5 rounded-xl flex items-center gap-2 transition-colors shadow-xs"
            >
              {simulating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-white" />}
              <span>{simulating ? 'Processing Call Workflow...' : 'Execute Test Call & Record'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Section 5: Recent Call History & Audio Recordings Table */}
      <div className="mg-card overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold uppercase tracking-tight text-slate-900">
              Helpline Call Records ({filteredCalls.length})
            </h3>
            <p className="text-xs text-slate-600">
              Live call logs received at the virtual Munic Guard telephone number.
            </p>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search caller..."
                className="pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs bg-white focus:border-blue-700 focus:outline-none w-36 sm:w-44"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white font-medium focus:border-blue-700 focus:outline-none"
            >
              <option value="all">All Categories</option>
              <option value="Municipal Problem">Municipal Problem (Key 1)</option>
              <option value="Public Safety">Public Safety (Key 2)</option>
              <option value="Emergency Assistance">Emergency (Key 3)</option>
              <option value="Support">Support (Key 4)</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white font-medium focus:border-blue-700 focus:outline-none"
            >
              <option value="all">All Priorities</option>
              <option value="Normal">Normal</option>
              <option value="High">High</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
          </div>
        </div>

        {/* Call Logs Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-blue-50/70 border-b border-blue-100 text-blue-900 font-mono text-[10px] uppercase">
                <th className="py-3 px-4">Date / Time</th>
                <th className="py-3 px-4">Caller Number</th>
                <th className="py-3 px-4">Category / Key</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Duration</th>
                <th className="py-3 px-4">Voice Audio</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-sans">
              {filteredCalls.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <Phone className="w-8 h-8 mx-auto text-slate-300 mb-2 opacity-50" />
                    <p className="font-medium text-slate-600">No call records matching filter</p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Click "Test IVR Call" above to simulate an incoming call, or dial the virtual number.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredCalls.map((call) => (
                  <tr key={call.id} className="hover:bg-blue-50/40 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-slate-600 tabular-nums">
                      <div>{new Date(call.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                      <div className="text-[10px] text-slate-500">{new Date(call.createdAt).toLocaleDateString()}</div>
                    </td>

                    <td className="py-3 px-4 font-mono font-bold text-slate-900 tabular-nums">
                      {call.fromNumber || 'Private Number'}
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{call.category}</div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        Keypad: {call.ivrDigits ? `Option ${call.ivrDigits}` : 'Direct'}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase tracking-wider border ${
                        call.priority === 'CRITICAL'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : call.priority === 'High'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}>
                        {call.priority}
                      </span>
                    </td>

                    <td className="py-3 px-4 font-mono text-slate-600 tabular-nums">
                      {call.duration ? `${call.duration}s` : '--'}
                    </td>

                    <td className="py-3 px-4">
                      {call.recordingUrl ? (
                        <audio 
                          controls 
                          src={call.recordingUrl} 
                          className="h-7 w-36 sm:w-44" 
                          preload="none" 
                        />
                      ) : (
                        <span className="text-slate-400 text-[10px]">No audio</span>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                        call.status === 'completed'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : call.status === 'in-progress'
                          ? 'bg-blue-50 text-blue-800 border-blue-200'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}>
                        {call.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 6: Voice Complaints Synced Table */}
      <div className="mg-card p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold uppercase tracking-tight text-slate-900">
              Registered Telephony Complaints ({complaints.length})
            </h3>
            <p className="text-xs text-slate-600">
              Complaints created from citizen voice recordings via the virtual hotline.
            </p>
          </div>

          <button
            onClick={() => {
              if (onOpenHistory) onOpenHistory();
            }}
            className="text-xs font-semibold text-blue-700 hover:text-blue-900 flex items-center gap-1"
          >
            <span>View All Complaints</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-3">
          {complaints.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              <p className="text-xs">No telephony complaints registered yet.</p>
            </div>
          ) : (
            complaints.slice(0, 5).map((comp) => (
              <div 
                key={comp.id}
                className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200 hover:border-blue-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-800 border border-blue-100 font-mono font-bold text-[10px]">
                      {comp.docketId}
                    </span>
                    <span className="font-bold text-slate-900 text-xs">
                      {comp.category}
                    </span>
                    <span className="text-slate-400 text-xs">&bull;</span>
                    <span className="text-[10px] text-slate-500 font-mono tabular-nums">
                      Caller: {comp.callerNumber}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">
                    {comp.description}
                  </p>
                  <div className="text-[10px] text-slate-500">
                    <strong>Routed to:</strong> {comp.departmentName}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider border ${
                    comp.urgencyLevel === 'CRITICAL'
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : comp.urgencyLevel === 'High'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  }`}>
                    {comp.urgencyLevel}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Setup Guide Modal */}
      {showSetupGuide && (
        <div className="fixed inset-0 z-[120] bg-slate-900/50 backdrop-blur-sm p-4 sm:p-6 flex items-center justify-center">
          <div className="mg-modal max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <h3 className="text-base font-bold uppercase tracking-tight text-slate-900">
                Telephony Setup &amp; Webhook Guide
              </h3>
              <button
                onClick={() => setShowSetupGuide(false)}
                className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-500 hover:text-slate-800 font-bold text-lg flex items-center justify-center transition-colors"
              >
                &times;
              </button>
            </div>

            <div className="text-xs text-slate-600 space-y-3 leading-relaxed">
              <div className="bg-slate-50/70 p-3.5 rounded-xl border border-slate-200">
                <div className="font-bold text-slate-800 mb-1.5">Incoming Voice Webhook URL:</div>
                <div className="font-mono bg-white p-2.5 rounded-lg border border-slate-200 text-[11px] select-all break-all text-blue-700">
                  {statusInfo?.voiceWebhookUrl || 'https://<your-domain>/api/telephony/voice/incoming'}
                </div>
                <p className="text-[10px] text-slate-500 mt-1.5">
                  HTTP Method: <strong>POST</strong>. Point your carrier (Twilio, Exotel, Plivo) phone number voice webhook to this URL.
                </p>
              </div>

              <div className="bg-slate-50/70 p-3.5 rounded-xl border border-slate-200">
                <div className="font-bold text-slate-800 mb-1.5">Status Callback Webhook URL:</div>
                <div className="font-mono bg-white p-2.5 rounded-lg border border-slate-200 text-[11px] select-all break-all text-blue-700">
                  {statusInfo?.statusCallbackUrl || 'https://<your-domain>/api/telephony/voice/status'}
                </div>
              </div>

              <div>
                <h4 className="font-bold uppercase tracking-tight text-slate-900 mb-1.5">Environment Variables in .env:</h4>
                <pre className="bg-slate-50 text-slate-800 border border-slate-200 p-3.5 rounded-xl font-mono text-[10px] overflow-x-auto">
{`TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_API_KEY_SID=SKxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_API_KEY_SECRET=your_api_key_secret_here
MOCK_MODE=true
PORT=3000`}
                </pre>
              </div>

              <div>
                <h4 className="font-bold uppercase tracking-tight text-slate-900 mb-1.5">Setup &amp; Live Testing Steps:</h4>
                <ol className="list-decimal pl-4 space-y-1 text-slate-600">
                  <li>Copy <code className="font-mono bg-slate-100 px-1 rounded">.env.example</code> to <code className="font-mono bg-slate-100 px-1 rounded">.env</code> with <code className="font-mono bg-slate-100 px-1 rounded">MOCK_MODE=true</code> to test free.</li>
                  <li>Switch <code className="font-mono bg-slate-100 px-1 rounded">MOCK_MODE=false</code> and add your Twilio Account SID (<code className="font-mono bg-slate-100 px-1 rounded">AC...</code>), API Key SID (<code className="font-mono bg-slate-100 px-1 rounded">SK...</code>), and Secret.</li>
                  <li>Choose US (or IN with Regulatory Bundle) and click &ldquo;Get Munic Guard Number&rdquo;.</li>
                </ol>
              </div>
            </div>

            <button
              onClick={() => setShowSetupGuide(false)}
              className="w-full bg-blue-700 hover:bg-blue-800 text-white font-semibold py-2.5 rounded-xl text-xs uppercase tracking-wider transition-colors shadow-xs"
            >
              Close Setup Guide
            </button>
          </div>
        </div>
      )}

      {/* Custom In-App Confirmation Modal (safe inside iframes) */}
      {confirmDialog && (
        <div className="fixed inset-0 z-[130] bg-slate-900/50 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="mg-modal max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold uppercase tracking-tight text-slate-900">{confirmDialog.title}</h3>
            <p className="text-xs text-slate-600 leading-relaxed">{confirmDialog.message}</p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const action = confirmDialog.onConfirm;
                  setConfirmDialog(null);
                  await action();
                }}
                className={`px-4 py-2 rounded-xl text-xs font-semibold text-white transition-colors shadow-xs ${
                  confirmDialog.isDanger
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-blue-700 hover:bg-blue-800'
                }`}
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
