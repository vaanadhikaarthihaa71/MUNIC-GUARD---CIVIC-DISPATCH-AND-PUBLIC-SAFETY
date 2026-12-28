import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Report, Category, EmailDeliveryResult } from '../types';
import { PreparedMail } from '../services/emailService';
import { resolveJurisdiction } from './JurisdictionFlowchart';
import { 
  CheckCircle, 
  Mail, 
  Copy, 
  ArrowRight, 
  X, 
  Building2, 
  ChevronLeft, 
  ChevronRight, 
  ShieldCheck, 
  AlertTriangle, 
  MapPin, 
  FileText, 
  Sparkles,
  ExternalLink,
  FileSpreadsheet,
  RefreshCw
} from 'lucide-react';

interface OfficerDispatchModalProps {
  report: Report;
  mail: PreparedMail;
  emailDelivery?: EmailDeliveryResult | null;
  onRetryEmail?: () => Promise<void>;
  onClose: () => void;
  onViewInHistory: (report: Report) => void;
}

export const OfficerDispatchModal: React.FC<OfficerDispatchModalProps> = ({
  report,
  mail,
  emailDelivery,
  onRetryEmail,
  onClose,
  onViewInHistory
}) => {
  const [currentSlide, setCurrentSlide] = useState<number>(0);
  const [copiedNotification, setCopiedNotification] = useState(false);
  const [isDispatched, setIsDispatched] = useState(false);
  const [isRetryingEmail, setIsRetryingEmail] = useState(false);

  const handleRetryClick = async () => {
    if (!onRetryEmail || isRetryingEmail) return;
    setIsRetryingEmail(true);
    try {
      await onRetryEmail();
    } finally {
      setIsRetryingEmail(false);
    }
  };

  // Touch swipe state for horizontal slide navigation
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [touchCurrentX, setTouchCurrentX] = useState<number | null>(null);

  // Swipe-to-dispatch slider state
  const sliderTrackRef = useRef<HTMLDivElement>(null);
  const [sliderProgress, setSliderProgress] = useState(0); // 0 to 100
  const [isDraggingSlider, setIsDraggingSlider] = useState(false);
  const dragStartXRef = useRef<number>(0);

  const routing = resolveJurisdiction(
    report.location.manualAddress,
    report.location.latitude,
    report.location.longitude
  );

  const handleSendMail = () => {
    setIsDispatched(true);
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(50);
      } catch (e) {}
    }
    // Launch official mailto handler
    setTimeout(() => {
      window.location.href = mail.mailtoUrl;
    }, 300);
  };

  // Touch swipe handlers for slides (Incident <-> Hierarchy <-> Letter)
  const onSlideTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.targetTouches[0].clientX);
    setTouchCurrentX(e.targetTouches[0].clientX);
  };

  const onSlideTouchMove = (e: React.TouchEvent) => {
    setTouchCurrentX(e.targetTouches[0].clientX);
  };

  const onSlideTouchEnd = () => {
    if (touchStartX === null || touchCurrentX === null) return;
    const deltaX = touchStartX - touchCurrentX;
    const threshold = 45; // 45px swipe threshold

    if (deltaX > threshold && currentSlide < 2) {
      // Swipe left -> advance
      setCurrentSlide(prev => prev + 1);
    } else if (deltaX < -threshold && currentSlide > 0) {
      // Swipe right -> previous
      setCurrentSlide(prev => prev - 1);
    }

    setTouchStartX(null);
    setTouchCurrentX(null);
  };

  // Slider (Swipe to Dispatch) drag logic
  const handleSliderDragStart = (clientX: number) => {
    if (isDispatched) return;
    setIsDraggingSlider(true);
    dragStartXRef.current = clientX;
  };

  const handleSliderDragMove = (clientX: number) => {
    if (!isDraggingSlider || !sliderTrackRef.current || isDispatched) return;
    const trackRect = sliderTrackRef.current.getBoundingClientRect();
    const maxDrag = trackRect.width - 56; // thumb width ~56px
    if (maxDrag <= 0) return;

    const delta = Math.max(0, Math.min(maxDrag, clientX - trackRect.left - 24));
    const percent = Math.min(100, Math.round((delta / maxDrag) * 100));
    setSliderProgress(percent);

    // Trigger point: if dragged beyond 75%
    if (percent >= 75) {
      setIsDraggingSlider(false);
      setSliderProgress(100);
      handleSendMail();
    }
  };

  const handleSliderDragEnd = () => {
    if (!isDraggingSlider || isDispatched) return;
    setIsDraggingSlider(false);
    if (sliderProgress < 75) {
      // Snap back
      setSliderProgress(0);
    }
  };

  // Global mouse move & up listeners for desktop dragging
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (isDraggingSlider) {
        handleSliderDragMove(e.clientX);
      }
    };
    const onMouseUp = () => {
      if (isDraggingSlider) {
        handleSliderDragEnd();
      }
    };

    if (isDraggingSlider) {
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isDraggingSlider, sliderProgress]);

  const copyFullLetter = () => {
    const fullText = `TO: ${mail.to}\nCC: ${mail.cc}\nSUBJECT: ${mail.subject}\n\n${mail.body}`;
    navigator.clipboard?.writeText(fullText)?.catch(() => {});
    setCopiedNotification(true);
    setTimeout(() => setCopiedNotification(false), 2000);
  };

  const slideTitles = [
    { label: '1. Incident & Target', icon: Sparkles },
    { label: '2. Hierarchy Chain', icon: Building2 },
    { label: '3. Official Letter', icon: FileText }
  ];

  const modalContent = (
    <div 
      className="fixed inset-0 z-[99999] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      style={{ touchAction: 'pan-y' }}
    >
      <div 
        className="mg-modal max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden my-auto select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Bar */}
        <div className="bg-white text-slate-900 p-5 flex items-center justify-between border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-700 flex items-center justify-center text-white shrink-0 shadow-sm">
              <CheckCircle className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold uppercase tracking-tight text-slate-900">
                  Department Referral
                </h3>
                <span className="bg-emerald-50 text-emerald-800 border border-emerald-200/80 text-[9px] px-2 py-0.5 rounded-lg font-semibold font-mono uppercase">
                  SUBMITTED
                </span>
              </div>
              <p className="text-[10px] text-slate-500 font-mono mt-0.5 tabular-nums">
                Case #{report.id} &bull; Department Routing
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 transition-colors"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Swipeable Tabs Navigation Bar */}
        <div className="bg-slate-50/80 border-b border-slate-100 px-4 py-2.5 shrink-0">
          <div className="flex items-center justify-between gap-1.5">
            {slideTitles.map((tab, idx) => {
              const Icon = tab.icon;
              const isActive = currentSlide === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCurrentSlide(idx)}
                  className={`flex-1 py-2 px-2.5 rounded-xl text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                    isActive
                      ? 'bg-blue-700 text-white shadow-sm'
                      : 'bg-white text-slate-700 hover:bg-blue-50 hover:text-blue-700 border border-slate-200'
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Swipe indicator label */}
          <div className="flex items-center justify-between mt-1.5 px-1 text-[9px] font-mono text-slate-500">
            <button
              type="button"
              disabled={currentSlide === 0}
              onClick={() => setCurrentSlide(prev => Math.max(0, prev - 1))}
              className={`flex items-center gap-0.5 ${currentSlide === 0 ? 'opacity-30 cursor-not-allowed' : 'text-blue-700 font-semibold hover:underline'}`}
            >
              <ChevronLeft className="w-3 h-3" /> Prev
            </button>
            <span className="text-slate-500 font-medium flex items-center gap-1">
              <span>Swipe left / right to navigate</span>
            </span>
            <button
              type="button"
              disabled={currentSlide === 2}
              onClick={() => setCurrentSlide(prev => Math.min(2, prev + 1))}
              className={`flex items-center gap-0.5 ${currentSlide === 2 ? 'opacity-30 cursor-not-allowed' : 'text-blue-700 font-semibold hover:underline'}`}
            >
              Next <ChevronRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Slide Body Container with Touch Swipe Gesture Support */}
        <div 
          className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/50 select-text"
          onTouchStart={onSlideTouchStart}
          onTouchMove={onSlideTouchMove}
          onTouchEnd={onSlideTouchEnd}
        >
          {/* SLIDE 0: Incident & Target Authority */}
          {currentSlide === 0 && (
            <div className="space-y-4">
              {/* Defect Card */}
              <div className="mg-card p-4 sm:p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[9px] font-bold uppercase tracking-wider text-blue-700 block">
                      Civic Defect Identified
                    </span>
                    <h4 className="text-base font-bold uppercase tracking-tight text-slate-900 mt-0.5 flex items-center gap-2">
                      <span>
                        {report.category === Category.ROAD ? 'Potholes / Damaged Road' :
                         report.category === Category.SEWAGE ? 'Sewage Overflow' :
                         report.category === Category.LAMP ? 'Streetlight Failure' :
                         report.category}
                      </span>
                    </h4>
                  </div>
                  <span className={`text-[9px] font-bold uppercase px-2.5 py-1 rounded-lg font-mono border shrink-0 ${
                    report.urgencyLevel === 'High'
                      ? 'bg-red-50 text-red-700 border-red-200/80'
                      : 'bg-amber-50 text-amber-800 border-amber-200/80'
                  }`}>
                    {report.urgencyLevel || 'High'} Priority
                  </span>
                </div>

                {/* Location snippet */}
                <div className="flex items-center gap-2 text-[10.5px] text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200/80 font-mono">
                  <MapPin className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                  <span className="truncate">
                    {report.location.manualAddress || `${report.location.latitude?.toFixed(4)}, ${report.location.longitude?.toFixed(4)}`}
                  </span>
                </div>
              </div>

              {/* Officer Email Notification Status (distinct from complaint submission) */}
              {emailDelivery && (
                <div className={`rounded-2xl p-4 sm:p-5 border space-y-2 ${
                  emailDelivery.status === 'sent'
                    ? 'bg-emerald-50 border-emerald-200/80 text-emerald-950'
                    : emailDelivery.status === 'failed'
                      ? 'bg-amber-50 border-amber-200/80 text-amber-950'
                      : emailDelivery.status === 'pending'
                        ? 'bg-blue-50 border-blue-200/80 text-blue-950'
                        : 'bg-white border-slate-200 text-slate-800'
                }`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">
                      {emailDelivery.status === 'sent'
                        ? 'Officer email sent'
                        : emailDelivery.status === 'failed'
                          ? 'Complaint submitted — email not delivered yet'
                          : emailDelivery.status === 'pending'
                            ? 'Complaint submitted — sending officer email in background'
                            : 'Complaint submitted — automatic email not configured'}
                    </span>
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-lg bg-white border border-slate-200">
                      {emailDelivery.status === 'sent'
                        ? 'Confirmed'
                        : emailDelivery.status === 'failed'
                          ? 'Failed'
                          : emailDelivery.status === 'pending'
                            ? 'Sending'
                            : 'Not configured'}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed">
                    {emailDelivery.status === 'sent'
                      ? `Confirmed by ${emailDelivery.provider} for ${emailDelivery.recipient}.`
                      : emailDelivery.status === 'failed'
                        ? `Your complaint (#${report.id}) is saved. Email notification to ${emailDelivery.recipient} could not be completed${emailDelivery.error ? `: ${emailDelivery.error}` : '.'}`
                        : emailDelivery.status === 'pending'
                          ? `Your complaint (#${report.id}) is saved. We are notifying ${emailDelivery.recipient} in the background.`
                          : `Your complaint (#${report.id}) is saved. Automatic email delivery is not configured on the server yet; you can still send the prepared notice manually below.`}
                  </p>
                  {emailDelivery.status === 'failed' && onRetryEmail && (
                    <button
                      type="button"
                      onClick={handleRetryClick}
                      disabled={isRetryingEmail}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold disabled:opacity-60 shadow-sm"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isRetryingEmail ? 'animate-spin' : ''}`} />
                      <span>{isRetryingEmail ? 'Retrying email...' : 'Retry Officer Email'}</span>
                    </button>
                  )}
                </div>
              )}

              {/* Target Authority Card */}
              <div className="bg-blue-50/60 rounded-2xl p-4 sm:p-5 border border-blue-100 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-blue-800 block">
                    Assigned Department Officer
                  </span>
                  <span className="text-[9px] font-mono bg-white border border-blue-200/80 text-blue-800 px-2 py-0.5 rounded-lg font-semibold">
                    Recipient
                  </span>
                </div>

                <div className="space-y-1.5">
                  <h5 className="text-sm font-bold uppercase tracking-tight text-slate-900 leading-snug">
                    {mail.departmentName}
                  </h5>
                  <div className="flex items-center justify-between gap-2 bg-white p-3 rounded-xl border border-blue-100 font-mono text-[10.5px]">
                    <span className="font-semibold text-blue-900 truncate">
                      {mail.to}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(mail.to)?.catch(() => {});
                        setCopiedNotification(true);
                        setTimeout(() => setCopiedNotification(false), 2000);
                      }}
                      className="text-[10px] font-semibold text-blue-700 hover:text-blue-900 flex items-center gap-1 shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedNotification ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                </div>

                {mail.cc && (
                  <p className="text-[9.5px] text-slate-600 font-mono truncate">
                    <strong className="text-slate-700">CC:</strong> {mail.cc}
                  </p>
                )}
              </div>

              {/* AI Forensic Analysis */}
              <div className="mg-card p-4 sm:p-5 space-y-2">
                <span className="text-[9px] font-bold uppercase text-slate-600 tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-blue-700" />
                  Issue Summary &amp; Classification
                </span>
                <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                  &ldquo;{report.aiAnalysis}&rdquo;
                </p>
              </div>
            </div>
          )}

          {/* SLIDE 1: Administrative Jurisdiction Hierarchy */}
          {currentSlide === 1 && (
            <div className="space-y-4">
              <div className="mg-card p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[9px] font-bold uppercase tracking-wider text-blue-800 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-blue-700" />
                      Department Routing Chain
                    </span>
                    <h4 className="text-xs font-bold uppercase tracking-tight text-slate-900 mt-0.5">
                      {routing.regionName}
                    </h4>
                  </div>
                  <span className="text-[9px] font-mono text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg font-semibold border border-emerald-200/80 shrink-0">
                    Jurisdiction Confirmed
                  </span>
                </div>

                {/* Vertical Stepper */}
                <div className="space-y-2.5 pt-1">
                  {/* Tier 1: Apex */}
                  <div className="flex items-start gap-3 bg-slate-50/70 p-3.5 rounded-xl border border-slate-200/80">
                    <div className="w-6 h-6 rounded-lg bg-blue-700 text-white font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-[9px] font-bold uppercase text-blue-700 tracking-wider block">
                        Apex District Jurisdiction
                      </span>
                      <p className="text-[11px] font-bold text-slate-900 leading-snug">
                        {routing.jurisdiction.title}
                      </p>
                      <p className="text-[9.5px] text-slate-500 font-mono mt-0.5">
                        District Collectorate &amp; Administration Complex
                      </p>
                    </div>
                  </div>

                  {/* Tier 2: Revenue Division */}
                  <div className="flex items-start gap-3 bg-slate-50/70 p-3.5 rounded-xl border border-slate-200/80">
                    <div className="w-6 h-6 rounded-lg bg-blue-600 text-white font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-[9px] font-bold uppercase text-blue-700 tracking-wider block">
                        Revenue Division
                      </span>
                      <p className="text-[11px] font-bold text-slate-900 leading-snug">
                        {routing.division.title}
                      </p>
                      <p className="text-[9.5px] text-slate-500 font-mono mt-0.5">
                        Sub-Divisional Magistrate &amp; Revenue Officer (RDO)
                      </p>
                    </div>
                  </div>

                  {/* Tier 3: Local Sub-Division */}
                  <div className="flex items-start gap-3 bg-slate-50/70 p-3.5 rounded-xl border border-slate-200/80">
                    <div className="w-6 h-6 rounded-lg bg-blue-500 text-white font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                      3
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-[9px] font-bold uppercase text-blue-700 tracking-wider block">
                        Local Sub-Division &amp; Ward
                      </span>
                      <p className="text-[11px] font-bold text-slate-900 leading-snug">
                        {routing.subDivision.title}
                      </p>
                      <p className="text-[9.5px] text-slate-500 font-mono mt-0.5">
                        Municipal Corporation, Taluk Civic Cell &amp; Field Works
                      </p>
                    </div>
                  </div>
                </div>

                <div className="text-[9.5px] text-blue-900 font-mono bg-blue-50/60 p-3 rounded-xl border border-blue-100">
                  Prepared for routing through the relevant district and municipal administration offices.
                </div>
              </div>
            </div>
          )}

          {/* SLIDE 2: Official Statutory Dispatch Letter */}
          {currentSlide === 2 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-600 font-mono">
                  Official Communication Draft:
                </span>
                <button
                  type="button"
                  onClick={copyFullLetter}
                  className="text-[10px] font-semibold text-blue-700 hover:text-blue-900 flex items-center gap-1.5 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-xl border border-blue-200/80 transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedNotification ? "Copied Letter!" : "Copy Full Letter"}</span>
                </button>
              </div>

              {/* Envelope Header */}
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-1.5 text-[10.5px] font-mono">
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-bold uppercase w-14">To:</span>
                  <span className="font-semibold text-slate-900 truncate">{mail.to}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-bold uppercase w-14">CC:</span>
                  <span className="text-slate-700 truncate">{mail.cc}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-bold uppercase w-14">Subject:</span>
                  <span className="font-semibold text-slate-900 truncate">{mail.subject}</span>
                </div>
              </div>

              {/* Letter Body Preview */}
              <div className="p-4 bg-white rounded-2xl border border-slate-200 font-mono text-[10.5px] leading-relaxed text-slate-700 whitespace-pre-wrap max-h-56 overflow-y-auto">
                {mail.body}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Interactive Action Area: SWIPE-TO-DISPATCH + RECORD BUTTON */}
        <div className="p-4 sm:p-5 bg-white border-t border-slate-100 space-y-3 shrink-0">
          {/* THE INTERACTIVE "SWIPE TO DISPATCH" SLIDER */}
          <div className="space-y-1.5">
            <div
              ref={sliderTrackRef}
              className={`relative h-14 w-full rounded-2xl p-1 overflow-hidden select-none transition-colors shadow-sm ${
                isDispatched
                  ? 'bg-emerald-700'
                  : 'bg-blue-700'
              }`}
            >
              {/* Slider fill background */}
              <div
                className="absolute top-0 bottom-0 left-0 bg-blue-900/40 transition-all duration-75"
                style={{ width: `${Math.max(sliderProgress, 0)}%` }}
              />

              {/* Text label in track */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none px-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white flex items-center gap-2 font-mono">
                  {isDispatched ? (
                    <>
                      <CheckCircle className="w-4 h-4 text-white" />
                      <span>DISPATCH TRANSMITTED TO OFFICER!</span>
                    </>
                  ) : (
                    <>
                      <span>Slide to Dispatch to Officer</span>
                      <ChevronRight className="w-4 h-4 text-blue-200" />
                    </>
                  )}
                </span>
              </div>

              {/* Draggable slider thumb */}
              {!isDispatched && (
                <div
                  role="slider"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={sliderProgress}
                  aria-label="Slide to Dispatch to Officer"
                  tabIndex={0}
                  className="absolute top-1 bottom-1 w-12 rounded-xl bg-white text-blue-700 flex items-center justify-center font-bold shadow cursor-grab active:cursor-grabbing transition-transform"
                  style={{
                    left: `calc(${sliderProgress}% * (100% - 48px) / 100 + 4px)`,
                    touchAction: 'none'
                  }}
                  onTouchStart={(e) => handleSliderDragStart(e.targetTouches[0].clientX)}
                  onTouchMove={(e) => handleSliderDragMove(e.targetTouches[0].clientX)}
                  onTouchEnd={handleSliderDragEnd}
                  onMouseDown={(e) => handleSliderDragStart(e.clientX)}
                >
                  <Mail className="w-5 h-5 text-blue-700" />
                </div>
              )}
            </div>

            {/* Quick 1-Tap Fallback Link for Accessibility */}
            <div className="flex items-center justify-between px-1 text-[9.5px]">
              <span className="text-slate-500 font-mono">
                {isDispatched ? "Email client initialized" : "Swipe slider or tap instant send:"}
              </span>
              <button
                type="button"
                onClick={handleSendMail}
                className="text-blue-700 font-semibold hover:underline flex items-center gap-1 font-mono uppercase"
              >
                <span>Instant 1-Click Send</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </button>
            </div>
          </div>

          {/* Secondary Actions: View in Excel Records or Close */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onViewInHistory(report);
              }}
              className="flex-1 py-2.5 px-4 bg-blue-700 hover:bg-blue-800 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all shadow-sm flex items-center justify-center gap-2"
            >
              <FileSpreadsheet className="w-4 h-4 text-white" />
              <span>View in Evidence &amp; Records</span>
              <ArrowRight className="w-3.5 h-3.5 text-white" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="py-2.5 px-4 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  // Render via createPortal to guarantee mounting directly at document.body,
  // completely bypassing any nested container stacking contexts or z-index traps!
  if (typeof document !== 'undefined' && document.body) {
    return createPortal(modalContent, document.body);
  }

  return modalContent;
};

export default OfficerDispatchModal;
