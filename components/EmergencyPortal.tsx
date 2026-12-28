import React, { useRef, useState, useEffect } from 'react';
import { Smartphone, Send, PhoneCall, ShieldAlert, CheckCircle2, AlertCircle } from 'lucide-react';

const EmergencyPortal: React.FC = () => {
  const audioCtxRef = useRef<AudioContext | null>(null);
  const isMountedRef = useRef(true);
  const activeNodes = useRef<Map<string, { osc: OscillatorNode; gain: GainNode; lfo?: OscillatorNode; lfoGain?: GainNode }>>(new Map());
  const [activeSound, setActiveSound] = useState<string | null>(null);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [smsSentNotice, setSmsSentNotice] = useState<boolean>(false);
  const [lastSentTime, setLastSentTime] = useState<string | null>(null);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  // The 2 designated emergency responder phone numbers
  const PHONE_1 = '9043739443';
  const PHONE_2 = '9600756413';

  useEffect(() => {
    isMountedRef.current = true;
    fetchLocation();
    return () => {
      isMountedRef.current = false;
      stopAll();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speakVoice = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      window.speechSynthesis.speak(utterance);
    }
  };

  const initAudio = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume();
    }
  };

  const stopAll = () => {
    activeNodes.current.forEach(({ osc, gain, lfo, lfoGain }) => {
      try { osc.stop(); } catch (e) {}
      try { osc.disconnect(); } catch (e) {}
      try { gain.disconnect(); } catch (e) {}
      if (lfo) {
        try { lfo.stop(); } catch (e) {}
        try { lfo.disconnect(); } catch (e) {}
      }
      if (lfoGain) {
        try { lfoGain.disconnect(); } catch (e) {}
      }
    });
    activeNodes.current.clear();
    setActiveSound(null);
  };

  const applyDefaultLocation = (reason?: string) => {
    if (reason) {
      console.warn(`GPS location unavailable (${reason}); using default city coordinates.`);
    }
    if (!isMountedRef.current) return;
    setLocation({ lat: 13.0827, lng: 80.2707 });
    setLocationNotice(null);
    setIsLocating(false);
  };

  const fetchLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      applyDefaultLocation('geolocation unsupported');
      return;
    }

    const formatGeoError = (err: GeolocationPositionError) => {
      const codeLabel =
        err.code === err.PERMISSION_DENIED
          ? 'PERMISSION_DENIED'
          : err.code === err.POSITION_UNAVAILABLE
          ? 'POSITION_UNAVAILABLE'
          : err.code === err.TIMEOUT
          ? 'TIMEOUT'
          : `CODE_${err.code}`;
      return err.message ? `${codeLabel}: ${err.message}` : codeLabel;
    };

    const handleSuccess = (pos: GeolocationPosition) => {
      if (!isMountedRef.current) return;
      setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setLocationNotice(null);
      setIsLocating(false);
    };

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      handleSuccess,
      (err) => {
        if (err.code === err.POSITION_UNAVAILABLE || err.code === err.TIMEOUT) {
          // Retry once with lower accuracy for desktops or indoor devices
          navigator.geolocation.getCurrentPosition(
            handleSuccess,
            (fallbackErr) => applyDefaultLocation(formatGeoError(fallbackErr)),
            { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
          );
          return;
        }
        applyDefaultLocation(formatGeoError(err));
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 30000 }
    );
  };

  // Build the distress alert message with location
  const getEmergencyMessage = () => {
    const locSnippet = location 
      ? `https://maps.google.com/?q=${location.lat},${location.lng} (${location.lat.toFixed(4)}N, ${location.lng.toFixed(4)}E)`
      : 'https://maps.google.com (GPS Active)';
    return `EMERGENCY SOS ALERT: A Munic Guard user needs immediate emergency assistance. Location: ${locSnippet}. Please contact designated emergency numbers (${PHONE_1}, ${PHONE_2}).`;
  };

  // Trigger SMS on device directly
  const sendSMSToBoth = () => {
    const message = getEmergencyMessage();
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const recipients = isIOS ? `${PHONE_1},${PHONE_2}` : `${PHONE_1};${PHONE_2}`;
    const delimiter = isIOS ? '&' : '?';
    const smsUri = `sms:${recipients}${delimiter}body=${encodeURIComponent(message)}`;
    
    setSmsSentNotice(true);
    setLastSentTime(new Date().toLocaleTimeString());

    try {
      window.location.href = smsUri;
    } catch (e) {
      window.open(smsUri, '_self');
    }
  };

  const sendSMSToNumber = (phone: string) => {
    const message = getEmergencyMessage();
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const delimiter = isIOS ? '&' : '?';
    const smsUri = `sms:${phone}${delimiter}body=${encodeURIComponent(message)}`;

    setSmsSentNotice(true);
    setLastSentTime(new Date().toLocaleTimeString());

    try {
      window.location.href = smsUri;
    } catch (e) {
      window.open(smsUri, '_self');
    }
  };

  const sendSOSMail = () => {
    if (!location) {
      setLocationNotice("Location access is required to prepare an SOS email. Attempting to retrieve your location...");
      fetchLocation();
      return;
    }

    const subject = `EMERGENCY SOS ALERT - Immediate Assistance Requested`;
    const mapsLink = `https://www.google.com/maps?q=${location.lat},${location.lng}`;
    const body = `
EMERGENCY SOS ALERT

The user of this device has activated the Emergency Siren alert and requests immediate assistance.

EMERGENCY CONTACTS NOTIFIED BY SMS:
- Primary Contact: ${PHONE_1}
- Secondary Contact: ${PHONE_2}

CURRENT LOCATION:
Latitude: ${location.lat}
Longitude: ${location.lng}
Google Maps Link: ${mapsLink}

TIMESTAMP: ${new Date().toLocaleString()}

--------------------------------------------------
Sent via Munic Guard Emergency SOS
--------------------------------------------------
    `.trim();

    window.location.href = `mailto:emergency-contact@city.gov?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  // 1. Dog Deterrent Trigger
  const playDogDeterrent = () => {
    initAudio();
    if (activeSound === 'deterrent') { stopAll(); return; }
    stopAll();

    const ctx = audioCtxRef.current!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'square';
    osc.frequency.setValueAtTime(17500, ctx.currentTime);
    
    gain.gain.setValueAtTime(0.8, ctx.currentTime);
    for (let i = 0; i < 100; i += 0.2) {
      gain.gain.setValueAtTime(0.8, ctx.currentTime + i);
      gain.gain.setValueAtTime(0.01, ctx.currentTime + i + 0.1);
    }
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    activeNodes.current.set('deterrent', { osc, gain });
    setActiveSound('deterrent');
  };

  // 2. Dog Bark Trigger
  const playDogBark = () => {
    initAudio();
    if (activeSound === 'bark') { stopAll(); return; }
    stopAll();

    const ctx = audioCtxRef.current!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.15);
    
    gain.gain.setValueAtTime(0, ctx.currentTime);
    for (let i = 0; i < 100; i += 1.5) {
      gain.gain.setTargetAtTime(1, ctx.currentTime + i, 0.01);
      gain.gain.setTargetAtTime(0, ctx.currentTime + i + 0.2, 0.05);
      gain.gain.setTargetAtTime(1, ctx.currentTime + i + 0.4, 0.01);
      gain.gain.setTargetAtTime(0, ctx.currentTime + i + 0.6, 0.05);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    activeNodes.current.set('bark', { osc, gain });
    setActiveSound('bark');
  };

  // 3. Loud Siren Trigger - Sends SMS directly to 9043739443 and 9600756413
  const playEmergencyAlarm = () => {
    initAudio();
    if (activeSound === 'alarm') { 
      stopAll(); 
      return; 
    }
    stopAll();
    fetchLocation();

    // Trigger audible speech alert
    speakVoice(`Emergency siren activated. Preparing SOS SMS alert for ${PHONE_1} and ${PHONE_2} with your current location.`);

    // Send SMS directly to the two designated responder numbers
    sendSMSToBoth();

    // Start Siren Audio
    const ctx = audioCtxRef.current!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(900, ctx.currentTime);
    
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 1.5;
    lfoGain.gain.value = 400;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    
    gain.gain.setValueAtTime(0.5, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    lfo.start();
    osc.start();
    activeNodes.current.set('alarm', { osc, gain, lfo, lfoGain });
    setActiveSound('alarm');
  };

  // 4. Police Whistle Trigger
  const playPoliceWhistle = () => {
    initAudio();
    if (activeSound === 'whistle') { stopAll(); return; }
    stopAll();
    fetchLocation();

    const ctx = audioCtxRef.current!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(2500, ctx.currentTime);
    
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 30;
    lfoGain.gain.value = 100;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    
    gain.gain.setValueAtTime(0.6, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    lfo.start();
    osc.start();
    activeNodes.current.set('whistle', { osc, gain, lfo, lfoGain });
    setActiveSound('whistle');
  };

  return (
    <div className={`flex flex-col h-full relative transition-colors duration-300 ${activeSound === 'alarm' || activeSound === 'whistle' ? 'bg-red-50' : 'bg-slate-50/70'} px-4 py-5 overflow-y-auto no-scrollbar`}>

      {/* Header */}
      <div className="mb-5 pb-3 border-b border-slate-200/80 relative z-10 flex justify-between items-start gap-2 shrink-0">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 leading-tight">
            Emergency <span className="text-blue-700">SOS</span>
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Emergency Alert &middot; Quick SMS Assistance
          </p>
        </div>
        {location && (
          <div className="bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200/80 text-[10px] font-mono font-semibold text-emerald-800 tabular-nums shrink-0">
            {location.lat.toFixed(3)}°N, {location.lng.toFixed(3)}°E
          </div>
        )}
      </div>

      {/* SMS Intimation Status Card */}
      {smsSentNotice && (
        <div className="mb-5 p-4 rounded-2xl bg-red-50 border border-red-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] relative z-10">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-2 flex-wrap">
                  <span>Emergency SMS Prepared for 2 Contacts</span>
                  {lastSentTime && (
                    <span className="text-[10px] font-mono text-slate-600 tabular-nums">
                      {lastSentTime}
                    </span>
                  )}
                </h4>
                <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                  SMS alert drafted for <strong>{PHONE_1}</strong> and <strong>{PHONE_2}</strong> with your available GPS location coordinates.
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={() => sendSMSToNumber(PHONE_1)}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>SMS {PHONE_1}</span>
                  </button>
                  <button
                    onClick={() => sendSMSToNumber(PHONE_2)}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>SMS {PHONE_2}</span>
                  </button>
                  <button
                    onClick={sendSMSToBoth}
                    className="px-3 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all shadow-sm"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Resend to Both</span>
                  </button>
                </div>
              </div>
            </div>

            <button
              onClick={() => setSmsSentNotice(false)}
              className="text-slate-500 hover:text-slate-800 text-xs font-bold p-1"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Grid of Four Sound Trigger Boxes */}
      <div className="grid grid-cols-2 gap-3.5 relative z-10 shrink-0">

        {/* Box 1: Dog Deterrent */}
        <button
          onClick={playDogDeterrent}
          className={`relative aspect-square rounded-2xl flex flex-col items-center justify-center gap-2.5 transition-all duration-200 border p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_14px_-4px_rgba(15,23,42,0.05)] ${
            activeSound === 'deterrent'
              ? 'bg-blue-700 border-blue-700 text-white shadow-[0_6px_18px_-4px_rgba(29,78,216,0.3)]'
              : 'bg-white border-slate-200 hover:border-blue-300 hover:shadow-[0_6px_20px_-6px_rgba(29,78,216,0.12)] text-slate-900'
          }`}
        >
          <div className="text-3xl">🐕</div>
          <div className="text-center">
            <div className={`text-xs font-bold ${activeSound === 'deterrent' ? 'text-white' : 'text-slate-900'}`}>Dog Deterrent</div>
            <div className={`text-[10px] mt-0.5 ${activeSound === 'deterrent' ? 'text-blue-100' : 'text-slate-500'}`}>High-Frequency Tone</div>
          </div>
        </button>

        {/* Box 2: Bark Sound */}
        <button
          onClick={playDogBark}
          className={`relative aspect-square rounded-2xl flex flex-col items-center justify-center gap-2.5 transition-all duration-200 border p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_14px_-4px_rgba(15,23,42,0.05)] ${
            activeSound === 'bark'
              ? 'bg-blue-700 border-blue-700 text-white shadow-[0_6px_18px_-4px_rgba(29,78,216,0.3)]'
              : 'bg-white border-slate-200 hover:border-blue-300 hover:shadow-[0_6px_20px_-6px_rgba(29,78,216,0.12)] text-slate-900'
          }`}
        >
          <div className="text-3xl">🗣️</div>
          <div className="text-center">
            <div className={`text-xs font-bold ${activeSound === 'bark' ? 'text-white' : 'text-slate-900'}`}>Bark Sound</div>
            <div className={`text-[10px] mt-0.5 ${activeSound === 'bark' ? 'text-blue-100' : 'text-slate-500'}`}>Audio Deterrent</div>
          </div>
        </button>

        {/* Box 3: Emergency Siren */}
        <button
          onClick={playEmergencyAlarm}
          className={`relative aspect-square rounded-2xl flex flex-col items-center justify-center gap-2 transition-all duration-200 border p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_14px_-4px_rgba(220,38,38,0.08)] ${
            activeSound === 'alarm'
              ? 'bg-red-600 border-red-600 text-white shadow-[0_6px_18px_-4px_rgba(220,38,38,0.35)]'
              : 'bg-white border-red-200 hover:border-red-400 hover:bg-red-50/40 text-slate-900'
          }`}
        >
          <div className="text-3xl">🚨</div>
          <div className="text-center">
            <div className={`text-xs font-bold ${activeSound === 'alarm' ? 'text-white' : 'text-slate-900'}`}>Emergency Siren</div>
            <div className={`text-[9.5px] font-semibold mt-0.5 ${activeSound === 'alarm' ? 'text-red-100' : 'text-red-700'}`}>
              SMS Alert to 2 Contacts
            </div>
            <div className={`text-[9px] font-mono tabular-nums mt-0.5 ${activeSound === 'alarm' ? 'text-white/90' : 'text-slate-500'}`}>
              {PHONE_1} &middot; {PHONE_2}
            </div>
          </div>
        </button>

        {/* Box 4: Emergency Whistle */}
        <button
          onClick={playPoliceWhistle}
          className={`relative aspect-square rounded-2xl flex flex-col items-center justify-center gap-2.5 transition-all duration-200 border p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_4px_14px_-4px_rgba(15,23,42,0.05)] ${
            activeSound === 'whistle'
              ? 'bg-red-600 border-red-600 text-white shadow-[0_6px_18px_-4px_rgba(220,38,38,0.35)]'
              : 'bg-white border-slate-200 hover:border-red-300 hover:bg-red-50/30 text-slate-900'
          }`}
        >
          <div className="text-3xl">👮</div>
          <div className="text-center">
            <div className={`text-xs font-bold ${activeSound === 'whistle' ? 'text-white' : 'text-slate-900'}`}>Emergency Whistle</div>
            <div className={`text-[10px] mt-0.5 ${activeSound === 'whistle' ? 'text-red-100' : 'text-slate-500'}`}>Loud Alert Tone</div>
          </div>
        </button>
      </div>

      {/* Main Action Buttons */}
      <div className="mt-5 space-y-2.5 relative z-10 shrink-0">
        {locationNotice && (
          <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200/80 px-4 py-3 text-xs text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span className="flex-1">{locationNotice}</span>
            <button
              type="button"
              onClick={() => setLocationNotice(null)}
              className="text-amber-700 hover:text-amber-900 font-bold leading-none"
              aria-label="Dismiss notice"
            >
              ✕
            </button>
          </div>
        )}

        {(activeSound === 'alarm' || activeSound === 'whistle') && (
          <button
            onClick={sendSOSMail}
            className="w-full bg-blue-700 hover:bg-blue-800 text-white font-semibold py-3 px-4 rounded-xl text-sm flex items-center justify-center gap-2 transition-all shadow-sm"
          >
            <Send className="w-4 h-4" />
            <span>{isLocating ? 'Retrieving Location...' : 'Send SOS Location Email'}</span>
          </button>
        )}

        <button
          onClick={() => window.location.href = "tel:112"}
          className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold py-3 px-4 rounded-xl text-sm flex items-center justify-center gap-2 transition-all shadow-sm"
        >
          <PhoneCall className="w-4 h-4" />
          <span>Call Emergency Services (112)</span>
        </button>

        <button
          onClick={stopAll}
          className="w-full bg-white hover:bg-blue-50/70 text-slate-800 border border-slate-200 hover:border-blue-300 font-semibold py-2.5 px-4 rounded-xl text-sm transition-all shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
        >
          Stop All Sounds
        </button>
      </div>

      {/* Emergency Alert Overview */}
      <div className="mt-5 pb-4 relative z-10 shrink-0">
        <div className="p-4 sm:p-5 bg-white border border-blue-100 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs font-bold text-blue-900 mb-1.5">
            About Emergency Alerts
          </div>
          <p className="text-slate-600 text-xs leading-relaxed">
            Selecting <strong>Emergency Siren</strong> activates an audible alert and opens an SMS draft for the designated emergency contacts (<strong>{PHONE_1}</strong> and <strong>{PHONE_2}</strong>) with your available location coordinates. For life-threatening emergencies, call <strong>112</strong> directly.
          </p>
        </div>
      </div>

      <div className="h-8 shrink-0 w-full"></div>
    </div>
  );
};

export default EmergencyPortal;
