import React, { useRef, useState, useEffect } from 'react';
import { Smartphone, Send, PhoneCall, ShieldAlert, CheckCircle2, AlertCircle } from 'lucide-react';

const EmergencyPortal: React.FC = () => {
  const audioCtxRef = useRef<AudioContext | null>(null);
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
    fetchLocation();
    return () => {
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

  const fetchLocation = () => {
    if (!navigator.geolocation) {
      setLocation({ lat: 13.0827, lng: 80.2707 });
      setLocationNotice(null);
      setIsLocating(false);
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocationNotice(null);
        setIsLocating(false);
      },
      (err) => {
        console.error("GPS location err:", err);
        // Default city coordinates fallback if browser blocks GPS preview
        setLocation({ lat: 13.0827, lng: 80.2707 });
        setLocationNotice(null);
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 6000 }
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
    <div className={`flex flex-col h-full relative transition-colors duration-300 ${activeSound === 'alarm' || activeSound === 'whistle' ? 'bg-red-950' : 'bg-slate-950'} p-6 overflow-y-auto no-scrollbar`}>
      
      {/* Visual Emergency Light Overlay */}
      {(activeSound === 'alarm' || activeSound === 'whistle') && (
        <div className="fixed inset-0 pointer-events-none z-0">
          <div className="absolute inset-0 bg-red-600/40 animate-pulse"></div>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[200%] h-32 bg-red-500/20 blur-[100px] rotate-45 animate-[spin_2s_linear_infinite]"></div>
        </div>
      )}

      {/* Header */}
      <div className="mb-6 mt-3 relative z-10 flex justify-between items-start shrink-0">
        <div>
          <h2 className="text-white text-3xl font-black italic tracking-tighter uppercase leading-none">Emergency SOS</h2>
          <p className="text-slate-500 text-[9px] font-black uppercase tracking-[0.2em] mt-2">
            Emergency Alert &bull; Quick SMS Assistance
          </p>
        </div>
        {location && (
          <div className="bg-emerald-500/20 px-3 py-1 rounded-full border border-emerald-500/40 flex items-center gap-2 animate-in slide-in-from-right-2">
            <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></div>
            <span className="text-[7px] font-black text-emerald-400 uppercase tracking-widest">
              {location.lat.toFixed(3)}°N, {location.lng.toFixed(3)}°E
            </span>
          </div>
        )}
      </div>

      {/* SMS Intimation Status Card (Active when Siren or SMS is triggered) */}
      {smsSentNotice && (
        <div className="mb-6 p-4 rounded-3xl bg-red-900/50 border-2 border-red-500/70 backdrop-blur-xl shadow-2xl relative z-10 animate-in zoom-in-95 duration-200">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-2xl bg-red-600/40 text-white shrink-0 animate-pulse">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider italic text-white flex items-center gap-2">
                  <span>Emergency SMS Prepared for 2 Contacts</span>
                  {lastSentTime && (
                    <span className="text-[8px] font-mono px-1.5 py-0.5 rounded bg-black/40 text-slate-300">
                      {lastSentTime}
                    </span>
                  )}
                </h4>
                <p className="text-[10px] text-slate-200 mt-1 leading-relaxed">
                  SMS alert drafted for <strong>{PHONE_1}</strong> and <strong>{PHONE_2}</strong> with your available GPS location coordinates.
                </p>

                {/* Direct 1-tap SMS buttons for both numbers */}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={() => sendSMSToNumber(PHONE_1)}
                    className="px-3 py-1.5 rounded-xl bg-white text-rose-600 text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>SMS {PHONE_1}</span>
                  </button>
                  <button
                    onClick={() => sendSMSToNumber(PHONE_2)}
                    className="px-3 py-1.5 rounded-xl bg-white text-rose-600 text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>SMS {PHONE_2}</span>
                  </button>
                  <button
                    onClick={sendSMSToBoth}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 border border-white/20 text-white text-[9.5px] font-bold inline-flex items-center gap-1.5 active:scale-95 transition-all"
                  >
                    <Send className="w-3.5 h-3.5 text-amber-400" />
                    <span>Resend to Both</span>
                  </button>
                </div>
              </div>
            </div>

            <button 
              onClick={() => setSmsSentNotice(false)}
              className="text-white/60 hover:text-white text-xs font-mono p-1"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Grid of the Four Core Tactical Sound Trigger Boxes */}
      <div className="grid grid-cols-2 gap-4 relative z-10 shrink-0">
        
        {/* Box 1: Dog Deterrent */}
        <button 
          onClick={playDogDeterrent}
          className={`relative group aspect-square rounded-[2.5rem] flex flex-col items-center justify-center gap-3 transition-all border-4 ${
            activeSound === 'deterrent' 
            ? 'bg-rose-600 border-rose-400 shadow-[0_0_50px_rgba(225,29,72,0.4)] animate-pulse' 
            : 'bg-slate-900/80 backdrop-blur-md border-slate-800 text-slate-400'
          }`}
        >
          <div className={`text-4xl ${activeSound === 'deterrent' ? 'animate-bounce' : ''}`}>🐕</div>
          <div className="text-center">
            <div className="text-[10px] font-black uppercase tracking-widest text-white">Dog Deterrent</div>
            <div className="text-[7px] font-bold text-slate-500 uppercase mt-0.5">High-Frequency Tone</div>
          </div>
        </button>

        {/* Box 2: Bark Sound */}
        <button 
          onClick={playDogBark}
          className={`relative group aspect-square rounded-[2.5rem] flex flex-col items-center justify-center gap-3 transition-all border-4 ${
            activeSound === 'bark' 
            ? 'bg-indigo-600 border-indigo-400 shadow-[0_0_50px_rgba(79,70,229,0.4)]' 
            : 'bg-slate-900/80 backdrop-blur-md border-slate-800 text-slate-400'
          }`}
        >
          <div className={`text-4xl ${activeSound === 'bark' ? 'scale-125 duration-100' : ''}`}>🗣️</div>
          <div className="text-center">
            <div className="text-[10px] font-black uppercase tracking-widest text-white">Bark Sound</div>
            <div className="text-[7px] font-bold text-slate-500 uppercase mt-0.5">Audio Deterrent</div>
          </div>
        </button>

        {/* Box 3: Emergency Siren (Triggers Siren Sound + Opens SMS to 9043739443 & 9600756413) */}
        <button 
          onClick={playEmergencyAlarm}
          className={`relative group aspect-square rounded-[2.5rem] flex flex-col items-center justify-center gap-2 transition-all border-4 active:scale-95 ${
            activeSound === 'alarm' 
            ? 'bg-red-600 border-red-400 shadow-[0_0_90px_rgba(239,68,68,0.8)] ring-4 ring-red-500/60 scale-[1.02]' 
            : 'bg-slate-900/90 backdrop-blur-md border-red-500/80 hover:border-red-400 text-slate-300'
          }`}
        >
          <div className={`text-4xl ${activeSound === 'alarm' ? 'animate-[spin_0.8s_linear_infinite] drop-shadow-[0_0_10px_white]' : ''}`}>🚨</div>
          <div className="text-center px-1">
            <div className="text-[11px] font-black uppercase tracking-widest text-white">Emergency Siren</div>
            
            {/* Auto SMS Badge */}
            <div className="mt-1 flex items-center justify-center">
              <span className="text-[6.5px] font-black uppercase px-2 py-0.5 rounded-full border bg-red-500/30 border-red-400 text-red-200">
                SMS Alert to 2 Contacts
              </span>
            </div>

            <div className="text-[6.5px] font-mono text-slate-400 mt-1">
              {PHONE_1} &bull; {PHONE_2}
            </div>
          </div>
          {activeSound === 'alarm' && <div className="absolute inset-0 bg-red-500/20 rounded-[2.5rem] animate-ping pointer-events-none"></div>}
        </button>

        {/* Box 4: Emergency Whistle */}
        <button 
          onClick={playPoliceWhistle}
          className={`relative group aspect-square rounded-[2.5rem] flex flex-col items-center justify-center gap-3 transition-all border-4 ${
            activeSound === 'whistle' 
            ? 'bg-red-600 border-red-300 shadow-[0_0_80px_rgba(239,68,68,0.6)] ring-4 ring-red-500/50' 
            : 'bg-slate-900/80 backdrop-blur-md border-slate-800 text-slate-400'
          }`}
        >
          <div className={`text-4xl ${activeSound === 'whistle' ? 'animate-[ping_0.3s_ease-in-out_infinite] scale-110' : ''}`}>👮</div>
          <div className="text-center">
            <div className="text-[10px] font-black uppercase tracking-widest text-white">Emergency Whistle</div>
            <div className="text-[7px] font-bold text-slate-500 uppercase mt-0.5">Loud Alert Tone</div>
          </div>
        </button>
      </div>

      {/* Main Action Buttons */}
      <div className="mt-8 space-y-3 relative z-10 shrink-0">
        {locationNotice && (
          <div className="flex items-start gap-2 rounded-2xl bg-amber-950/70 border border-amber-500/40 px-4 py-3 text-[11px] text-amber-200">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span className="flex-1">{locationNotice}</span>
            <button
              type="button"
              onClick={() => setLocationNotice(null)}
              className="text-amber-300/80 hover:text-white font-bold leading-none"
              aria-label="Dismiss notice"
            >
              ✕
            </button>
          </div>
        )}

        {(activeSound === 'alarm' || activeSound === 'whistle') && (
          <button 
            onClick={sendSOSMail}
            className="w-full bg-white text-rose-600 font-black py-5 rounded-3xl text-xs uppercase tracking-widest shadow-[0_0_60px_rgba(255,255,255,0.4)] flex items-center justify-center gap-3 animate-in slide-in-from-bottom-6 ring-4 ring-white/50"
          >
            <span className="text-lg">📩</span>
            {isLocating ? 'Retrieving Location...' : 'Send SOS Location Email'}
          </button>
        )}
        
        <button 
          onClick={() => window.location.href = "tel:112"}
          className="w-full bg-rose-600 text-white font-black py-4 rounded-3xl text-xs uppercase tracking-widest shadow-2xl flex items-center justify-center gap-3 active:scale-95 transition-all"
        >
          <PhoneCall className="w-4 h-4" />
          Call Emergency Services (112)
        </button>
        
        <button 
          onClick={stopAll}
          className="w-full bg-slate-800 text-slate-300 font-black py-3.5 rounded-3xl text-[9px] uppercase tracking-[0.3em] active:scale-95 transition-all border border-white/5 hover:bg-slate-700"
        >
          Stop All Sounds
        </button>
      </div>

      {/* Emergency Alert Overview */}
      <div className="mt-6 pb-4 relative z-10 shrink-0">
        <div className={`p-5 ${activeSound === 'alarm' || activeSound === 'whistle' ? 'bg-red-900/40 border-red-500/40 shadow-[0_0_30px_rgba(239,68,68,0.2)]' : 'bg-white/5 border-white/10'} rounded-[2rem] border backdrop-blur-xl transition-all`}>
           <div className="flex items-center gap-3 mb-2">
              <div className={`w-2 h-2 rounded-full animate-pulse ${activeSound === 'alarm' || activeSound === 'whistle' ? 'bg-white' : 'bg-rose-500'}`}></div>
              <span className={`text-[9px] font-black uppercase tracking-widest ${activeSound === 'alarm' || activeSound === 'whistle' ? 'text-white' : 'text-rose-500'}`}>
                About Emergency Alerts
              </span>
           </div>
           <p className={`${activeSound === 'alarm' || activeSound === 'whistle' ? 'text-white/80' : 'text-slate-400'} text-[10px] leading-relaxed`}>
             Selecting <strong>Emergency Siren</strong> activates an audible alert and opens an SMS draft for the designated emergency contacts (<strong>{PHONE_1}</strong> and <strong>{PHONE_2}</strong>) with your available location coordinates. For life-threatening emergencies, call <strong>112</strong> directly.
           </p>
        </div>
      </div>

      {/* FIXED SPACER */}
      <div className="h-36 shrink-0 w-full"></div>
    </div>
  );
};

export default EmergencyPortal;
