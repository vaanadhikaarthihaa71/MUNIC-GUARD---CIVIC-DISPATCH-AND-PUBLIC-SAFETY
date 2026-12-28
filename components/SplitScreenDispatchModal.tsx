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
    <div className="fixed inset-0 z-[99999] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="mg-modal max-w-6xl w-full my-auto max-h-[96vh] flex flex-col overflow-hidden text-slate-900">
        
        {/* ========================================================================= */}
        {/* TOP HEADER: SPLIT SCREEN TITLE & CONTROLS                                 */}
        {/* ========================================================================= */}
        <div className="bg-white border-b border-slate-100 p-5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-700 flex items-center justify-center text-white shrink-0 shadow-sm">
              <Split className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-bold uppercase tracking-tight text-slate-900 flex items-center gap-2 flex-wrap">
                  <span>Dual-Authority Split Screen Dispatch</span>
                  <span className="bg-blue-50 text-blue-800 border border-blue-200/80 text-[9px] font-mono px-2 py-0.5 rounded-lg font-semibold">
                    Split Screen Active
                  </span>
                </h2>
              </div>
              <p className="text-[11px] text-slate-600 font-medium">
                1 Compound Photo Uploaded &bull; Analyzed into 2 Distinct Government Jurisdictions
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Split Screen Mode Toggle */}
            <div className="bg-slate-100/90 p-1 rounded-xl flex items-center gap-1 border border-slate-200/80">
              <button
                type="button"
                onClick={() => setViewMode('split')}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                  viewMode === 'split' 
                    ? 'bg-blue-700 text-white shadow-sm' 
                    : 'text-slate-600 hover:text-slate-900'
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
                className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                  viewMode === 'authA' 
                    ? 'bg-blue-700 text-white shadow-sm' 
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>PWD</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('authB')}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                  viewMode === 'authB' 
                    ? 'bg-blue-700 text-white shadow-sm' 
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>Sewerage</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* COMPOUND EVIDENCE STRIP & DUAL DISPATCH MASTER ACTION                     */}
        {/* ========================================================================= */}
        <div className="bg-blue-50/50 p-4 sm:p-5 border-b border-slate-100 flex flex-col md:flex-row items-center gap-4 shrink-0">
          {evidenceImage && (
            <div className="relative w-full md:w-56 h-28 rounded-xl overflow-hidden border border-slate-200 bg-white shrink-0">
              <img 
                src={evidenceImage} 
                alt="Compound Evidence" 
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/70 via-transparent to-transparent"></div>
              <div className="absolute bottom-1.5 left-2 right-2 flex items-center justify-between text-[8.5px] font-mono text-white font-semibold">
                <span className="bg-slate-900/80 px-1.5 py-0.5 rounded-lg">1 Photo Evidence</span>
                <span className="bg-blue-700 text-white px-1.5 py-0.5 rounded-lg">2 Civic Defects</span>
              </div>
            </div>
          )}

          <div className="flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-800 flex items-center gap-1 bg-white border border-blue-200/80 px-2.5 py-0.5 rounded-lg">
                <Sparkles className="w-3 h-3 text-blue-700" />
                Combined Issue Summary
              </span>
              <span className="text-[10px] font-mono text-slate-600">
                Location: {reportA.location.manualAddress || 'Civic Transit Cross Corridor'}
              </span>
            </div>

            <p className="text-xs text-slate-700 leading-relaxed">
              {overallSummary}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <div className="flex items-center gap-1.5 text-[10px]">
                <span className="w-2 h-2 rounded-full bg-blue-700"></span>
                <strong className="text-slate-800">Authority 1 (PWD Roads):</strong>
                <span className={isDispatchedA ? "text-emerald-700 font-bold" : "text-slate-600"}>
                  {isDispatchedA ? "✓ Dispatched" : "Ready for Mail"}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-[10px]">
                <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                <strong className="text-slate-800">Authority 2 (Sewerage Board):</strong>
                <span className={isDispatchedB ? "text-emerald-700 font-bold" : "text-slate-600"}>
                  {isDispatchedB ? "✓ Dispatched" : "Ready for Mail"}
                </span>
              </div>
            </div>
          </div>

          <div className="w-full md:w-auto shrink-0 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={handleSendBothSimultaneously}
              className="w-full md:w-auto px-5 py-3 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 transition-all shadow-sm"
            >
              <Zap className="w-4 h-4" />
              <span>Send to Both Authorities Together</span>
            </button>
            <p className="text-[9.5px] text-center text-slate-600">
              Dispatches separate letters to both government email inboxes
            </p>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* SPLIT SCREEN BODY: TWO SIDE-BY-SIDE PANES                                 */}
        {/* ========================================================================= */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-50">
          <div className={`grid gap-4 sm:gap-5 ${
            viewMode === 'split' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
          }`}>
            
            {/* ================================================================= */}
            {/* PANE 1: AUTHORITY 1 (ROAD / PWD REPAIR)                           */}
            {/* ================================================================= */}
            {(viewMode === 'split' || viewMode === 'authA') && (
              <div className="mg-card p-5 flex flex-col justify-between">
                <div className="space-y-4">
                  {/* Authority Header */}
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-[9px] font-mono uppercase tracking-wider font-bold text-blue-700 block">
                          AUTHORITY 1 OF 2 &bull; ROAD &amp; HIGHWAYS
                        </span>
                        <h3 className="text-sm font-bold uppercase tracking-tight text-slate-900 leading-tight">
                          {mailA.departmentName}
                        </h3>
                        <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                          {reportA.department?.designation || "Executive Engineer (PWD Roads)"}
                        </p>
                      </div>
                    </div>

                    <span className="px-2.5 py-1 bg-blue-50 border border-blue-200 text-blue-800 font-mono text-[9.5px] rounded font-semibold shrink-0 tabular-nums">
                      Case #{reportA.id}
                    </span>
                  </div>

                  {/* Defect & Statutory Jurisdiction details */}
                  <div className="bg-slate-50/70 rounded-xl p-3.5 border border-slate-200/80 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[10px] uppercase font-semibold text-slate-500">Civic Defect:</span>
                      <span className="font-bold text-slate-900 text-right">{reportA.detectedIssue}</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[10px] uppercase font-semibold text-slate-500">Priority Level:</span>
                      <span className="px-2 py-0.5 rounded-lg bg-red-50 text-red-700 border border-red-200/80 text-[9.5px] font-bold uppercase">
                        {reportA.urgencyLevel} &bull; 7-Day Escalation Policy
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[10px] uppercase font-semibold text-slate-500">Official Recipient:</span>
                      <span className="font-mono text-[10px] text-blue-900 bg-white px-2 py-0.5 rounded-lg border border-slate-200 truncate">
                        {mailA.to}
                      </span>
                    </div>

                    <p className="text-[10.5px] text-slate-600 pt-1.5 border-t border-slate-200/70">
                      &ldquo;{reportA.aiAnalysis}&rdquo;
                    </p>
                  </div>

                  {/* Mail Letter Preview Tab */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-blue-700" />
                        Department Notice Draft
                      </span>

                      <button
                        type="button"
                        onClick={() => handleCopyMail(mailA, true)}
                        className="px-2.5 py-1 bg-white hover:bg-blue-50 border border-slate-200 text-blue-700 rounded-lg text-[9.5px] font-semibold flex items-center gap-1 transition-colors"
                      >
                        {copiedA ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedA ? "Copied" : "Copy"}</span>
                      </button>
                    </div>

                    <div className="bg-white rounded-xl p-3.5 border border-slate-200 font-mono text-[10px] leading-relaxed text-slate-700 max-h-48 overflow-y-auto whitespace-pre-wrap select-text">
                      <div className="text-blue-800 font-bold mb-1.5 pb-1.5 border-b border-slate-100">
                        SUBJECT: {mailA.subject}
                      </div>
                      {mailA.body}
                    </div>
                  </div>
                </div>

                {/* Individual Dispatch Button */}
                <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div className="text-[10px]">
                    <span className="text-slate-500">Status: </span>
                    <strong className={isDispatchedA ? "text-emerald-700" : "text-amber-700"}>
                      {isDispatchedA ? "✓ Dispatched to PWD" : "Pending Transmission"}
                    </strong>
                  </div>

                  <button
                    type="button"
                    onClick={handleSendA}
                    className={`py-2.5 px-4 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all shadow-sm ${
                      isDispatchedA
                        ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                        : 'bg-blue-700 hover:bg-blue-800 text-white'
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
              <div className="mg-card p-5 flex flex-col justify-between">
                <div className="space-y-4">
                  {/* Authority Header */}
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-blue-900 flex items-center justify-center shrink-0">
                        <Layers className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-[9px] font-mono uppercase tracking-wider font-bold text-blue-900 block">
                          AUTHORITY 2 OF 2 &bull; SEWERAGE &amp; SANITATION
                        </span>
                        <h3 className="text-sm font-bold uppercase tracking-tight text-slate-900 leading-tight">
                          {mailB.departmentName}
                        </h3>
                        <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                          {reportB.department?.designation || "Chief Sanitation & Sewerage Officer, Local Body"}
                        </p>
                      </div>
                    </div>

                    <span className="px-2.5 py-1 bg-blue-50 border border-blue-200 text-blue-900 font-mono text-[9.5px] rounded font-semibold shrink-0 tabular-nums">
                      Case #{reportB.id}
                    </span>
                  </div>

                  {/* Defect & Statutory Jurisdiction details */}
                  <div className="bg-slate-50/70 rounded-xl p-3.5 border border-slate-200/80 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[10px] uppercase font-semibold text-slate-500">Civic Defect:</span>
                      <span className="font-bold text-slate-900 text-right">{reportB.detectedIssue}</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[10px] uppercase font-semibold text-slate-500">Priority Level:</span>
                      <span className="px-2 py-0.5 rounded-lg bg-red-50 text-red-700 border border-red-200/80 text-[9.5px] font-bold uppercase">
                        {reportB.urgencyLevel} &bull; Sanitation Review
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[10px] uppercase font-semibold text-slate-500">Official Recipient:</span>
                      <span className="font-mono text-[10px] text-blue-900 bg-white px-2 py-0.5 rounded-lg border border-slate-200 truncate">
                        {mailB.to}
                      </span>
                    </div>

                    <p className="text-[10.5px] text-slate-600 pt-1.5 border-t border-slate-200/70">
                      &ldquo;{reportB.aiAnalysis}&rdquo;
                    </p>
                  </div>

                  {/* Mail Letter Preview Tab */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-blue-700" />
                        Department Notice Draft
                      </span>

                      <button
                        type="button"
                        onClick={() => handleCopyMail(mailB, false)}
                        className="px-2.5 py-1 bg-white hover:bg-blue-50 border border-slate-200 text-blue-700 rounded-lg text-[9.5px] font-semibold flex items-center gap-1 transition-colors"
                      >
                        {copiedB ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedB ? "Copied" : "Copy"}</span>
                      </button>
                    </div>

                    <div className="bg-white rounded-xl p-3.5 border border-slate-200 font-mono text-[10px] leading-relaxed text-slate-700 max-h-48 overflow-y-auto whitespace-pre-wrap select-text">
                      <div className="text-blue-900 font-bold mb-1.5 pb-1.5 border-b border-slate-100">
                        SUBJECT: {mailB.subject}
                      </div>
                      {mailB.body}
                    </div>
                  </div>
                </div>

                {/* Individual Dispatch Button */}
                <div className="pt-4 mt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div className="text-[10px]">
                    <span className="text-slate-500">Status: </span>
                    <strong className={isDispatchedB ? "text-emerald-700" : "text-amber-700"}>
                      {isDispatchedB ? "✓ Dispatched to Sewerage" : "Pending Transmission"}
                    </strong>
                  </div>

                  <button
                    type="button"
                    onClick={handleSendB}
                    className={`py-2.5 px-4 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all shadow-sm ${
                      isDispatchedB
                        ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                        : 'bg-blue-900 hover:bg-blue-800 text-white'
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
        <div className="bg-white p-4 sm:px-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-600 flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-blue-700 shrink-0" />
            <span>Both complaints will be saved to your complaint records for tracking.</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 px-4 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={() => onConfirmBothDispatched(reportA, reportB)}
              className="py-2.5 px-5 bg-blue-700 hover:bg-blue-800 text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all shadow-sm"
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
