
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
    <div className="h-full bg-white text-slate-900 flex flex-col overflow-hidden relative">
      {/* Header */}
      <div className="p-3.5 border-b border-slate-200/80 bg-white flex justify-between items-center z-50 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-blue-700 flex items-center justify-center shrink-0 shadow-sm">
            <Shield className="text-white w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold tracking-tight text-slate-900 truncate">Safety Portal</h2>
            <span className="text-[10px] font-medium text-blue-700 truncate block">{diagnostic}</span>
          </div>
        </div>

        {/* Top Right GPS Status */}
        <div className="text-right shrink-0">
          <div className="text-[9px] font-semibold text-slate-500 uppercase tracking-wider">GPS Status</div>
          <div className="text-[10px] font-mono font-semibold text-blue-800 tabular-nums">
            {location ? `${location.lat.toFixed(3)}N ${location.lng.toFixed(3)}E` : 'WAITING'}
          </div>
        </div>
      </div>

      {/* Main Viewport */}
      <div
        className={`flex-1 relative overflow-hidden cursor-pointer ${isActive ? 'bg-slate-900' : 'bg-white'}`}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={handleViewportClick}
      >

        {!isActive ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 py-8 text-center z-30 bg-slate-50/70">
            <div className="w-16 h-16 rounded-2xl bg-blue-700 flex items-center justify-center mb-6 shadow-[0_6px_18px_-4px_rgba(29,78,216,0.3)]">
              <Shield className="w-8 h-8 text-white" strokeWidth={2} />
            </div>
            <h2 className="text-slate-900 text-2xl font-bold tracking-tight mb-1.5">
              Safety <span className="text-blue-700">Portal</span>
            </h2>
            <p className="text-slate-600 text-xs font-medium mb-5">
              360° Surroundings Safety Assessment
            </p>
            <div className="mg-card p-5 mb-7 max-w-xs">
              <p className="text-xs text-slate-600 leading-relaxed">
                Enable your camera, then rotate your device 360° or swipe across the screen to assess your surroundings.
              </p>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                startCamera();
              }}
              className="w-full max-w-xs bg-blue-700 hover:bg-blue-800 active:bg-blue-900 text-white font-semibold py-3 px-4 rounded-xl text-sm transition-all shadow-sm"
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
              {/* Corner Reticle Brackets */}
              <div className="absolute top-6 left-6 w-12 h-12 border-t-2 border-l-2 border-blue-400/80"></div>
              <div className="absolute top-6 right-6 w-12 h-12 border-t-2 border-r-2 border-blue-400/80"></div>
              <div className="absolute bottom-40 left-6 w-12 h-12 border-b-2 border-l-2 border-blue-400/80"></div>
              <div className="absolute bottom-40 right-6 w-12 h-12 border-b-2 border-r-2 border-blue-400/80"></div>

              {/* Scanning HUD */}
              {isScanning && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-900/30">
                  <div className="relative w-60 h-60 flex items-center justify-center">
                    <div className="absolute inset-0 border-2 border-dashed border-blue-300/60 rounded-full animate-[spin_20s_linear_infinite]"></div>
                    <svg className="w-full h-full -rotate-90">
                      <circle cx="120" cy="120" r="96" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="8" />
                      <circle
                        cx="120" cy="120" r="96" fill="none" stroke="#1d4ed8" strokeWidth="8"
                        strokeDasharray="603" strokeDashoffset={603 - (603 * scanProgress) / 100}
                        className="transition-all duration-100 ease-linear"
                      />
                    </svg>
                    <div className="absolute flex flex-col items-center">
                      <RefreshCw className="w-7 h-7 text-blue-300 animate-spin mb-2" />
                      <span className="text-white font-bold text-xs uppercase tracking-wider">Rotate or Swipe</span>
                      <span className="text-white/80 text-[10px] mt-1">360° Safety Assessment</span>
                      <span className="text-blue-200 font-mono text-xs mt-1 font-bold tabular-nums">{Math.floor(scanProgress)}%</span>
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
                  <div className={`p-6 rounded-2xl border bg-white shadow-[0_20px_50px_-12px_rgba(15,23,42,0.28)] flex flex-col items-center text-center min-w-[270px] ${
                    isAnalyzing ? 'border-blue-200' :
                    safetyStatus === 'DANGEROUS' ? 'border-red-200' :
                    'border-emerald-200'
                  }`}>
                    {isAnalyzing ? (
                      <RefreshCw className="w-12 h-12 text-blue-700 animate-spin mb-4" />
                    ) : safetyStatus === 'DANGEROUS' ? (
                      <AlertTriangle className="w-12 h-12 text-red-600 mb-4" />
                    ) : (
                      <CheckCircle className="w-12 h-12 text-emerald-600 mb-4" />
                    )}

                    <div className="text-xl font-bold tracking-tight text-slate-900 mb-2">
                      {isAnalyzing ? 'Assessing...' : safetyStatus === 'DANGEROUS' ? 'Caution Advised' : 'Area Appears Clear'}
                    </div>

                    {recommendation && (
                      <div className={`text-xs font-bold uppercase px-3 py-1.5 rounded-lg inline-block mb-3 ${
                        recommendation.includes('MOVE') ? 'bg-red-600 text-white' : 'bg-emerald-600 text-white'
                      }`}>
                        {recommendation}
                      </div>
                    )}

                    {safetyScore !== null && (
                      <div className="text-xs font-semibold text-slate-700 tabular-nums">Safety Score: {safetyScore}/100</div>
                    )}

                    {!isAnalyzing && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSafetyStatus('UNKNOWN');
                        }}
                        className="mt-5 px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 transition-all"
                      >
                        Close Result
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Center Reticle */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-16 h-16 border border-white/40 rounded-full flex items-center justify-center">
                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                </div>
                <div className="absolute w-52 h-[1px] bg-white/25"></div>
                <div className="absolute h-52 w-[1px] bg-white/25"></div>
              </div>

              {/* Captured Frames Strip */}
              {capturedFrames.length > 0 && (
                <div
                  className="absolute top-20 left-0 right-0 px-4 z-40 flex gap-2.5 overflow-x-auto no-scrollbar py-2 bg-slate-900/60 border-y border-white/20 pointer-events-auto"
                  onClick={(e) => e.stopPropagation()}
                >
                  {capturedFrames.map((frame, i) => (
                    <div key={i} className="w-14 h-14 rounded-xl border border-white/50 overflow-hidden shrink-0">
                      <img src={`data:image/jpeg;base64,${frame}`} alt={`Captured frame ${i + 1}`} className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>
              )}

              {/* Control Panel */}
              <div
                className="absolute bottom-6 left-0 right-0 px-4 z-40 flex flex-col gap-2 pointer-events-auto"
                onClick={(e) => e.stopPropagation()}
              >
                {isScanning ? (
                  <div className="w-full py-3 bg-blue-900/90 border border-blue-400/60 text-white rounded-xl font-semibold text-xs flex items-center justify-center gap-2.5">
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Assessing Surroundings...</span>
                  </div>
                ) : (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      startSafetyAudit();
                    }}
                    disabled={isAnalyzing}
                    className="w-full py-3 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all shadow-sm"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Start Safety Assessment</span>
                  </button>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    stopCamera();
                  }}
                  className="w-full py-2.5 bg-white/95 hover:bg-white text-slate-800 border border-slate-200 rounded-xl text-xs font-semibold transition-all shadow-sm"
                >
                  Stop Camera
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Safety Monitoring */}
      <div className={`bg-white border-t border-slate-200 flex flex-col z-50 transition-all duration-300 shrink-0 ${isLogsExpanded ? 'h-64' : 'h-28'}`}>
        <div
          className="px-4 py-2 border-b border-slate-200 flex items-center justify-between bg-blue-50/70 cursor-pointer"
          onClick={() => setIsLogsExpanded(!isLogsExpanded)}
        >
          <div className="flex items-center gap-2">
            <Info className="w-3.5 h-3.5 text-blue-700" />
            <span className="text-[11px] font-semibold text-blue-900">Safety Monitoring</span>
          </div>
          <span className={`text-[10px] text-blue-700 transition-transform ${isLogsExpanded ? 'rotate-180' : ''}`}>▼</span>
        </div>
        <div className="flex-1 overflow-y-auto p-3 font-mono text-[11px] space-y-2 no-scrollbar bg-white">
          {logs.length === 0 && (
            <div className="text-slate-400">Waiting for assessment updates...</div>
          )}
          {logs.map(log => (
            <div key={log.id} className="flex gap-3">
              <span className="text-slate-400 shrink-0 tabular-nums">[{log.time}]</span>
              <span className={`leading-relaxed
                ${log.type === 'alert' ? 'text-red-700 font-semibold' :
                  log.type === 'guidance' ? 'text-emerald-700 font-medium' :
                  log.type === 'warn' ? 'text-amber-700 font-medium' : 'text-slate-700'}
              `}>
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
