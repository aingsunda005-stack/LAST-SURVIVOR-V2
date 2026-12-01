import React, { useState } from 'react';
import { ArrowLeft, RotateCcw, Save } from 'lucide-react';
import { DEFAULT_HUD_LAYOUT } from '../game/catalog';
import { BOT_DIFFICULTY_CONFIG } from '../game/botAi';
import {
  BotDifficulty,
  GraphicsPreset,
  HudButtonLayout,
  HudLayoutConfig,
  PlayerProfile,
  PlayerSettings,
} from '../game/types';

type SettingsTab = 'Graphics' | 'Audio' | 'Controls' | 'HUD Layout' | 'Account';

export const SettingsPanel: React.FC<{
  profile: PlayerProfile;
  onUpdateSettings: (next: PlayerSettings) => void;
  onUpdateHudLayout: (next: HudLayoutConfig) => void;
  onLinkGoogle: () => void;
  onLinkFacebook: () => void;
  onLogout: () => void;
  onClose: () => void;
}> = ({
  profile,
  onUpdateSettings,
  onUpdateHudLayout,
  onLinkGoogle,
  onLinkFacebook,
  onLogout,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsTab>('Graphics');
  const [draftSettings, setDraftSettings] = useState<PlayerSettings>(profile.settings);
  const [draftHud, setDraftHud] = useState<HudLayoutConfig>(profile.hudLayout);
  const [selectedBtnKey, setSelectedBtnKey] = useState<keyof Omit<HudLayoutConfig, 'joystickSize' | 'joystickOpacity'>>('fireRight');
  const [savedNotice, setSavedNotice] = useState('');

  const applyPreset = (preset: GraphicsPreset) => {
    const next = { ...draftSettings, graphicsPreset: preset };
    if (preset === 'Smooth') {
      next.shadowQuality = 'Off';
      next.textureQuality = 'Low';
      next.renderDistance = 130;
      next.antiAliasing = false;
      next.resolutionScale = 0.75;
    } else if (preset === 'Low') {
      next.shadowQuality = 'Low';
      next.textureQuality = 'Low';
      next.renderDistance = 160;
      next.antiAliasing = false;
      next.resolutionScale = 0.85;
    } else if (preset === 'Medium') {
      next.shadowQuality = 'Medium';
      next.textureQuality = 'Medium';
      next.renderDistance = 220;
      next.antiAliasing = true;
      next.resolutionScale = 1.0;
    } else if (preset === 'High') {
      next.shadowQuality = 'High';
      next.textureQuality = 'High';
      next.renderDistance = 280;
      next.antiAliasing = true;
      next.resolutionScale = 1.0;
    } else {
      next.shadowQuality = 'High';
      next.textureQuality = 'High';
      next.renderDistance = 350;
      next.antiAliasing = true;
      next.resolutionScale = 1.0;
    }
    setDraftSettings(next);
    onUpdateSettings(next);
  };

  const updateSetting = <K extends keyof PlayerSettings>(key: K, val: PlayerSettings[K]) => {
    const next = { ...draftSettings, [key]: val };
    setDraftSettings(next);
    onUpdateSettings(next);
  };

  const selectedBtn = draftHud[selectedBtnKey] as HudButtonLayout;

  const updateSelectedBtn = (patch: Partial<HudButtonLayout>) => {
    setDraftHud((prev) => ({
      ...prev,
      [selectedBtnKey]: { ...(prev[selectedBtnKey] as HudButtonLayout), ...patch },
    }));
  };

  const buttonKeys: { key: keyof Omit<HudLayoutConfig, 'joystickSize' | 'joystickOpacity'>; label: string }[] = [
    { key: 'fireRight', label: 'Fire (R)' },
    { key: 'fireLeft', label: 'Fire (L)' },
    { key: 'aim', label: 'Aim' },
    { key: 'jump', label: 'Jump' },
    { key: 'crouch', label: 'Crouch' },
    { key: 'prone', label: 'Prone' },
    { key: 'reload', label: 'Reload' },
    { key: 'interact', label: 'Interact' },
    { key: 'sprint', label: 'Sprint' },
  ];

  return (
    <div className="fixed inset-0 z-30 bg-[#090e17]/95 flex flex-col p-5 md:p-7">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-4">
          <button type="button" onClick={onClose} className="flex items-center gap-1.5 text-xs text-slate-200 border border-slate-700 px-3 py-1.5 hover:border-amber-400">
            <ArrowLeft className="w-4 h-4" /> Lobby
          </button>
          <h2 className="font-display text-2xl font-bold text-white">Settings & Calibration</h2>
        </div>
        {savedNotice && <span className="text-xs text-emerald-400 font-semibold">{savedNotice}</span>}
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-2 mb-4">
        {(['Graphics', 'Audio', 'Controls', 'HUD Layout', 'Account'] as SettingsTab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-xs font-semibold whitespace-nowrap ${
              tab === t ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 border border-slate-700 text-slate-300'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto ls-scroll bg-slate-900/80 border border-slate-700 p-5">
        {tab === 'Graphics' && (
          <div className="space-y-5 max-w-2xl text-xs">
            <div>
              <p className="font-semibold text-white mb-2">Graphics Quality Preset</p>
              <div className="flex flex-wrap gap-2">
                {(['Smooth', 'Low', 'Medium', 'High', 'Ultra'] as GraphicsPreset[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className={`px-4 py-2 font-semibold ${
                      draftSettings.graphicsPreset === p ? 'bg-amber-500 text-slate-950' : 'bg-slate-950 border border-slate-700 text-slate-200'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-slate-300 block mb-1">Shadow Quality</span>
                <select
                  value={draftSettings.shadowQuality}
                  onChange={(e) => updateSetting('shadowQuality', e.target.value as PlayerSettings['shadowQuality'])}
                  className="w-full bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                >
                  <option value="Off">Off (Entry-Level Android)</option>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </label>

              <label className="block">
                <span className="text-slate-300 block mb-1">FPS Limit</span>
                <select
                  value={draftSettings.fpsLimit}
                  onChange={(e) => updateSetting('fpsLimit', Number(e.target.value) as 30 | 60 | 90)}
                  className="w-full bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                >
                  <option value={30}>30 FPS (Battery Saver)</option>
                  <option value={60}>60 FPS (Standard)</option>
                  <option value={90}>90 FPS (High Refresh)</option>
                </select>
              </label>

              <label className="block">
                <span className="text-slate-300 block mb-1">Render Distance ({draftSettings.renderDistance}m)</span>
                <input
                  type="range"
                  min={120}
                  max={360}
                  step={20}
                  value={draftSettings.renderDistance}
                  onChange={(e) => updateSetting('renderDistance', Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </label>

              <label className="block">
                <span className="text-slate-300 block mb-1">Resolution Scale ({Math.round(draftSettings.resolutionScale * 100)}%)</span>
                <input
                  type="range"
                  min={0.6}
                  max={1.0}
                  step={0.05}
                  value={draftSettings.resolutionScale}
                  onChange={(e) => updateSetting('resolutionScale', Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </label>
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draftSettings.antiAliasing}
                onChange={(e) => updateSetting('antiAliasing', e.target.checked)}
                className="accent-amber-500"
              />
              <span className="text-slate-200">Enable Anti-Aliasing (MSAA)</span>
            </label>
          </div>
        )}

        {tab === 'Audio' && (
          <div className="space-y-4 max-w-lg text-xs">
            {(
              [
                ['masterVolume', 'Master Volume'],
                ['musicVolume', 'Lobby & Match Music'],
                ['sfxVolume', 'Weapons & Footsteps SFX'],
                ['uiVolume', 'UI Sound Effects'],
                ['voiceVolume', 'Squad Voice Chat'],
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="block">
                <div className="flex justify-between mb-1">
                  <span className="text-slate-200">{label}</span>
                  <span className="font-mono-tabular text-amber-400">{Math.round(draftSettings[k] * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={draftSettings[k]}
                  onChange={(e) => updateSetting(k, Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </label>
            ))}
          </div>
        )}

        {tab === 'Controls' && (
          <div className="space-y-4 max-w-lg text-xs">
            <label className="block">
              <div className="flex justify-between mb-1">
                <span className="text-slate-200">Camera Sensitivity</span>
                <span className="font-mono-tabular text-amber-400">{draftSettings.cameraSensitivity.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.2}
                step={0.05}
                value={draftSettings.cameraSensitivity}
                onChange={(e) => updateSetting('cameraSensitivity', Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </label>

            <label className="block">
              <div className="flex justify-between mb-1">
                <span className="text-slate-200">ADS / Scope Aim Sensitivity</span>
                <span className="font-mono-tabular text-amber-400">{draftSettings.aimSensitivity.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.3}
                max={1.8}
                step={0.05}
                value={draftSettings.aimSensitivity}
                onChange={(e) => updateSetting('aimSensitivity', Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draftSettings.gyroEnabled}
                onChange={(e) => updateSetting('gyroEnabled', e.target.checked)}
                className="accent-amber-500"
              />
              <span className="text-slate-200">Gyroscope Aiming (Android Sensor)</span>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draftSettings.showLeftFireButton}
                onChange={(e) => updateSetting('showLeftFireButton', e.target.checked)}
                className="accent-amber-500"
              />
              <span className="text-slate-200">Show Left Fire Button</span>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draftSettings.autoSprint}
                onChange={(e) => updateSetting('autoSprint', e.target.checked)}
                className="accent-amber-500"
              />
              <span className="text-slate-200">Auto-Sprint on Full Joystick Push</span>
            </label>

            <div className="pt-2 border-t border-slate-800">
              <p className="font-semibold text-white mb-2">Bot AI Difficulty (Match Balance)</p>
              <div className="grid grid-cols-3 gap-2">
                {(['Easy', 'Normal', 'Hard'] as BotDifficulty[]).map((diff) => {
                  const cfg = BOT_DIFFICULTY_CONFIG[diff];
                  const active = (draftSettings.botDifficulty || 'Normal') === diff;
                  return (
                    <button
                      key={diff}
                      type="button"
                      data-testid={`settings-bot-${diff.toLowerCase()}`}
                      onClick={() => updateSetting('botDifficulty', diff)}
                      className={`px-3 py-2 text-left border transition-colors ${
                        active
                          ? 'bg-amber-500 border-amber-300 text-slate-950'
                          : 'bg-slate-950 border-slate-700 text-slate-200 hover:border-slate-500'
                      }`}
                    >
                      <span className="block font-bold">{diff}</span>
                      <span className={`block text-[10px] font-mono-tabular ${active ? 'text-slate-900' : 'text-slate-400'}`}>
                        DMG {cfg.damage} · {Math.round(cfg.accuracy * 100)}%
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'HUD Layout' && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-slate-300">Pilih tombol atau drag langsung pada preview layar landscape:</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDraftHud({ ...DEFAULT_HUD_LAYOUT });
                    onUpdateHudLayout({ ...DEFAULT_HUD_LAYOUT });
                    setSavedNotice('Layout direset ke default.');
                  }}
                  className="px-3 py-1.5 bg-slate-800 border border-slate-600 text-slate-200 flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateHudLayout(draftHud);
                    setSavedNotice('HUD layout disimpan.');
                  }}
                  className="px-4 py-1.5 bg-amber-500 text-slate-950 font-bold flex items-center gap-1"
                >
                  <Save className="w-3.5 h-3.5" /> Save Layout
                </button>
              </div>
            </div>

            {/* Interactive Landscape Drag Preview */}
            <div
              onPointerMove={(e) => {
                if (e.buttons !== 1) return;
                const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                const xPct = Math.max(6, Math.min(94, ((e.clientX - rect.left) / rect.width) * 100));
                const yPct = Math.max(10, Math.min(90, ((e.clientY - rect.top) / rect.height) * 100));
                updateSelectedBtn({ xPct: Math.round(xPct), yPct: Math.round(yPct) });
              }}
              className="relative w-full h-56 bg-[#070b12] border border-slate-600 overflow-hidden"
            >
              {buttonKeys.map(({ key, label }) => {
                const cfg = draftHud[key] as HudButtonLayout;
                const active = selectedBtnKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onPointerDown={() => setSelectedBtnKey(key)}
                    style={{
                      left: `${cfg.xPct}%`,
                      top: `${cfg.yPct}%`,
                      transform: `translate(-50%, -50%) scale(${cfg.size})`,
                      opacity: cfg.opacity,
                    }}
                    className={`absolute w-12 h-12 rounded-full border-2 text-[10px] font-bold flex items-center justify-center ${
                      active ? 'border-amber-400 bg-amber-500/30 text-white' : 'border-slate-400 bg-slate-800/80 text-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block">
                <span className="text-slate-300 block mb-1">Size ({selectedBtn.size.toFixed(2)}x)</span>
                <input
                  type="range"
                  min={0.7}
                  max={1.5}
                  step={0.05}
                  value={selectedBtn.size}
                  onChange={(e) => updateSelectedBtn({ size: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </label>
              <label className="block">
                <span className="text-slate-300 block mb-1">Opacity ({Math.round(selectedBtn.opacity * 100)}%)</span>
                <input
                  type="range"
                  min={0.3}
                  max={1.0}
                  step={0.05}
                  value={selectedBtn.opacity}
                  onChange={(e) => updateSelectedBtn({ opacity: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </label>
              <label className="block">
                <span className="text-slate-300 block mb-1">Joystick Size ({draftHud.joystickSize.toFixed(2)}x)</span>
                <input
                  type="range"
                  min={0.8}
                  max={1.4}
                  step={0.05}
                  value={draftHud.joystickSize}
                  onChange={(e) => setDraftHud((p) => ({ ...p, joystickSize: Number(e.target.value) }))}
                  className="w-full accent-amber-500"
                />
              </label>
            </div>
          </div>
        )}

        {tab === 'Account' && (
          <div className="space-y-4 max-w-md text-xs">
            <div className="bg-slate-950 border border-slate-800 p-4 space-y-1">
              <p className="text-slate-400">Account Provider</p>
              <p className="text-white font-semibold">
                {profile.isGuest
                  ? 'Guest Profile (Upgradeable to Google / Facebook)'
                  : `Firebase ${profile.authProvider === 'facebook' ? 'Facebook' : 'Google'} (${profile.email || profile.nickname})`}
              </p>
              <p className="text-slate-400 font-mono-tabular">UID: {profile.uid}</p>
            </div>

            <label className="block">
              <span className="text-slate-300 block mb-1">Language / Bahasa</span>
              <select
                value={draftSettings.language}
                onChange={(e) => updateSetting('language', e.target.value as 'id' | 'en')}
                className="w-full bg-slate-950 border border-slate-700 px-3 py-2 text-white"
              >
                <option value="id">Bahasa Indonesia</option>
                <option value="en">English</option>
              </select>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draftSettings.privacyHideMatchHistory}
                onChange={(e) => updateSetting('privacyHideMatchHistory', e.target.checked)}
                className="accent-amber-500"
              />
              <span className="text-slate-200">Hide Match History from Public Profile</span>
            </label>

            <div className="flex flex-wrap gap-2.5 pt-2">
              {profile.isGuest && (
                <>
                  <button
                    type="button"
                    onClick={onLinkGoogle}
                    className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white font-bold"
                  >
                    Upgrade / Link Google
                  </button>
                  <button
                    type="button"
                    onClick={onLinkFacebook}
                    className="px-4 py-2 bg-[#1877F2] hover:bg-[#166fe5] text-white font-bold"
                  >
                    Upgrade / Link Facebook
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onLogout}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-bold"
              >
                Logout Account
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------------- MATCHMAKING, PAUSE & GAMEOVER MODALS ---------------- */
export const MatchmakingModal: React.FC<{
  mode: string;
  teamSize?: string;
  elapsedSec: number;
  onCancel: () => void;
}> = ({ mode, teamSize = 'Squad', elapsedSec, onCancel }) => (
  <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4">
    <div className="bg-[#0e1522] border border-amber-400 p-6 max-w-sm w-full text-center space-y-4">
      <p className="text-xs font-semibold tracking-widest text-amber-400">
        {mode.toUpperCase()} {mode !== 'Training Ground' ? `· ${teamSize.toUpperCase()}` : ''} · BERMUDA
      </p>
      <h3 className="font-display text-2xl font-bold text-white">MATCHMAKING</h3>
      <p className="text-xs text-slate-300">Mencari pemain di antrean terpisah dan menyiapkan server...</p>
      <div className="font-mono-tabular text-3xl font-bold text-sky-400">{elapsedSec}s</div>
      <button
        type="button"
        onClick={onCancel}
        className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
      >
        Cancel Search
      </button>
    </div>
  </div>
);

export const PauseModal: React.FC<{
  onResume: () => void;
  onLeave: () => void;
}> = ({ onResume, onLeave }) => (
  <div data-testid="pause-modal" className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4">
    <div className="bg-[#0e1522] border border-slate-600 p-6 max-w-sm w-full space-y-3 text-center">
      <h3 className="font-display text-2xl font-bold text-white">MATCH PAUSED</h3>
      <p className="text-xs text-slate-400">Battleground simulation paused.</p>
      <div className="pt-2 space-y-2">
        <button type="button" onClick={onResume} className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs">
          Resume Match
        </button>
        <button type="button" onClick={onLeave} className="w-full py-2.5 bg-red-950/90 border border-red-600 text-red-200 font-semibold text-xs">
          Return to Lobby
        </button>
      </div>
    </div>
  </div>
);

export const MatchResultModal: React.FC<{
  result: {
    won: boolean;
    placement: number;
    totalPlayers: number;
    eliminations: number;
    damageDealt: number;
    survivalSeconds: number;
    xpEarned: number;
    coinsEarned: number;
    rankDelta: number;
  };
  onReturnLobby: () => void;
  onPlayAgain: () => void;
}> = ({ result, onReturnLobby, onPlayAgain }) => (
  <div data-testid="gameover-modal" className="fixed inset-0 z-40 bg-black/85 flex items-center justify-center p-4">
    <div className="bg-[#0e1522] border border-amber-400 p-6 max-w-md w-full space-y-4">
      <div className="text-center">
        <p className="text-xs font-semibold tracking-widest text-amber-400">
          {result.won ? 'LAST SURVIVOR VICTORY' : 'ELIMINATED IN ACTION'}
        </p>
        <h3 className="font-display text-3xl font-bold text-white mt-1">
          RANK #{result.placement} / {result.totalPlayers}
        </h3>
      </div>

      <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
        <div className="bg-slate-900 border border-slate-700 p-3">
          <span className="text-slate-400 block">Eliminations</span>
          <span className="font-mono-tabular text-lg font-bold text-amber-400">{result.eliminations}</span>
        </div>
        <div className="bg-slate-900 border border-slate-700 p-3">
          <span className="text-slate-400 block">Damage</span>
          <span className="font-mono-tabular text-lg font-bold text-white">{result.damageDealt}</span>
        </div>
        <div className="bg-slate-900 border border-slate-700 p-3">
          <span className="text-slate-400 block">Survived</span>
          <span className="font-mono-tabular text-lg font-bold text-sky-400">{result.survivalSeconds}s</span>
        </div>
      </div>

      <div className="bg-slate-900/80 border border-slate-700 px-4 py-2.5 flex justify-between text-xs font-mono-tabular">
        <span className="text-emerald-400">+{result.xpEarned} XP</span>
        <span className="text-amber-400">+{result.coinsEarned} Coins</span>
        <span className={result.rankDelta >= 0 ? 'text-sky-400' : 'text-red-400'}>
          {result.rankDelta >= 0 ? `+${result.rankDelta}` : result.rankDelta} RP
        </span>
      </div>

      <div className="flex gap-3">
        <button type="button" onClick={onReturnLobby} className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold">
          Back to Lobby
        </button>
        <button type="button" data-start="true" onClick={onPlayAgain} className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold">
          Play Again
        </button>
      </div>
    </div>
  </div>
);
