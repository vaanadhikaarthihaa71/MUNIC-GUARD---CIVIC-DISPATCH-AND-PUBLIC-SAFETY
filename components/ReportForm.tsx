import React, { useState, useRef, useEffect } from 'react';
import { Category, Report, ReportStatus, ReportMode, DuplicateComplaintInfo, EmailDeliveryResult } from '../types';
import {
  analyzeReport,
  analyzeMultiIssueReport,
  getDepartmentForCategory,
  checkDuplicateComplaint,
  submitVerifiedComplaint,
  getEmailDeliveryStatus,
  retryOfficerEmail,
  followExistingComplaint,
  AnalysisResult,
  DuplicateComplaintError,
  VerificationRequestError
} from '../services/geminiService';
import { Upload, Camera, Sparkles, MapPin, AlertTriangle, ShieldCheck, ArrowRight, Building2, CheckCircle, RefreshCw, Mail, FileText, Copy, ExternalLink, X, GitCommit, Zap, Split, Layers, Columns, Phone, PhoneCall, Radio, Users, BookmarkCheck, Loader2 } from 'lucide-react';
import { generateDepartmentMail, PreparedMail } from '../services/emailService';
import { JurisdictionFlowchart, resolveJurisdiction } from './JurisdictionFlowchart';
import { UserSession } from './LoginPage';
import { compressImage } from '../utils/imageCompressor';
import { computeImageFingerprint, ClientImageFingerprint } from '../utils/imageFingerprint';
import { OfficerDispatchModal } from './OfficerDispatchModal';
import { SplitScreenDispatchModal } from './SplitScreenDispatchModal';
import { getDemoCompoundImage } from '../utils/demoImages';
import { 
  launchAndroidDialer, 
  MUNIC_GUARD_PRIVATE_TRUNK, 
  MUNIC_GUARD_DISPLAY_TRUNK, 
  MUNIC_GUARD_USSD_CODE 
} from '../utils/dialer';

interface ReportFormProps {
  onReportCreated: (report: Report, skipServerPersist?: boolean) => void;
  reports: Report[];
  currentUser?: UserSession | null;
  authToken?: string | null;
  onOpenIVR?: () => void;
  onViewRecords?: () => void;
  onComplaintFollowed?: () => void;
}

const INFRA_CATEGORIES = [
  { id: Category.ROAD, icon: '🛣️', color: 'bg-slate-500 shadow-slate-100', dept: 'PWD / Municipal Engg', label: 'Potholes / damaged roads' },
  { id: Category.SEWAGE, icon: '🌊', color: 'bg-teal-400 shadow-teal-100', dept: 'Municipal Sewerage / Local Body', label: 'Sewage overflow' },
  { id: Category.LAMP, icon: '💡', color: 'bg-amber-400 shadow-amber-100', dept: 'Electricity / Panchayat', label: 'Streetlight not working' },
  { id: Category.WATER_TANK, icon: '🚰', color: 'bg-sky-400 shadow-sky-100', dept: 'TWAD Water Works', label: 'Water Tank' },
  { id: Category.OTHER, icon: '🛠️', color: 'bg-indigo-400 shadow-indigo-100', dept: 'Municipal Office', label: 'Other Concern' },
  { 
    id: 'MULTI_UPLOAD' as any, 
    isMultiIssue: true, 
    icon: '📸⚡', 
    color: 'bg-gradient-to-br from-indigo-600 via-purple-600 to-teal-500 shadow-indigo-200', 
    dept: 'Dual Authority Split Dispatch', 
    label: 'Upload File (Dual-Issue: e.g. Road & Sewage)' 
  },
];

const SECURITY_CATEGORIES = [
  { id: Category.VIOLENCE, icon: '⚔️', color: 'bg-rose-600 shadow-rose-100', dept: 'Police Control' },
  { id: Category.THEFT, icon: '🕵️', color: 'bg-slate-800 shadow-slate-200', dept: 'Police Dispatch' },
  { id: Category.VANDALISM, icon: '🚨', color: 'bg-orange-500 shadow-orange-100', dept: 'Law Enforcement' },
  { id: Category.SUSPICIOUS, icon: '👁️', color: 'bg-indigo-600 shadow-indigo-100', dept: 'Public Safety Monitoring' },
  { id: Category.OTHER, icon: '🛠️', color: 'bg-slate-400 shadow-slate-100', dept: 'Police Bureau' },
];

