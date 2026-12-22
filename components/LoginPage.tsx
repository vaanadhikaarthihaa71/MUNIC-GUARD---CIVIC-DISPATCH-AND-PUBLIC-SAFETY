import React, { useState } from 'react';
import { Shield, User, Phone, ArrowRight, Loader2, AlertCircle } from 'lucide-react';

export interface UserSession {
  name: string;
  mobile: string;
  role: 'citizen' | 'admin';
  displayRole?: string;
  institution?: string;
  loginTime: number;
}

interface LoginPageProps {
  onLogin: (session: UserSession, token: string) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin }) => {
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedMobile = mobile.trim();

    if (!trimmedName || !trimmedMobile) {
      setError('Please enter both your full name and mobile number.');
      return;
    }

    setError('');
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: trimmedName,
          mobile: trimmedMobile
        })
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data?.token || !data?.user) {
        setError(data?.error || 'Unable to sign in. Please check your details and try again.');
        return;
      }

      onLogin(
        {
          name: data.user.name,
          mobile: data.user.mobile,
          role: data.user.role,
          displayRole: data.user.displayRole,
          institution: 'Municipal Civic Portal',
          loginTime: data.user.loginTime || Date.now()
        },
        data.token
      );
    } catch {
      setError('Connection error. Please check your network and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="h-screen w-full bg-slate-950 text-white flex items-center justify-center p-4 sm:p-6 relative overflow-y-auto">
      {/* Subtle ambient background accents matching Munic Guard palette */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-32 -left-32 w-80 h-80 bg-indigo-600/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-32 -right-32 w-80 h-80 bg-violet-600/20 rounded-full blur-3xl" />
      </div>

      <div className="w-full max-w-md relative z-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 shadow-2xl shadow-indigo-500/30 mb-4 ring-4 ring-indigo-500/20">
            <Shield className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-black italic uppercase tracking-tighter text-white leading-none">
            Munic Guard
          </h1>
          <p className="text-[10px] font-mono tracking-[0.22em] text-indigo-300 uppercase mt-2">
            Civic Dispatch &amp; Public Safety
          </p>
        </div>

        {/* Unified Login Card */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-[0_25px_80px_rgba(0,0,0,0.65)] backdrop-blur-xl space-y-5"
        >
          {/* Full Name Field */}
          <div className="space-y-1.5">
            <label
              htmlFor="login-full-name"
              className="text-[10px] font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5"
            >
              <User className="w-3.5 h-3.5 text-indigo-400" />
              <span>Full Name</span>
            </label>
            <input
              id="login-full-name"
              name="fullName"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Enter your full name"
              disabled={isSubmitting}
              className="w-full bg-slate-950 border border-slate-700 focus:border-indigo-500 rounded-2xl px-4 py-3 text-sm font-medium text-white placeholder:text-slate-500 transition-colors disabled:opacity-60"
            />
          </div>

          {/* Mobile Number Field */}
          <div className="space-y-1.5">
            <label
              htmlFor="login-mobile-number"
              className="text-[10px] font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5"
            >
              <Phone className="w-3.5 h-3.5 text-indigo-400" />
              <span>Mobile Number</span>
            </label>
            <input
              id="login-mobile-number"
              name="mobileNumber"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={mobile}
              onChange={(e) => {
                setMobile(e.target.value);
                if (error) setError('');
              }}
              placeholder="Enter your mobile number"
              disabled={isSubmitting}
              className="w-full bg-slate-950 border border-slate-700 focus:border-indigo-500 rounded-2xl px-4 py-3 text-sm font-mono font-medium text-white placeholder:text-slate-500 transition-colors disabled:opacity-60"
            />
          </div>

          {/* Error Feedback */}
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 rounded-2xl bg-rose-950/70 border border-rose-500/40 text-rose-200 text-xs font-medium leading-snug"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Single Continue Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 px-4 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-70 disabled:cursor-not-allowed text-white font-black text-xs uppercase tracking-wider rounded-2xl shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Verifying...</span>
              </>
            ) : (
              <>
                <span>Continue to Munic Guard</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
