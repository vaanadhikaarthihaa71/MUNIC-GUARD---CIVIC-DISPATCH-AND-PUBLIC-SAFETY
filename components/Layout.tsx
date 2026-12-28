import React, { useState } from 'react';
import { AppTab } from '../types';
import { Phone, PhoneIncoming, FileSpreadsheet, LogOut, Shield, Share2, Check, Compass, FileEdit } from 'lucide-react';
import { UserSession } from './LoginPage';
import { BrandLockup, BRAND_TAGLINE } from './BrandLockup';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  currentUser?: UserSession | null;
  onLogout?: () => void;
  reportCount?: number;
  onOpenIVR?: () => void;
}

const Layout: React.FC<LayoutProps> = ({ children, activeTab, onTabChange, currentUser, onLogout, onOpenIVR }) => {
  const [showManifesto, setShowManifesto] = useState(false);
  const isAdmin = currentUser?.role === 'admin';

  const [shareCopied, setShareCopied] = useState(false);

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try { await navigator.share({ title: `Munic Guard - ${BRAND_TAGLINE}`, url }); return; } catch {}
    }
    try {
      await navigator.clipboard?.writeText(url);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const handleSOS = () => {
    onTabChange('emergency');
  };

  return (
    <div className="flex flex-col h-screen w-full max-w-md mx-auto bg-white sm:border-x sm:border-slate-200/80 sm:shadow-[0_0_40px_-15px_rgba(15,23,42,0.08)] relative overflow-hidden">
      <header className="safe-top bg-white border-b border-slate-200/80 px-4 py-3 flex justify-between items-center gap-2 shrink-0 z-40">
        <BrandLockup
          variant="inline"
          size="sm"
          showTagline={false}
          onClick={() => setShowManifesto(true)}
          subtitle={currentUser?.name ? `${currentUser.name}${isAdmin ? ' · Admin' : ''}` : undefined}
        />

        <div className="flex items-center gap-1.5 shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={() => onTabChange('telephony')}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold border transition-all ${
                activeTab === 'telephony'
                  ? 'bg-blue-700 text-white border-blue-700 shadow-sm'
                  : 'bg-blue-50/80 text-blue-800 border-blue-200/80 hover:bg-blue-100'
              }`}
              title="Telephony Administration & Call Management"
            >
              <PhoneIncoming className="w-3.5 h-3.5 text-current" />
              <span>Admin</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSOS}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border transition-all ${
              activeTab === 'emergency'
                ? 'bg-blue-900 text-white border-blue-900 shadow-sm'
                : 'bg-red-600 hover:bg-red-700 text-white border-red-600 shadow-sm'
            }`}
          >
            SOUNDS
          </button>

          <button
            type="button"
            onClick={handleShare}
            className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-all ${
              shareCopied
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-white border-slate-200 text-blue-700 hover:bg-blue-50 hover:border-blue-200'
            }`}
            title={shareCopied ? 'Link copied' : 'Share'}
          >
            {shareCopied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="w-8 h-8 rounded-lg bg-white hover:bg-red-50 border border-slate-200 hover:border-red-200 flex items-center justify-center text-slate-600 hover:text-red-600 transition-all"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* Municipal Helpline Contact Bar (preserved as approved) */}
      <div className="helpline-bar px-2.5 sm:px-3 py-2 flex items-center justify-between gap-1.5 sm:gap-2 z-30 shrink-0 overflow-hidden">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <div className="relative w-7 h-7 flex items-center justify-center shrink-0">
            <span className="helpline-ring" aria-hidden="true"></span>
            <span className="helpline-ring helpline-ring-delay" aria-hidden="true"></span>
            <div className="relative w-6 h-6 rounded-full bg-white flex items-center justify-center shadow-sm">
              <Phone className="w-3 h-3 text-[#183496] fill-[#183496]" />
            </div>
          </div>
          <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 text-white whitespace-nowrap overflow-hidden">
            <span className="text-[10px] sm:text-[11px] font-bold text-white tracking-tight shrink-0">Helpline:</span>
            <button
              type="button"
              onClick={() => {
                if (onOpenIVR) onOpenIVR();
              }}
              className="mono text-[9px] sm:text-[10.5px] font-bold text-white border-b border-blue-200/80 pb-px leading-tight truncate hover:border-white transition-colors"
              title="Munic Guard Civic Helpline *MG-100# (1800-MUNIC-GD)"
            >
              *MG-100# <span className="ml-0.5 sm:ml-1">(1800-MUNIC-GD)</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenIVR}
          className="relative overflow-hidden bg-white hover:bg-blue-50 active:scale-95 text-[#0A247F] font-bold text-[9.5px] sm:text-[10.5px] px-2 sm:px-2.5 py-1.5 rounded-lg flex items-center gap-1 sm:gap-1.5 shrink-0 shadow-sm transition-all"
          title="Open Munic Guard Voice Helpline & Dialpad"
        >
          <span className="helpline-btn-sheen" aria-hidden="true"></span>
          <Phone className="relative z-10 w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#183496] fill-[#183496] shrink-0" />
          <span className="relative z-10 tracking-tight">Voice Helpline</span>
        </button>
      </div>

      {showManifesto && (
        <div
          className="fixed inset-0 z-[100] bg-slate-900/50 p-4 flex items-center justify-center overflow-y-auto"
          onClick={() => setShowManifesto(false)}
        >
          <div
            className="max-w-sm w-full mg-modal p-6 sm:p-7 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5 pb-4 border-b border-slate-200">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-blue-700">
                {BRAND_TAGLINE}
              </p>
              <h2 className="text-slate-900 text-2xl font-bold tracking-tight">Our Mission</h2>
            </div>

            <div className="space-y-4">
              <div className="flex gap-3.5">
                <div className="text-blue-700 font-bold mono text-sm shrink-0 pt-0.5">01</div>
                <div>
                  <h3 className="text-slate-900 text-sm font-semibold mb-0.5">Transparent Civic Governance</h3>
                  <p className="text-slate-600 text-xs leading-relaxed">Report civic issues with photo evidence. Complaints are reviewed and tracked for timely municipal action.</p>
                </div>
              </div>

              <div className="flex gap-3.5">
                <div className="text-blue-700 font-bold mono text-sm shrink-0 pt-0.5">02</div>
                <div>
                  <h3 className="text-slate-900 text-sm font-semibold mb-0.5">Complaint Escalation Policy</h3>
                  <p className="text-slate-600 text-xs leading-relaxed">Complaints remaining unresolved after 7 days can be escalated to higher municipal authorities for review.</p>
                </div>
              </div>

              <div className="flex gap-3.5">
                <div className="text-blue-700 font-bold mono text-sm shrink-0 pt-0.5">03</div>
                <div>
                  <h3 className="text-slate-900 text-sm font-semibold mb-0.5">Public Safety Support</h3>
                  <p className="text-slate-600 text-xs leading-relaxed">Assess nearby safety conditions and share emergency alerts quickly when assistance is needed.</p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowManifesto(false)}
              className="w-full bg-blue-700 hover:bg-blue-800 text-white font-semibold py-2.5 px-4 rounded-xl text-sm transition-all shadow-sm"
            >
              Close
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 overflow-y-auto no-scrollbar relative bg-slate-50/70">
        <div className={`min-h-full ${activeTab !== 'sentinel' && activeTab !== 'emergency' ? 'px-4 py-5 pb-24' : 'h-full pb-16'}`}>
          {children}
        </div>
      </main>

      <nav className="safe-bottom fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-50 bg-white border-t border-slate-200/80 px-2.5 py-2 flex items-center justify-between gap-1.5 shadow-[0_-4px_20px_-8px_rgba(15,23,42,0.06)]">
        <button
          type="button"
          onClick={() => onTabChange('report')}
          className={`flex-1 flex flex-col items-center py-2 rounded-xl transition-all ${
            activeTab === 'report'
              ? 'bg-blue-700 text-white shadow-sm'
              : 'text-slate-600 hover:bg-blue-50/70 hover:text-blue-700'
          }`}
          title="Report Civic Issues"
        >
          <FileEdit className="w-4 h-4" />
          <span className="text-[10px] font-semibold mt-1">Dispatch</span>
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={() => onTabChange('telephony')}
            className={`flex-1 flex flex-col items-center py-2 rounded-xl transition-all ${
              activeTab === 'telephony'
                ? 'bg-blue-700 text-white shadow-sm'
                : 'text-slate-600 hover:bg-blue-50/70 hover:text-blue-700'
            }`}
            title="Telephony Administration Console"
          >
            <PhoneIncoming className="w-4 h-4" />
            <span className="text-[10px] font-semibold mt-1">Admin</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onTabChange('emergency')}
          className={`flex-1 flex flex-col items-center py-2 rounded-xl transition-all ${
            activeTab === 'emergency'
              ? 'bg-red-600 text-white shadow-sm'
              : 'text-red-600 hover:bg-red-50'
          }`}
          title="Emergency SOS"
        >
          <Shield className="w-4 h-4" />
          <span className="text-[10px] font-semibold mt-1">SOS</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('sentinel')}
          className={`flex-1 flex flex-col items-center py-2 rounded-xl transition-all ${
            activeTab === 'sentinel'
              ? 'bg-blue-700 text-white shadow-sm'
              : 'text-slate-600 hover:bg-blue-50/70 hover:text-blue-700'
          }`}
          title="360° Safety Assessment"
        >
          <Compass className="w-4 h-4" />
          <span className="text-[10px] font-semibold mt-1">Safety</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('history')}
          className={`flex-1 flex flex-col items-center py-2 rounded-xl transition-all ${
            activeTab === 'history'
              ? 'bg-blue-700 text-white shadow-sm'
              : 'text-slate-600 hover:bg-blue-50/70 hover:text-blue-700'
          }`}
          title="Evidence & Complaint Records"
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span className="text-[10px] font-semibold mt-1">Records</span>
        </button>
      </nav>
    </div>
  );
};

export default Layout;
