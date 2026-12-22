import React, { useState } from 'react';
import { 
  Phone, 
  PhoneCall, 
  Copy, 
  Check, 
  AlertCircle, 
  ShieldCheck, 
  Radio, 
  CheckCircle, 
  ChevronRight,
  Sparkles,
  Zap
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

interface AndroidDialerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSimulator?: () => void;
}

export const AndroidDialerModal: React.FC<AndroidDialerModalProps> = ({
  isOpen,
  onClose,
  onOpenSimulator
}) => {
  const [selectedExt, setSelectedExt] = useState<MunicGuardExtension>(
    MUNIC_GUARD_PRIVATE_EXTENSIONS[0] // 100 - Central Civic Desk
  );
  const [customNumber, setCustomNumber] = useState('');
  const [toastMessage, setToMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!isOpen) return null;

  const triggerToast = (msg: string) => {
    setToMessage(msg);
    setTimeout(() => setToMessage(null), 3500);
  };

  const handleDial = (numberToDial: string, id?: string) => {
    const res = launchAndroidDialer(numberToDial);
    if (id) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2500);
    }
    triggerToast(res.message);
  };

  const handleCopy = (text: string, id: string) => {
    const cleaned = sanitizePhoneNumber(text);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(cleaned)?.catch(() => {});
      setCopiedId(id);
      triggerToast(`Munic Guard private number ${cleaned} copied to clipboard!`);
      setTimeout(() => setCopiedId(null), 2500);
    }
  };

  return (
    <div className="fixed inset-0 z-[150] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-slate-900 border-2 border-indigo-500/40 rounded-3xl shadow-2xl overflow-hidden flex flex-col my-auto max-h-[94vh]">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-700 via-indigo-600 to-slate-900 px-5 py-4 flex items-center justify-between text-white border-b border-indigo-500/30 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center border border-white/30 shadow-inner">
              <PhoneCall className="w-5 h-5 text-white animate-bounce" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-black italic uppercase tracking-tight">Munic Guard Helpline Dialer</h3>
                <span className="bg-emerald-400 text-slate-950 text-[7.5px] font-mono font-black px-2 py-0.5 rounded-full uppercase">
                  Direct Line
                </span>
              </div>
              <p className="text-[10px] text-indigo-100 font-medium">
                In-App Voice Support &bull; Department Extensions
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-black/30 hover:bg-black/50 text-white flex items-center justify-center font-bold text-sm transition-all"
          >
            ✕
          </button>
        </div>

        {/* Floating Toast Notification */}
        {toastMessage && (
          <div className="bg-emerald-500 text-slate-950 px-4 py-2 text-xs font-black flex items-center justify-between shadow-lg animate-in slide-in-from-top-2 shrink-0">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-slate-950 shrink-0" />
              <span>{toastMessage}</span>
            </div>
            <button onClick={() => setToMessage(null)} className="text-slate-950 font-bold ml-2">✕</button>
          </div>
        )}

        {/* Exclusive Branding Banner */}
        <div className="bg-indigo-950/60 border-b border-indigo-800/40 px-4 py-3 shrink-0">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-[10px] text-indigo-200 leading-relaxed">
              <strong className="text-white block font-bold mb-0.5">Munic Guard Civic Helpline:</strong>
              Use this dialer to reach department extensions within Munic Guard and register complaints by voice.
            </div>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="p-4 overflow-y-auto space-y-4 flex-1">
          
          {/* PRIMARY MUNIC GUARD PRIVATE TRUNK */}
          <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 border-2 border-indigo-500/50 rounded-2xl p-4 text-white shadow-lg space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-mono uppercase tracking-widest text-indigo-400 font-bold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Central Private Dispatch Trunk</span>
              </span>
              <span className="bg-emerald-500 text-slate-950 font-mono font-black text-[8px] px-2 py-0.5 rounded-full uppercase">
                Active 24x7
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h4 className="text-base font-black italic uppercase tracking-tight text-white leading-tight">
                  Munic Guard Central Civic Desk
                </h4>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Direct connection for all civic repairs, potholes, sanitation, and safety escalations.
                </p>
              </div>
              <div className="flex flex-col items-end">
                <span className="text-xl font-mono font-black text-amber-300 tracking-wider">
                  {MUNIC_GUARD_DISPLAY_TRUNK}
                </span>
                <span className="text-[9px] font-mono text-emerald-400 font-bold">
                  Quick Code: {MUNIC_GUARD_USSD_CODE}
                </span>
              </div>
            </div>

            {/* Quick Action Dialing Buttons */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleDial(MUNIC_GUARD_PRIVATE_TRUNK, 'trunk')}
                className="bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black py-2.5 px-3 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md shadow-emerald-950/50 transition-all"
              >
                <Phone className="w-4 h-4 fill-slate-950" />
                <span>Dial Private Line</span>
              </button>

              <button
                type="button"
                onClick={() => handleCopy(MUNIC_GUARD_PRIVATE_TRUNK, 'trunk')}
                className="bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 font-bold py-2.5 px-3 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 border border-slate-700 transition-all"
              >
                {copiedId === 'trunk' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{copiedId === 'trunk' ? 'Copied Number!' : 'Copy Line'}</span>
              </button>
            </div>
          </div>

          {/* MUNIC GUARD PRIVATE EXTENSIONS DIRECTORY */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold block">
                Munic Guard Internal Department Extensions
              </span>
              <span className="text-[8px] font-mono text-indigo-400">
                Direct In-App Routing
              </span>
            </div>

            <div className="grid gap-2">
              {MUNIC_GUARD_PRIVATE_EXTENSIONS.map((ext) => {
                const isSelected = selectedExt.extension === ext.extension;
                return (
                  <div
                    key={ext.extension}
                    className={`p-3 rounded-xl border transition-all text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                      isSelected
                        ? 'bg-slate-800 border-indigo-500/60 shadow-md'
                        : 'bg-slate-900/80 hover:bg-slate-800/60 border-slate-800'
                    }`}
                  >
                    <div className="space-y-0.5 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-base">{ext.icon}</span>
                        <span className="text-xs font-black text-white">{ext.departmentName}</span>
                        <span className="text-[8px] font-mono bg-indigo-950 text-indigo-300 px-1.5 py-0.5 rounded border border-indigo-800 font-bold">
                          Ext {ext.extension}
                        </span>
                      </div>
                      <p className="text-[9.5px] text-slate-400 leading-tight">
                        {ext.description}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <span className="text-xs font-mono font-black text-amber-300 bg-slate-950 px-2 py-1 rounded border border-slate-800">
                        {ext.code}
                      </span>
                      
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedExt(ext);
                          handleDial(ext.directTollFree, ext.extension);
                        }}
                        className="bg-indigo-600 hover:bg-indigo-500 text-white font-black text-[10px] px-3 py-1.5 rounded-lg flex items-center gap-1 active:scale-95 transition-all shadow"
                        title={`Dial Munic Guard Ext ${ext.extension}`}
                      >
                        <PhoneCall className="w-3 h-3" />
                        <span>Dial</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopy(ext.code, ext.extension)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 active:scale-95 transition-all"
                        title="Copy Extension Code"
                      >
                        {copiedId === ext.extension ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* CUSTOM OFFICER DIRECT LINE */}
          <div className="bg-slate-800/60 border border-slate-700 rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-slate-300 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-amber-400" />
                <span>Custom Officer Private Dial Line</span>
              </span>
              <span className="text-[8px] font-mono text-slate-400">Custom Extension</span>
            </div>

            <p className="text-[9.5px] text-slate-400 leading-relaxed">
              Have a designated Municipal Guard field officer or Gram Panchayat dispatch number? Enter it below to launch direct communication:
            </p>

            <div className="flex gap-2">
              <input
                type="tel"
                value={customNumber}
                onChange={(e) => setCustomNumber(e.target.value)}
                placeholder="Enter 10-digit officer direct number"
                className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                disabled={!customNumber.trim()}
                onClick={() => handleDial(customNumber, 'custom')}
                className="bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-black text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 active:scale-95 transition-all"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>Dial</span>
              </button>
            </div>
          </div>

          {/* SWITCH TO IN-BROWSER PRIVATE SOFTPHONE / BUTTON PHONE */}
          {onOpenSimulator && (
            <div className="bg-gradient-to-r from-indigo-950/80 via-slate-900 to-indigo-950/80 border border-indigo-500/40 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-white">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-amber-300 font-bold text-xs uppercase tracking-wider">
                  <Radio className="w-4 h-4 text-amber-400 animate-pulse" />
                  <span>Munic Guard Voice Helpline</span>
                </div>
                <p className="text-[10px] text-slate-300">
                  Follow voice prompts, use the keypad, or speak your complaint to create a tracking reference.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSimulator();
                }}
                className="bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-black text-[10px] px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 uppercase tracking-wider active:scale-95 transition-all shrink-0 shadow-md"
              >
                <span>Launch Softphone</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="bg-slate-950 px-4 py-3 border-t border-slate-800 flex items-center justify-between text-[9px] text-slate-500 font-mono shrink-0">
          <span>Munic Guard Civic Helpline &bull; Direct Citizen Line</span>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white font-bold uppercase tracking-wider text-[10px]"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};

export default AndroidDialerModal;