const ReportForm: React.FC<ReportFormProps> = ({
  onReportCreated,
  reports: _reports,
  currentUser,
  authToken,
  onOpenIVR,
  onViewRecords,
  onComplaintFollowed
}) => {
  const [step, setStep] = useState(1);
  const [mode, setMode] = useState<ReportMode>(ReportMode.INFRASTRUCTURE);
  const [category, setCategory] = useState<Category | null>(null);
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [video, setVideo] = useState<string | null>(null);
  const [manualAddress, setManualAddress] = useState('');
  const [location, setLocation] = useState<{ lat?: number; lng?: number }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitPhase, setSubmitPhase] = useState<string>('');
  const [isOptimizingImages, setIsOptimizingImages] = useState(false);
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [validationNotice, setValidationNotice] = useState<{
    kind: 'mismatch' | 'unclear';
    title: string;
    message: string;
  } | null>(null);
  const [isScanning360, setIsScanning360] = useState(false);
  const [duplicateFound, setDuplicateFound] = useState<DuplicateComplaintInfo | null>(null);
  const [dispatchedReport, setDispatchedReport] = useState<{
    report: Report;
    mail: PreparedMail;
    emailDelivery: EmailDeliveryResult | null;
  } | null>(null);
  const [templatePreviewCategory, setTemplatePreviewCategory] = useState<Category | null>(null);
  const [copiedNotification, setCopiedNotification] = useState(false);

  const submitInFlightRef = useRef(false);
  const verificationCacheRef = useRef<Map<string, AnalysisResult>>(new Map());
  const attemptKeyRef = useRef<{ signature: string; idempotencyKey: string; reportId: string } | null>(null);
  
  // Multi-Issue Dual Authority Split Screen States
  const [isMultiIssueMode, setIsMultiIssueMode] = useState(false);
  const [dialerToast, setDialerToast] = useState<string | null>(null);
  const [splitScreenData, setSplitScreenData] = useState<{
    reportA: Report;
    reportB: Report;
    mailA: PreparedMail;
    mailB: PreparedMail;
    overallSummary: string;
  } | null>(null);

  // Dynamic Administrative Jurisdiction Flowchart States
  const [showJurisdictionFlowchart, setShowJurisdictionFlowchart] = useState(false);
  const [isJurisdictionConfirmed, setIsJurisdictionConfirmed] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [followState, setFollowState] = useState<{
    loading: boolean;
    done: boolean;
    alreadyFollowing: boolean;
    count: number;
    error: string | null;
  }>({ loading: false, done: false, alreadyFollowing: false, count: 0, error: null });

  useEffect(() => {
    return () => {
      if (videoRef.current?.srcObject) {
        (videoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (duplicateFound) {
      setFollowState({
        loading: false,
        done: false,
        alreadyFollowing: false,
        count: typeof duplicateFound.followerCount === 'number' ? duplicateFound.followerCount : 0,
        error: null
      });
    }
  }, [duplicateFound?.id, duplicateFound?.followerCount]);

  // Poll background officer email delivery status when pending (non-blocking after confirmation)
  useEffect(() => {
    const activeId = dispatchedReport?.report.id;
    const status = dispatchedReport?.emailDelivery?.status;
    if (!activeId || status !== 'pending' || !authToken) return;

    let cancelled = false;
    let attempts = 0;
    const timer = setInterval(async () => {
      attempts += 1;
      try {
        const updated = await getEmailDeliveryStatus({ authToken, complaintId: activeId });
        if (cancelled) return;
        setDispatchedReport((prev) =>
          prev && prev.report.id === activeId ? { ...prev, emailDelivery: updated } : prev
        );
        if (updated.status !== 'pending' || attempts >= 6) {
          clearInterval(timer);
        }
      } catch {
        if (attempts >= 6) clearInterval(timer);
      }
    }, 2000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [dispatchedReport?.report.id, dispatchedReport?.emailDelivery?.status, authToken]);

  const categories = mode === ReportMode.INFRASTRUCTURE ? INFRA_CATEGORIES : SECURITY_CATEGORIES;

  // Helper to reset validation/retry caches when evidence or category changes
  const resetVerificationState = () => {
    setValidationNotice(null);
    setDuplicateFound(null);
    setSubmitError(null);
    setFollowState({ loading: false, done: false, alreadyFollowing: false, count: 0, error: null });
    attemptKeyRef.current = null;
  };

  const handleFollowDuplicate = async () => {
    if (!duplicateFound) return;
    if (!authToken) {
      setFollowState((prev) => ({
        ...prev,
        error: 'Please sign in again to follow this complaint.'
      }));
      return;
    }

    setFollowState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const result = await followExistingComplaint({
        authToken,
        complaintId: duplicateFound.id
      });
      setFollowState({
        loading: false,
        done: true,
        alreadyFollowing: Boolean(result.alreadyFollowing),
        count: typeof result.followerCount === 'number' ? result.followerCount : followState.count,
        error: null
      });
      if (onComplaintFollowed) {
        onComplaintFollowed();
      }
    } catch (err: any) {
      setFollowState((prev) => ({
        ...prev,
        loading: false,
        error: err?.message || 'Unable to follow this complaint right now.'
      }));
    }
  };

  const extractVideoFrames = async (videoUrl: string): Promise<string[]> => {
    return new Promise((resolve) => {
      const v = document.createElement('video');
      v.src = videoUrl;
      v.crossOrigin = "anonymous";
      v.load();
      v.onloadeddata = async () => {
        const frames: string[] = [];
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 640 / Math.max(v.videoWidth || 640, 1));
        canvas.width = Math.round((v.videoWidth || 640) * scale);
        canvas.height = Math.round((v.videoHeight || 480) * scale);
        const ctx = canvas.getContext('2d');
        const timestamps = [0.2, Math.max(0.3, v.duration - 0.2)];
        
        for (const time of timestamps) {
          v.currentTime = time;
          await new Promise(r => setTimeout(r, 120));
          ctx?.drawImage(v, 0, 0, canvas.width, canvas.height);
          frames.push(canvas.toDataURL('image/jpeg', 0.65));
        }
        resolve(frames);
      };
    });
  };

  const start360Scan = async () => {
    setIsScanning360(true);
    setImages([]);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch (err) {
      alert("Camera access denied.");
      setIsScanning360(false);
    }
  };

  const captureFrame = () => {
    if (videoRef.current && canvasRef.current) {
      const context = canvasRef.current.getContext('2d');
      if (context) {
        const vWidth = videoRef.current.videoWidth || 640;
        const vHeight = videoRef.current.videoHeight || 480;
        const scale = Math.min(1, 800 / vWidth);
        canvasRef.current.width = Math.round(vWidth * scale);
        canvasRef.current.height = Math.round(vHeight * scale);
        context.drawImage(videoRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height);
        setImages(prev => [...prev, canvasRef.current!.toDataURL('image/jpeg', 0.75)]);
      }
    }
  };

  const stopScan = () => {
    if (videoRef.current?.srcObject) (videoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop());
    setIsScanning360(false);
  };

  const handleGetGPS = () => {
    setIsDetectingLocation(true);

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          setLocation({ lat, lng });

          try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 4500);
            const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`, {
              headers: { 'Accept': 'application/json' },
              signal: controller.signal
            });
            clearTimeout(timeoutId);
            if (res.ok) {
              const data = await res.json();
              if (data && data.display_name) {
                const a = data.address || {};
                const parts = [
                  a.road || a.street || a.suburb || a.neighbourhood || a.residential,
                  a.city || a.town || a.municipality || a.village || a.county || a.district,
                  a.state_district,
                  a.state,
                  a.postcode
                ].filter(Boolean);
                const resolvedAddr = parts.length > 0 ? parts.join(", ") : data.display_name;
                setManualAddress(resolvedAddr);
                setIsDetectingLocation(false);
                setShowJurisdictionFlowchart(true);
                setIsJurisdictionConfirmed(true);
                return;
              }
            }
          } catch (err) {
            console.warn("Reverse geocode lookup:", err);
          }

          setManualAddress(`GPS Coordinates: ${lat.toFixed(5)}° N, ${lng.toFixed(5)}° E`);
          setIsDetectingLocation(false);
          setShowJurisdictionFlowchart(true);
          setIsJurisdictionConfirmed(true);
        },
        (error) => {
          console.warn("Geolocation error:", error);
          setIsDetectingLocation(false);
          // Fallback to Dindigul default coordinates if user is testing in Dindigul
          const fallbackLat = 10.3673;
          const fallbackLng = 77.9803;
          setLocation({ lat: fallbackLat, lng: fallbackLng });
          setManualAddress("Dindigul Central Junction, Palani Road Corridor, Dindigul - 624001");
          setShowJurisdictionFlowchart(true);
          setIsJurisdictionConfirmed(true);
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    } else {
      setIsDetectingLocation(false);
      const fallbackLat = 10.3673;
      const fallbackLng = 77.9803;
      setLocation({ lat: fallbackLat, lng: fallbackLng });
      setManualAddress("Dindigul Central Municipal Jurisdiction, Tamil Nadu");
      setShowJurisdictionFlowchart(true);
      setIsJurisdictionConfirmed(true);
    }
  };

  // Main Submit Handler: strict sequential pipeline with zero silent bypasses
  const handleSubmit = async () => {
    if (submitInFlightRef.current) return;
    setSubmitError(null);

    if ((images.length === 0 && !video) || !manualAddress) {
      setSubmitError("Please provide photo evidence and location address.");
      return;
    }

    if (!isMultiIssueMode && mode !== ReportMode.AUTO_DETECT && !category) {
      setSubmitError("Please select an issue category.");
      return;
    }

    if (!authToken) {
      setSubmitError("Your session has expired. Please sign in again to submit a complaint.");
      return;
    }

    // MULTI-ISSUE COMPOUND DISPATCH (existing dual-issue workflow preserved)
    if (isMultiIssueMode) {
      submitInFlightRef.current = true;
      setIsSubmitting(true);
      setSubmitPhase("Checking uploaded image...");
      try {
        let analysisImages = [...images];
        if (video) {
          const frames = await extractVideoFrames(video);
          analysisImages = [...analysisImages, ...frames];
        }

        const multiResult = await analyzeMultiIssueReport(analysisImages, description);

        setSubmitPhase("Submitting complaint...");

        const baseAddress = manualAddress || "Civic Transit Cross Corridor";
        const caseIdA = `REP-ROAD-${Math.random().toString(36).substr(2, 5).toUpperCase()}`;
        const caseIdB = `REP-SEW-${Math.random().toString(36).substr(2, 5).toUpperCase()}`;

        const reportA: Report = {
          id: caseIdA,
          mode: ReportMode.INFRASTRUCTURE,
          category: multiResult.issueA.category,
          description: multiResult.issueA.detectedIssue,
          images,
          location: { latitude: location.lat, longitude: location.lng, manualAddress: baseAddress },
          status: ReportStatus.VERIFIED,
          timestamp: Date.now(),
          aiAnalysis: multiResult.issueA.analysis,
          urgencyLevel: multiResult.issueA.urgency,
          environmentalImpact: multiResult.issueA.environmentalImpact,
          detectedIssue: multiResult.issueA.detectedIssue,
          department: multiResult.issueA.department,
          autoDetected: true,
          reporterName: currentUser?.name || 'Citizen Reporter',
          isCompound: true,
          compoundPairId: caseIdB
        };

        const reportB: Report = {
          id: caseIdB,
          mode: ReportMode.INFRASTRUCTURE,
          category: multiResult.issueB.category,
          description: multiResult.issueB.detectedIssue,
          images,
          location: { latitude: location.lat, longitude: location.lng, manualAddress: baseAddress },
          status: ReportStatus.VERIFIED,
          timestamp: Date.now() + 10,
          aiAnalysis: multiResult.issueB.analysis,
          urgencyLevel: multiResult.issueB.urgency,
          environmentalImpact: multiResult.issueB.environmentalImpact,
          detectedIssue: multiResult.issueB.detectedIssue,
          department: multiResult.issueB.department,
          autoDetected: true,
          reporterName: currentUser?.name || 'Citizen Reporter',
          isCompound: true,
          compoundPairId: caseIdA
        };

        const mailA = generateDepartmentMail(reportA);
        const mailB = generateDepartmentMail(reportB);

        setSplitScreenData({
          reportA,
          reportB,
          mailA,
          mailB,
          overallSummary: multiResult.overallSummary
        });
      } catch (err: any) {
        console.error("Multi-issue submission failed:", err);
        setSubmitError(err?.message || "Unable to complete dual-issue analysis. Please try again.");
      } finally {
        submitInFlightRef.current = false;
        setIsSubmitting(false);
        setSubmitPhase('');
      }
      return;
    }

    submitInFlightRef.current = true;
    setIsSubmitting(true);
    setSubmitPhase("Checking uploaded image...");

    try {
      let analysisImages = [...images];
      if (video) {
        const frames = await extractVideoFrames(video);
        analysisImages = [...analysisImages, ...frames];
      }

      const primaryImage = analysisImages[0] || '';
      const fingerprint: ClientImageFingerprint = primaryImage
        ? await computeImageFingerprint(primaryImage)
        : { sha256: '', dHash: '', aHash: '', colorSig: [] };

      const cacheKey = `${mode}::${category || 'AUTO'}::${fingerprint.sha256 || primaryImage.slice(0, 64)}`;

      // STEP 1: Category-specific image verification (cached per image+category to avoid duplicate AI calls)
      let result = verificationCacheRef.current.get(cacheKey);
      if (!result) {
        result = await analyzeReport(mode, category, analysisImages, description);
        if (result.verificationStatus === 'PASS') {
          verificationCacheRef.current.set(cacheKey, result);
        }
      }

      if (result.verificationStatus === 'MISMATCH') {
        setValidationNotice({
          kind: 'mismatch',
          title: "Image Doesn't Match the Selected Category",
          message: "The uploaded image doesn't appear to show the issue selected. Please check your selection or upload a relevant image to continue."
        });
        return;
      }

      if (result.verificationStatus === 'UNCLEAR') {
        setValidationNotice({
          kind: 'unclear',
          title: 'Please Upload a Clearer Image',
          message: result.rejectionReason || 'The uploaded image is too blurry or dark to review. Please upload a clearer photo to continue.'
        });
        return;
      }

      const finalCategory = (mode === ReportMode.AUTO_DETECT ? result.detectedCategory : category) || category || Category.OTHER;

      // STEP 2: Shared backend duplicate complaint detection (50m radius + SHA-256 + perceptual hash + AI)
      setSubmitPhase("Checking for existing complaints...");
      if (primaryImage) {
        const dupResult = await checkDuplicateComplaint({
          authToken,
          category: finalCategory,
          latitude: location.lat,
          longitude: location.lng,
          image: primaryImage,
          fingerprint
        });

        if (dupResult.isDuplicate && dupResult.existingComplaint) {
          setDuplicateFound(dupResult.existingComplaint);
          return;
        }
      }

      // STEP 3: Submit verified, non-duplicate complaint and immediately trigger officer email notification
      setSubmitPhase("Submitting complaint...");
      const attemptSig = `${mode}::${finalCategory}::${fingerprint.sha256}::${location.lat ?? ''}::${location.lng ?? ''}::${manualAddress}`;
      if (!attemptKeyRef.current || attemptKeyRef.current.signature !== attemptSig) {
        const randomSuffix =
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        attemptKeyRef.current = {
          signature: attemptSig,
          idempotencyKey: `idem-${randomSuffix}`,
          reportId: `REP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
        };
      }

      const { reportId, idempotencyKey } = attemptKeyRef.current;
      const finalDepartment = result.department || getDepartmentForCategory(finalCategory, mode);

      const createdReport: Report = {
        id: reportId,
        mode,
        category: finalCategory,
        description: description || result.detectedIssue || `${finalCategory} reported for municipal action`,
        images,
        video: video || undefined,
        location: { latitude: location.lat, longitude: location.lng, manualAddress },
        status: ReportStatus.VERIFIED,
        timestamp: Date.now(),
        aiAnalysis: result.analysis,
        urgencyLevel: result.urgency,
        environmentalImpact: result.environmentalImpact,
        detectedIssue: result.detectedIssue,
        department: finalDepartment,
        autoDetected: mode === ReportMode.AUTO_DETECT,
        reporterName: currentUser?.name || 'Citizen Reporter'
      };

      const submitRes = await submitVerifiedComplaint({
        authToken,
        report: createdReport,
        idempotencyKey,
        fingerprint
      });

      const mail = generateDepartmentMail(createdReport);
      setDispatchedReport({
        report: createdReport,
        mail,
        emailDelivery: submitRes.emailDelivery
      });
    } catch (err: any) {
      if (err instanceof DuplicateComplaintError) {
        setDuplicateFound(err.existingComplaint);
        return;
      }
      if (err instanceof VerificationRequestError) {
        setSubmitError(err.message);
        return;
      }
      console.error("Submission failed:", err);
      setSubmitError("Unable to submit complaint right now. Please try again.");
    } finally {
      submitInFlightRef.current = false;
      setIsSubmitting(false);
      setSubmitPhase('');
    }
  };

  if (isScanning360) {
    return (
      <div className="fixed inset-0 z-[100] bg-black flex flex-col p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-white font-black italic uppercase tracking-wider text-xs bg-rose-600 px-3 py-1 rounded-full">360° Photo Capture</h2>
          <button onClick={stopScan} className="text-white/50 text-[10px] font-black uppercase">Close</button>
        </div>
        <div className="relative flex-1 bg-slate-900 rounded-[2rem] overflow-hidden border-2 border-rose-500/30">
          <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
          <div className="scan-line"></div>
        </div>
        <div className="py-8 flex flex-col items-center gap-6">
          <button onClick={captureFrame} className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center active:scale-95">
            <div className="w-16 h-16 bg-rose-600 rounded-full shadow-lg"></div>
          </button>
          <p className="text-white/40 text-[9px] font-bold uppercase tracking-widest">Captured: {images.length} / 4</p>
          {images.length >= 4 && (
            <button onClick={stopScan} className="w-full bg-rose-600 text-white font-black py-4 rounded-xl shadow-xl">Finalize</button>
          )}
        </div>
        <canvas ref={canvasRef} className="hidden" />
      </div>
    );
  }

  return (
    <div className="animate-in fade-in duration-500 pb-24">
      
      {/* Image Category Validation Notice (calm, human, non-accusatory) */}
      {validationNotice && (
        <div role="alert" className="bg-white p-6 sm:p-7 rounded-3xl shadow-sm border border-slate-200 mb-6 space-y-5">
          <div className="space-y-2">
            <h3 className="text-slate-900 font-bold text-lg tracking-tight leading-snug">
              {validationNotice.title}
            </h3>
            <p className="text-slate-600 text-sm leading-relaxed">
              {validationNotice.message}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                resetVerificationState();
                setImages([]);
                setVideo(null);
                setStep(2);
              }}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 px-4 rounded-xl text-sm transition-colors"
            >
              Upload Another Image
            </button>
            <button
              type="button"
              onClick={() => {
                resetVerificationState();
                setStep(1);
              }}
              className="sm:w-auto px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-sm transition-colors"
            >
              Change Category
            </button>
          </div>
        </div>
      )}

      {/* Duplicate Complaint Notice (blocks duplicate creation, offers Follow Issue) */}
      {duplicateFound && (
        <div role="alert" className="bg-white p-6 sm:p-7 rounded-3xl shadow-sm border border-slate-200 mb-6 space-y-5">
          <div className="space-y-2">
            <h3 className="text-slate-900 font-bold text-lg tracking-tight leading-snug">
              Similar Complaint Already Reported
            </h3>
            <p className="text-slate-600 text-sm leading-relaxed">
              This issue appears to have already been reported by another citizen nearby. You can follow it to track updates without submitting a duplicate report.
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 flex gap-4 items-start">
            {duplicateFound.image ? (
              <img
                src={duplicateFound.image}
                alt={`Existing complaint ${duplicateFound.id}`}
                className="w-20 h-20 rounded-xl object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-20 h-20 rounded-xl bg-slate-200 flex items-center justify-center text-slate-500 text-xs shrink-0">
                No photo
              </div>
            )}
            <div className="min-w-0 space-y-1.5 text-sm">
              <div className="font-mono text-xs text-slate-500">
                Ref: <span className="font-semibold text-slate-900">{duplicateFound.id}</span>
              </div>
              <div className="font-semibold text-slate-900 leading-snug">
                {duplicateFound.category}
              </div>
              <div className="text-slate-600 text-xs">
                Distance: <span className="font-semibold text-slate-900">{Math.round(duplicateFound.distanceMeters)} m away</span>
              </div>
              {duplicateFound.department && (
                <div className="text-slate-500 text-xs truncate">
                  {duplicateFound.department}
                </div>
              )}
              {followState.count > 0 && (
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 pt-0.5">
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {followState.count} {followState.count === 1 ? 'citizen following' : 'citizens following'}
                  </span>
                </div>
              )}
            </div>
          </div>

          {followState.error && (
            <div className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
              {followState.error}
            </div>
          )}

          {followState.done ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-start gap-2.5 text-emerald-900 text-sm">
                <BookmarkCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  {followState.alreadyFollowing
                    ? "You're already linked to this complaint. Updates are available in your Records."
                    : "You're following this issue. Updates will appear in your Records."}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                {onViewRecords && (
                  <button
                    type="button"
                    onClick={() => {
                      resetVerificationState();
                      onViewRecords();
                    }}
                    className="flex-1 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold py-2.5 px-4 rounded-xl text-sm transition-colors"
                  >
                    View My Records
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    resetVerificationState();
                    setImages([]);
                    setVideo(null);
                    setCategory(null);
                    setIsMultiIssueMode(false);
                    setStep(1);
                  }}
                  className="sm:w-auto px-4 py-2.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-semibold rounded-xl text-sm transition-colors"
                >
                  Report a Different Issue
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={followState.loading}
                onClick={handleFollowDuplicate}
                className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold py-3 px-4 rounded-xl text-sm transition-colors flex items-center justify-center gap-2 shadow-sm"
              >
                {followState.loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Following issue...</span>
                  </>
                ) : (
                  <>
                    <BookmarkCheck className="w-4 h-4" />
                    <span>Follow This Issue</span>
                  </>
                )}
              </button>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    resetVerificationState();
                    setImages([]);
                    setVideo(null);
                    setStep(2);
                  }}
                  className="flex-1 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-sm transition-colors"
                >
                  Upload Another Image
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetVerificationState();
                    setImages([]);
                    setVideo(null);
                    setCategory(null);
                    setIsMultiIssueMode(false);
                    setStep(1);
                  }}
                  className="flex-1 px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold rounded-xl text-sm transition-colors"
                >
                  Report a Different Issue
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Dispatch Center Interface */}
      {!validationNotice && !duplicateFound && (
        <div className="space-y-6">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Dispatch Center</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Select a category, attach clear photo evidence, and lock the location to submit your report.
            </p>
          </div>

          {/* DIVISION SELECTOR: CITY REPAIR & PUBLIC SAFETY */}
          <div className="flex p-1.5 bg-slate-200/70 rounded-2xl gap-1.5">
            <button 
              type="button"
              onClick={() => { 
                setMode(ReportMode.INFRASTRUCTURE); 
                setCategory(null); 
                setIsMultiIssueMode(false);
                resetVerificationState();
                setStep(1); 
              }} 
              className={`flex-1 py-3 px-3 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
                mode === ReportMode.INFRASTRUCTURE 
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30' 
                  : 'text-slate-600 hover:text-slate-900 bg-white/50'
              }`}
            >
              <span>🛣️ City Repair</span>
            </button>

            <button 
              type="button"
              onClick={() => { 
                setMode(ReportMode.SECURITY); 
                setCategory(null); 
                setIsMultiIssueMode(false);
                resetVerificationState();
                setStep(1); 
              }} 
              className={`flex-1 py-3 px-3 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
                mode === ReportMode.SECURITY 
                  ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/30' 
                  : 'text-slate-600 hover:text-slate-900 bg-white/50'
              }`}
            >
              <span>🛡️ Public Safety</span>
            </button>
          </div>

          {/* ========================================================================= */}
          {/* STEP 1: CATEGORY PICKER */}
          {/* ========================================================================= */}
          {step === 1 && (
            <div className="space-y-4 animate-in fade-in duration-300">
              <div className="flex justify-between items-center px-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  Select {mode === ReportMode.INFRASTRUCTURE ? 'Civic Category' : 'Security Alert Category'}
                </span>
                <span className="text-[9px] font-mono text-indigo-600 font-bold">Step 1 of 3</span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {categories.map(cat => {
                  const isMulti = (cat as any).isMultiIssue;
                  return (
                    <button 
                      key={cat.id} 
                      onClick={() => {
                        if (isMulti) {
                          setIsMultiIssueMode(true);
                          setCategory(Category.OTHER); 
                          setStep(2);
                        } else {
                          setIsMultiIssueMode(false);
                          setCategory(cat.id); 
                          setStep(2);
                        }
                      }} 
                      className={`p-6 rounded-[2rem] border-2 text-left transition-all active:scale-95 relative overflow-hidden group ${
                        isMulti
                          ? (isMultiIssueMode
                              ? 'border-indigo-500 bg-gradient-to-br from-indigo-50 via-purple-50 to-teal-50 shadow-md ring-2 ring-indigo-400/50'
                              : 'border-indigo-200/80 bg-gradient-to-br from-white via-indigo-50/40 to-teal-50/30 hover:border-indigo-400 shadow-sm')
                          : (category === cat.id && !isMultiIssueMode
                              ? 'border-indigo-600 bg-indigo-50 shadow-md' 
                              : 'border-slate-100 bg-white hover:border-slate-200 shadow-sm')
                      }`}
                    >
                      {isMulti && (
                        <span className="absolute top-3 right-3 text-[7px] font-black uppercase font-mono px-2 py-0.5 rounded-full bg-gradient-to-r from-indigo-600 to-teal-600 text-white shadow-sm tracking-wider">
                          Dual Issue
                        </span>
                      )}
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl mb-3 ${cat.color} text-white`}>
                        {cat.icon}
                      </div>
                      <div className="font-black text-slate-800 text-[10px] uppercase tracking-widest leading-tight">
                        {isMulti ? "Upload File (Dual-Issue)" : cat.id}
                      </div>
                      <div className="text-[7.5px] font-mono text-slate-400 mt-1 font-bold">
                        {isMulti ? "e.g. Road Repair & Sewage" : cat.dept}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* SUBDIVISIONS 1 & 2: STEP 2 - PROOF COLLECTION */}
          {/* ========================================================================= */}
          {mode !== ReportMode.AUTO_DETECT && step === 2 && (
            <div className="space-y-6 animate-in slide-in-from-right-4">
              <div className="flex items-center gap-4">
                <button onClick={() => setStep(1)} className="p-3 bg-white border border-slate-200 rounded-xl active:scale-90 transition-all">
                  ←
                </button>
                <div>
                  <h3 className="text-lg font-bold tracking-tight text-slate-900">
                    {isMultiIssueMode ? "Dual-Issue Proof Collection" : "Proof Collection"}
                  </h3>
                  <p className="text-xs font-medium text-indigo-600 mt-0.5">
                    {isMultiIssueMode 
                      ? "Split-Screen Multi-Authority Dispatch (e.g. Road Repair & Sewage)"
                      : `Category: ${category}`}
                  </p>
                </div>
              </div>

              {isMultiIssueMode ? (
                <div className="space-y-3">
                  <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-teal-950 text-white border-2 border-indigo-500/40 rounded-2xl p-4 shadow-lg space-y-2">
                    <div className="flex items-center gap-2">
                      <Split className="w-4 h-4 text-indigo-400" />
                      <span className="text-xs font-black uppercase tracking-wider text-amber-300">
                        Dual-Issue Photo Review
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      Upload or take a photo showing <strong>two civic issues</strong> (for example, road damage and overflowing sewage). The system helps separate both issues and prepare notices for each responsible department.
                    </p>
                  </div>

                  {/* Quick Demo Preset */}
                  <div className="bg-slate-900 border border-amber-500/30 rounded-2xl p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-white">
                    <div className="space-y-0.5 text-center sm:text-left">
                      <div className="flex items-center justify-center sm:justify-start gap-1.5 text-amber-400 font-black text-xs uppercase tracking-wider">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Try Demo: Road Repair & Sewage Overflow</span>
                      </div>
                      <p className="text-[10px] text-slate-400">
                        Auto-loads sample civic evidence photo with cracked road + sewage drain
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const demoImg = getDemoCompoundImage();
                        setImages([demoImg]);
                        setManualAddress("Palani Highway Corridor & Drainage Junction, Ward 11");
                        setDescription("Cracked asphalt carriageway with deep potholes (~15cm) directly adjacent to overflowing municipal sewage drain creating severe road transit risk and biological wastewater runoff.");
                      }}
                      className="w-full sm:w-auto px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-[10px] uppercase tracking-wider rounded-xl shadow-md active:scale-95 transition-all shrink-0 flex items-center justify-center gap-1.5"
                    >
                      <Zap className="w-3.5 h-3.5 fill-slate-950" />
                      <span>Load Road & Sewage Demo</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-indigo-50 border border-indigo-200/70 rounded-2xl p-4 text-xs text-indigo-950 font-medium flex items-start gap-3 shadow-sm">
                  <span className="text-base">🔍</span>
                  <div className="leading-relaxed">
                    <span className="font-black uppercase text-[10px] tracking-wider block text-indigo-900 mb-0.5">Photo Evidence Guidelines</span>
                    Photograph the actual <strong>municipal infrastructure or public site</strong>. Photos of unrelated personal or household items cannot be accepted for civic complaints.
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={() => (document.getElementById('img-in') as HTMLInputElement | null)?.click()} 
                  className="p-8 bg-white border-2 border-dashed border-slate-200 hover:border-indigo-400 rounded-[2rem] text-center active:scale-95 transition-all"
                >
                  <div className="text-2xl mb-2">📸</div>
                  <p className="text-[9px] font-black text-slate-600 uppercase">Add Photos</p>
                </button>
                
                <button 
                  onClick={() => (document.getElementById('vid-in') as HTMLInputElement | null)?.click()} 
                  className="p-8 bg-white border-2 border-dashed border-slate-200 hover:border-indigo-400 rounded-[2rem] text-center active:scale-95 transition-all"
                >
                  <div className="text-2xl mb-2">📹</div>
                  <p className="text-[9px] font-black text-slate-600 uppercase">Video Evidence</p>
                </button>
              </div>

              <input 
                id="img-in" 
                type="file" 
                accept="image/*" 
                capture="environment" 
                multiple 
                className="hidden" 
                onChange={async (e) => {
                  const input = e.currentTarget;
                  const fileList = input.files ? (Array.from(input.files) as File[]) : [];
                  input.value = '';
                  if (fileList.length > 0) {
                    setIsOptimizingImages(true);
                    try {
                      const compressed = await Promise.all(
                        fileList.map(f => compressImage(f, 768, 768, 0.72))
                      );
                      setImages(prev => [...prev, ...compressed.filter(Boolean)]);
                    } finally {
                      setIsOptimizingImages(false);
                    }
                  }
                }} 
              />

              <input 
                id="vid-in" 
                type="file" 
                accept="video/*" 
                capture="environment" 
                className="hidden" 
                onChange={(e) => {
                  const input = e.currentTarget;
                  const file = input.files && input.files.length > 0 ? (input.files[0] as File) : null;
                  input.value = '';
                  if (file) {
                    const r = new FileReader();
                    r.onload = () => setVideo(r.result as string);
                    r.readAsDataURL(file);
                  }
                }} 
              />

              {/* Evidence Previews */}
              {(images.length > 0 || video || isOptimizingImages) && (
                <div className="space-y-2 bg-slate-50 p-3 rounded-2xl border border-slate-200/80">
                  <div className="flex justify-between items-center px-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[9px] font-black uppercase text-slate-500 tracking-wider">
                        Attached Files ({images.length + (video ? 1 : 0)})
                      </span>
                      {isOptimizingImages && (
                        <span className="inline-flex items-center gap-1 text-[8px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-bold animate-pulse">
                          <Zap className="w-2.5 h-2.5 text-emerald-600" /> Optimizing photo...
                        </span>
                      )}
                    </div>
                    {images.length > 0 && (
                      <button 
                        type="button"
                        onClick={() => { setImages([]); setVideo(null); }} 
                        className="text-[8px] font-mono text-rose-500 uppercase font-bold hover:underline"
                      >
                        Clear All
                      </button>
                    )}
                  </div>
                  <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
                    {images.map((img, i) => (
                      <div key={i} className="relative w-20 h-20 rounded-xl overflow-hidden border-2 border-indigo-400/70 shadow-sm flex-shrink-0 group">
                        <img src={img} className="w-full h-full object-cover" alt="Proof" />
                        <button 
                          type="button"
                          onClick={() => setImages(prev => prev.filter((_, idx) => idx !== i))} 
                          className="absolute top-1 right-1 bg-rose-600 hover:bg-rose-700 text-white w-5 h-5 rounded-full text-[9px] flex items-center justify-center font-bold shadow"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                    {video && (
                      <div className="relative w-20 h-20 rounded-xl overflow-hidden border-2 border-indigo-500 shadow-sm flex-shrink-0">
                        <video src={video} className="w-full h-full object-cover" muted loop autoPlay />
                        <div className="absolute inset-0 bg-indigo-500/20 flex items-center justify-center text-[9px] font-black text-white uppercase">Video</div>
                        <button 
                          type="button"
                          onClick={() => setVideo(null)} 
                          className="absolute top-1 right-1 bg-rose-600 hover:bg-rose-700 text-white w-5 h-5 rounded-full text-[8px] flex items-center justify-center font-bold shadow"
                        >
                          ✕
                        </button>
                      </div>
                    )}
                  </div>

                  {isMultiIssueMode && images.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-200/60 text-[8.5px] font-mono font-bold">
                      <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 border border-indigo-300">
                        🛣️ Target 1: PWD Road Repair
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-teal-100 text-teal-800 border border-teal-300">
                        🌊 Target 2: Municipal Sewerage
                      </span>
                      <span className="text-slate-400 font-sans text-[8px] font-medium">
                        &bull; AI Split Screen ready
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Description */}
              <div className="space-y-1.5">
                <label className="text-[9px] font-black uppercase text-slate-500 tracking-wider block">
                  Incident Description & Details
                </label>
                <textarea 
                  value={description} 
                  onChange={(e) => setDescription(e.target.value)} 
                  placeholder="Describe the defect, location details, or hazard..." 
                  className="w-full bg-white border border-slate-200 focus:border-indigo-500 rounded-2xl p-3.5 text-xs font-medium min-h-[90px] outline-none shadow-sm transition-colors" 
                />
              </div>

              <button 
                type="button"
                disabled={images.length === 0 && !video} 
                onClick={() => setStep(3)} 
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-black py-4 rounded-2xl shadow-xl disabled:opacity-30 active:scale-95 text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2"
              >
                <span>Proceed to Step 3: Location Lock</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* ========================================================================= */}
          {/* STEP 3 - FINALIZATION & LOCATION VERIFICATION */}
          {/* ========================================================================= */}
          {step === 3 && (
            <div className="space-y-5 animate-in slide-in-from-right-4">
              <div className="flex items-center gap-3">
                <button 
                  type="button"
                  onClick={() => setStep(2)} 
                  className="p-2.5 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl active:scale-90 transition-all text-slate-700 font-bold"
                >
                  ←
                </button>
                <div>
                  <h3 className="text-lg font-bold tracking-tight text-slate-900">Location &amp; Department Routing</h3>
                  <p className="text-xs font-medium text-indigo-600 mt-0.5">Step 3 of 3 &bull; Location &amp; Authority Details</p>
                </div>
              </div>

              {/* GPS & Location Box */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-black uppercase text-slate-500 tracking-wider flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-indigo-600" />
                    GPS Coordinates & Landmark
                  </span>
                  <div className="flex items-center gap-1.5">
                    {location.lat && (
                      <span className="text-[8px] font-mono text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        GPS Locked ✓
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex gap-2">
                  <button 
                    type="button"
                    onClick={handleGetGPS} 
                    className={`py-3 px-4 rounded-xl flex items-center justify-center gap-2 font-black text-[9px] uppercase tracking-wider transition-all shrink-0 ${
                      location.lat 
                        ? 'bg-emerald-600 text-white shadow-md' 
                        : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-md'
                    }`}
                  >
                    {isDetectingLocation ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <MapPin className="w-3.5 h-3.5" />
                    )}
                    <span>{location.lat ? "Re-Check GPS" : "Get GPS"}</span>
                  </button>

                  <input 
                    value={manualAddress} 
                    onChange={(e) => setManualAddress(e.target.value)} 
                    placeholder="Enter street address, landmark or civic ward..." 
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold shadow-inner outline-none focus:border-indigo-500 transition-colors" 
                  />
                </div>

                {/* Quick Location Shortcuts */}
                <div className="pt-2 border-t border-slate-100 flex items-center gap-2 flex-wrap">
                  <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">Quick Fill:</span>
                  {[
                    { label: "Dindigul Central", addr: "Palani Highway Corridor, Dindigul Central Junction, Dindigul - 624001", lat: 10.3673, lng: 77.9803 },
                    { label: "Dindigul Bus Stand", addr: "Main Bazaar Road & Bus Stand Zone, Dindigul Municipal Ward 04", lat: 10.3621, lng: 77.9745 },
                    { label: "Trichy Central", addr: "Collectorate Complex & Cantonment, Tiruchirappalli - 620001", lat: 10.7905, lng: 78.7047 },
                    { label: "Madurai Corporation", addr: "Anna Maligai, Corporation Central Zone, Madurai - 625020", lat: 9.9252, lng: 78.1198 }
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setLocation({ lat: preset.lat, lng: preset.lng });
                        setManualAddress(preset.addr);
                        setIsJurisdictionConfirmed(true);
                      }}
                      className="text-[8px] font-bold px-2 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 rounded-lg border border-slate-200 transition-colors"
                    >
                      📍 {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dynamic Civic Administrative Jurisdiction Card */}
              <div className="bg-gradient-to-r from-indigo-50/90 to-purple-50/90 border border-indigo-200/80 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-black uppercase tracking-wider text-indigo-950 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                    Civic Administrative Authority
                  </span>
                  <span className="text-[8px] font-mono text-indigo-700 font-bold bg-white px-2 py-0.5 rounded-full border border-indigo-200">
                    Department Hierarchy
                  </span>
                </div>
                
                <div className="bg-white/95 rounded-xl p-3 border border-indigo-100 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-black text-indigo-950">
                      {resolveJurisdiction(manualAddress, location.lat, location.lng).regionName}
                    </div>
                    <div className="text-[8px] text-slate-500 mt-0.5">
                      Apex: {resolveJurisdiction(manualAddress, location.lat, location.lng).jurisdiction.title}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowJurisdictionFlowchart(!showJurisdictionFlowchart)}
                    className="text-[8.5px] font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 px-2.5 py-1.5 rounded-xl border border-indigo-200 shrink-0"
                  >
                    {showJurisdictionFlowchart ? "Hide Hierarchy" : "View Flowchart"}
                  </button>
                </div>
              </div>

              {/* JURISDICTION HIERARCHY FLOW CHART (COLLECTORATE -> RDO -> TAHSILDAR -> PWD) */}
              {showJurisdictionFlowchart && (
                <JurisdictionFlowchart
                  isConfirmed={isJurisdictionConfirmed}
                  onConfirm={() => setIsJurisdictionConfirmed(prev => !prev)}
                  address={manualAddress}
                  lat={location.lat}
                  lng={location.lng}
                />
              )}

              {submitError && (
                <div role="alert" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    <span>{submitError}</span>
                  </div>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleSubmit()}
                    className="px-3 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-semibold shrink-0 disabled:opacity-50"
                  >
                    Try Again
                  </button>
                </div>
              )}

              {/* Submit Dispatch Action */}
              <button 
                type="button"
                disabled={isSubmitting || !manualAddress || (images.length === 0 && !video)} 
                onClick={() => handleSubmit()} 
                className="w-full bg-gradient-to-r from-indigo-600 via-indigo-700 to-indigo-800 hover:from-indigo-500 hover:to-indigo-700 text-white font-black py-4 rounded-2xl shadow-xl shadow-indigo-600/30 flex items-center justify-center gap-2.5 active:scale-95 text-xs uppercase tracking-widest disabled:opacity-40 transition-all"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{submitPhase || "Checking uploaded image..."}</span>
                  </>
                ) : isMultiIssueMode ? (
                  <>
                    <Split className="w-4 h-4 text-amber-300" />
                    <span>Review Dual Issues &amp; Prepare Notices</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>Submit Complaint &amp; Prepare Notice</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: DEPARTMENT EMAIL TEMPLATE PREVIEW (FOR THE 3 DEPARTMENTS)        */}
      {/* ========================================================================= */}
      {templatePreviewCategory && (() => {
        const demoReport: Report = {
          id: 'SAMPLE-CASE',
          mode: ReportMode.INFRASTRUCTURE,
          category: templatePreviewCategory,
          description: `Citizen notice regarding ${templatePreviewCategory} requiring urgent municipal inspection and remediation.`,
          images: [],
          location: { manualAddress: 'Main Ring Road / Cross Junction, Ward 12' },
          status: ReportStatus.VERIFIED,
          timestamp: Date.now(),
          aiAnalysis: `Visual inspection confirms active ${templatePreviewCategory} hazard. High priority department repair mandated.`,
          department: getDepartmentForCategory(templatePreviewCategory, ReportMode.INFRASTRUCTURE),
          autoDetected: true,
          detectedIssue: templatePreviewCategory === Category.ROAD 
            ? 'Potholes / damaged roads' 
            : (templatePreviewCategory === Category.SEWAGE ? 'Sewage overflow' : 'Streetlight not working')
        };
        const sampleMail = generateDepartmentMail(demoReport);

        return (
          <div className="fixed inset-0 z-[9999] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-3xl max-w-xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200">
              <div className="bg-slate-900 text-white p-5 flex items-center justify-between border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-violet-600 flex items-center justify-center text-white">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black italic uppercase tracking-tight text-white">
                      Department Mail Specification
                    </h3>
                    <p className="text-[9px] text-slate-400 font-mono">
                      {sampleMail.departmentName} &bull; {templatePreviewCategory}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => setTemplatePreviewCategory(null)}
                  className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="bg-slate-50 p-4 border-b border-slate-200 space-y-1.5 text-xs font-mono">
                <div className="flex items-center gap-2">
                  <span className="text-slate-400 font-bold text-[10px] uppercase w-16">To:</span>
                  <span className="font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200 truncate">
                    {sampleMail.to}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-400 font-bold text-[10px] uppercase w-16">CC:</span>
                  <span className="text-slate-600 truncate text-[11px]">
                    {sampleMail.cc}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-400 font-bold text-[10px] uppercase w-16">Subject:</span>
                  <span className="font-bold text-slate-800 text-[11px] truncate">
                    {sampleMail.subject}
                  </span>
                </div>
              </div>

              <div className="p-5 flex-1 overflow-y-auto font-mono text-[11px] leading-relaxed text-slate-800 whitespace-pre-wrap bg-white select-text">
                {sampleMail.body}
              </div>

              <div className="p-4 bg-slate-100 border-t border-slate-200 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const fullText = `TO: ${sampleMail.to}\nCC: ${sampleMail.cc}\nSUBJECT: ${sampleMail.subject}\n\n${sampleMail.body}`;
                    navigator.clipboard?.writeText(fullText)?.catch(() => {});
                    setCopiedNotification(true);
                    setTimeout(() => setCopiedNotification(false), 2000);
                  }}
                  className="px-4 py-3 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl text-xs font-black text-slate-700 uppercase tracking-wider flex items-center gap-2 active:scale-95 transition-all shadow-sm"
                >
                  {copiedNotification ? <CheckCircle className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-500" />}
                  <span>{copiedNotification ? "Copied Template!" : "Copy Template Text"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTemplatePreviewCategory(null)}
                  className="py-3 px-6 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black uppercase tracking-wider active:scale-95 transition-all"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* MODAL 2: REPORT DISPATCH CONFIRMATION & DIRECT DEPARTMENT MAIL ACTION      */}
      {/* ========================================================================= */}
      {dispatchedReport && (
        <OfficerDispatchModal
          report={dispatchedReport.report}
          mail={dispatchedReport.mail}
          emailDelivery={dispatchedReport.emailDelivery}
          onRetryEmail={
            authToken
              ? async () => {
                  try {
                    const updated = await retryOfficerEmail({
                      authToken,
                      complaintId: dispatchedReport.report.id
                    });
                    setDispatchedReport((prev) =>
                      prev ? { ...prev, emailDelivery: updated } : prev
                    );
                  } catch (err: any) {
                    setDispatchedReport((prev) =>
                      prev && prev.emailDelivery
                        ? {
                            ...prev,
                            emailDelivery: {
                              ...prev.emailDelivery,
                              status: 'failed',
                              error: err?.message || 'Retry failed. Please try again.'
                            }
                          }
                        : prev
                    );
                  }
                }
              : undefined
          }
          onClose={() => {
            onReportCreated(dispatchedReport.report, true);
            setDispatchedReport(null);
            attemptKeyRef.current = null;
          }}
          onViewInHistory={(rep) => {
            onReportCreated(rep, true);
            setDispatchedReport(null);
            attemptKeyRef.current = null;
          }}
        />
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: DUAL-AUTHORITY SPLIT SCREEN DISPATCH MODAL                        */}
      {/* ========================================================================= */}
      {splitScreenData && (
        <SplitScreenDispatchModal
          reportA={splitScreenData.reportA}
          reportB={splitScreenData.reportB}
          mailA={splitScreenData.mailA}
          mailB={splitScreenData.mailB}
          overallSummary={splitScreenData.overallSummary}
          onClose={() => setSplitScreenData(null)}
          onConfirmBothDispatched={(repA, repB) => {
            onReportCreated(repA);
            onReportCreated(repB);
            setSplitScreenData(null);
            // Reset form state
            setImages([]);
            setVideo(null);
            setDescription('');
            setIsMultiIssueMode(false);
            resetVerificationState();
            setStep(1);
          }}
        />
      )}
    </div>
  );
};

export default ReportForm;
