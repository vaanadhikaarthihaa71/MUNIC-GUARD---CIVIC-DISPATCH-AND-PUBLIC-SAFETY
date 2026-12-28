import React, { useState, useEffect, useRef } from 'react';
import { Category, Report, ReportMode, ReportStatus } from '../types';
import { dtmfAudio } from '../utils/dtmfAudio';
import { getDepartmentForCategory } from '../services/geminiService';
import { getSewageFallbackImage, getVandalismFallbackImage } from '../utils/demoImages';
import { 
  Phone, 
  PhoneCall, 
  PhoneOff, 
  Volume2, 
  VolumeX, 
  Radio, 
  CheckCircle, 
  AlertTriangle, 
  ShieldCheck, 
  Copy, 
  Check, 
  MessageSquare, 
  MapPin, 
  Building2, 
  Clock, 
  Globe,
  Smartphone,
  ExternalLink,
  Mic,
  MicOff,
  Sparkles,
  Zap,
  RotateCcw
} from 'lucide-react';
import { 
  MUNIC_GUARD_PRIVATE_TRUNK,
  MUNIC_GUARD_DISPLAY_TRUNK,
  MUNIC_GUARD_USSD_CODE,
  MUNIC_GUARD_PRIVATE_EXTENSIONS,
  MunicGuardExtension,
  launchAndroidDialer, 
  sanitizePhoneNumber 
} from '../utils/dialer';

interface RuralIVRModalProps {
  isOpen: boolean;
  onClose: () => void;
  onReportCreated: (report: Report) => void;
}

type CallState = 
  | 'IDLE' 
  | 'DIALING' 
  | 'CONNECTED_GREETING' 
  | 'SUB_CATEGORY' 
  | 'LOCATION_INPUT' 
  | 'VOICE_NOTE' 
  | 'BOOKING_DISPATCH' 
  | 'COMPLETED_SMS' 
  | 'CALL_ENDED';

type Language = 'en' | 'hi' | 'ta';

// Known Pincodes mapping for fast rural / ward demonstration
const PINCODE_MAP: Record<string, { town: string; district: string; lat: number; lng: number }> = {
  '624001': { town: 'Ward 04, Central Municipal Sector', district: 'Municipal Zone 1', lat: 10.3673, lng: 77.9803 },
  '624002': { town: 'Natham Road Gram Panchayat Sector', district: 'Municipal Zone 2', lat: 10.3750, lng: 78.0120 },
  '620001': { town: 'Panchayat Union Transit Sector', district: 'Municipal North Zone', lat: 10.7905, lng: 78.7047 },
  '625001': { town: 'Rural Agriculture Belt Corridor', district: 'Municipal South Zone', lat: 10.0305, lng: 78.3364 },
  '600001': { town: 'Industrial & Residential Sub-Division', district: 'Municipal Metro Zone', lat: 13.0827, lng: 80.2707 },
  '110001': { town: 'Central Secretariat Civic Block', district: 'Municipal Central Division', lat: 28.6139, lng: 77.2090 },
};

