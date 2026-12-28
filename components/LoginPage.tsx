import React, { useState } from 'react';
import { User, Phone, Loader2, AlertCircle, ArrowRight } from 'lucide-react';
import { BrandLockup, BRAND_NAME, BRAND_TAGLINE } from './BrandLockup';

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
    <div className="min-h-screen h-screen w-full bg-slate-50/70 text-slate-900 flex flex-col overflow-y-auto select-text">
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-10 sm:py-14">
        <div className="w-full max-w-[440px]">
          {/* Brand Header */}
          <div className="mb-7">
            <BrandLockup variant="stacked" size="md" />
          </div>

          {/* Welcome & Sign-In Panel */}
          <div className="mg-card overflow-hidden">
            <form onSubmit={handleSubmit} noValidate className="p-7 sm:p-8 space-y-6">
              {/* Welcome Heading */}
              <div className="space-y-1.5">
                <h2 className="text-2xl font-bold tracking-tight leading-tight text-slate-900">
                  Welcome <span className="text-blue-700">Back</span>
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Enter your credentials to access your dashboard.
                </p>
              </div>

              <div className="h-px bg-slate-100" aria-hidden="true" />

              <div className="space-y-4">
                {/* Full Name Field (Existing login identifier) */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="login-full-name"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-blue-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                      className="w-full bg-white border border-slate-200 hover:border-slate-300 focus:border-blue-700 focus:ring-2 focus:ring-blue-100 rounded-xl pl-10 pr-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 transition-all disabled:bg-slate-50 disabled:opacity-70"
                    />
                  </div>
                </div>

                {/* Mobile Number Field (Existing credential field) */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="login-mobile-number"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Mobile Number
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-blue-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                      className="w-full bg-white border border-slate-200 hover:border-slate-300 focus:border-blue-700 focus:ring-2 focus:ring-blue-100 rounded-xl pl-10 pr-4 py-3 text-sm font-mono text-slate-900 placeholder:text-slate-400 transition-all disabled:bg-slate-50 disabled:opacity-70"
                    />
                  </div>
                </div>
              </div>

              {/* Error Feedback */}
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200/80 text-red-800 text-xs leading-snug"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Primary Full-Width Solid Blue Sign In Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 px-4 bg-blue-700 hover:bg-blue-800 active:bg-blue-900 disabled:opacity-70 disabled:cursor-not-allowed text-white font-semibold text-sm rounded-xl shadow-[0_1px_2px_rgba(29,78,216,0.18)] hover:shadow-[0_4px_12px_-2px_rgba(29,78,216,0.28)] flex items-center justify-center gap-2 transition-all"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Signing In...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Subtle bottom brand strip */}
            <div className="bg-slate-50/80 border-t border-slate-100 px-7 sm:px-8 py-3.5 flex items-center justify-between gap-2 text-[10px] font-semibold text-slate-600">
              <span className="shrink-0 text-slate-800">{BRAND_NAME}</span>
              <span className="text-blue-700 tracking-wide text-right">{BRAND_TAGLINE}</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
