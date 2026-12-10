import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  User
} from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function LoginPage() {
  const { customer, setCustomerSession, settings, showToast } = useStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialId = searchParams.get('id') || '';
  const redirectTo = searchParams.get('redirect') || '/account';

  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [identifier, setIdentifier] = useState(initialId);
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  const [regForm, setRegForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: ''
  });
  const [showRegPw, setShowRegPw] = useState(false);

  const [forgotContact, setForgotContact] = useState('');
  const [forgotSent, setForgotSent] = useState(false);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (customer) {
      navigate(redirectTo, { replace: true });
    }
  }, [customer, navigate, redirectTo]);

  useEffect(() => {
    if (initialId) setIdentifier(initialId);
  }, [initialId]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to sign in.');
      setCustomerSession(data.token, data.customer);
      showToast(`Welcome back, ${data.customer.name}`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    if (regForm.password.length < 4) {
      setError('Please choose a password of at least 4 characters.');
      return;
    }
    if (regForm.password !== regForm.confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regForm.name,
          email: regForm.email,
          phone: regForm.phone,
          password: regForm.password
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create account.');
      setCustomerSession(data.token, data.customer);
      showToast(
        `Account created (${data.customer.customer_code})`,
        'Add your delivery address anytime in My Account.'
      );
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full px-4 py-2.5 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B] placeholder:text-[#53604E]/60 focus:outline-none focus:border-[#E8412C]';

  const whatsappForgotUrl = `https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(
    `Hi Universal Fragrance, I forgot my account password. Registered Email/Phone: ${
      forgotContact || identifier || '(please add here)'
    }. Please reset my password and send the updated one.`
  )}`;

  return (
    <main className="min-h-[75vh] bg-gradient-to-b from-white via-[#F7F5EF] to-[#F4EBDD] py-12 sm:py-16 px-4">
      <div className="max-w-md mx-auto">
        <div className="text-center mb-7">
          <p className="eyebrow mb-2">SCENT STUDIO MEMBER ACCESS</p>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#1E261B]">
            {mode === 'login'
              ? 'Sign in to your account'
              : mode === 'register'
              ? 'Create your account'
              : 'Forgot your password?'}
          </h1>
          <p className="text-sm text-[#53604E] mt-2">
            {mode === 'login'
              ? 'View your last order, reorder favorites in one click, and auto-fill checkout.'
              : mode === 'register'
              ? 'Create your account with your name, email, phone, and password.'
              : 'Contact our studio team to reset your password and regain access right away.'}
          </p>
        </div>

        <div className="rounded-3xl bg-[#FCFBF7] border border-[#D5DEC9] p-6 sm:p-8 shadow-lg space-y-6">
          {/* Mode Pill Switcher */}
          {mode !== 'forgot' && (
            <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[#F7F5EF] border border-[#D5DEC9] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#1E261B] text-white shadow-xs'
                    : 'text-[#53604E] hover:text-[#1E261B]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  mode === 'register'
                    ? 'bg-[#1E261B] text-white shadow-xs'
                    : 'text-[#53604E] hover:text-[#1E261B]'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#53604E] mb-1.5">
                  Email, Phone Number, or Customer ID
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#E8412C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="email@example.com · 9876543210 · UF-U1001"
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#53604E]">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setForgotContact(identifier);
                      setForgotSent(false);
                      setError('');
                    }}
                    className="text-xs font-bold text-[#E8412C] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#E8412C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className={`${inputClass} pl-10 pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#53604E] hover:text-[#1E261B] cursor-pointer"
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <p className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-full bg-[#1E261B] hover:bg-[#E8412C] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Signing in...' : 'Sign in & view profile'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Full Name *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#E8412C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      value={regForm.name}
                      onChange={(e) => setRegForm({ ...regForm, name: e.target.value })}
                      placeholder="e.g. Priya Sharma"
                      className={`${inputClass} pl-10`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Email *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#E8412C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      type="email"
                      value={regForm.email}
                      onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                      placeholder="you@example.com"
                      className={`${inputClass} pl-10`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Phone Number *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#E8412C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      type="tel"
                      value={regForm.phone}
                      onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                      placeholder="10-digit mobile number"
                      className={`${inputClass} pl-10`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Create Password *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#E8412C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      minLength={4}
                      type={showRegPw ? 'text' : 'password'}
                      value={regForm.password}
                      onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                      placeholder="Choose your password"
                      className={`${inputClass} pl-10 pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPw((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#53604E] hover:text-[#1E261B] cursor-pointer"
                      aria-label={showRegPw ? 'Hide password' : 'Show password'}
                    >
                      {showRegPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Confirm Password *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#E8412C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      minLength={4}
                      type={showRegPw ? 'text' : 'password'}
                      value={regForm.confirmPassword}
                      onChange={(e) => setRegForm({ ...regForm, confirmPassword: e.target.value })}
                      placeholder="Re-enter password"
                      className={`${inputClass} pl-10`}
                    />
                  </div>
                </div>
              </div>

              {error && (
                <p className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Creating account...' : 'Create account'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#F7F5EF] border border-[#D5DEC9] p-4 space-y-2 text-xs text-[#53604E]">
                <p className="font-bold text-[#1E261B] flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-[#E8412C]" />
                  Reset your password with our support team
                </p>
                <p>
                  Enter your registered Email or Phone number and contact us — our studio team will update your password and send it back to you quickly.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#53604E] mb-1.5">
                  Your Registered Email or Phone Number
                </label>
                <input
                  value={forgotContact}
                  onChange={(e) => setForgotContact(e.target.value)}
                  placeholder="email@example.com or 9876543210"
                  className={inputClass}
                />
              </div>

              <a
                href={whatsappForgotUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setForgotSent(true)}
                className="w-full py-3.5 rounded-full bg-[#1E261B] hover:bg-[#E8412C] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Contact on WhatsApp ({settings.whatsapp_display || '+91 94292 35407'})
              </a>

              {settings.contact_email && (
                <a
                  href={`mailto:${settings.contact_email}?subject=${encodeURIComponent(
                    'Universal Fragrance Password Reset Request'
                  )}&body=${encodeURIComponent(
                    `Please reset the password for my account: ${forgotContact}`
                  )}`}
                  className="w-full py-2.5 rounded-full border border-[#D5DEC9] bg-white hover:border-[#E8412C] text-[#1E261B] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 text-[#E8412C]" />
                  Email Studio: {settings.contact_email}
                </a>
              )}

              {forgotSent && (
                <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-center">
                  Request opened! Once our team updates your password, sign in here with the new password.
                </p>
              )}

              <button
                type="button"
                onClick={() => setMode('login')}
                className="w-full text-center text-xs font-bold text-[#E8412C] hover:underline cursor-pointer pt-1"
              >
                ← Back to Sign In
              </button>
            </div>
          )}

          <div className="pt-3 border-t border-[#D5DEC9] text-center">
            <Link to="/track" className="text-xs font-semibold text-[#53604E] hover:text-[#E8412C]">
              Looking up a parcel by Order ID? Track Order →
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
