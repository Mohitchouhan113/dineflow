import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Eye,
  EyeOff,
  Utensils,
  Sparkles,
  QrCode,
  Bot,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { showToast } from '../../components/ui/Toast';
import api from '../../api/axios';
import { saveAuth, scopeForRole } from '../../utils/authStorage';

/* ---------------------------------------------
   Decorative dot-grid accent (soft indigo)
--------------------------------------------- */
function DotGrid({ className = '', size = 18 }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute ${className}`}
      style={{
        backgroundImage: 'radial-gradient(rgba(91,76,230,0.22) 1.4px, transparent 1.4px)',
        backgroundSize: `${size}px ${size}px`,
        WebkitMaskImage: 'radial-gradient(closest-side, #000 10%, transparent 100%)',
        maskImage: 'radial-gradient(closest-side, #000 10%, transparent 100%)',
      }}
    />
  );
}

/* ---------------------------------------------
   Brand-side illustration: QR scan → AI kitchen
--------------------------------------------- */
function QrScanIllustration() {
  return (
    <svg viewBox="0 0 320 210" fill="none" className="h-auto w-full" aria-hidden="true">
      <defs>
        <linearGradient id="scanBeam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5B4CE6" stopOpacity="0" />
          <stop offset="50%" stopColor="#5B4CE6" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#5B4CE6" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="panelFill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#F7F6FF" />
        </linearGradient>
      </defs>

      {/* phone */}
      <rect x="26" y="26" width="112" height="164" rx="18" fill="#FFFFFF" stroke="#5B4CE6" strokeOpacity="0.35" strokeWidth="1.6" />
      <rect x="66" y="34" width="32" height="5" rx="2.5" fill="#E8ECF4" />

      {/* QR artwork */}
      <g fill="#5B4CE6" fillOpacity="0.85">
        <rect x="46" y="56" width="20" height="20" rx="3" />
        <rect x="48.5" y="58.5" width="7" height="7" rx="1.5" fill="#FFFFFF" />
        <rect x="70" y="56" width="8" height="8" rx="2" />
        <rect x="82" y="56" width="18" height="18" rx="3" />
        <rect x="85" y="59" width="6" height="6" rx="1.5" fill="#FFFFFF" />
        <rect x="46" y="82" width="8" height="8" rx="2" />
        <rect x="58" y="82" width="14" height="6" rx="2" />
        <rect x="76" y="80" width="6" height="12" rx="2" />
        <rect x="88" y="82" width="12" height="6" rx="2" />
        <rect x="46" y="96" width="12" height="6" rx="2" />
        <rect x="62" y="94" width="8" height="8" rx="2" />
        <rect x="76" y="96" width="24" height="6" rx="2" />
        <rect x="46" y="108" width="6" height="18" rx="2" />
        <rect x="56" y="108" width="14" height="6" rx="2" />
        <rect x="74" y="108" width="10" height="10" rx="2" />
        <rect x="88" y="110" width="12" height="6" rx="2" />
        <rect x="56" y="120" width="8" height="8" rx="2" />
        <rect x="68" y="120" width="16" height="6" rx="2" />
        <rect x="88" y="122" width="12" height="8" rx="2" />
      </g>

      {/* mini order summary inside the phone */}
      <path d="M42 140h80" stroke="#E8ECF4" strokeWidth="1.2" />
      <rect x="46" y="149" width="34" height="5" rx="2.5" fill="#EDEBFB" />
      <rect x="46" y="159" width="22" height="5" rx="2.5" fill="#E8ECF4" />
      <rect x="92" y="147" width="28" height="16" rx="8" fill="#5B4CE6" fillOpacity="0.14" />
      <path d="M99 155.5l2.6 2.6 4.4-4.6" stroke="#5B4CE6" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />

      {/* scan corners + beam */}
      <g stroke="#5B4CE6" strokeWidth="2.4" strokeLinecap="round">
        <path d="M40 48V42a4 4 0 0 1 4-4h6" />
        <path d="M106 38h6a4 4 0 0 1 4 4v6" />
        <path d="M116 100v6a4 4 0 0 1-4 4h-6" />
        <path d="M50 110h-6a4 4 0 0 1-4-4v-6" />
      </g>
      <rect x="38" y="66" width="84" height="34" fill="url(#scanBeam)" />
      <path d="M38 88h84" stroke="#5B4CE6" strokeWidth="1.6" strokeLinecap="round" />

      {/* connector */}
      <path
        d="M148 108c22 0 22 -26 44 -26"
        stroke="#C9C3F7"
        strokeWidth="1.8"
        strokeDasharray="5 5"
        strokeLinecap="round"
      />
      <circle cx="148" cy="108" r="3.4" fill="#5B4CE6" />

      {/* AI kitchen panel */}
      <rect x="192" y="46" width="102" height="124" rx="16" fill="url(#panelFill)" stroke="#E8ECF4" strokeWidth="1.4" />
      <circle cx="212" cy="68" r="10" fill="#5B4CE6" fillOpacity="0.1" />
      <path
        d="M207.5 68h9M212 63.5v9"
        stroke="#5B4CE6"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <rect x="228" y="62" width="46" height="6" rx="3" fill="#D9D5F8" />
      <rect x="228" y="72" width="30" height="5" rx="2.5" fill="#E8ECF4" />

      <g>
        <rect x="204" y="90" width="78" height="14" rx="7" fill="#FFFFFF" stroke="#E8ECF4" />
        <rect x="210" y="95" width="44" height="4" rx="2" fill="#C9C3F7" />
        <rect x="264" y="94" width="12" height="6" rx="3" fill="#5B4CE6" fillOpacity="0.7" />
      </g>
      <g>
        <rect x="204" y="111" width="78" height="14" rx="7" fill="#FFFFFF" stroke="#E8ECF4" />
        <rect x="210" y="116" width="30" height="4" rx="2" fill="#BBF7D0" />
        <rect x="264" y="115" width="12" height="6" rx="3" fill="#059669" fillOpacity="0.7" />
      </g>
      <g>
        <rect x="204" y="132" width="78" height="14" rx="7" fill="#FFFFFF" stroke="#E8ECF4" />
        <rect x="210" y="137" width="52" height="4" rx="2" fill="#FDE68A" />
      </g>

      {/* sparkles */}
      <path d="M182 34l2.2 5.8L190 42l-5.8 2.2L182 50l-2.2-5.8L174 42l5.8-2.2L182 34z" fill="#5B4CE6" fillOpacity="0.55" />
      <circle cx="164" cy="176" r="3" fill="#5B4CE6" fillOpacity="0.3" />
      <circle cx="296" cy="26" r="2.5" fill="#5B4CE6" fillOpacity="0.35" />
    </svg>
  );
}

function FloatingBadge({ icon: Icon, emoji, title, sub, className = '' }) {
  return (
    <div
      className={`absolute z-10 flex items-center gap-2.5 rounded-xl border border-[#E8ECF4] bg-white/90 px-3 py-2.5 shadow-[0_10px_24px_rgba(17,24,39,0.08)] backdrop-blur-sm ${className}`}
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-[15px] leading-none">
        {emoji || <Icon className="h-4 w-4 text-primary" />}
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block text-[12px] font-bold text-text-primary">{title}</span>
        <span className="mt-0.5 block text-[10.5px] font-medium text-text-secondary">{sub}</span>
      </span>
    </div>
  );
}

