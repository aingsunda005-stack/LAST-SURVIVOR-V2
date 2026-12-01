import React, { useEffect, useState } from 'react';
import {
  Check,
  CloudDownload,
  Coins,
  Crown,
  Gem,
  Mail,
  Mic,
  MicOff,
  Package,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { getPackProgressPercent, summarizeCloudDownloads } from '../game/cloudDownload';
import { getTeamSizeMaxMembers } from '../game/rules';
import { cloudDownloadManager } from '../services/cloudDownloadManager';
import {
  BotDifficulty,
  GameMode,
  GameScreen,
  PartyInviteEntry,
  PartyState,
  PlayerProfile,
  TeamSize,
} from '../game/types';

interface LobbyHudProps {
  profile: PlayerProfile;
  party: PartyState;
  mode: GameMode;
  teamSize: TeamSize;
  pingMs: number;
  connected: boolean;
  unreadMailCount: number;
  pendingInvitesCount: number;
  incomingPartyInvite: PartyInviteEntry | null;
  onNavigate: (screen: GameScreen) => void;
  onChangeMode: (mode: GameMode) => void;
  onChangeTeamSize: (teamSize: TeamSize) => void;
  onChangeBotDifficulty: (difficulty: BotDifficulty) => void;
  onStartMatch: () => void;
  onToggleReady: () => void;
  onToggleVoice: () => void;
  onKickMember: (uid: string) => void;
  onAcceptPartyInvite: (inv: PartyInviteEntry) => void;
  onRejectPartyInvite: (inv: PartyInviteEntry) => void;
  onLinkGoogle: () => void;
  onLinkFacebook: () => void;
}

export const LobbyHud: React.FC<LobbyHudProps> = ({
  profile,
  party,
  mode,
  teamSize,
  pingMs,
  connected,
  unreadMailCount,
  pendingInvitesCount,
  incomingPartyInvite,
  onNavigate,
  onChangeMode,
  onChangeTeamSize,
  onChangeBotDifficulty,
  onStartMatch,
  onToggleReady,
  onToggleVoice,
  onKickMember,
  onAcceptPartyInvite,
  onRejectPartyInvite,
  onLinkGoogle,
  onLinkFacebook,
}) => {
  const localMember = party.members.find((m) => m.uid === profile.uid);
  const isLeader = party.leaderUid === profile.uid;
  const xpReq = 400 + (profile.level - 1) * 250;
  const xpPct = Math.min(100, Math.round((profile.xp / xpReq) * 100));
  const maxPartyCap = mode === 'Training Ground' ? 4 : getTeamSizeMaxMembers(teamSize);

  const [cloudSnap, setCloudSnap] = useState(() => cloudDownloadManager.getSnapshot());
  useEffect(() => cloudDownloadManager.subscribe(setCloudSnap), []);
  const cloudSummary = summarizeCloudDownloads(cloudSnap.packs, cloudSnap.states);
  const activeCloudPct = cloudSummary.activeState
    ? getPackProgressPercent(
        cloudSummary.activeState.downloadedBytes,
        cloudSummary.activeState.totalBytes
      )
    : 0;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Top Perimeter Strip */}
      <div className="flex items-start justify-between gap-3">
        {/* Player Profile Summary + Guest Upgrade CTAs */}
        <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="flex items-center gap-3 bg-[#0c121e]/90 border border-slate-700/80 hover:border-amber-400 px-3 py-1.5 text-left transition-colors"
          >
            <div className="w-9 h-9 bg-amber-500/20 border border-amber-400/70 flex items-center justify-center font-display font-bold text-amber-400">
              {profile.level}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display font-bold text-sm text-white">{profile.nickname}</span>
                <span className="text-[11px] text-amber-400 font-semibold">{profile.rankTier}</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                <span className="font-mono-tabular">ID {profile.playerCode}</span>
                <span>·</span>
                <span>XP {xpPct}%</span>
              </div>
            </div>
          </button>

          {profile.isGuest && (
            <div className="hidden md:flex items-center gap-1.5">
              <button
                type="button"
                onClick={onLinkGoogle}
                className="bg-[#0c121e]/90 border border-sky-500/60 hover:border-sky-400 text-sky-300 text-[11px] font-semibold px-2.5 py-2 whitespace-nowrap transition-colors"
              >
                Link Google
              </button>
              <button
                type="button"
                onClick={onLinkFacebook}
                className="bg-[#0c121e]/90 border border-blue-500/60 hover:border-blue-400 text-blue-300 text-[11px] font-semibold px-2.5 py-2 whitespace-nowrap transition-colors"
              >
                Link Facebook
              </button>
            </div>
          )}
        </div>

        {/* Right Top: Currencies + Ping + Mail + Settings */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="flex items-center gap-3 bg-[#0c121e]/90 border border-slate-700/80 px-3.5 py-2 text-xs">
            <span className="flex items-center gap-1.5 font-mono-tabular font-bold text-amber-400" data-testid="lobby-coins">
              <Coins className="w-4 h-4" /> {profile.coins.toLocaleString()}
            </span>
            <span className="text-slate-600">·</span>
            <span className="flex items-center gap-1.5 font-mono-tabular font-bold text-sky-400" data-testid="lobby-diamonds">
              <Gem className="w-4 h-4" /> {profile.diamonds.toLocaleString()}
            </span>
            <span className="text-slate-600 hidden sm:inline">·</span>
            <span className={`font-mono-tabular hidden sm:inline ${connected ? 'text-emerald-400' : 'text-amber-400'}`}>
              {connected ? `${pingMs} ms` : 'Reconnecting'}
            </span>
          </div>

          <button
            type="button"
            data-testid="lobby-cloud-download-btn"
            onClick={() => onNavigate('cloud_download')}
            aria-label="Cloud Download Center"
            className={`relative h-9 px-2.5 bg-gradient-to-br from-amber-500/25 via-[#171208]/95 to-orange-500/25 border flex items-center gap-1.5 text-amber-300 hover:text-amber-200 transition-all ${
              cloudSummary.activeDownloadingCount > 0 || cloudSummary.updatesAvailableCount > 0
                ? 'border-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.55)] animate-pulse'
                : 'border-amber-500/50 hover:border-amber-400'
            }`}
          >
            <CloudDownload className="w-4 h-4 text-amber-400 shrink-0" />
            {cloudSummary.activeDownloadingCount > 0 ? (
              <span className="text-[10px] font-mono-tabular font-extrabold text-amber-200">
                {activeCloudPct}%
              </span>
            ) : (
              <span className="hidden md:inline text-[11px] font-bold tracking-wide text-amber-200">
                Cloud
              </span>
            )}
            {cloudSummary.updatesAvailableCount > 0 && (
              <span
                data-testid="lobby-cloud-badge"
                className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-1 bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-[10px] font-extrabold flex items-center justify-center shadow"
              >
                {cloudSummary.updatesAvailableCount}
              </span>
            )}
            {cloudSummary.activeDownloadingCount > 0 && (
              <span
                className="absolute bottom-0 left-0 h-0.5 bg-amber-400"
                style={{ width: `${activeCloudPct}%` }}
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('mail')}
            aria-label="Open Mail"
            className="relative w-9 h-9 bg-[#0c121e]/90 border border-slate-700/80 hover:border-amber-400 flex items-center justify-center text-slate-200"
          >
            <Mail className="w-4 h-4" />
            {unreadMailCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                {unreadMailCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label="Open Settings"
            className="w-9 h-9 bg-[#0c121e]/90 border border-slate-700/80 hover:border-amber-400 flex items-center justify-center text-slate-200"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Incoming Party Invite Toast */}
      {incomingPartyInvite && (
        <div className="self-center bg-[#0f172a] border border-amber-400 px-5 py-3 flex items-center gap-4 pointer-events-auto shadow-xl">
          <div className="text-xs">
            <p className="font-bold text-white">{incomingPartyInvite.fromNickname} mengundang ke Party</p>
            <p className="text-slate-300">
              Mode: {incomingPartyInvite.mode} ({incomingPartyInvite.teamSize || 'Squad'})
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onAcceptPartyInvite(incomingPartyInvite)}
              className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 text-xs font-semibold flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5" /> Accept
            </button>
            <button
              type="button"
              onClick={() => onRejectPartyInvite(incomingPartyInvite)}
              className="bg-slate-700 hover:bg-slate-600 text-slate-200 px-3 py-1.5 text-xs font-semibold flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" /> Reject
            </button>
          </div>
        </div>
      )}

      {/* Bottom Row: Left Nav Rail | Subtle Drag Hint | Right Party & Match Controls */}
      <div className="flex items-end justify-between gap-3">
        {/* Left Navigation Stack */}
        <nav className="flex flex-col gap-1.5 pointer-events-auto w-40 sm:w-44">
          <button
            type="button"
            onClick={() => onNavigate('season_pass')}
            className="flex items-center justify-between bg-[#0c121e]/90 border border-pink-500/60 hover:border-pink-400 px-3 py-2 text-xs font-semibold text-white whitespace-nowrap"
          >
            <span className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-pink-400" /> Season Pass
            </span>
            <span className="text-[10px] font-mono-tabular text-pink-300">S1·T{profile.seasonTier}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('leaderboard')}
            className="flex items-center gap-2 bg-[#0c121e]/90 border border-slate-700/80 hover:border-amber-400 px-3 py-2 text-xs font-semibold text-slate-100 whitespace-nowrap"
          >
            <Trophy className="w-4 h-4 text-amber-400" /> Leaderboard
          </button>
          <button
            type="button"
            onClick={() => onNavigate('character')}
            className="flex items-center gap-2 bg-[#0c121e]/90 border border-slate-700/80 hover:border-amber-400 px-3 py-2 text-xs font-semibold text-slate-100 whitespace-nowrap"
          >
            <UserCheck className="w-4 h-4 text-amber-400" /> Character
          </button>
          <button
            type="button"
            onClick={() => onNavigate('vault')}
            className="flex items-center gap-2 bg-[#0c121e]/90 border border-slate-700/80 hover:border-amber-400 px-3 py-2 text-xs font-semibold text-slate-100 whitespace-nowrap"
          >
            <Package className="w-4 h-4 text-sky-400" /> Vault & Loadout
          </button>
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="flex items-center gap-2 bg-[#0c121e]/90 border border-slate-700/80 hover:border-amber-400 px-3 py-2 text-xs font-semibold text-slate-100 whitespace-nowrap"
          >
            <ShoppingBag className="w-4 h-4 text-emerald-400" /> Shop
          </button>
          <button
            type="button"
            onClick={() => onNavigate('lucky_royale')}
            className="flex items-center gap-2 bg-[#0c121e]/90 border border-slate-700/80 hover:border-amber-400 px-3 py-2 text-xs font-semibold text-slate-100 whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4 text-amber-400" /> Lucky Royale
          </button>
          <button
            type="button"
            onClick={() => onNavigate('friends')}
            className="flex items-center justify-between bg-[#0c121e]/90 border border-slate-700/80 hover:border-amber-400 px-3 py-2 text-xs font-semibold text-slate-100 whitespace-nowrap"
          >
            <span className="flex items-center gap-2">
              <Users className="w-4 h-4 text-sky-400" /> Friends & Party
            </span>
            {pendingInvitesCount > 0 && (
              <span className="bg-amber-500 text-slate-950 font-bold px-1.5 py-0.5 text-[10px]">
                {pendingInvitesCount}
              </span>
            )}
          </button>
        </nav>

        {/* Center Bottom Hint */}
        <p className="hidden lg:block text-xs text-slate-300 bg-[#0c121e]/75 border border-slate-800/80 px-3 py-1 mb-1">
          Bermuda Map · Drag character to rotate
        </p>

        {/* Right Bottom: Squad Party + Mode & TeamSize Selector + START MATCH */}
        <div className="flex flex-col items-end gap-2 pointer-events-auto">
          {/* Squad Party Bar */}
          <div className="bg-[#0c121e]/90 border border-slate-700/80 p-2.5 w-68 sm:w-72">
            <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1.5">
              <span className="font-semibold">
                Party {party.partyId} ({party.members.length}/{maxPartyCap})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleVoice}
                  aria-label="Toggle Voice Chat"
                  className={`p-1 border ${localMember?.voiceActive ? 'border-emerald-500 text-emerald-400' : 'border-slate-700 text-slate-400'}`}
                >
                  {localMember?.voiceActive ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('friends')}
                  className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-sky-300 font-semibold"
                >
                  + Invite
                </button>
              </div>
            </div>
            <div className="space-y-1">
              {party.members.map((m) => (
                <div key={m.uid} className="flex items-center justify-between text-xs bg-slate-900/90 px-2.5 py-1">
                  <span className="truncate flex items-center gap-1.5">
                    {m.isLeader && <Shield className="w-3 h-3 text-amber-400 shrink-0" />}
                    <span className="text-white font-medium truncate">{m.nickname}</span>
                    <span className="text-[10px] text-slate-400">Lv.{m.level}</span>
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`text-[10px] font-semibold ${m.ready ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {m.ready ? 'Ready' : 'Waiting'}
                    </span>
                    {isLeader && m.uid !== profile.uid && (
                      <button
                        type="button"
                        onClick={() => onKickMember(m.uid)}
                        aria-label={`Kick ${m.nickname}`}
                        className="text-red-400 hover:text-red-300 text-[10px] px-1"
                      >
                        Kick
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Mode + Team Size Selector */}
          <div className="flex flex-col items-end gap-1.5">
            <div className="flex items-center gap-1 bg-[#0c121e]/90 border border-slate-700/80 p-1">
              {(['Classic', 'Ranked', 'Training Ground'] as GameMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={!isLeader}
                  onClick={() => onChangeMode(m)}
                  className={`px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    mode === m
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white disabled:opacity-60'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            {mode !== 'Training Ground' && (
              <div className="flex flex-col items-end gap-1">
                <div className="flex items-center gap-1 bg-[#0c121e]/90 border border-slate-700/80 p-1">
                  {(['Solo', 'Duo', 'Squad'] as TeamSize[]).map((ts) => (
                    <button
                      key={ts}
                      type="button"
                      disabled={!isLeader}
                      onClick={() => onChangeTeamSize(ts)}
                      className={`px-3 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        teamSize === ts
                          ? 'bg-sky-500 text-slate-950'
                          : 'text-slate-300 hover:text-white disabled:opacity-60'
                      }`}
                    >
                      {ts}
                    </button>
                  ))}
                  <span className="px-2 text-[10px] text-amber-300 font-semibold">Bermuda</span>
                </div>
                <div className="flex items-center gap-1 bg-[#0c121e]/90 border border-slate-700/80 p-1">
                  <span className="px-1.5 text-[10px] text-slate-400">Bot AI:</span>
                  {(['Easy', 'Normal', 'Hard'] as BotDifficulty[]).map((diff) => {
                    const active = (profile.settings.botDifficulty || 'Normal') === diff;
                    return (
                      <button
                        key={diff}
                        type="button"
                        data-testid={`lobby-bot-${diff.toLowerCase()}`}
                        onClick={() => onChangeBotDifficulty(diff)}
                        className={`px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                          active
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {diff}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Ready / Start Match CTA */}
          <div className="flex items-center gap-2">
            {!isLeader && (
              <button
                type="button"
                onClick={onToggleReady}
                className={`px-5 py-3 font-display font-bold text-sm tracking-wide ${
                  localMember?.ready
                    ? 'bg-slate-700 text-slate-200'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                }`}
              >
                {localMember?.ready ? 'NOT READY' : 'READY'}
              </button>
            )}
            <button
              type="button"
              data-start="true"
              onClick={onStartMatch}
              className="px-8 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-base sm:text-lg tracking-wider shadow-lg transition-colors whitespace-nowrap"
            >
              START MATCH
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
