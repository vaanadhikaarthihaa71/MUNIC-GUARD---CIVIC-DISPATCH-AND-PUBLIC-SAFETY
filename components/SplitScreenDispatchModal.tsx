import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Report } from '../types';
import { PreparedMail } from '../services/emailService';
import { 
  CheckCircle, 
  Mail, 
  Copy, 
  ArrowRight, 
  X, 
  Building2, 
  ShieldCheck, 
  AlertTriangle, 
  MapPin, 
  FileText, 
  Sparkles,
  ExternalLink,
  FileSpreadsheet,
  Split,
  Send,
  Zap,
  Check,
  Columns,
  Layers
} from 'lucide-react';

interface SplitScreenDispatchModalProps {
  reportA: Report;
  reportB: Report;
  mailA: PreparedMail;
  mailB: PreparedMail;
  overallSummary: string;
  onClose: () => void;
  onConfirmBothDispatched: (repA: Report, repB: Report) => void;
}

export const SplitScreenDispatchModal: React.FC<SplitScreenDispatchModalProps> = ({
  reportA,
  reportB,
  mailA,
  mailB,
  overallSummary,
  onClose,
  onConfirmBothDispatched
}) => {
  const [viewMode, setViewMode] = useState<'split' | 'authA' | 'authB'>('split');
  const [isDispatchedA, setIsDispatchedA] = useState(false);
  const [isDispatchedB, setIsDispatchedB] = useState(false);
  const [copiedA, setCopiedA] = useState(false);
  const [copiedB, setCopiedB] = useState(false);
  const [activeLetterTabA, setActiveLetterTabA] = useState<'preview' | 'full'>('preview');
  const [activeLetterTabB, setActiveLetterTabB] = useState<'preview' | 'full'>('preview');

  const evidenceImage = reportA.images[0] || reportB.images[0];

  const handleSendA = () => {
    setIsDispatchedA(true);
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      try { navigator.vibrate(40); } catch (e) {}
    }
    setTimeout(() => {
      window.location.href = mailA.mailtoUrl;
    }, 250);
  };

  const handleSendB = () => {
    setIsDispatchedB(true);
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      try { navigator.vibrate(40); } catch (e) {}
    }
    setTimeout(() => {
      window.location.href = mailB.mailtoUrl;
    }, 250);
  };

  const handleSendBothSimultaneously = () => {
    setIsDispatchedA(true);
    setIsDispatchedB(true);
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      try { navigator.vibrate([50, 100, 50]); } catch (e) {}
    }
    // Launch Authority 1 mailto
    window.location.href = mailA.mailtoUrl;
    // Launch Authority 2 mailto after brief delay
    setTimeout(() => {
      window.location.href = mailB.mailtoUrl;
    }, 900);
  };

  const handleCopyMail = (mail: PreparedMail, isA: boolean) => {
    const fullText = `TO: ${mail.to}\nCC: ${mail.cc}\nSUBJECT: ${mail.subject}\n\n${mail.body}`;
    navigator.clipboard?.writeText(fullText)?.catch(() => {});
    if (isA) {
      setCopiedA(true);
      setTimeout(() => setCopiedA(false), 2000);
    } else {
      setCopiedB(true);
      setTimeout(() => setCopiedB(false), 2000);
    }
  };

  const modalContent = (
    <div className="fixed inset-0 z-[99999] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-slate-900 border-2 border-indigo-500/40 rounded-[2rem] max-w-6xl w-full my-auto max-h-[96vh] flex flex-col shadow-2xl overflow-hidden text-slate-100">
        
        {/* ========================================================================= */}
        {/* TOP HEADER: SPLIT SCREEN TITLE & CONTROLS                                 */}
        {/* ========================================================================= */}
        <div className="bg-slate-950/90 border-b border-slate-800 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 via-teal-500 to-emerald-500 flex items-center justify-center shadow-lg shadow-indigo-500/20 text-white font-black">
              <Split className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-black italic uppercase tracking-tight text-white flex items-center gap-2">
                  <span>Dual-Authority Split Screen Dispatch</span>
                  <span className="bg-indigo-500/20 text-indigo-400 border border-indigo-500/40 text-[9px] font-mono px-2 py-0.5 rounded-full font-bold">
                    Split Screen Active
                  </span>
                </h2>
              </div>
              <p className="text-[10px] text-slate-400 font-medium">
                1 Compound Photo Uploaded &bull; Analyzed into 2 Distinct Government Jurisdictions
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Split Screen Mode Toggle */}
            <div className="bg-slate-800/80 p-1 rounded-xl flex items-center gap-1 border border-slate-700/60">
              <button
                type="button"
                onClick={() => setViewMode('split')}
                className={`px-3 py-1.5 rounded-lg text-[9.5px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                  viewMode === 'split' 
                    ? 'bg-indigo-600 text-white shadow-md' 
                    : 'text-slate-400 hover:text-white'
                }`}
                title="View Both Authorities Side-by-Side in Split Screen"
              >
                <Columns className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Split Screen</span>
                <span className="sm:hidden">Split</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('authA')}
                className={`px-3 py-1.5 rounded-lg text-[9.5px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                  viewMode === 'authA' 
                    ? 'bg-slate-700 text-white shadow-md' 
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span>🛣️ PWD</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('authB')}
                className={`px-3 py-1.5 rounded-lg text-[9.5px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                  viewMode === 'authB' 
                    ? 'bg-teal-700 text-white shadow-md' 
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span>🌊 Sewerage</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* COMPOUND EVIDENCE STRIP & DUAL DISPATCH MASTER ACTION                     */}
        {/* ========================================================================= */}
        <div className="bg-slate-950/40 p-4 border-b border-slate-800 flex flex-col md:flex-row items-center gap-4 shrink-0">
          {evidenceImage && (
            <div className="relative w-full md:w-56 h-28 rounded-2xl overflow-hidden border border-slate-700 bg-slate-900 shrink-0 group">
              <img 
                src={evidenceImage} 
                alt="Compound Evidence" 
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-transparent"></div>
              <div className="absolute bottom-1.5 left-2 right-2 flex items-center justify-between text-[8px] font-mono text-white font-bold">
                <span className="bg-slate-900/90 px-1.5 py-0.5 rounded border border-slate-700">1 Photo Evidence</span>
                <span className="bg-indigo-900/80 text-indigo-200 px-1.5 py-0.5 rounded">2 Civic Defects</span>
              </div>
            </div>
          )}

          <div className="flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1 bg-amber-950/40 border border-amber-500/30 px-2 py-0.5 rounded-full">
                <Sparkles className="w-3 h-3 text-amber-400" />
                Combined Issue Summary
              </span>
              <span className="text-[9px] font-mono text-slate-400">
                Location: {reportA.location.manualAddress || 'Civic Transit Cross Corridor'}
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {overallSummary}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="flex items-center gap-1.5 text-[9.5px]">
                <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
                <strong className="text-slate-200">Authority 1 (PWD Roads):</strong>
                <span className={isDispatchedA ? "text-emerald-400 font-bold" : "text-slate-400"}>
                  {isDispatchedA ? "✓ Dispatched" : "Ready for Mail"}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-[9.5px]">
                <span className="w-2 h-2 rounded-full bg-teal-400"></span>
                <strong className="text-slate-200">Authority 2 (Sewerage Board):</strong>
                <span className={isDispatchedB ? "text-emerald-400 font-bold" : "text-slate-400"}>
                  {isDispatchedB ? "✓ Dispatched" : "Ready for Mail"}
                </span>
              </div>
            </div>
          </div>

          <div className="w-full md:w-auto shrink-0 flex flex-col gap-2">
            <button
              type="button"
              onClick={handleSendBothSimultaneously}
              className="w-full md:w-auto px-5 py-3 bg-gradient-to-r from-indigo-500 via-purple-600 to-teal-500 hover:from-indigo-400 hover:to-teal-400 text-white font-black text-xs uppercase tracking-wider rounded-2xl shadow-xl shadow-indigo-600/30 flex items-center justify-center gap-2 active:scale-95 transition-all"
            >
              <Zap className="w-4 h-4 fill-white" />
              <span>Send to Both Authorities Together</span>
            </button>
            <p className="text-[8px] text-center text-slate-400">
              Dispatches separate letters to both government email inboxes
            </p>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* SPLIT SCREEN BODY: TWO SIDE-BY-SIDE PANES                                 */}
        {/* ========================================================================= */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <div className={`grid gap-4 sm:gap-5 ${
            viewMode === 'split' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
          }`}>
            
            {/* ================================================================= */}
            {/* PANE 1: AUTHORITY 1 (ROAD / PWD REPAIR)                           */}
            {/* ================================================================= */}
            {(viewMode === 'split' || viewMode === 'authA') && (
              <div className="bg-slate-950/70 border-2 border-indigo-500/50 rounded-3xl p-4 sm:p-5 flex flex-col justify-between shadow-xl relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-600/10 rounded-full blur-2xl pointer-events-none"></div>

                <div className="space-y-4">
                  {/* Authority Header */}
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-indigo-900/40">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center text-2xl shadow-md shadow-indigo-900/50">
                        🛣️
                      </div>
                      <div>
                        <span className="text-[8.5px] font-mono uppercase tracking-widest font-black text-indigo-400 block">
                          AUTHORITY 1 OF 2 &bull; ROAD & HIGHWAYS
                        </span>
                        <h3 className="text-sm font-black italic uppercase tracking-tight text-white leading-tight">
                          {mailA.departmentName}
                        </h3>
                        <p className="text-[9px] text-slate-400 font-mono mt-0.5">
                          {reportA.department?.designation || "Executive Engineer (PWD Roads)"}
                        </p>
                      </div>
                    </div>

                    <span className="px-2.5 py-1 bg-indigo-950 border border-indigo-500/40 text-indigo-300 font-mono text-[9px] rounded-full font-bold">
                      Case #{reportA.id}
                    </span>
                  </div>

                  {/* Defect & Statutory Jurisdiction details */}
                  <div className="bg-slate-900/90 rounded-2xl p-3 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[10px] uppercase font-bold text-slate-400">Civic Defect:</span>
                      <span className="font-bold text-indigo-300 text-right">{reportA.detectedIssue}</span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[10px] uppercase font-bold text-slate-400">Priority Level:</span>
                      <span className="px-2 py-0.5 rounded-full bg-rose-950 text-rose-300 border border-rose-600/30 text-[9px] font-black uppercase">
                        {reportA.urgencyLevel} &bull; 7-Day Escalation Policy
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[10px] uppercase font-bold text-slate-400">Official Recipient:</span>
                      <span className="font-mono text-[10px] text-slate-200 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                        {mailA.to}
                      </span>
                    </div>

                    <p className="text-[10px] text-slate-400 italic pt-1 border-t border-slate-800/80">
                      &ldquo;{reportA.aiAnalysis}&rdquo;
                    </p>
                  </div>

                  {/* Mail Letter Preview Tab */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <FileText className="w-3 h-3 text-indigo-400" />
                        Department Notice Draft
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleCopyMail(mailA, true)}
                          className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[8.5px] font-bold flex items-center gap-1 transition-all"
                        >
                          {copiedA ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedA ? "Copied" : "Copy"}</span>
                        </button>
                      </div>
                    </div>

                    <div className="bg-slate-950 rounded-2xl p-3 border border-slate-800 font-mono text-[10px] leading-relaxed text-slate-300 max-h-48 overflow-y-auto whitespace-pre-wrap select-text">
                      <div className="text-indigo-400 font-bold mb-1 pb-1 border-b border-slate-900">
                        SUBJECT: {mailA.subject}
                      </div>
                      {mailA.body}
                    </div>
                  </div>
                </div>

                {/* Individual Dispatch Button */}
                <div className="pt-4 mt-2 border-t border-indigo-900/40 flex items-center justify-between gap-3">
                  <div className="text-[9px]">
                    <span className="text-slate-400">Status: </span>
                    <strong className={isDispatchedA ? "text-emerald-400" : "text-amber-400"}>
                      {isDispatchedA ? "✓ Dispatched to PWD" : "Pending Transmission"}
                    </strong>
                  </div>

                  <button
                    type="button"
                    onClick={handleSendA}
                    className={`py-3 px-5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 active:scale-95 transition-all shadow-lg ${
                      isDispatchedA
                        ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                        : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-900/40'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isDispatchedA ? "Resend to PWD" : "Send PWD Road Mail"}</span>
                  </button>
                </div>
              </div>
            )}

            {/* ================================================================= */}
            {/* PANE 2: AUTHORITY 2 (SEWAGE / SANITATION BOARD)                   */}
            {/* ================================================================= */}
            {(viewMode === 'split' || viewMode === 'authB') && (
              <div className="bg-slate-950/70 border-2 border-teal-500/50 rounded-3xl p-4 sm:p-5 flex flex-col justify-between shadow-xl relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-32 h-32 bg-teal-600/10 rounded-full blur-2xl pointer-events-none"></div>

                <div className="space-y-4">
                  {/* Authority Header */}
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-teal-900/40">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-teal-600 text-white flex items-center justify-center text-2xl shadow-md shadow-teal-900/50">
                        🌊
                      </div>
                      <div>
                        <span className="text-[8.5px] font-mono uppercase tracking-widest font-black text-teal-400 block">
                          AUTHORITY 2 OF 2 &bull; SEWERAGE & SANITATION
                        </span>
                        <h3 className="text-sm font-black italic uppercase tracking-tight text-white leading-tight">
                          {mailB.departmentName}
                        </h3>
                        <p className="text-[9px] text-slate-400 font-mono mt-0.5">
                          {reportB.department?.designation || "Chief Sanitation & Sewerage Officer, Local Body"}
                        </p>
                      </div>
                    </div>

                    <span className="px-2.5 py-1 bg-teal-950 border border-teal-500/40 text-teal-300 font-mono text-[9px] rounded-full font-bold">
                      Case #{reportB.id}
                    </span>
                  </div>

                  {/* Defect & Statutory Jurisdiction details */}
                  <div className="bg-slate-900/90 rounded-2xl p-3 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[10px] uppercase font-bold text-slate-400">Civic Defect:</span>
                      <span className="font-bold text-teal-300 text-right">{reportB.detectedIssue}</span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[10px] uppercase font-bold text-slate-400">Priority Level:</span>
                      <span className="px-2 py-0.5 rounded-full bg-rose-950 text-rose-300 border border-rose-600/30 text-[9px] font-black uppercase">
                        {reportB.urgencyLevel} &bull; Sanitation Review
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[10px] uppercase font-bold text-slate-400">Official Recipient:</span>
                      <span className="font-mono text-[10px] text-slate-200 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                        {mailB.to}
                      </span>
                    </div>

                    <p className="text-[10px] text-slate-400 italic pt-1 border-t border-slate-800/80">
                      &ldquo;{reportB.aiAnalysis}&rdquo;
                    </p>
                  </div>

                  {/* Mail Letter Preview Tab */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <FileText className="w-3 h-3 text-teal-400" />
                        Department Notice Draft
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleCopyMail(mailB, false)}
                          className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[8.5px] font-bold flex items-center gap-1 transition-all"
                        >
                          {copiedB ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedB ? "Copied" : "Copy"}</span>
                        </button>
                      </div>
                    </div>

                    <div className="bg-slate-950 rounded-2xl p-3 border border-slate-800 font-mono text-[10px] leading-relaxed text-slate-300 max-h-48 overflow-y-auto whitespace-pre-wrap select-text">
                      <div className="text-teal-400 font-bold mb-1 pb-1 border-b border-slate-900">
                        SUBJECT: {mailB.subject}
                      </div>
                      {mailB.body}
                    </div>
                  </div>
                </div>

                {/* Individual Dispatch Button */}
                <div className="pt-4 mt-2 border-t border-teal-900/40 flex items-center justify-between gap-3">
                  <div className="text-[9px]">
                    <span className="text-slate-400">Status: </span>
                    <strong className={isDispatchedB ? "text-emerald-400" : "text-amber-400"}>
                      {isDispatchedB ? "✓ Dispatched to Sewerage" : "Pending Transmission"}
                    </strong>
                  </div>

                  <button
                    type="button"
                    onClick={handleSendB}
                    className={`py-3 px-5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 active:scale-95 transition-all shadow-lg ${
                      isDispatchedB
                        ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                        : 'bg-teal-600 hover:bg-teal-500 text-white shadow-teal-900/40'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isDispatchedB ? "Resend to Sewerage" : "Send Sewerage Mail"}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ========================================================================= */}
        {/* FOOTER: CONFIRMATION & REGISTRATION IN EXCEL DATABASE                     */}
        {/* ========================================================================= */}
        <div className="bg-slate-950 p-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-400 flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-400" />
            <span>Both complaints will be saved to your complaint records for tracking.</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-black uppercase tracking-wider transition-all"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={() => onConfirmBothDispatched(reportA, reportB)}
              className="py-3 px-6 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-emerald-900/40 active:scale-95 transition-all"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Save Both to Records</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : null;
};