/**
 * Show the exact reason a request failed: the API's own message plus the
 * stage/details it reported, or a network diagnosis when there is no response.
 */
const describeAuthError = (err, fallback) => {
  const data = err?.response?.data;
  const status = err?.response?.status;

  if (data && typeof data === 'object') {
    const parts = [data.message || `Request failed with status ${status}`];
    if (data.stage) parts.push(`stage: ${data.stage}`);
    if (Array.isArray(data.details) && data.details.length) parts.push(data.details.join(' · '));
    return parts.join(' — ');
  }

  // Proxy / gateway answered without a JSON body (e.g. backend down → 500).
  if (status) {
    const detail = typeof data === 'string' && data.trim() ? `: ${data.trim().slice(0, 200)}` : '';
    const hint = status >= 500 ? ' The backend may be down or not proxied.' : '';
    return `Request failed with status ${status}${detail}.${hint}`;
  }

  if (err?.request) {
    const target = api.defaults.baseURL || window.location.origin;
    return `No response from the API at ${target} (${err.message}). Check that the backend is running.`;
  }

  return err?.message || fallback;
};

export default function Login() {
  const navigate = useNavigate();
  const [mode, setMode] = useState('signin');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const isSignup = mode === 'signup';

  const switchMode = (next) => {
    if (next === mode) return;
    setMode(next);
    setError('');
    setShowPassword(false);
  };

  // Each role gets its own localStorage slot, so logging in as a Chef here
  // cannot overwrite an open Super Admin or Vendor session in another tab.
  const persistSession = (data) => {
    const role = data?.user?.role;
    if (!scopeForRole(role)) {
      throw new Error(`Unsupported account role: ${role || 'unknown'}`);
    }
    saveAuth(role, data.token, data.user || {});
  };

  const redirectForRole = (role) => {
    if (role === 'chef') navigate('/chef/dashboard');
    else if (role === 'superAdmin') navigate('/admin/dashboard');
    else navigate('/vendor/dashboard');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get('email') || '').trim();
    const password = String(form.get('password') || '');

    setError('');
    if (!email || !password) {
      setError('Please enter your email and password.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await api.post('/api/auth/login', { email, password });
      persistSession(response.data);
      const role = response.data.user?.role || 'vendorAdmin';
      redirectForRole(role);
    } catch (err) {
      console.error('[login] failed', err?.response?.status, err?.response?.data, err);
      const message = describeAuthError(err, 'Failed to login. Please check credentials.');
      setError(message);
      showToast(message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const payload = {
      restaurantName: String(form.get('restaurantName') || '').trim(),
      ownerName: String(form.get('ownerName') || '').trim(),
      email: String(form.get('email') || '').trim(),
      password: String(form.get('password') || ''),
    };

    setError('');
    if (!payload.restaurantName || !payload.ownerName || !payload.email || !payload.password) {
      setError('Please fill in every field to create your account.');
      return;
    }
    if (payload.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await api.post('/api/auth/register', payload);
      persistSession(response.data);
      showToast('Your 14-day free trial is ready. Welcome to DineFlow!', 'success');
      redirectForRole(response.data.user?.role || 'vendorAdmin');
    } catch (err) {
      console.error('[signup] failed', err?.response?.status, err?.response?.data, err);
      const message = describeAuthError(err, 'Could not create your account. Please try again.');
      setError(message);
      showToast(message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const inputClass =
    'h-11 rounded-lg border-[#E5E7EB] bg-[#F9FAFB] px-3.5 text-sm placeholder:text-[#9CA3AF] focus:border-[#5B4CE6] focus:bg-white';

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#F7F8FA] px-4 py-10 sm:px-6">
      {/* corner dot grids */}
      <DotGrid className="-left-8 -top-8 h-64 w-64" />
      <DotGrid className="-bottom-10 -right-6 h-72 w-72" size={20} />
      <DotGrid className="-right-4 -top-6 h-40 w-40 opacity-60" size={16} />
      <DotGrid className="-bottom-6 -left-6 h-40 w-40 opacity-60" size={16} />

      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(48% 42% at 18% 12%, rgba(91,76,230,0.06) 0%, rgba(247,248,250,0) 70%), radial-gradient(46% 40% at 84% 90%, rgba(91,76,230,0.05) 0%, rgba(247,248,250,0) 70%)',
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-[24px] border border-[#E8ECF4] bg-white shadow-xl md:grid-cols-2"
      >
        {/* ============ LEFT — BRAND PANEL ============ */}
        <div className="relative flex flex-col justify-between border-b border-[#E8ECF4] bg-gradient-to-br from-[#F4F3FF] via-[#FFFFFF] to-[#EEF2FF] p-7 md:border-b-0 md:border-r md:p-9">
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.55]"
            style={{
              backgroundImage: 'radial-gradient(rgba(91,76,230,0.16) 1px, transparent 1px)',
              backgroundSize: '22px 22px',
              WebkitMaskImage: 'radial-gradient(120% 80% at 20% 0%, #000 0%, transparent 70%)',
              maskImage: 'radial-gradient(120% 80% at 20% 0%, #000 0%, transparent 70%)',
            }}
          />

          <div className="relative">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary shadow-primary-soft">
                  <Utensils className="h-[19px] w-[19px] text-white" strokeWidth={2.4} />
                </div>
                <span className="text-[20px] font-extrabold tracking-tight text-text-primary">DineFlow</span>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/15 bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-primary">
                <Sparkles className="h-3 w-3" />
                AI-Powered Restaurant OS
              </span>
            </div>

            <h2 className="mt-7 text-[27px] font-extrabold leading-[1.2] tracking-tight text-text-primary">
              Smart QR Dining,
              <br />
              Automated by AI.
            </h2>
            <p className="mt-3 max-w-[330px] text-[13.5px] leading-relaxed text-text-secondary">
              Instant QR scan ordering, AI kitchen routing, and real-time POS analytics—built to run your
              restaurant on autopilot.
            </p>
          </div>

          <div className="relative mt-8 hidden md:block">
            <div className="relative mx-auto max-w-[348px]">
              <div className="px-4 py-9">
                <div className="mx-auto w-[92%]">
                  <QrScanIllustration />
                </div>
              </div>
              <FloatingBadge
                emoji="📱"
                title="Instant QR Scan & Order"
                sub="Zero app install • < 2 sec load"
                className="-bottom-1 left-0"
              />
              <FloatingBadge
                emoji="🤖"
                title="AI Order & Prep Automation"
                sub="Smart KDS routing & live revenue insights"
                className="-top-1 right-0"
              />
            </div>

            <div className="mt-6 flex items-center gap-2 text-[11px] font-semibold text-text-secondary">
              <span className="inline-flex items-center gap-1 rounded-md bg-white/70 px-2 py-1 ring-1 ring-[#E8ECF4]">
                <QrCode className="h-3 w-3 text-primary" /> Scan QR
              </span>
              <ArrowRight className="h-3 w-3 text-text-muted" />
              <span className="inline-flex items-center gap-1 rounded-md bg-white/70 px-2 py-1 ring-1 ring-[#E8ECF4]">
                <Bot className="h-3 w-3 text-primary" /> AI Kitchen Sync
              </span>
              <ArrowRight className="h-3 w-3 text-text-muted" />
              <span className="inline-flex items-center gap-1 rounded-md bg-white/70 px-2 py-1 ring-1 ring-[#E8ECF4]">
                <Utensils className="h-3 w-3 text-primary" /> Instant Serve
              </span>
            </div>
          </div>

          <div className="relative mt-8 hidden items-center gap-2 text-[11px] font-medium text-text-muted md:flex">
            <ShieldCheck className="h-3.5 w-3.5 text-success" />
            Secure, role-based access for every restaurant team.
          </div>
        </div>

        {/* ============ RIGHT — FORM PANEL ============ */}
        <div className="flex flex-col bg-white p-8 md:p-10">
          <div className="flex rounded-lg bg-[#F3F4F6] p-1" role="tablist" aria-label="Authentication mode">
            {[
              { id: 'signin', label: 'Sign In' },
              { id: 'signup', label: 'Create Account' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mode === tab.id}
                onClick={() => switchMode(tab.id)}
                className={`flex-1 rounded-md py-2 text-[13px] font-semibold transition-all ${
                  mode === tab.id
                    ? 'bg-white text-text-primary shadow-[0_1px_2px_rgba(17,24,39,0.08)]'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="mt-7">
            <h1 className="text-[23px] font-bold leading-tight tracking-tight text-text-primary">
              {isSignup ? 'Start your 14-day free trial' : 'Welcome back'}
            </h1>
            <p className="mt-1.5 text-[13px] leading-relaxed text-text-secondary">
              {isSignup
                ? 'Set up your restaurant in under a minute. No card required.'
                : 'Sign in to manage your restaurant operations.'}
            </p>

          <form
            key={mode}
            onSubmit={isSignup ? handleSignup : handleLogin}
            noValidate
            autoComplete="on"
            className="mt-6 space-y-4"
          >
            <AnimatePresence initial={false}>
              {error && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div
                    role="alert"
                    className="rounded-lg border border-danger/20 bg-danger-soft px-3.5 py-2.5 text-[12.5px] font-medium text-danger"
                  >
                    {error}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {isSignup && (
              <>
                <div>
                  <label htmlFor="restaurantName" className="field-label">
                    Restaurant / Business Name
                  </label>
                  <Input
                    id="restaurantName"
                    name="restaurantName"
                    type="text"
                    autoComplete="organization"
                    placeholder="Spice Route Kitchen"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="ownerName" className="field-label">
                    Owner Full Name
                  </label>
                  <Input
                    id="ownerName"
                    name="ownerName"
                    type="text"
                    autoComplete="name"
                    placeholder="Aarav Sharma"
                    className={inputClass}
                  />
                </div>
              </>
            )}

            <div>
              <label htmlFor="email" className="field-label">
                Work Email
              </label>
              <Input
                id="email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="name@restaurant.com"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="password" className="field-label">
                Password
              </label>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  placeholder={isSignup ? 'Minimum 6 characters' : 'Enter your password'}
                  className={`${inputClass} pr-11`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-text-muted transition-colors hover:bg-white hover:text-text-primary"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {isSignup && (
                <p className="mt-1.5 text-[11.5px] font-medium text-text-muted">
                  At least 6 characters, any combination.
                </p>
              )}
            </div>

            {!isSignup && (
              <div className="flex items-center justify-between pt-0.5">
                <label className="flex cursor-pointer select-none items-center gap-2 text-[12.5px] font-medium text-text-secondary">
                  <input
                    type="checkbox"
                    name="remember"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="h-4 w-4 rounded border-[#D1D5DB] text-primary focus:ring-2 focus:ring-primary/20"
                  />
                  Remember me
                </label>
                <a
                  href="#"
                  className="text-[12.5px] font-semibold text-[#5B4CE6] transition-colors hover:text-primary-hover"
                >
                  Forgot password?
                </a>
              </div>
            )}

            <Button type="submit" size="lg" className="mt-1 w-full" isLoading={isLoading}>
              {isSignup ? (
                <>
                  Create Free Account <ArrowRight className="h-4 w-4" />
                </>
              ) : (
                <>
                  Sign In to Console <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>
          </div>

          <p className="mt-6 text-center text-[12.5px] text-text-secondary">
            {isSignup ? (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="font-semibold text-[#5B4CE6] transition-colors hover:text-primary-hover"
                >
                  Sign in
                </button>
              </>
            ) : (
              <>
                Don&apos;t have a restaurant account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-semibold text-[#5B4CE6] transition-colors hover:text-primary-hover"
                >
                  Sign up free
                </button>
              </>
            )}
          </p>
        </div>
      </motion.div>

      <p className="relative z-10 mt-6 text-center text-[11.5px] font-medium text-text-muted">
        © 2026 DineFlow • Part of the QRKraft Ecosystem
      </p>
    </div>
  );
}
