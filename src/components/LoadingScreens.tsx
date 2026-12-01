import React from 'react';

interface BootLoadingProps {
  progress: number;
  statusLabel: string;
}

export const BootLoadingScreen: React.FC<BootLoadingProps> = ({ progress, statusLabel }) => {
  return (
    <div
      data-testid="boot-loading-screen"
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#0b0f17] text-slate-100"
    >
      <img
        src="/src/assets/images/bg_loading_arena_1796138126903.jpg"
        alt="Last Survivor Tactical Island"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-85"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#070b12]/95 via-[#070b12]/55 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#070b12]/95 via-transparent to-[#070b12]/60" />

      {/* Top-Left Brand Emblem */}
      <div className="relative z-10 p-8 md:p-12 max-w-xl">
        <div className="flex items-center gap-4 mb-4">
          <svg viewBox="0 0 48 48" className="w-12 h-12 shrink-0" aria-hidden="true">
            <polygon points="24,3 44,14 44,34 24,45 4,34 4,14" fill="#0f172a" stroke="#f59e0b" strokeWidth="2.5" />
            <path d="M24 11 L32 28 L24 24 L16 28 Z" fill="#f59e0b" />
            <circle cx="24" cy="31" r="2.5" fill="#38bdf8" />
          </svg>
          <div>
            <p className="text-xs font-semibold tracking-[0.22em] text-amber-400">TACTICAL BATTLE ROYALE</p>
            <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight text-white">
              LAST SURVIVOR
            </h1>
          </div>
        </div>
        <p className="text-sm text-slate-300 max-w-md leading-relaxed">
          Drop into a 3D multi-biome island, gear up with original tactical weaponry, coordinate with your 4-player squad, and outlast the shrinking zone.
        </p>
      </div>

      {/* Bottom Progress Bar */}
      <div className="relative z-10 px-8 md:px-12 pb-10 max-w-3xl">
        <div className="flex items-end justify-between mb-2">
          <div>
            <p className="text-sm font-semibold text-white">Initializing Game</p>
            <p className="text-xs text-slate-300 mt-0.5">{statusLabel}</p>
          </div>
          <span className="font-mono-tabular text-xl font-bold text-amber-400">{Math.round(progress)}%</span>
        </div>
        <div className="w-full h-2.5 bg-slate-900/90 border border-slate-700/70 overflow-hidden">
          <div
            className="h-full bg-amber-500 transition-[width] duration-150"
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
      </div>
    </div>
  );
};

interface MatchLoadingProps {
  progress: number;
  stageLabel: 'Connecting to Server' | 'Loading Map' | 'Preparing Players';
  tip: string;
  mode: string;
  teamSize?: string;
}

export const MatchLoadingScreen: React.FC<MatchLoadingProps> = ({
  progress,
  stageLabel,
  tip,
  mode,
  teamSize = 'Squad',
}) => {
  return (
    <div
      data-testid="match-loading-screen"
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#090d14] text-slate-100"
    >
      <img
        src="/src/assets/images/bg_match_map_1796138126903.jpg"
        alt="Bermuda Battleground Map"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-80"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#070b12]/95 via-[#070b12]/35 to-[#070b12]/80" />

      <div className="relative z-10 flex items-center justify-between p-6 md:p-10">
        <div>
          <p className="text-xs font-semibold tracking-widest text-amber-400">
            {mode.toUpperCase()} {mode !== 'Training Ground' ? `· ${teamSize.toUpperCase()}` : ''}
          </p>
          <h2 className="font-display text-2xl md:text-3xl font-bold text-white mt-0.5">
            BERMUDA DEPLOYMENT
          </h2>
        </div>
        <div className="text-right text-xs text-slate-300 space-y-0.5">
          <p className="font-semibold text-white">Map: Bermuda (Season 1)</p>
          <p>Clock Tower · Peak · Hangar · Factory · Mill · Shipyard · Cape Town</p>
        </div>
      </div>

      <div className="relative z-10 px-6 md:px-10 pb-8 space-y-4">
        <div className="bg-[#0b111c]/90 border border-slate-700/80 px-5 py-3.5 max-w-2xl">
          <p className="text-xs font-semibold text-amber-400 mb-1">Tactical Tip</p>
          <p className="text-sm text-slate-200">{tip}</p>
        </div>

        <div className="max-w-3xl">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-sky-300">{stageLabel}</span>
            <span className="font-mono-tabular font-bold text-amber-400">{Math.round(progress)}%</span>
          </div>
          <div className="w-full h-2.5 bg-slate-900 border border-slate-700 overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-[width] duration-150"
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
