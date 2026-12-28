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
    <div className="fixed inset-0 z-[150] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-lg mg-modal overflow-hidden flex flex-col my-auto max-h-[94vh]">
        
        {/* Header */}
        <div className="bg-white px-5 py-4 flex items-center justify-between text-slate-900 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-700 flex items-center justify-center text-white shrink-0 shadow-sm">
              <PhoneCall className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold uppercase tracking-tight text-slate-900">Munic Guard Helpline Dialer</h3>
                <span className="bg-blue-50 text-blue-800 border border-blue-200/80 text-[8.5px] font-mono font-semibold px-2 py-0.5 rounded-lg uppercase">
                  Direct Line
                </span>
              </div>
              <p className="text-[10.5px] text-slate-500 font-medium">
                In-App Voice Support &bull; Department Extensions
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center font-bold text-sm transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Floating Toast Notification */}
        {toastMessage && (
          <div className="bg-emerald-50 border-b border-emerald-200 text-emerald-900 px-4 py-2 text-xs font-semibold flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{toastMessage}</span>
            </div>
            <button onClick={() => setToMessage(null)} className="text-emerald-700 font-bold ml-2">✕</button>
          </div>
        )}

        {/* Exclusive Branding Banner */}
        <div className="bg-blue-50/70 border-b border-blue-200 px-4 py-3 shrink-0">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
            <div className="text-[10.5px] text-slate-700 leading-relaxed">
              <strong className="text-slate-900 block font-bold mb-0.5">Munic Guard Civic Helpline:</strong>
              Use this dialer to reach department extensions within Munic Guard and register complaints by voice.
            </div>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1 bg-slate-50/50">
          
          {/* PRIMARY MUNIC GUARD PRIVATE TRUNK */}
          <div className="bg-blue-50/60 border border-blue-200/80 rounded-2xl p-5 text-slate-900 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[9.5px] font-mono uppercase tracking-wider text-blue-800 font-bold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-blue-700" />
                <span>Central Private Dispatch Trunk</span>
              </span>
              <span className="bg-emerald-50 text-emerald-800 border border-emerald-200/80 font-mono font-semibold text-[8.5px] px-2 py-0.5 rounded-lg uppercase">
                Active 24x7
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h4 className="text-base font-bold uppercase tracking-tight text-slate-900 leading-tight">
                  Munic Guard Central Civic Desk
                </h4>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Direct connection for all civic repairs, potholes, sanitation, and safety escalations.
                </p>
              </div>
              <div className="flex flex-col items-end">
                <span className="text-xl font-mono font-bold text-blue-800 tracking-wider tabular-nums">
                  {MUNIC_GUARD_DISPLAY_TRUNK}
                </span>
                <span className="text-[9.5px] font-mono text-slate-600 font-semibold">
                  Quick Code: {MUNIC_GUARD_USSD_CODE}
                </span>
              </div>
            </div>

            {/* Quick Action Dialing Buttons */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => handleDial(MUNIC_GUARD_PRIVATE_TRUNK, 'trunk')}
                className="bg-blue-700 hover:bg-blue-800 text-white font-bold py-2.5 px-3 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-sm"
              >
                <Phone className="w-4 h-4 fill-white" />
                <span>Dial Private Line</span>
              </button>

              <button
                type="button"
                onClick={() => handleCopy(MUNIC_GUARD_PRIVATE_TRUNK, 'trunk')}
                className="bg-white hover:bg-blue-50 text-slate-700 font-semibold py-2.5 px-3 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 border border-slate-200 transition-colors"
              >
                {copiedId === 'trunk' ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4 text-blue-700" />}
                <span>{copiedId === 'trunk' ? 'Copied Number!' : 'Copy Line'}</span>
              </button>
            </div>
          </div>

          {/* MUNIC GUARD PRIVATE EXTENSIONS DIRECTORY */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-600 font-bold block">
                Munic Guard Internal Department Extensions
              </span>
              <span className="text-[9px] font-mono text-blue-700 font-semibold">
                Direct In-App Routing
              </span>
            </div>

            <div className="grid gap-2.5">
              {MUNIC_GUARD_PRIVATE_EXTENSIONS.map((ext) => {
                const isSelected = selectedExt.extension === ext.extension;
                return (
                  <div
                    key={ext.extension}
                    className={`p-3.5 rounded-2xl border transition-all text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                      isSelected
                        ? 'bg-blue-50/60 border-blue-300 shadow-[0_1px_2px_rgba(29,78,216,0.08)]'
                        : 'bg-white hover:border-blue-200 border-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.03)]'
                    }`}
                  >
                    <div className="space-y-0.5 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-900">{ext.departmentName}</span>
                        <span className="text-[9px] font-mono bg-blue-50 text-blue-800 px-1.5 py-0.5 rounded-lg border border-blue-200/80 font-semibold">
                          Ext {ext.extension}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-600 leading-tight">
                        {ext.description}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <span className="text-xs font-mono font-bold text-blue-900 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200 tabular-nums">
                        {ext.code}
                      </span>
                      
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedExt(ext);
                          handleDial(ext.directTollFree, ext.extension);
                        }}
                        className="bg-blue-700 hover:bg-blue-800 text-white font-semibold text-[10px] px-3 py-1.5 rounded-xl flex items-center gap-1 transition-all shadow-sm"
                        title={`Dial Munic Guard Ext ${ext.extension}`}
                      >
                        <PhoneCall className="w-3 h-3" />
                        <span>Dial</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopy(ext.code, ext.extension)}
                        className="p-1.5 rounded-xl bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200 transition-colors"
                        title="Copy Extension Code"
                      >
                        {copiedId === ext.extension ? (
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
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
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-slate-800 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-blue-700" />
                <span>Custom Officer Private Dial Line</span>
              </span>
              <span className="text-[9px] font-mono text-slate-500">Custom Extension</span>
            </div>

            <p className="text-[10px] text-slate-600 leading-relaxed">
              Have a designated Municipal Guard field officer or Gram Panchayat dispatch number? Enter it below to launch direct communication:
            </p>

            <div className="flex gap-2">
              <input
                type="tel"
                value={customNumber}
                onChange={(e) => setCustomNumber(e.target.value)}
                placeholder="Enter 10-digit officer direct number"
                className="flex-1 bg-white border border-slate-200 hover:border-slate-300 rounded-xl px-3.5 py-2 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
              />
              <button
                type="button"
                disabled={!customNumber.trim()}
                onClick={() => handleDial(customNumber, 'custom')}
                className="bg-blue-700 hover:bg-blue-800 disabled:opacity-40 text-white font-semibold text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 transition-all shadow-sm"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>Dial</span>
              </button>
            </div>
          </div>

          {/* SWITCH TO IN-BROWSER PRIVATE SOFTPHONE / BUTTON PHONE */}
          {onOpenSimulator && (
            <div className="bg-blue-50/60 border border-blue-100 rounded-2xl p-4 flex items-center justify-between gap-3 text-slate-900">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-blue-800 font-bold text-xs uppercase tracking-wider">
                  <Radio className="w-4 h-4 text-blue-700" />
                  <span>Munic Guard Voice Helpline</span>
                </div>
                <p className="text-[10.5px] text-slate-600">
                  Follow voice prompts, use the keypad, or speak your complaint to create a tracking reference.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSimulator();
                }}
                className="bg-blue-700 hover:bg-blue-800 text-white font-semibold text-[10px] px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 uppercase tracking-wider transition-all shadow-sm shrink-0"
              >
                <span>Launch Softphone</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="bg-slate-50 px-4 py-3 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500 font-mono shrink-0">
          <span>Munic Guard Civic Helpline &bull; Direct Citizen Line</span>
          <button
            onClick={onClose}
            className="text-blue-700 hover:text-blue-900 font-bold uppercase tracking-wider text-[10px]"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};

export default AndroidDialerModal;