export const RuralIVRModal: React.FC<RuralIVRModalProps> = ({ isOpen, onClose, onReportCreated }) => {
  const [activeTab, setActiveTab] = useState<'softphone' | 'button_phone' | 'directory'>('softphone');
  const [callState, setCallState] = useState<CallState>('IDLE');
  const [dialBuffer, setDialBuffer] = useState<string>('100');
  const [language, setLanguage] = useState<Language>('en');
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [callerPhone, setCallerPhone] = useState('+91 98412 80451');
  const [callDuration, setCallDuration] = useState(0);
  const [lcdTranscript, setLcdTranscript] = useState('MUNIC GUARD CIVIC HELPLINE // ENTER EXT (100-105, 999) OR PRESS CALL');
  const [selectedDomain, setSelectedDomain] = useState<ReportMode | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [pincodeBuffer, setPincodeBuffer] = useState('');
  const [resolvedLocation, setResolvedLocation] = useState<{ address: string; lat: number; lng: number } | null>(null);
  const [recordedVoiceNote, setRecordedVoiceNote] = useState('');
  const [isRecordingMic, setIsRecordingMic] = useState(false);
  const [generatedReport, setGeneratedReport] = useState<Report | null>(null);
  const [copiedNumber, setCopiedNumber] = useState(false);
  const [lastKeyPressed, setLastKeyPressed] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [customOfficerLine, setCustomOfficerLine] = useState('');

  const durationTimerRef = useRef<any>(null);
  const recognitionRef = useRef<any>(null);
  const startCallTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const completionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPendingTimers = () => {
    if (startCallTimerRef.current) {
      clearTimeout(startCallTimerRef.current);
      startCallTimerRef.current = null;
    }
    if (completionTimerRef.current) {
      clearTimeout(completionTimerRef.current);
      completionTimerRef.current = null;
    }
  };

  const stopActiveRecognition = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
      recognitionRef.current = null;
    }
    setIsRecordingMic(false);
  };

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleAndroidDial = (numberToDial: string) => {
    const res = launchAndroidDialer(numberToDial);
    triggerToast(res.message);
  };

  // Keyboard accessibility
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;

      const key = e.key;
      if (['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '#'].includes(key)) {
        e.preventDefault();
        handleKeypadPress(key);
      } else if (key === 'Enter') {
        e.preventDefault();
        if (callState === 'IDLE' || callState === 'CALL_ENDED') {
          handleStartCall(dialBuffer || '100');
        } else {
          handleKeypadPress('#');
        }
      } else if (key === 'Escape') {
        e.preventDefault();
        if (callState !== 'IDLE' && callState !== 'CALL_ENDED') {
          handleEndCall();
        } else {
          onClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, callState, dialBuffer, selectedDomain, selectedCategory, pincodeBuffer, language, recordedVoiceNote, resolvedLocation, isAudioMuted, onClose]);

  // Clean up timers, speech synthesis, and microphone recognition when modal closes or unmounts
  useEffect(() => {
    if (!isOpen) {
      clearPendingTimers();
      stopActiveRecognition();
      stopSpeaking();
    }
    return () => {
      clearPendingTimers();
      stopActiveRecognition();
      stopSpeaking();
    };
  }, [isOpen]);

  // Call timer interval
  useEffect(() => {
    if (callState !== 'IDLE' && callState !== 'DIALING' && callState !== 'CALL_ENDED') {
      durationTimerRef.current = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
    } else {
      if (durationTimerRef.current) clearInterval(durationTimerRef.current);
    }
    return () => {
      if (durationTimerRef.current) clearInterval(durationTimerRef.current);
    };
  }, [callState]);

  // Text-To-Speech helper
  const speakText = (text: string) => {
    if (isAudioMuted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      if (language === 'hi') {
        utterance.lang = 'hi-IN';
      } else if (language === 'ta') {
        utterance.lang = 'ta-IN';
      } else {
        utterance.lang = 'en-IN';
      }
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn('Speech synthesis error', e);
    }
  };

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  // Start call action into Munic Guard Private Network
  const handleStartCall = (targetExtension: string = '100') => {
    setCallDuration(0);
    setCallState('DIALING');
    setLcdTranscript(`CONNECTING TO MUNIC GUARD HELPLINE (EXT ${targetExtension})...`);
    setSelectedDomain(null);
    setSelectedCategory(null);
    setPincodeBuffer('');
    setResolvedLocation(null);
    setRecordedVoiceNote('');
    setGeneratedReport(null);

    // Start call cleanly: cancel any prior pending call/completion timers
    clearPendingTimers();
    stopActiveRecognition();
    // Play ringback tone
    dtmfAudio.playRingTone(1600);

    startCallTimerRef.current = setTimeout(() => {
      startCallTimerRef.current = null;
      setCallState('CONNECTED_GREETING');
      
      // If direct extension was dialed
      if (targetExtension === '101') {
        setSelectedDomain(ReportMode.INFRASTRUCTURE);
        setSelectedCategory(Category.ROAD);
        handleLocationPrompt();
        return;
      }
      if (targetExtension === '102') {
        setSelectedDomain(ReportMode.INFRASTRUCTURE);
        setSelectedCategory(Category.SEWAGE);
        handleLocationPrompt();
        return;
      }
      if (targetExtension === '103') {
        setSelectedDomain(ReportMode.INFRASTRUCTURE);
        setSelectedCategory(Category.LAMP);
        handleLocationPrompt();
        return;
      }
      if (targetExtension === '104') {
        setSelectedDomain(ReportMode.INFRASTRUCTURE);
        setSelectedCategory(Category.WATER_TANK);
        handleLocationPrompt();
        return;
      }
      if (targetExtension === '105') {
        setSelectedDomain(ReportMode.SECURITY);
        setSelectedCategory(Category.SUSPICIOUS);
        handleLocationPrompt();
        return;
      }
      if (targetExtension === '999') {
        setSelectedDomain(ReportMode.SECURITY);
        setSelectedCategory(Category.VIOLENCE);
        handleLocationPrompt();
        return;
      }

      // Default Menu
      const greetingEn = "Welcome to the Munic Guard Civic Helpline. Press 1 for Road Repair, 2 for Sanitation and Sewage, 3 for Streetlights, 4 for Water Supply, 5 for Public Safety, or 9 for Emergency Assistance.";
      const greetingHi = "म्यूनिक गार्ड निजी नागरिक नियंत्रण कक्ष में आपका स्वागत है। सड़क मरम्मत के लिए 1 दबाएं। सीवरेज के लिए 2, स्ट्रीटलाइट के लिए 3, पेयजल के लिए 4, जन सुरक्षा के लिए 5 दबाएं।";
      const greetingTa = "மியூனிக் கார்ட் பிரத்யேக நகராட்சி சேவைக்கு நல்வரவு. சாலை சீரமைப்புக்கு 1 அழுத்தவும். கழிவுநீருக்கு 2, தெருவிளக்குக்கு 3, குடிநீருக்கு 4, பொதுப் பாதுகாப்புக்கு 5 அழுத்தவும்.";

      const text = language === 'hi' ? greetingHi : language === 'ta' ? greetingTa : greetingEn;
      setLcdTranscript(text);
      speakText(text);
    }, 1800);
  };

  const handleLocationPrompt = () => {
    setCallState('LOCATION_INPUT');
    const prompt = language === 'hi'
      ? "विभाग चुना गया। जीपीएस लोकेशन के लिए 1 दबाएं, या 6 अंकों का पिनकोड डालकर हैश दबाएं।"
      : language === 'ta'
      ? "துறை இணைக்கப்பட்டது. தானியங்கி ஜிபிஎஸ் இருப்பிடத்திற்கு 1 அழுத்தவும், அல்லது பின்கோட் எண் உள்ளிட்டு # அழுத்தவும்."
      : "Department connected. Press 1 for Auto GPS triangulation, or enter 6-digit Pincode followed by #.";
    setLcdTranscript(prompt);
    speakText(prompt);
  };

  // End call
  const handleEndCall = () => {
    clearPendingTimers();
    stopSpeaking();
    stopActiveRecognition();
    dtmfAudio.playBeep(450, 400);
    setCallState('CALL_ENDED');
    setLcdTranscript('CALL ENDED — MUNIC GUARD CIVIC HELPLINE.');
  };

  // Microphone Speech-to-Text
  const toggleSpeechRecognition = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      triggerToast('Speech Recognition not supported in this browser. Please use keypad options.');
      return;
    }

    if (isRecordingMic) {
      if (recognitionRef.current) recognitionRef.current.stop();
      setIsRecordingMic(false);
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = language === 'hi' ? 'hi-IN' : language === 'ta' ? 'ta-IN' : 'en-IN';

      recognition.onstart = () => {
        setIsRecordingMic(true);
        triggerToast('Listening... Speak your complaint clearly.');
      };

      recognition.onresult = (event: any) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript.trim()) {
          setRecordedVoiceNote(transcript);
          setLcdTranscript(`VOICE RECORDED: "${transcript}" [PRESS # TO CONFIRM DISPATCH]`);
        }
      };

      recognition.onerror = () => {
        setIsRecordingMic(false);
      };

      recognition.onend = () => {
        setIsRecordingMic(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (e) {
      console.warn('Speech rec error', e);
      setIsRecordingMic(false);
    }
  };

  // Keypad press handler with DTMF tone & state machine transitions
  const handleKeypadPress = (key: string) => {
    setLastKeyPressed(key);
    dtmfAudio.playTone(key, 160);
    setTimeout(() => setLastKeyPressed(null), 200);

    // If phone is idle, buffer digits for extension dialing
    if (callState === 'IDLE' || callState === 'CALL_ENDED') {
      if (key === '*') {
        setDialBuffer('');
      } else {
        setDialBuffer(prev => (prev.length < 5 ? prev + key : key));
      }
      return;
    }

    // STATE MACHINE LOGIC
    if (callState === 'CONNECTED_GREETING') {
      if (key === '1') {
        setSelectedDomain(ReportMode.INFRASTRUCTURE);
        setSelectedCategory(Category.ROAD);
        handleLocationPrompt();
      } else if (key === '2') {
        setSelectedDomain(ReportMode.INFRASTRUCTURE);
        setSelectedCategory(Category.SEWAGE);
        handleLocationPrompt();
      } else if (key === '3') {
        setSelectedDomain(ReportMode.INFRASTRUCTURE);
        setSelectedCategory(Category.LAMP);
        handleLocationPrompt();
      } else if (key === '4') {
        setSelectedDomain(ReportMode.INFRASTRUCTURE);
        setSelectedCategory(Category.WATER_TANK);
        handleLocationPrompt();
      } else if (key === '5') {
        setSelectedDomain(ReportMode.SECURITY);
        setSelectedCategory(Category.SUSPICIOUS);
        handleLocationPrompt();
      } else if (key === '9') {
        setSelectedDomain(ReportMode.SECURITY);
        setSelectedCategory(Category.VIOLENCE);
        handleLocationPrompt();
      }
      return;
    }

    if (callState === 'LOCATION_INPUT') {
      if (key === '1') {
        // Auto GPS Triangulation
        setLcdTranscript("AUTO-TRIANGULATING GPS SECTOR...");
        stopSpeaking();
        dtmfAudio.playBeep(880, 250);

        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              applyLocationData({
                address: `Municipal Sector Ward 04 (GPS: ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`,
                lat: pos.coords.latitude,
                lng: pos.coords.longitude,
              });
            },
            () => {
              applyLocationData({
                address: PINCODE_MAP['624001'].town + ', ' + PINCODE_MAP['624001'].district,
                lat: PINCODE_MAP['624001'].lat,
                lng: PINCODE_MAP['624001'].lng,
              });
            },
            { timeout: 3500 }
          );
        } else {
          applyLocationData({
            address: PINCODE_MAP['624001'].town + ', ' + PINCODE_MAP['624001'].district,
            lat: PINCODE_MAP['624001'].lat,
            lng: PINCODE_MAP['624001'].lng,
          });
        }
      } else if (key === '*') {
        setPincodeBuffer('');
        setLcdTranscript("PINCODE CLEARED. ENTER 6 DIGITS + #");
      } else if (key === '#') {
        if (pincodeBuffer.length === 6) {
          const match = PINCODE_MAP[pincodeBuffer] || {
            town: `Municipal Sector Pincode ${pincodeBuffer}`,
            district: 'Central Municipal Revenue Zone',
            lat: 10.3673 + (Math.random() - 0.5) * 0.05,
            lng: 77.9803 + (Math.random() - 0.5) * 0.05,
          };
          applyLocationData({
            address: `${match.town}, ${match.district} (Pincode: ${pincodeBuffer})`,
            lat: match.lat,
            lng: match.lng,
          });
        } else {
          const err = "Please enter full 6-digit pincode then press # (e.g. 624001#)";
          setLcdTranscript(err);
          speakText(err);
        }
      } else if (['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'].includes(key)) {
        if (pincodeBuffer.length < 6) {
          const newBuf = pincodeBuffer + key;
          setPincodeBuffer(newBuf);
          setLcdTranscript(`ENTERED PINCODE: ${newBuf} [PRESS # WHEN DONE]`);
        }
      }
      return;
    }

    if (callState === 'VOICE_NOTE') {
      if (key === '#' || key === '1') {
        finalizeBooking();
      }
      return;
    }

    if (callState === 'BOOKING_DISPATCH') {
      if (key === '1') {
        setCallState('COMPLETED_SMS');
      }
    }
  };

  const applyLocationData = (loc: { address: string; lat: number; lng: number }) => {
    setResolvedLocation(loc);
    setCallState('VOICE_NOTE');
    const defaultNote = "Direct municipal report registered via Munic Guard Private Softphone.";
    if (!recordedVoiceNote) {
      setRecordedVoiceNote(defaultNote);
    }

    const prompt = language === 'hi'
      ? `स्थान दर्ज: ${loc.address.slice(0, 25)}... पुष्टि के लिए 1 या # दबाएं।`
      : language === 'ta'
      ? `இடம் பதிவு செய்யப்பட்டது: ${loc.address.slice(0, 25)}... உறுதிப்படுத்த 1 அல்லது # அழுத்தவும்.`
      : `Location confirmed: ${loc.address.slice(0, 30)}... Press 1 or # to dispatch official docket.`;
    setLcdTranscript(prompt);
    speakText(prompt);
  };

  // Finalize booking directly into app reports database
  const finalizeBooking = () => {
    stopSpeaking();
    setCallState('BOOKING_DISPATCH');
    setLcdTranscript("REGISTERING COMPLAINT & PREPARING REFERENCE ID...");

    dtmfAudio.playBeep(1200, 350);

    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const docketId = `MG-PVT-${randomSuffix}`;
    const targetCat = selectedCategory || Category.ROAD;
    const targetMode = selectedDomain || ReportMode.INFRASTRUCTURE;
    const targetDept = getDepartmentForCategory(targetCat, targetMode);

    const defaultImages: Record<Category, string> = {
      [Category.ROAD]: 'https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?w=800&auto=format&fit=crop&q=80',
      [Category.SEWAGE]: getSewageFallbackImage(),
      [Category.LAMP]: 'https://images.unsplash.com/photo-1509114397022-ed747cca3f65?w=800&auto=format&fit=crop&q=80',
      [Category.WATER_TANK]: 'https://images.unsplash.com/photo-1584467735871-8e85353a8413?w=800&auto=format&fit=crop&q=80',
      [Category.SUSPICIOUS]: 'https://images.unsplash.com/photo-1508847154043-be5407fcaa5a?w=800&auto=format&fit=crop&q=80',
      [Category.THEFT]: 'https://images.unsplash.com/photo-1508847154043-be5407fcaa5a?w=800&auto=format&fit=crop&q=80',
      [Category.VANDALISM]: getVandalismFallbackImage(),
      [Category.VIOLENCE]: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=800&auto=format&fit=crop&q=80',
      [Category.OTHER]: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=800&auto=format&fit=crop&q=80',
    };

    const finalReport: Report = {
      id: docketId,
      mode: targetMode,
      category: targetCat,
      description: `[Munic Guard Private In-App Softphone Dispatch] Caller ID: ${callerPhone}. Audio Transcript: "${recordedVoiceNote || 'Immediate municipal inspection required for reported hazard.'}" Extension Route: Ext ${dialBuffer || '100'} -> Cat(${targetCat}) -> Location(${pincodeBuffer || 'Auto GPS'}).`,
      images: [defaultImages[targetCat] || defaultImages[Category.ROAD]],
      location: {
        latitude: resolvedLocation?.lat || 10.3673,
        longitude: resolvedLocation?.lng || 77.9803,
        manualAddress: resolvedLocation?.address || 'Municipal Zone Ward 04 Sector - 624001',
      },
      status: ReportStatus.VERIFIED,
      timestamp: Date.now(),
      aiAnalysis: `Registered through the Munic Guard Voice Helpline. Routed to ${targetDept.name} for review under the 7-day complaint escalation policy.`,
      urgencyLevel: 'High',
      environmentalImpact: {
        wastedResources: "Reported civic issue awaiting department review and field action.",
        safetyRiskScore: 86,
      },
      detectedIssue: `Munic Guard Voice Helpline: ${targetCat}`,
      department: targetDept,
      reporterName: `Private Dial Caller (${callerPhone.slice(-4)})`,
      bookingSource: 'IVR_BUTTON_PHONE',
      callerPhoneNumber: callerPhone,
      ivrDocketNumber: docketId,
      dialpadTrail: `MunicGuard-VoIP -> Ext:${dialBuffer || '100'} -> Cat:${targetCat} -> Area:${pincodeBuffer || 'GPS'}`,
    };

    setGeneratedReport(finalReport);
    onReportCreated(finalReport);

    clearPendingTimers();
    completionTimerRef.current = setTimeout(() => {
      completionTimerRef.current = null;
      setCallState('COMPLETED_SMS');
      const completionTextEn = `Docket confirmed: ${docketId}. Dispatched to ${targetDept.name}. SMS confirmation transmitted.`;
      const completionTextHi = `शिकायत दर्ज हो गई है। डॉकेट नंबर ${docketId} है। एसएमएस भेज दिया गया है।`;
      const completionTextTa = `புகார் வெற்றிகரமாக பதிவு செய்யப்பட்டது. உங்கள் எண் ${docketId}. குறுஞ்செய்தி அனுப்பப்பட்டுள்ளது.`;
      const text = language === 'hi' ? completionTextHi : language === 'ta' ? completionTextTa : completionTextEn;
      setLcdTranscript(text);
      speakText(text);
    }, 1200);
  };

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  if (!isOpen) return null;

  // Active Extension Info
  const activeExtInfo = MUNIC_GUARD_PRIVATE_EXTENSIONS.find(e => e.extension === dialBuffer) || {
    extension: dialBuffer || '100',
    departmentName: 'Munic Guard Central Civic Desk',
    category: 'Central Control',
    icon: '🏛️'
  };

  return (
    <div className="fixed inset-0 z-[160] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-lg mg-modal overflow-hidden flex flex-col my-auto max-h-[94vh]">
        
        {/* Softphone Master Header */}
        <div className="bg-white px-5 py-3.5 text-slate-900 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-700 flex items-center justify-center text-white shrink-0 shadow-xs">
              <PhoneCall className={`w-4 h-4 text-white ${callState !== 'IDLE' && callState !== 'CALL_ENDED' ? 'animate-pulse' : ''}`} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold uppercase tracking-tight text-slate-900">Munic Guard Voice Helpline</h3>
                <span className="bg-blue-50 text-blue-800 border border-blue-100 text-[8.5px] font-mono font-semibold px-1.5 py-0.5 rounded-lg uppercase">
                  VOICE
                </span>
              </div>
              <p className="text-[10px] text-slate-500 font-mono tabular-nums">
                In-App Voice Support &bull; Toll-Free: {MUNIC_GUARD_DISPLAY_TRUNK}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Audio Voice Toggle */}
            <button
              type="button"
              onClick={() => {
                setIsAudioMuted(!isAudioMuted);
                if (!isAudioMuted) stopSpeaking();
              }}
              className={`p-2 rounded-xl border text-xs transition-colors ${
                isAudioMuted 
                  ? 'bg-red-50 border-red-200 text-red-700' 
                  : 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100/70'
              }`}
              title={isAudioMuted ? "Unmute Voice" : "Mute Voice"}
            >
              {isAudioMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>

            <button
              onClick={() => {
                clearPendingTimers();
                stopActiveRecognition();
                stopSpeaking();
                onClose();
              }}
              className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center font-bold text-sm transition-colors"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Floating Toast Notification */}
        {toastMessage && (
          <div className="bg-emerald-50 border-b border-emerald-200 text-emerald-900 px-4 py-2 text-xs font-semibold flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{toastMessage}</span>
            </div>
            <button onClick={() => setToastMessage(null)} className="text-emerald-700 font-bold ml-2">✕</button>
          </div>
        )}

        {/* Tab Selector */}
        <div className="bg-slate-50/80 px-5 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2 flex-wrap shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab('softphone')}
              className={`px-3 py-1.5 rounded-xl text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                activeTab === 'softphone'
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-blue-50 hover:text-blue-700 bg-white border border-slate-200'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Voice Dialer</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('button_phone')}
              className={`px-3 py-1.5 rounded-xl text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                activeTab === 'button_phone'
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-blue-50 hover:text-blue-700 bg-white border border-slate-200'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Feature Phone</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('directory')}
              className={`px-3 py-1.5 rounded-xl text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                activeTab === 'directory'
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-blue-50 hover:text-blue-700 bg-white border border-slate-200'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Ext Directory</span>
            </button>
          </div>

          {/* Language Selector */}
          <div className="flex items-center gap-0.5 text-[9px] font-mono font-semibold bg-white p-1 rounded-xl border border-slate-200">
            {(['en', 'hi', 'ta'] as Language[]).map(lang => (
              <button
                key={lang}
                type="button"
                onClick={() => {
                  setLanguage(lang);
                  triggerToast(`Language switched to: ${lang === 'hi' ? 'Hindi (हिंदी)' : lang === 'ta' ? 'Tamil (தமிழ்)' : 'English'}`);
                }}
                className={`px-2 py-0.5 rounded-lg uppercase transition-colors ${
                  language === lang 
                    ? 'bg-blue-700 text-white font-bold' 
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1 bg-slate-50/50">

          {/* TAB 1: MODERN VIRTUAL SOFTPHONE CONSOLE */}
          {activeTab === 'softphone' && (
            <div className="space-y-4">
              
              {/* Softphone Status Display Box */}
              <div className="bg-blue-50/60 rounded-2xl p-4 border border-blue-100 space-y-3 shadow-xs">
                <div className="flex items-center justify-between text-[9.5px] font-mono">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${callState !== 'IDLE' && callState !== 'CALL_ENDED' ? 'bg-emerald-600 animate-ping' : 'bg-slate-400'}`}></span>
                    <span className="text-slate-500">STATUS:</span>
                    <strong className="text-blue-900 font-bold uppercase">{callState}</strong>
                  </div>

                  {callState !== 'IDLE' && callState !== 'CALL_ENDED' && (
                    <div className="flex items-center gap-1.5 text-blue-800 font-mono font-bold text-xs bg-white px-2.5 py-0.5 rounded-lg border border-blue-200 tabular-nums">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{formatDuration(callDuration)}</span>
                    </div>
                  )}
                </div>

                {/* Dialed Extension & Preview */}
                <div className="bg-white rounded-xl p-3.5 border border-slate-200/80 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[8.5px] font-mono uppercase tracking-wider text-slate-500 block">
                      Target Munic Guard Line
                    </span>
                    <div className="text-2xl font-mono font-bold text-blue-800 tracking-wider tabular-nums">
                      {dialBuffer ? `Ext ${dialBuffer}` : 'Ext 100 (Central)'}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1 justify-end">
                      <span>{activeExtInfo.departmentName}</span>
                    </span>
                    <span className="text-[9.5px] font-mono text-blue-700">
                      Voice Helpline Channel
                    </span>
                  </div>
                </div>

                {/* Live Transcript */}
                <div className="bg-white rounded-xl p-3.5 border border-blue-100 space-y-1.5">
                  <div className="flex items-center justify-between text-[8.5px] font-mono text-slate-500">
                    <span>OPERATOR AUDIO TRANSCRIPT</span>
                    {callState !== 'IDLE' && callState !== 'CALL_ENDED' && (
                      <span className="text-blue-700 flex items-center gap-1 font-semibold">
                        <span className="w-1 h-2 bg-blue-700 animate-pulse rounded-full"></span>
                        <span className="w-1 h-3 bg-blue-700 animate-pulse rounded-full"></span>
                        <span className="w-1 h-2.5 bg-blue-700 animate-pulse rounded-full"></span>
                        LIVE VOICE
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-mono text-slate-800 leading-relaxed min-h-[38px]">
                    &gt; {lcdTranscript}
                  </p>
                </div>

                {/* Microphone Speech-To-Text / Voice Note Bar (Active during call) */}
                {callState !== 'IDLE' && callState !== 'CALL_ENDED' && (
                  <div className="bg-white rounded-xl p-3 border border-blue-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <button
                        type="button"
                        onClick={toggleSpeechRecognition}
                        className={`p-2 rounded-xl transition-colors ${
                          isRecordingMic 
                            ? 'bg-red-600 text-white' 
                            : 'bg-blue-700 hover:bg-blue-800 text-white'
                        }`}
                        title="Talk into Microphone"
                      >
                        <Mic className="w-4 h-4" />
                      </button>
                      <div className="truncate">
                        <span className="text-[10px] font-bold text-slate-900 block">
                          {isRecordingMic ? 'Listening... Speak now!' : 'Voice Grievance Input'}
                        </span>
                        <span className="text-[9px] font-mono text-slate-500 truncate block">
                          {recordedVoiceNote || 'Tap microphone to speak complaint verbally'}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleKeypadPress('#')}
                      className="bg-emerald-700 hover:bg-emerald-800 text-white text-[9.5px] font-bold uppercase px-3 py-1.5 rounded-xl transition-colors shrink-0"
                    >
                      Confirm [#]
                    </button>
                  </div>
                )}
              </div>

              {/* Digital Softphone Dialpad */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { key: '1', sub: 'Roads (101)' },
                  { key: '2', sub: 'Sanitation (102)' },
                  { key: '3', sub: 'Lighting (103)' },
                  { key: '4', sub: 'Water (104)' },
                  { key: '5', sub: 'Safety (105)' },
                  { key: '6', sub: 'MNO' },
                  { key: '7', sub: 'PQRS' },
                  { key: '8', sub: 'TUV' },
                  { key: '9', sub: 'Emergency (999)' },
                  { key: '*', sub: 'Clear' },
                  { key: '0', sub: 'Central' },
                  { key: '#', sub: 'Enter' },
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleKeypadPress(item.key)}
                    className={`py-2.5 px-2 rounded-xl border text-center transition-all flex flex-col items-center justify-center ${
                      lastKeyPressed === item.key 
                        ? 'bg-blue-700 text-white border-blue-700 shadow-xs' 
                        : 'bg-white hover:bg-blue-50 hover:border-blue-200 border-slate-200 text-slate-900 shadow-xs'
                    }`}
                  >
                    <span className="text-lg font-mono font-bold tabular-nums">{item.key}</span>
                    <span className={`text-[8.5px] font-mono tracking-tight ${lastKeyPressed === item.key ? 'text-blue-100' : 'text-slate-500'}`}>{item.sub}</span>
                  </button>
                ))}
              </div>

              {/* Call Control Action Bar */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                {callState === 'IDLE' || callState === 'CALL_ENDED' ? (
                  <button
                    type="button"
                    onClick={() => handleStartCall(dialBuffer || '100')}
                    className="col-span-2 bg-blue-700 hover:bg-blue-800 text-white font-bold py-3.5 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors shadow-xs"
                  >
                    <Phone className="w-4 h-4 fill-white" />
                    <span>Call Munic Guard Dispatch Desk</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleKeypadPress('#')}
                      className="bg-blue-700 hover:bg-blue-800 text-white font-bold py-3 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors shadow-xs"
                    >
                      <Check className="w-4 h-4" />
                      <span>Send Input (#)</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleEndCall}
                      className="bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors shadow-xs"
                    >
                      <PhoneOff className="w-4 h-4 fill-white" />
                      <span>End Call</span>
                    </button>
                  </>
                )}
              </div>

              {/* Native Android Dialer Button */}
              <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 shadow-xs">
                <div className="space-y-0.5">
                  <span className="text-[10px] font-bold text-slate-900 flex items-center gap-1.5 uppercase">
                    <Smartphone className="w-3.5 h-3.5 text-blue-700" />
                    <span>Using an Android Mobile Phone?</span>
                  </span>
                  <p className="text-[10px] text-slate-600">
                    You can also launch your Android dialer directly with the private trunk line:
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleAndroidDial(MUNIC_GUARD_PRIVATE_TRUNK)}
                  className="bg-blue-700 hover:bg-blue-800 text-white font-semibold text-[10px] uppercase px-3 py-2 rounded-xl flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <PhoneCall className="w-3 h-3" />
                  <span>Dial on Mobile</span>
                </button>
              </div>

            </div>
          )}

          {/* TAB 2: CLASSIC BUTTON PHONE KEYPAD MODE (NOKIA / JIOBHARAT SIMULATION) */}
          {activeTab === 'button_phone' && (
            <div className="space-y-4">
              <div className="bg-slate-100 border border-slate-200 rounded-2xl p-4 space-y-4 max-w-sm mx-auto shadow-xs">
                
                {/* Classic Backlight LCD */}
                <div className="bg-[#c9d7a5] text-slate-950 p-3.5 rounded-xl border border-slate-400/70 font-mono text-center space-y-2">
                  <div className="flex items-center justify-between text-[8px] font-bold border-b border-slate-800/20 pb-1">
                    <span>MUNIC-GUARD 2G</span>
                    <span>BAT 98% ▮▮▮</span>
                  </div>

                  <div className="text-xs font-bold tracking-wider py-1 truncate tabular-nums">
                    {callState !== 'IDLE' && callState !== 'CALL_ENDED' 
                      ? `CALL: EXT ${dialBuffer || '100'} (${formatDuration(callDuration)})`
                      : `*MG-100# READY`}
                  </div>

                  <div className="text-[9.5px] leading-tight text-slate-900 font-semibold bg-[#b9c893] p-2.5 rounded-lg border border-[#9aab74] min-h-[44px] text-left">
                    {lcdTranscript}
                  </div>
                </div>

                {/* Classical Softkeys */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (callState === 'IDLE' || callState === 'CALL_ENDED') {
                        handleStartCall(dialBuffer || '100');
                      } else {
                        handleKeypadPress('1');
                      }
                    }}
                    className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2.5 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-1 transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 fill-white" />
                    <span>Call / Select</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleEndCall}
                    className="bg-red-600 hover:bg-red-700 text-white font-bold py-2.5 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-1 transition-colors"
                  >
                    <PhoneOff className="w-3.5 h-3.5 fill-white" />
                    <span>End</span>
                  </button>
                </div>

                {/* Classic 3x4 Hard Keypad */}
                <div className="grid grid-cols-3 gap-2">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map(k => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => handleKeypadPress(k)}
                      className={`h-11 rounded-xl font-mono font-bold text-lg flex items-center justify-center border transition-all ${
                        lastKeyPressed === k 
                          ? 'bg-blue-700 text-white border-blue-700 shadow-xs' 
                          : 'bg-white text-slate-900 hover:bg-blue-50 border-slate-200 shadow-xs'
                      }`}
                    >
                      {k}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: MUNIC GUARD PRIVATE EXTENSIONS DIRECTORY */}
          {activeTab === 'directory' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-600 font-bold block">
                  Department Extensions Directory
                </span>
                <span className="text-[9px] font-mono text-blue-700 font-semibold">
                  Direct Routing
                </span>
              </div>

              <div className="grid gap-2">
                {MUNIC_GUARD_PRIVATE_EXTENSIONS.map((ext) => (
                  <div
                    key={ext.extension}
                    className="bg-white border border-slate-200 hover:border-blue-300 hover:shadow-sm p-3.5 rounded-2xl flex items-center justify-between gap-3 transition-all"
                  >
                    <div className="space-y-0.5 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-900">{ext.departmentName}</span>
                        <span className="text-[9px] font-mono bg-blue-50 text-blue-800 px-1.5 py-0.5 rounded-lg border border-blue-100 font-semibold">
                          Ext {ext.extension}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-600 leading-tight">
                        {ext.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setDialBuffer(ext.extension);
                        setActiveTab('softphone');
                        handleStartCall(ext.extension);
                      }}
                      className="bg-blue-700 hover:bg-blue-800 text-white font-semibold text-[10px] uppercase px-3 py-2 rounded-xl flex items-center gap-1 transition-colors shrink-0"
                    >
                      <PhoneCall className="w-3 h-3" />
                      <span>Dial Ext</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* COMPLETED DOCKET RECEIPT & SMS PREVIEW */}
          {generatedReport && (
            <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-4 text-slate-900 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-bold">
                    <CheckCircle className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-tight text-emerald-900">
                      Complaint Reference Issued
                    </h4>
                    <span className="text-[10px] font-mono text-slate-600 tabular-nums">
                      Reference ID: <strong className="text-slate-900 font-mono">{generatedReport.id}</strong>
                    </span>
                  </div>
                </div>

                <span className="text-[9px] font-mono bg-white text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-lg font-semibold">
                  Status: SUBMITTED
                </span>
              </div>

              {/* SMS Confirmation Preview */}
              <div className="bg-white rounded-xl p-3 border border-emerald-200/80 text-[10px] font-mono space-y-1.5 text-slate-700">
                <div className="flex items-center justify-between text-slate-500 text-[8.5px] border-b border-slate-100 pb-1">
                  <span>SMS SUMMARY &bull; {callerPhone}</span>
                  <span>ESCALATION POLICY: 7 DAYS</span>
                </div>
                <p className="text-slate-800">
                  &quot;Complaint [{generatedReport.id}] submitted for {generatedReport.department.name}. Unresolved complaints pending beyond 7 days may be escalated for review.&quot;
                </p>
                <div className="text-[9px] text-emerald-700 font-bold pt-1">
                  ✓ Saved to Munic Guard complaint records
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(`Munic Guard Docket: ${generatedReport.id} | Department: ${generatedReport.department.name}`)?.catch(() => {});
                    setCopiedNumber(true);
                    setTimeout(() => setCopiedNumber(false), 2000);
                  }}
                  className="flex-1 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-[10px] py-2 rounded-xl flex items-center justify-center gap-1.5 border border-slate-200 transition-colors"
                >
                  {copiedNumber ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedNumber ? "Copied Docket!" : "Copy Docket ID"}</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 bg-blue-700 hover:bg-blue-800 text-white font-semibold text-[10px] uppercase py-2 rounded-xl transition-colors"
                >
                  View in Records
                </button>
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="bg-white px-5 py-3 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-mono shrink-0">
          <span>Munic Guard Civic Helpline &bull; Direct Citizen Support</span>
          <button
            onClick={() => {
              stopSpeaking();
              onClose();
            }}
            className="text-blue-700 hover:text-blue-900 font-bold uppercase tracking-wider text-[10px]"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};

export default RuralIVRModal;
