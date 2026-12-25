
import React, { useState, useRef, useEffect } from 'react';
import { Shield, Camera, AlertTriangle, CheckCircle, Info, Zap, RefreshCw, Navigation } from 'lucide-react';

interface LogEntry {
  id: string;
  time: string;
  message: string;
  type: 'info' | 'alert' | 'guidance' | 'warn';
}

const speakText = (text: string) => {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    window.speechSynthesis.speak(utterance);
  }
};

const SafetyPortal: React.FC = () => {
  const [isActive, setIsActive] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [diagnostic, setDiagnostic] = useState<string>('Ready');
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [capturedFrames, setCapturedFrames] = useState<string[]>([]);
  const [safetyStatus, setSafetyStatus] = useState<'SAFE' | 'DANGEROUS' | 'UNKNOWN'>('UNKNOWN');
  const [safetyScore, setSafetyScore] = useState<number | null>(null);
  const [recommendation, setRecommendation] = useState<string | null>(null);
  const [location, setLocation] = useState<{lat: number, lng: number} | null>(null);
  const [scanProgress, setScanProgress] = useState(0);
  const [isLogsExpanded, setIsLogsExpanded] = useState(false);
  const [swipeRotation, setSwipeRotation] = useState(0);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const framesRef = useRef<string[]>([]);
  const touchStartX = useRef<number | null>(null);
  const lastCapturedRotation = useRef<number>(0);
  const scanIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const swipeRotationRef = useRef<number>(0);
  const isMountedRef = useRef<boolean>(true);

  const addLog = (message: string, type: LogEntry['type'] = 'info') => {
    const newLog: LogEntry = {
      id: Math.random().toString(36).substr(2, 9),
      time: new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      message,
      type
    };
    setLogs(prev => [newLog, ...prev].slice(0, 15));
  };

  useEffect(() => {
    isMountedRef.current = true;
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (isMountedRef.current) {
            setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          }
        },
        () => console.log("GPS Location offline")
      );
    }
    // Auto-launch camera when safety portal is loaded
    startCamera();
    return () => {
      isMountedRef.current = false;
      stopCamera();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const startCamera = async () => {
    setDiagnostic('Connecting Camera...');
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Camera access is not supported on this device.");
      }

      // Stop any existing stream
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }

      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } 
      });

      if (!isMountedRef.current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      
      streamRef.current = stream;
      setIsActive(true);
      setDiagnostic('Camera Active');
      addLog("Camera ready for safety assessment", 'info');
      speakText("Safety assessment ready. Rotate your device slowly to review your surroundings.");

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err: any) {
      console.error("Camera access error:", err);
      if (!isMountedRef.current) return;
      const msg = err.name === 'NotAllowedError' ? "Camera Permission Denied" : "Camera Unavailable";
      setDiagnostic(msg);
      addLog(`Camera Error: ${msg}`, 'warn');
      speakText("Unable to connect to camera.");
    }
  };

  const stopCamera = () => {
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    if (isMountedRef.current) {
      setIsActive(false);
      setIsScanning(false);
      setDiagnostic('Standby');
    }
  };

  const captureFrame = () => {
    if (!videoRef.current || !canvasRef.current) return null;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (video.readyState < 2) return null;

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;

    canvas.width = 480;
    canvas.height = Math.round((height / width) * 480);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const frame = canvas.toDataURL('image/jpeg', 0.55).split(',')[1];
    if (frame) {
      framesRef.current.push(frame);
      setCapturedFrames([...framesRef.current]);
      return frame;
    }
    return null;
  };

  const startSafetyAudit = async () => {
    if (!streamRef.current) {
      addLog("Camera is not active yet.", 'warn');
      speakText("Camera is not active yet.");
      return;
    }

    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }

    setIsScanning(true);
    setScanProgress(0);
    swipeRotationRef.current = 0;
    setSwipeRotation(0);
    lastCapturedRotation.current = 0;
    framesRef.current = [];
    setCapturedFrames([]);
    setSafetyStatus('UNKNOWN');
    setRecommendation(null);
    setSafetyScore(null);
    setDiagnostic('Assessing Surroundings...');
    addLog("Starting 360° Safety Assessment...", 'info');
    speakText("Assessment started. Please rotate your device slowly in a full circle.");

    const duration = 6000; // 6 seconds for faster responsive sweep
    const start = Date.now();
    let lastAnnouncedProgress = 0;

    scanIntervalRef.current = setInterval(() => {
      if (!isMountedRef.current) {
        if (scanIntervalRef.current) {
          clearInterval(scanIntervalRef.current);
          scanIntervalRef.current = null;
        }
        return;
      }
      const elapsed = Date.now() - start;
      const timeProgress = (elapsed / duration) * 100;
      
      // Use the maximum of time progress or swipe progress
      const progress = Math.min(100, Math.max(timeProgress, (swipeRotationRef.current / 360) * 100));
      setScanProgress(progress);

      // Rotation guide logic
      const rotationStep = Math.floor((progress / 100) * 360);
      setDiagnostic(`Rotate: ${rotationStep}°`);

      // Accessibility updates during scan
      const progressInt = Math.floor(progress);
      if (progressInt >= lastAnnouncedProgress + 33 && progressInt < 100) {
        lastAnnouncedProgress = Math.floor(progressInt / 33) * 33;
        speakText(`Assessment ${lastAnnouncedProgress} percent complete.`);
      }

      // Capture 4 high-efficiency cardinal frames (every 90 degrees) for AI inspection
      if (rotationStep >= lastCapturedRotation.current + 90 && framesRef.current.length < 4) {
        if (captureFrame()) {
          lastCapturedRotation.current = rotationStep;
          addLog(`Angle ${framesRef.current.length} of 4 captured`, 'info');
        }
      }

      if (progress >= 100) {
        if (scanIntervalRef.current) {
          clearInterval(scanIntervalRef.current);
          scanIntervalRef.current = null;
        }
        setIsScanning(false);
        setIsAnalyzing(true);
        speakText("Capture complete. Analyzing surroundings.");
        runAIAnalysis(framesRef.current);
      }
    }, 100);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!isScanning) return;
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isScanning || touchStartX.current === null) return;
    const currentX = e.touches[0].clientX;
    const diff = touchStartX.current - currentX;
    
    // Sensitivity: 1 pixel = 0.5 degrees
    const newRotation = Math.min(360, Math.max(swipeRotationRef.current, swipeRotationRef.current + diff * 0.5));
    swipeRotationRef.current = newRotation;
    setSwipeRotation(newRotation);
    touchStartX.current = currentX;
  };

  const handleTouchEnd = () => {
    touchStartX.current = null;
  };

  const handleViewportClick = () => {
    if (!isActive) {
      startCamera();
    } else if (!isScanning && !isAnalyzing) {
      startSafetyAudit();
    }
  };

  const runAIAnalysis = async (frames: string[]) => {
    if (frames.length === 0) {
      addLog("Assessment could not run: No camera frames captured.", 'warn');
      setDiagnostic('No Frames Captured');
      setIsAnalyzing(false);
      return;
    }

    setDiagnostic('Analyzing Surroundings...');
    addLog("Assessing surroundings (4 angles)...", 'info');

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000);

      const res = await fetch("/api/analyze-safety", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ frames: frames.slice(0, 4) }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Server status ${res.status}`);
      }

      const text = data.text || "Assessment complete.";
      const isDangerous = data.safetyStatus === 'DANGEROUS';
      
      setSafetyStatus(data.safetyStatus || 'UNKNOWN');
      if (typeof data.safetyScore === 'number') {
        setSafetyScore(data.safetyScore);
      }

      const voiceAlert = isDangerous 
        ? "Caution advised. Consider moving to a safer area." 
        : "No immediate hazards detected.";

      setRecommendation(data.recommendation || (isDangerous ? 'MOVE TO A SAFER AREA' : 'AREA APPEARS CLEAR'));
      addLog(text, isDangerous ? 'alert' : 'guidance');
      setDiagnostic(isDangerous ? 'CAUTION ADVISED' : 'AREA APPEARS CLEAR');
      
      const cleanSummary = text
        .replace(/STATUS:\s*(SAFE|DANGEROUS)/gi, "")
        .replace(/RECOMMENDATION:\s*([^\n]+)/gi, "")
        .replace(/\d+/g, "");

      speakText(`${voiceAlert} ${cleanSummary}`);
    } catch (e: any) {
      console.error("Analysis error:", e);
      addLog(e?.message || "Automated assessment unavailable right now. Please try again.", 'warn');
      setSafetyStatus('UNKNOWN');
      setSafetyScore(null);
      setRecommendation('REMAIN ALERT');
      setDiagnostic('ASSESSMENT UNAVAILABLE');
      speakText("Automated assessment is unavailable right now. Please stay alert to your surroundings.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="h-full bg-slate-950 text-indigo-100 flex flex-col overflow-hidden relative">
      {/* HUD Header */}
      <div className="p-3 border-b border-indigo-500/20 bg-slate-900/90 backdrop-blur-md flex justify-between items-center z-50 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/20 shrink-0">
            <Shield className="text-white w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-black italic uppercase tracking-tight text-white truncate">Safety Portal</h2>
            <div className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full animate-pulse shrink-0 ${isActive ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
              <span className="text-[9px] font-bold text-indigo-300/80 uppercase tracking-tight truncate">{diagnostic}</span>
            </div>
          </div>
        </div>

        {/* Top Right GPS / Satellite Status */}
        <div className="text-right shrink-0">
          <div className="text-[9px] font-black text-indigo-400 uppercase tracking-widest">Satellite Status</div>
          <div className="text-[10px] font-mono text-indigo-200/80">
            {location ? `${location.lat.toFixed(3)}N ${location.lng.toFixed(3)}E` : 'WAITING'}
          </div>
        </div>
      </div>

      {/* Main Viewport */}
      <div 
        className="flex-1 relative bg-black overflow-hidden cursor-pointer"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={handleViewportClick}
      >

        {!isActive ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-12 text-center z-30 bg-slate-950">
            <div className="w-24 h-24 rounded-[2.5rem] bg-indigo-600 flex items-center justify-center shadow-[0_0_50px_rgba(79,70,229,0.3)] mb-10 border-4 border-white/10">
               <Shield className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-white text-2xl font-black italic tracking-tighter uppercase mb-3">Safety Portal</h2>
            <p className="text-slate-400 text-[10px] font-bold mb-4 uppercase tracking-widest leading-loose">360° Surroundings Safety Assessment</p>
            <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-2xl p-4 mb-12 max-w-xs">
              <p className="text-[9px] text-indigo-300 font-bold uppercase tracking-widest leading-relaxed">
                Enable your camera, then rotate your device 360° or swipe across the screen to assess your surroundings.
              </p>
            </div>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                startCamera();
              }} 
              className="w-full bg-white text-slate-950 font-black py-5 rounded-[1.5rem] text-[11px] uppercase tracking-widest shadow-2xl active:scale-95 transition-all"
            >
              Enable Camera
            </button>
          </div>
        ) : (
          <>
            <video 
              ref={(node) => {
                videoRef.current = node;
                if (node && streamRef.current) {
                  node.srcObject = streamRef.current;
                }
              }} 
              autoPlay 
              playsInline 
              muted 
              className={`w-full h-full object-cover transition-all duration-1000 ${isScanning ? 'grayscale-0' : 'grayscale brightness-75 contrast-125'}`} 
            />
            <canvas ref={canvasRef} className="hidden" />

            {/* HUD Overlays */}
            <div className="absolute inset-0 pointer-events-none">
              {/* Corner Brackets */}
              <div className="absolute top-8 left-8 w-16 h-16 border-t-2 border-l-2 border-indigo-500/40"></div>
              <div className="absolute top-8 right-8 w-16 h-16 border-t-2 border-r-2 border-indigo-500/40"></div>
              <div className="absolute bottom-64 left-8 w-16 h-16 border-b-2 border-l-2 border-indigo-500/40"></div>
              <div className="absolute bottom-64 right-8 w-16 h-16 border-b-2 border-r-2 border-indigo-500/40"></div>

              {/* Scanning HUD */}
              {isScanning && (
                <div className="absolute inset-0 flex items-center justify-center bg-indigo-950/20">
                  <div className="relative w-64 h-64 flex items-center justify-center">
                    <div className="absolute inset-0 border-2 border-dashed border-indigo-500/20 rounded-full animate-[spin_20s_linear_infinite]"></div>
                    <svg className="w-full h-full -rotate-90">
                      <circle cx="128" cy="128" r="100" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="8" />
                      <circle 
                        cx="128" cy="128" r="100" fill="none" stroke="#6366f1" strokeWidth="8" 
                        strokeDasharray="628" strokeDashoffset={628 - (628 * scanProgress) / 100}
                        className="transition-all duration-100 ease-linear"
                      />
                    </svg>
                    <div className="absolute flex flex-col items-center">
                      <RefreshCw className="w-8 h-8 text-indigo-400 animate-spin mb-2" />
                      <span className="text-white font-black text-xs uppercase tracking-widest">Rotate or Swipe</span>
                      <span className="text-white/40 font-mono text-[10px] mt-1">360° Safety Assessment</span>
                      <span className="text-indigo-400 font-mono text-[10px] mt-1 font-bold">{Math.floor(scanProgress)}%</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Safety Status Overlay */}
              {(safetyStatus !== 'UNKNOWN' || isAnalyzing) && (
                <div 
                  className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 pointer-events-auto"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className={`p-8 rounded-[2.5rem] border-2 backdrop-blur-xl flex flex-col items-center text-center min-w-[280px] shadow-2xl transition-all duration-500 ${
                    isAnalyzing ? 'border-indigo-500/50 bg-indigo-950/40' :
                    safetyStatus === 'DANGEROUS' ? 'border-rose-500 bg-rose-950/60 animate-pulse' : 
                    'border-emerald-500 bg-emerald-950/60'
                  }`}>
                    {isAnalyzing ? (
                      <RefreshCw className="w-16 h-16 text-indigo-400 animate-spin mb-6" />
                    ) : safetyStatus === 'DANGEROUS' ? (
                      <AlertTriangle className="w-16 h-16 text-rose-500 mb-6" />
                    ) : (
                      <CheckCircle className="w-16 h-16 text-emerald-500 mb-6" />
                    )}
                    
                    <div className="text-2xl font-black italic tracking-tighter uppercase mb-2">
                       {isAnalyzing ? 'Assessing...' : safetyStatus === 'DANGEROUS' ? 'Caution Advised' : 'Area Appears Clear'}
                    </div>
                    
                    {recommendation && (
                      <div className={`text-sm font-black uppercase px-4 py-2 rounded-full inline-block shadow-lg mb-4 ${
                        recommendation.includes('MOVE') ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white'
                      }`}>
                        {recommendation}
                      </div>
                    )}
                    
                    {safetyScore !== null && (
                      <div className="text-xs font-bold text-white/80">Safety Score: {safetyScore}/100</div>
                    )}
                    
                    {!isAnalyzing && (
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          setSafetyStatus('UNKNOWN');
                        }}
                        className="mt-6 text-[10px] font-black uppercase tracking-widest text-white/40 hover:text-white transition-colors"
                      >
                        Close Result
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Center Reticle */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-20 h-20 border border-white/10 rounded-full flex items-center justify-center">
                  <div className="w-2 h-2 bg-indigo-500 rounded-full shadow-[0_0_10px_rgba(99,102,241,0.8)]"></div>
                </div>
                <div className="absolute w-64 h-[1px] bg-white/5"></div>
                <div className="absolute h-64 w-[1px] bg-white/5"></div>
              </div>

              {/* Captured Frames Strip */}
              {capturedFrames.length > 0 && (
                <div 
                  className="absolute top-40 left-0 right-0 px-8 z-40 flex gap-3 overflow-x-auto no-scrollbar py-3 bg-black/40 backdrop-blur-md border-y border-white/5 pointer-events-auto"
                  onClick={(e) => e.stopPropagation()}
                >
                  {capturedFrames.map((frame, i) => (
                    <div key={i} className="w-16 h-16 rounded-xl border border-white/20 overflow-hidden shrink-0 animate-in zoom-in duration-300 shadow-xl">
                      <img src={`data:image/jpeg;base64,${frame}`} className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>
              )}
              
              {/* Control Panel */}
              <div 
                className="absolute bottom-64 left-0 right-0 px-8 z-40 flex flex-col gap-4 pointer-events-auto"
                onClick={(e) => e.stopPropagation()}
              >
                {isScanning ? (
                  <div className="w-full py-6 bg-indigo-900/50 border border-indigo-500/50 text-indigo-200 rounded-3xl font-black uppercase tracking-[0.3em] text-[11px] flex items-center justify-center gap-4 backdrop-blur-md">
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    Assessing Surroundings...
                  </div>
                ) : (
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      startSafetyAudit();
                    }}
                    disabled={isAnalyzing}
                    className="w-full py-6 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-3xl font-black uppercase tracking-[0.3em] text-[11px] flex items-center justify-center gap-4 shadow-2xl shadow-indigo-600/20 transition-all active:scale-95"
                  >
                    <Camera className="w-5 h-5" />
                    Start Safety Assessment
                  </button>
                )}
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    stopCamera();
                  }}
                  className="w-full py-2 text-indigo-400/60 text-[10px] font-black uppercase tracking-[0.2em] hover:text-indigo-300 transition-colors"
                >
                  Stop Camera
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Safety Monitoring */}
      <div className={`bg-slate-900 border-t border-indigo-500/20 flex flex-col z-50 pb-20 transition-all duration-300 ${isLogsExpanded ? 'h-80' : 'h-32'}`}>
        <div 
          className="px-4 py-2 border-b border-indigo-500/10 flex items-center justify-between bg-slate-950/50 cursor-pointer"
          onClick={() => setIsLogsExpanded(!isLogsExpanded)}
        >
          <div className="flex items-center gap-2">
            <Info className="w-3 h-3 text-indigo-400" />
            <span className="text-[10px] font-black uppercase tracking-widest text-indigo-300">Safety Monitoring</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex gap-1">
              <div className="w-1 h-1 rounded-full bg-indigo-500 animate-pulse"></div>
              <div className="w-1 h-1 rounded-full bg-indigo-500 animate-pulse delay-75"></div>
              <div className="w-1 h-1 rounded-full bg-indigo-500 animate-pulse delay-150"></div>
            </div>
            <div className={`text-[8px] font-bold uppercase transition-transform ${isLogsExpanded ? 'rotate-180' : ''}`}>▼</div>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4 font-mono text-[11px] space-y-3 no-scrollbar">
          {logs.length === 0 && (
            <div className="text-indigo-500/30 italic">Waiting for assessment updates...</div>
          )}
          {logs.map(log => (
            <div key={log.id} className="flex gap-4 animate-in slide-in-from-left-2 duration-300">
              <span className="text-indigo-500/50 shrink-0">[{log.time}]</span>
              <span className={`leading-relaxed
                ${log.type === 'alert' ? 'text-rose-400 font-bold' : 
                  log.type === 'guidance' ? 'text-emerald-400' : 
                  log.type === 'warn' ? 'text-amber-400' : 'text-indigo-200/70'}
              `}>
                {log.type === 'alert' && '⚠️ '}
                {log.type === 'guidance' && '✅ '}
                {log.message}
              </span>
            </div>
          ))}
        </div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}} />
    </div>
  );
};

export default SafetyPortal;
