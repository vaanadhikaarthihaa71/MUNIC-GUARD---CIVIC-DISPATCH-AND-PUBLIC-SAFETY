
import React, { useState } from 'react';
import { AppTab } from '../types';
import { User, FileText, Database, FileSpreadsheet, Phone, PhoneCall, PhoneIncoming, Radio, LogOut } from 'lucide-react';
import { UserSession } from './LoginPage';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  currentUser?: UserSession | null;
  onLogout?: () => void;
  reportCount?: number;
  onOpenIVR?: () => void;
}

const Layout: React.FC<LayoutProps> = ({ children, activeTab, onTabChange, currentUser, onLogout, reportCount = 0, onOpenIVR }) => {
  const [showManifesto, setShowManifesto] = useState(false);
  const isAdmin = currentUser?.role === 'admin';

  const [shareCopied, setShareCopied] = useState(false);

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try { await navigator.share({ title: 'Munic Guard - Civic Safety Portal', url }); return; } catch {}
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
    <div className="flex flex-col h-screen max-w-md mx-auto bg-slate-50 relative overflow-hidden ring-8 ring-slate-900 shadow-[0_0_100px_rgba(0,0,0,0.5)]">
      
      <div className="corner-bracket top-4 left-4 border-t-2 border-l-2"></div>
      <div className="corner-bracket top-4 right-4 border-t-2 border-r-2"></div>
      <div className="corner-bracket bottom-20 left-4 border-b-2 border-l-2"></div>
      <div className="corner-bracket bottom-20 right-4 border-b-2 border-r-2"></div>

      <header className="safe-top bg-white/95 backdrop-blur-xl border-b border-slate-200 px-4 py-3.5 flex justify-between items-center gap-2 shrink-0 z-40">
        <div className="flex items-center gap-2.5 min-w-0">
          <button onClick={() => setShowManifesto(true)} className="relative group shrink-0">
            <div className="w-9 h-9 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-200 rotate-3 group-active:scale-90 transition-all">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
            </div>
            <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-rose-500 rounded-full border-2 border-white animate-pulse"></div>
          </button>
          <div className="min-w-0">
            <h1 className="text-lg font-black tracking-tighter text-slate-900 leading-none italic uppercase truncate">Munic Guard</h1>
            <p className="text-[8px] font-black text-indigo-600 uppercase tracking-[0.12em] mt-1 truncate max-w-[130px]">
              {currentUser?.name ? (
                <>
                  {currentUser.name}
                  {isAdmin ? ' • Admin' : ''}
                </>
              ) : (
                'Civic Safety Portal'
              )}
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Dedicated Virtual Helpline & Telephony Admin Access Button (Admin only) */}
          {isAdmin && (
            <button
              type="button"
              onClick={() => onTabChange('telephony')}
              className={`flex items-center gap-1 px-2 py-1.5 rounded-xl text-[8.5px] font-black uppercase tracking-wider border transition-all ${
                activeTab === 'telephony'
                  ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg'
                  : 'bg-indigo-50 text-indigo-900 border-indigo-200 hover:bg-indigo-100'
              }`}
              title="Telephony Administration & Call Management"
            >
              <PhoneIncoming className="w-3 h-3 text-current" />
              <span className="font-extrabold">Admin</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            </button>
          )}

          <button 
            onClick={handleSOS}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider shadow-lg border-2 border-white/20 active:scale-90 transition-all ${activeTab === 'emergency' ? 'bg-slate-900 text-white' : 'bg-rose-600 text-white animate-pulse'}`}
          >
            SOUNDS
          </button>
          
          <button onClick={handleShare} className={`w-8 h-8 rounded-xl border flex items-center justify-center active:scale-90 transition-all ${shareCopied ? 'bg-emerald-50 border-emerald-300 text-emerald-600' : 'bg-slate-50 border-slate-200'}`} title={shareCopied ? 'Link copied' : 'Share'}>
            {shareCopied ? (
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path><polyline points="16 6 12 2 8 6"></polyline><line x1="12" y1="2" x2="12" y2="15"></line></svg>
            )}
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 flex items-center justify-center text-slate-500 hover:text-rose-600 active:scale-90 transition-all"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* Munic Guard Exclusive Private Helpline & In-App Softphone Bar */}
      <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-950 text-indigo-200 px-4 py-2 flex items-center justify-between text-[8px] font-mono border-b border-indigo-500/30 z-30 shrink-0">
        <div className="flex items-center gap-2 truncate">
          <Phone className="w-3.5 h-3.5 text-emerald-400 shrink-0 animate-pulse" />
          <span className="text-indigo-300 font-bold uppercase tracking-wider hidden xs:inline">Civic Helpline:</span>
          <button
            type="button"
            onClick={() => {
              if (onOpenIVR) onOpenIVR();
            }}
            className="text-white hover:text-amber-300 font-black underline underline-offset-2 flex items-center gap-1 tracking-wider"
            title="Munic Guard Civic Helpline *MG-100#"
          >
            <span className="text-amber-300 font-bold">*MG-100#</span>
            <span className="text-indigo-300 text-[7px] font-normal">(1800-MUNIC-GD)</span>
          </button>
          <span className="text-emerald-400 hidden sm:inline">&bull; 24/7 Voice Support</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenIVR}
            className="bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 active:scale-95 text-slate-950 font-black px-2.5 py-1 rounded-lg text-[8px] uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition-all"
            title="Open Munic Guard Voice Helpline & Dialpad"
          >
            <PhoneCall className="w-3 h-3 text-slate-950 fill-slate-950" />
            <span>Voice Helpline</span>
            <span className="w-1.5 h-1.5 rounded-full bg-slate-950 animate-ping"></span>
          </button>
        </div>
      </div>

      {showManifesto && (
        <div className="fixed inset-0 z-[100] bg-slate-950/95 backdrop-blur-xl p-8 flex items-center justify-center overflow-y-auto animate-in fade-in zoom-in-95 duration-300">
           <div className="max-w-xs w-full space-y-8">
              <div className="space-y-2">
                <h2 className="text-white text-3xl font-black italic tracking-tighter uppercase">Our Mission</h2>
                <div className="h-1 w-12 bg-indigo-500"></div>
              </div>

              <div className="space-y-6">
                <div className="flex gap-4">
                  <div className="text-indigo-400 font-black mono text-lg italic">01</div>
                  <div>
                    <h3 className="text-white text-xs font-black uppercase tracking-widest mb-1 italic">Transparent Civic Governance</h3>
                    <p className="text-slate-400 text-xs leading-relaxed">Report civic issues with photo evidence. Complaints are reviewed and tracked for timely municipal action.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="text-rose-400 font-black mono text-lg italic">02</div>
                  <div>
                    <h3 className="text-white text-xs font-black uppercase tracking-widest mb-1 italic">Complaint Escalation Policy</h3>
                    <p className="text-slate-400 text-xs leading-relaxed">Complaints remaining unresolved after 7 days can be escalated to higher municipal authorities for review.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="text-emerald-400 font-black mono text-lg italic">03</div>
                  <div>
                    <h3 className="text-white text-xs font-black uppercase tracking-widest mb-1 italic">Public Safety Support</h3>
                    <p className="text-slate-400 text-xs leading-relaxed">Assess nearby safety conditions and share emergency alerts quickly when assistance is needed.</p>
                  </div>
                </div>
              </div>

              <button 
                onClick={() => setShowManifesto(false)}
                className="w-full bg-indigo-600 text-white font-black py-4 rounded-2xl text-xs uppercase tracking-widest shadow-xl shadow-indigo-900/50"
              >
                Close
              </button>
           </div>
        </div>
      )}

      <main className="flex-1 overflow-y-auto no-scrollbar relative">
        <div className={`h-full ${activeTab !== 'sentinel' && activeTab !== 'emergency' ? 'px-4 sm:px-6 py-6 pb-44' : ''}`}>
          {children}
        </div>
      </main>

      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[calc(100%-32px)] max-w-[360px] z-50">
        <nav className="bg-slate-900/95 backdrop-blur-2xl rounded-[2rem] border border-white/10 shadow-2xl p-2 flex items-center justify-between gap-1">
          <button 
            onClick={() => onTabChange('report')}
            className={`flex-1 flex flex-col items-center py-2 rounded-2xl transition-all ${activeTab === 'report' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
            title="Report Civic Issues"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
            <span className="text-[7.5px] font-black uppercase mt-1">Dispatch</span>
          </button>

          {isAdmin && (
            <button 
              onClick={() => onTabChange('telephony')}
              className={`flex-1 flex flex-col items-center py-2 rounded-2xl transition-all ${activeTab === 'telephony' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
              title="Telephony Administration Console"
            >
              <PhoneIncoming className="w-4 h-4" />
              <span className="text-[7.5px] font-black uppercase mt-1">Admin</span>
            </button>
          )}

          <button 
            onClick={() => onTabChange('emergency')}
            className={`w-[52px] h-[52px] rounded-full flex items-center justify-center -mt-6 border-4 border-slate-900 transition-all shrink-0 ${activeTab === 'emergency' ? 'bg-rose-600 scale-110 shadow-xl shadow-rose-900/50 text-white' : 'bg-slate-800 text-slate-400'}`}
            title="Emergency SOS"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          </button>

          <button 
            onClick={() => onTabChange('sentinel')}
            className={`flex-1 flex flex-col items-center py-2 rounded-2xl transition-all ${activeTab === 'sentinel' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
            title="360° Safety Assessment"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className={activeTab === 'sentinel' ? 'animate-spin' : ''}><circle cx="12" cy="12" r="10"/><path d="M12 2v20M2 12h20"/><circle cx="12" cy="12" r="3"/></svg>
            <span className="text-[7.5px] font-black uppercase mt-1">Safety</span>
          </button>

          <button 
            onClick={() => onTabChange('history')}
            className={`flex-1 flex flex-col items-center py-2 rounded-2xl transition-all ${activeTab === 'history' ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
            title="Evidence & Complaint Records"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span className="text-[7.5px] font-black uppercase mt-1">Records</span>
          </button>
        </nav>
      </div>
    </div>
  );
};

export default Layout;
