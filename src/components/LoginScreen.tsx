import React, { useState } from 'react';
import { ShieldCheck, UserRound } from 'lucide-react';

interface LoginScreenProps {
  onLoginGuest: () => Promise<void>;
  onLoginGoogle: () => Promise<void>;
  onLoginFacebook: () => Promise<void>;
  authError: string;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLoginGuest,
  onLoginGoogle,
  onLoginFacebook,
  authError,
}) => {
  const [busyProvider, setBusyProvider] = useState<'guest' | 'google' | 'facebook' | null>(null);

  const runLogin = async (provider: 'guest' | 'google' | 'facebook', fn: () => Promise<void>) => {
    if (busyProvider) return;
    setBusyProvider(provider);
    try {
      await fn();
    } finally {
      setBusyProvider(null);
    }
  };

  return (
    <div
      data-testid="login-screen"
      className="fixed inset-0 z-50 flex items-center justify-between bg-[#090d16] text-slate-100 p-6 md:p-12"
    >
      <img
        src="/src/assets/images/bg_loading_arena_1796138126903.jpg"
        alt="Bermuda Battleground"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-80"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#070b12]/95 via-[#070b12]/70 to-[#070b12]/85" />

      {/* Left Identity */}
      <div className="relative z-10 max-w-lg hidden sm:block">
        <div className="inline-flex items-center gap-2 border border-amber-400/50 bg-amber-500/10 px-3 py-1 text-[11px] font-semibold tracking-widest text-amber-300 mb-4">
          SEASON 1 · SAKURA & BERMUDA UPDATE
        </div>
        <h1 className="font-display text-4xl md:text-6xl font-bold tracking-tight text-white">
          LAST SURVIVOR
        </h1>
        <p className="text-sm md:text-base text-slate-300 mt-3 leading-relaxed">
          Terjun dari Transport Aircraft di atas Pulau Bermuda, kuasai 10 zona taktis, dan bertarung di mode Classic & Ranked (Solo, Duo, Squad).
        </p>
      </div>

      {/* Right Authentication Card */}
      <div className="relative z-10 w-full max-w-md ml-auto bg-[#0c121e]/95 border border-slate-700 p-6 md:p-8 shadow-2xl space-y-4">
        <div>
          <p className="text-xs font-semibold tracking-widest text-amber-400">OPERATOR SIGN-IN</p>
          <h2 className="font-display text-2xl font-bold text-white mt-0.5">
            Pilih Metode Login
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Terhubung dengan Firebase Authentication. Akun Guest dapat di-upgrade ke Google atau Facebook kapan saja.
          </p>
        </div>

        {authError && (
          <div
            data-testid="login-error"
            className="bg-red-950/90 border border-red-500/70 px-3.5 py-2.5 text-xs text-red-200"
          >
            {authError}
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            data-testid="login-google-btn"
            disabled={busyProvider !== null}
            onClick={() => runLogin('google', onLoginGoogle)}
            className="w-full py-3 px-4 bg-white hover:bg-slate-100 text-slate-900 font-semibold text-xs flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
          >
            <span className="w-4 h-4 rounded-full bg-sky-600 text-white text-[10px] font-bold flex items-center justify-center">
              G
            </span>
            {busyProvider === 'google' ? 'Connecting Google...' : 'Continue with Google'}
          </button>

          <button
            type="button"
            data-testid="login-facebook-btn"
            disabled={busyProvider !== null}
            onClick={() => runLogin('facebook', onLoginFacebook)}
            className="w-full py-3 px-4 bg-[#1877F2] hover:bg-[#166fe5] text-white font-semibold text-xs flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
          >
            <span className="w-4 h-4 rounded-full bg-white text-[#1877F2] text-[10px] font-bold flex items-center justify-center">
              f
            </span>
            {busyProvider === 'facebook' ? 'Connecting Facebook...' : 'Continue with Facebook'}
          </button>

          <div className="flex items-center gap-3 py-1">
            <div className="flex-1 h-px bg-slate-800" />
            <span className="text-[10px] uppercase tracking-wider text-slate-500">atau main cepat</span>
            <div className="flex-1 h-px bg-slate-800" />
          </div>

          <button
            type="button"
            data-testid="login-guest-btn"
            disabled={busyProvider !== null}
            onClick={() => runLogin('guest', onLoginGuest)}
            className="w-full py-3 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            <UserRound className="w-4 h-4" />
            {busyProvider === 'guest' ? 'Entering Lobby...' : 'Login as Guest'}
          </button>
        </div>

        <div className="pt-2 border-t border-slate-800 flex items-center gap-2 text-[11px] text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Data progres, Season Pass, dan hasil pertandingan divalidasi server.</span>
        </div>
      </div>
    </div>
  );
};
