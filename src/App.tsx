import React, { useEffect, useRef, useState } from 'react';
import { ArenaControlBridge, BattleArena3D } from './engine/BattleArena3D';
import { LobbyScene3D } from './engine/LobbyScene3D';
import { BootLoadingScreen, MatchLoadingScreen } from './components/LoadingScreens';
import { LobbyHud } from './components/LobbyHud';
import { LoginScreen } from './components/LoginScreen';
import { LeaderboardPanel, SeasonPassPanel } from './components/SeasonPassAndLeaderboardPanels';
import { MatchmakingModal, MatchResultModal, PauseModal, SettingsPanel } from './components/SettingsAndModals';
import { CharacterPanel, ShopPanel, VaultPanel } from './components/ShopVaultPanels';
import { LuckyRoyalePanel } from './components/LuckyRoyalePanel';
import { CloudDownloadPanel } from './components/CloudDownloadPanel';
import { FriendsPanel, MailPanel, ProfilePanel } from './components/SocialAndProfilePanels';
import { TouchHudOverlay } from './components/TouchHudOverlay';
import { ACHIEVEMENTS, LOADING_TIPS } from './game/catalog';
import { applyMatchProgression, getTeamSizeMaxMembers, normalizeGameMode } from './game/rules';
import {
  CatalogItem,
  CombatantSnapshot,
  FlightPath,
  FriendEntry,
  FriendRequestEntry,
  GameMode,
  GameScreen,
  HudLayoutConfig,
  MailEntry,
  MatchHudSnapshot,
  PartyInviteEntry,
  PartyState,
  PlayerProfile,
  PlayerSettings,
  TeamSize,
} from './game/types';
import { audioSys } from './services/audioSystem';
import {
  auth,
  claimMailRewardDoc,
  loadLocalGuestProfile,
  loadOrCreateFirestoreProfile,
  respondFriendRequestDoc,
  searchPlayersByCodeOrName,
  sendFriendRequestDoc,
  signInAsGuest,
  signInWithFacebookAccount,
  signInWithGoogleAccount,
  signOutAccount,
  subscribeAuth,
  subscribeIncomingFriendRequests,
  subscribePlayerMail,
  syncProfileToStorage,
  testFirestoreConnection,
  upgradeGuestWithProvider,
} from './services/firebaseClient';
import { multiplayer, OnlinePlayerPresence, PartyChatMessage } from './services/multiplayerClient';
import { cloudDownloadManager } from './services/cloudDownloadManager';

function buildLocalFlightPath(seed: number): FlightPath {
  const angle = ((seed % 360) * Math.PI) / 180;
  const dist = 215;
  return {
    startX: Math.round(Math.cos(angle) * dist),
    startZ: Math.round(Math.sin(angle) * dist),
    endX: Math.round(-Math.cos(angle) * dist),
    endZ: Math.round(-Math.sin(angle) * dist),
    altitude: 96,
    durationSec: 22,
  };
}

function formatAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Popup login ditutup sebelum selesai. Silakan coba lagi.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Browser memblokir popup login. Izinkan popup untuk melanjutkan.';
  }
  if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
    return 'Provider login ini belum diaktifkan di Firebase Console Authentication.';
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return 'Email sudah terdaftar dengan metode login lain. Gunakan provider asli kamu.';
  }
  if (err instanceof Error) return err.message;
  return 'Gagal menghubungkan ke layanan autentikasi.';
}

export default function App() {
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [screen, setScreen] = useState<GameScreen>(autostart ? 'lobby' : 'boot');
  const [bootProgress, setBootProgress] = useState(0);
  const [bootStatus, setBootStatus] = useState('Checking Resource Manifest');

  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');

  const [matchLoadProgress, setMatchLoadProgress] = useState(0);
  const [matchLoadStage, setMatchLoadStage] = useState<'Connecting to Server' | 'Loading Map' | 'Preparing Players'>('Connecting to Server');
  const [matchTip, setMatchTip] = useState(LOADING_TIPS[0]);

  const [profile, setProfile] = useState<PlayerProfile>(() => loadLocalGuestProfile());
  const [mode, setMode] = useState<GameMode>('Classic');
  const [teamSize, setTeamSize] = useState<TeamSize>('Squad');
  const [matchSeed, setMatchSeed] = useState(101);
  const [activeMatchId, setActiveMatchId] = useState('local_match');
  const [flightPath, setFlightPath] = useState<FlightPath | null>(() => buildLocalFlightPath(101));
  const [matchmakingSec, setMatchmakingSec] = useState(0);

  const [connected, setConnected] = useState(false);
  const [pingMs, setPingMs] = useState(24);
  const [party, setParty] = useState<PartyState>(() => ({
    partyId: 'PTY-SOLO',
    leaderUid: profile.uid,
    mode: 'Classic',
    teamSize: 'Squad',
    status: 'open',
    members: [
      {
        uid: profile.uid,
        nickname: profile.nickname,
        level: profile.level,
        characterId: profile.equipped.characterId,
        ready: true,
        isLeader: true,
      },
    ],
  }));

  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayerPresence[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequestEntry[]>([]);
  const [friendsList, setFriendsList] = useState<FriendEntry[]>([]);
  const [mails, setMails] = useState<MailEntry[]>([
    {
      id: 'local_welcome',
      title: 'Welcome to Last Survivor — Season 1',
      body: 'Selamat datang di Bermuda! Klaim suplai awal gratis untuk Classic, Ranked, dan Season Pass Sakura.',
      rewardCoins: 500,
      rewardDiamonds: 30,
      claimed: false,
      createdAt: new Date().toISOString(),
    },
  ]);
  const [partyChat, setPartyChat] = useState<PartyChatMessage[]>([]);
  const [incomingInvite, setIncomingInvite] = useState<PartyInviteEntry | null>(null);
  const [charPulse, setCharPulse] = useState(0);
  const [muted, setMuted] = useState(false);

  const [hudSnapshot, setHudSnapshot] = useState<MatchHudSnapshot | null>(null);
  const [matchResult, setMatchResult] = useState<{
    won: boolean;
    placement: number;
    totalPlayers: number;
    eliminations: number;
    damageDealt: number;
    survivalSeconds: number;
    xpEarned: number;
    coinsEarned: number;
    rankDelta: number;
  } | null>(null);

  const controlBridgeRef = useRef<ArenaControlBridge>({
    moveX: 0,
    moveY: 0,
    aimDeltaX: 0,
    aimDeltaY: 0,
    firing: false,
    aiming: false,
    sprintHeld: false,
    jumpRequested: false,
    jumpFromPlaneRequested: false,
    deployParachuteRequested: false,
    crouchRequested: false,
    proneRequested: false,
    reloadRequested: false,
    interactRequested: false,
    switchSlotRequested: null,
    attachScopeRequested: null,
    detachScopeRequested: false,
    useMedkitRequested: false,
    useBandageRequested: false,
    throwGrenadeRequested: false,
    mapMarker: null,
  });
  const remoteCombatantsRef = useRef<Map<string, CombatantSnapshot>>(new Map());
  const takenLootIdsRef = useRef<Set<string>>(new Set());
  const matchAssignedRef = useRef(false);

  // Mirror screen state to body dataset
  useEffect(() => {
    const mapped =
      screen === 'playing'
        ? 'playing'
        : screen === 'paused'
        ? 'paused'
        : screen === 'gameover'
        ? 'gameover'
        : screen === 'boot' || screen === 'match_loading'
        ? 'loading'
        : 'title';
    document.body.dataset.state = mapped;
  }, [screen]);

  // Real Boot Resource & Connectivity Sequence (Loading Screen A) -> Login / Returning Lobby
  useEffect(() => {
    if (autostart) return;
    let cancelled = false;
    const runBoot = async () => {
      setBootStatus('Checking Resource Manifest');
      setBootProgress(20);
      await fetch('/api/health').catch(() => null);
      if (cancelled) return;

      setBootStatus('Initializing Procedural Textures & Audio');
      setBootProgress(48);
      audioSys.updateSettings(profile.settings);
      await new Promise((r) => setTimeout(r, 200));
      if (cancelled) return;

      setBootStatus('Connecting Firebase & Auth');
      setBootProgress(78);
      await testFirestoreConnection();
      if (cancelled) return;

      setBootStatus('Ready for Deployment');
      setBootProgress(100);
      await new Promise((r) => setTimeout(r, 180));
      if (!cancelled) {
        setScreen(auth.currentUser ? 'lobby' : 'login');
      }
    };
    runBoot();
    return () => {
      cancelled = true;
    };
  }, [autostart]);

  // Firebase Auth & Real-time Subscriptions
  useEffect(() => {
    let unsubReq: (() => void) | null = null;
    let unsubMail: (() => void) | null = null;

    const unsubAuth = subscribeAuth(async (user) => {
      unsubReq?.();
      unsubMail?.();
      if (user) {
        try {
          const loaded = await loadOrCreateFirestoreProfile(user);
          setProfile(loaded);
          audioSys.updateSettings(loaded.settings);
          unsubReq = subscribeIncomingFriendRequests(user.uid, setFriendRequests);
          unsubMail = subscribePlayerMail(user.uid, setMails);
          setScreen((prev) => (prev === 'login' ? 'lobby' : prev));
        } catch (err) {
          console.error('Auth profile load error:', err);
        }
      }
    });

    return () => {
      unsubAuth();
      unsubReq?.();
      unsubMail?.();
    };
  }, []);

  // WebSocket Multiplayer Connection
  useEffect(() => {
    multiplayer.connect(profile, {
      onConnectionChange: (isConn, pMs) => {
        setConnected(isConn);
        setPingMs(pMs);
      },
      onPartyState: (nextParty) => {
        setParty(nextParty);
        setMode(normalizeGameMode(nextParty.mode));
        if (nextParty.teamSize) {
          setTeamSize(nextParty.teamSize);
        }
      },
      onPresenceUpdate: (list) => {
        setOnlinePlayers(list);
      },
      onPartyInvited: (inv) => {
        setIncomingInvite(inv);
      },
      onPartyChat: (msg) => {
        setPartyChat((prev) => [...prev.slice(-30), msg]);
      },
      onMatchAssigned: (payload) => {
        matchAssignedRef.current = true;
        remoteCombatantsRef.current.clear();
        takenLootIdsRef.current.clear();
        payload.combatants.forEach((c) => {
          const cid = c.uid ?? c.id;
          if (cid && cid !== profile.uid) {
            remoteCombatantsRef.current.set(cid, { ...c, id: cid });
          }
        });
        setActiveMatchId(payload.matchId);
        setMode(normalizeGameMode(payload.mode));
        setTeamSize(payload.teamSize);
        setMatchSeed(payload.seed);
        setFlightPath(payload.flightPath || buildLocalFlightPath(payload.seed));
        beginMatchLoadingSequence();
      },
      onRemoteCombatant: (snap) => {
        const cid = snap.uid ?? snap.id;
        if (cid) {
          remoteCombatantsRef.current.set(cid, { ...snap, id: cid });
        }
      },
      onLootTaken: (lootId) => {
        takenLootIdsRef.current.add(lootId);
      },
    });
    return () => multiplayer.disconnect();
  }, [profile.uid]);

  // Keep server synced when profile changes
  useEffect(() => {
    multiplayer.updateProfile(profile);
    audioSys.updateSettings(profile.settings);
  }, [profile]);

  // Lobby & Match Music + Cloud Manifest Sync
  useEffect(() => {
    if (screen === 'playing') {
      audioSys.startMusic('match');
    } else if (screen === 'lobby') {
      audioSys.startMusic('lobby');
      void cloudDownloadManager.fetchManifest();
      cloudDownloadManager.triggerAutoDownloadOnLobby();
    } else if (screen === 'paused' || screen === 'gameover' || screen === 'login') {
      audioSys.stopMusic();
    }
  }, [screen]);

  // Escape / P key pause toggle inside match
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (screen === 'playing' && (e.key === 'Escape' || e.key.toLowerCase() === 'p')) {
        document.exitPointerLock?.();
        setScreen('paused');
      } else if (screen === 'paused' && (e.key === 'Escape' || e.key.toLowerCase() === 'p')) {
        setScreen('playing');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen]);

  // Matchmaking separate queue timer
  useEffect(() => {
    if (screen !== 'matchmaking') return;
    matchAssignedRef.current = false;
    setMatchmakingSec(0);
    const interval = window.setInterval(() => {
      setMatchmakingSec((s) => s + 1);
    }, 1000);

    const assignTimer = window.setTimeout(() => {
      if (connected) {
        multiplayer.startMatchmaking(mode, teamSize);
      } else {
        const seed = Math.floor(Math.random() * 100000);
        remoteCombatantsRef.current.clear();
        takenLootIdsRef.current.clear();
        setActiveMatchId(`local_${Date.now()}`);
        setMatchSeed(seed);
        setFlightPath(buildLocalFlightPath(seed));
        beginMatchLoadingSequence();
      }
    }, 950);

    // Safety fallback if WS drops mid-queue
    const fallbackTimer = window.setTimeout(() => {
      if (!matchAssignedRef.current) {
        const seed = Math.floor(Math.random() * 100000);
        remoteCombatantsRef.current.clear();
        takenLootIdsRef.current.clear();
        setActiveMatchId(`local_${Date.now()}`);
        setMatchSeed(seed);
        setFlightPath(buildLocalFlightPath(seed));
        beginMatchLoadingSequence();
      }
    }, 3500);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(assignTimer);
      window.clearTimeout(fallbackTimer);
    };
  }, [screen, mode, teamSize, connected]);

  const beginMatchLoadingSequence = () => {
    setMatchTip(LOADING_TIPS[Math.floor(Math.random() * LOADING_TIPS.length)]);
    setScreen('match_loading');
    setMatchLoadStage('Connecting to Server');
    setMatchLoadProgress(18);

    window.setTimeout(() => {
      setMatchLoadStage('Loading Map');
      setMatchLoadProgress(56);
    }, 420);

    window.setTimeout(() => {
      setMatchLoadStage('Preparing Players');
      setMatchLoadProgress(88);
    }, 900);

    window.setTimeout(() => {
      setMatchLoadProgress(100);
      setMatchResult(null);
      setScreen('playing');
    }, 1280);
  };

  const commitProfile = (next: PlayerProfile, status: 'in_lobby' | 'in_match' = 'in_lobby') => {
    setProfile(next);
    syncProfileToStorage(next, status).catch(console.error);
  };

  const handleLoginGuest = async () => {
    setAuthError('');
    audioSys.unlock();
    try {
      const res = await signInAsGuest();
      if (res.user) {
        const loaded = await loadOrCreateFirestoreProfile(res.user);
        setProfile(loaded);
        setScreen('lobby');
      } else if (res.localFallbackProfile) {
        setProfile(res.localFallbackProfile);
        if (res.notice) setAuthNotice(res.notice);
        setScreen('lobby');
      }
    } catch (err) {
      setAuthError(formatAuthError(err));
    }
  };

  const handleLoginGoogle = async () => {
    setAuthError('');
    audioSys.unlock();
    try {
      const user = await signInWithGoogleAccount();
      if (user) {
        const loaded = await loadOrCreateFirestoreProfile(user);
        setProfile(loaded);
        setAuthNotice(`Login Google berhasil: ${loaded.nickname}`);
        setScreen('lobby');
      }
    } catch (err) {
      setAuthError(formatAuthError(err));
    }
  };

  const handleLoginFacebook = async () => {
    setAuthError('');
    audioSys.unlock();
    try {
      const user = await signInWithFacebookAccount();
      if (user) {
        const loaded = await loadOrCreateFirestoreProfile(user);
        setProfile(loaded);
        setAuthNotice(`Login Facebook berhasil: ${loaded.nickname}`);
        setScreen('lobby');
      }
    } catch (err) {
      setAuthError(formatAuthError(err));
    }
  };

  const handleUpgradeProvider = async (provider: 'google' | 'facebook') => {
    setAuthError('');
    try {
      const res = await upgradeGuestWithProvider(provider);
      if (res.user) {
        const loaded = await loadOrCreateFirestoreProfile(res.user);
        setProfile(loaded);
        setAuthNotice(
          res.linked
            ? `Akun Guest berhasil di-upgrade ke ${provider === 'google' ? 'Google' : 'Facebook'}!`
            : `Berhasil masuk dengan akun ${provider === 'google' ? 'Google' : 'Facebook'}.`
        );
      }
    } catch (err) {
      setAuthNotice(formatAuthError(err));
    }
  };

  const handleLogout = async () => {
    try {
      await signOutAccount();
    } catch (err) {
      console.error('Sign out error:', err);
    }
    multiplayer.disconnect();
    const guest = loadLocalGuestProfile();
    setProfile(guest);
    setAuthNotice('');
    setAuthError('');
    setScreen('login');
  };

  const handleEquipCatalogItem = (item: CatalogItem) => {
    const eq = { ...profile.equipped };
    if (item.slot === 'character' && item.characterId) eq.characterId = item.characterId;
    if (item.slot === 'top') eq.topId = item.id;
    if (item.slot === 'pants') eq.pantsId = item.id;
    if (item.slot === 'shoes') eq.shoesId = item.id;
    if (item.slot === 'hat') eq.hatId = item.id;
    if (item.slot === 'weaponSkin') eq.weaponSkinId = item.id;
    if (item.slot === 'emote') eq.emoteId = item.id;
    if (item.slot === 'backpack') eq.backpackId = item.id;
    if (item.slot === 'parachute') eq.parachuteId = item.id;
    if (item.slot === 'vehicle') eq.vehicleId = item.id;
    setCharPulse((p) => p + 1);
    commitProfile({ ...profile, equipped: eq });
  };

  const handleMatchEnd = async (res: {
    won: boolean;
    placement: number;
    totalPlayers: number;
    eliminations: number;
    damageDealt: number;
    survivalSeconds: number;
  }) => {
    document.exitPointerLock?.();
    const effectiveTeamSize: TeamSize = mode === 'Training Ground' ? 'Solo' : teamSize;
    const validated = await multiplayer.validateMatchResult({
      matchId: activeMatchId,
      profile,
      mode,
      teamSize: effectiveTeamSize,
      ...res,
    });

    const prog = applyMatchProgression(
      profile,
      { ...res, mode, teamSize: effectiveTeamSize },
      validated || undefined
    );
    const entry = {
      id: `m_${Date.now()}`,
      mode,
      teamSize: effectiveTeamSize,
      ...res,
      xpEarned: prog.xpEarned,
      coinsEarned: prog.coinsEarned,
      rankDelta: prog.rankDelta,
      validatedByServer: Boolean(validated?.validated),
      timestamp: new Date().toISOString(),
    };
    const nextProfile: PlayerProfile = {
      ...prog.updated,
      matchHistory: [entry, ...prog.updated.matchHistory].slice(0, 30),
    };
    commitProfile(nextProfile, 'in_lobby');
    multiplayer.leaveMatch();
    setMatchResult({
      ...res,
      xpEarned: prog.xpEarned,
      coinsEarned: prog.coinsEarned,
      rankDelta: prog.rankDelta,
    });
    setScreen('gameover');
  };

  const isInLobbyFamily =
    screen === 'lobby' ||
    screen === 'character' ||
    screen === 'shop' ||
    screen === 'vault' ||
    screen === 'lucky_royale' ||
    screen === 'cloud_download' ||
    screen === 'season_pass' ||
    screen === 'leaderboard' ||
    screen === 'friends' ||
    screen === 'profile' ||
    screen === 'mail' ||
    screen === 'settings' ||
    screen === 'matchmaking';

  const isInBattleFamily = screen === 'playing' || screen === 'paused' || screen === 'gameover';

  return (
    <div className="relative w-full h-full bg-[#0b0f17] overflow-hidden">
      {/* 1. Boot Loading Screen A */}
      {screen === 'boot' && <BootLoadingScreen progress={bootProgress} statusLabel={bootStatus} />}

      {/* 1b. Operator Login Screen */}
      {screen === 'login' && (
        <LoginScreen
          onLoginGuest={handleLoginGuest}
          onLoginGoogle={handleLoginGoogle}
          onLoginFacebook={handleLoginFacebook}
          authError={authError}
        />
      )}

      {/* 2. Match Loading Screen B */}
      {screen === 'match_loading' && (
        <MatchLoadingScreen
          progress={matchLoadProgress}
          stageLabel={matchLoadStage}
          tip={matchTip}
          mode={mode}
          teamSize={mode === 'Training Ground' ? 'Solo' : teamSize}
        />
      )}

      {/* 3. Persistent 3D Lobby Stage (unmounted during Lucky Royale & Cloud Download so modals own viewport cleanly) */}
      {isInLobbyFamily && screen !== 'lucky_royale' && screen !== 'cloud_download' && (
        <LobbyScene3D
          equipped={profile.equipped}
          partyMembers={party.members}
          localUid={profile.uid}
          settings={profile.settings}
          triggerActionPulse={charPulse}
          onCharacterTap={() => audioSys.playUiClick(1.1)}
        />
      )}

      {/* Auth / Upgrade Notice Toast */}
      {authNotice && isInLobbyFamily && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-40 bg-[#0e1726] border border-sky-400 px-4 py-2 text-xs text-sky-200 flex items-center gap-3 shadow-lg">
          <span>{authNotice}</span>
          <button
            type="button"
            onClick={() => setAuthNotice('')}
            className="text-slate-400 hover:text-white font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* 4. Main Lobby HUD */}
      {screen === 'lobby' && (
        <LobbyHud
          profile={profile}
          party={party}
          mode={mode}
          teamSize={teamSize}
          pingMs={pingMs}
          connected={connected}
          unreadMailCount={mails.filter((m) => !m.claimed).length}
          pendingInvitesCount={friendRequests.length}
          incomingPartyInvite={incomingInvite}
          onNavigate={(s) => {
            audioSys.unlock();
            audioSys.playUiClick();
            setScreen(s);
          }}
          onChangeMode={(m) => {
            audioSys.playUiClick();
            setMode(m);
            setParty((prev) => ({ ...prev, mode: m }));
            multiplayer.setPartyMode(m, undefined);
          }}
          onChangeTeamSize={(ts) => {
            audioSys.playUiClick();
            const cap = getTeamSizeMaxMembers(ts);
            if (party.members.length > cap) {
              setAuthNotice(`Party memiliki ${party.members.length} pemain; maksimum ${ts} adalah ${cap}.`);
              return;
            }
            setTeamSize(ts);
            setParty((prev) => ({ ...prev, teamSize: ts }));
            multiplayer.setPartyMode(undefined, ts);
          }}
          onChangeBotDifficulty={(botDifficulty) => {
            audioSys.playUiClick(1.05);
            commitProfile({
              ...profile,
              settings: { ...profile.settings, botDifficulty },
            });
          }}
          onStartMatch={() => {
            audioSys.unlock();
            audioSys.playUiClick(1.25);
            setScreen('matchmaking');
          }}
          onToggleReady={() => {
            const me = party.members.find((m) => m.uid === profile.uid);
            multiplayer.setReady(!(me?.ready ?? false));
          }}
          onToggleVoice={() => {
            const me = party.members.find((m) => m.uid === profile.uid);
            multiplayer.setVoiceActive(!(me?.voiceActive ?? false));
          }}
          onKickMember={(uid) => multiplayer.kickMember(uid)}
          onAcceptPartyInvite={(inv) => {
            multiplayer.joinParty(inv.partyId);
            setIncomingInvite(null);
          }}
          onRejectPartyInvite={() => setIncomingInvite(null)}
          onLinkGoogle={() => handleUpgradeProvider('google')}
          onLinkFacebook={() => handleUpgradeProvider('facebook')}
        />
      )}

      {/* 5. Lobby Sub-Screens */}
      {screen === 'season_pass' && (
        <SeasonPassPanel
          profile={profile}
          onUpdateProfile={(updated) => commitProfile(updated)}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'leaderboard' && (
        <LeaderboardPanel
          profile={profile}
          onSeasonReset={(updated) => {
            commitProfile(updated);
            setAuthNotice(`Season Reset selesai! Rank baru: ${updated.rankTier} (${updated.rankPoints} RP)`);
          }}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'character' && (
        <CharacterPanel
          profile={profile}
          onEquipCharacter={(charId) => {
            setCharPulse((p) => p + 1);
            commitProfile({
              ...profile,
              equipped: { ...profile.equipped, characterId: charId },
            });
          }}
          onUnlockItem={(item, curr) => {
            const cost = curr === 'coins' ? item.priceCoins ?? 0 : item.priceDiamonds ?? 0;
            if (curr === 'coins' && profile.coins < cost) return;
            if (curr === 'diamonds' && profile.diamonds < cost) return;
            setCharPulse((p) => p + 1);
            commitProfile({
              ...profile,
              coins: curr === 'coins' ? profile.coins - cost : profile.coins,
              diamonds: curr === 'diamonds' ? profile.diamonds - cost : profile.diamonds,
              ownedItems: [...profile.ownedItems, item.id],
              equipped: { ...profile.equipped, characterId: item.characterId || item.id },
            });
          }}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'shop' && (
        <ShopPanel
          profile={profile}
          onPurchase={(updated) => commitProfile(updated)}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'vault' && (
        <VaultPanel
          profile={profile}
          onEquipItem={handleEquipCatalogItem}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'lucky_royale' && (
        <LuckyRoyalePanel
          profile={profile}
          onUpdateProfile={(updated) => {
            setCharPulse((p) => p + 1);
            commitProfile(updated);
          }}
          onNavigate={(s) => setScreen(s)}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'cloud_download' && (
        <CloudDownloadPanel onClose={() => setScreen('lobby')} />
      )}

      {screen === 'friends' && (
        <FriendsPanel
          profile={profile}
          party={party}
          onlinePlayers={onlinePlayers}
          friendRequests={friendRequests}
          friendsList={friendsList}
          partyChat={partyChat}
          onSearchPlayers={searchPlayersByCodeOrName}
          onSendFriendRequest={async (target) => {
            await sendFriendRequestDoc(profile, target);
          }}
          onRespondFriendRequest={async (req, decision) => {
            await respondFriendRequestDoc(req, decision);
            if (decision === 'accepted') {
              setFriendsList((prev) => [
                ...prev,
                {
                  uid: req.fromUid,
                  playerCode: 'FRIEND',
                  nickname: req.fromNickname,
                  level: 1,
                  status: 'online',
                  characterId: 'char_kael',
                  rankTier: 'Bronze',
                },
              ]);
            }
          }}
          onInviteToParty={(uid) => multiplayer.inviteToParty(uid)}
          onJoinPartyCode={(pid) => multiplayer.joinParty(pid)}
          onCreateParty={() => multiplayer.createParty()}
          onKickMember={(uid) => multiplayer.kickMember(uid)}
          onSendPartyChat={(txt) => multiplayer.sendPartyChat(txt)}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'profile' && (
        <ProfilePanel
          profile={profile}
          onUpdateNickname={(nick) => commitProfile({ ...profile, nickname: nick })}
          onClaimAchievement={(achId) => {
            const def = ACHIEVEMENTS.find((a) => a.id === achId);
            if (!def || profile.claimedAchievements.includes(achId)) return;
            audioSys.playVictory();
            commitProfile({
              ...profile,
              coins: profile.coins + def.rewardCoins,
              diamonds: profile.diamonds + def.rewardDiamonds,
              claimedAchievements: [...profile.claimedAchievements, achId],
            });
          }}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'mail' && (
        <MailPanel
          mails={mails}
          onClaimMail={async (mail) => {
            if (mail.claimed) return;
            audioSys.playVictory();
            if (!profile.isGuest && mail.id !== 'local_welcome') {
              await claimMailRewardDoc(mail.id);
            } else {
              setMails((prev) => prev.map((m) => (m.id === mail.id ? { ...m, claimed: true } : m)));
            }
            commitProfile({
              ...profile,
              coins: profile.coins + mail.rewardCoins,
              diamonds: profile.diamonds + mail.rewardDiamonds,
            });
          }}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'settings' && (
        <SettingsPanel
          profile={profile}
          onUpdateSettings={(nextSettings: PlayerSettings) => {
            commitProfile({ ...profile, settings: nextSettings });
          }}
          onUpdateHudLayout={(nextLayout: HudLayoutConfig) => {
            commitProfile({ ...profile, hudLayout: nextLayout });
          }}
          onLinkGoogle={() => handleUpgradeProvider('google')}
          onLinkFacebook={() => handleUpgradeProvider('facebook')}
          onLogout={handleLogout}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'matchmaking' && (
        <MatchmakingModal
          mode={mode}
          teamSize={teamSize}
          elapsedSec={matchmakingSec}
          onCancel={() => {
            multiplayer.cancelMatchmaking();
            setScreen('lobby');
          }}
        />
      )}

      {/* 6. Active 3D Battle Royale Simulation & Touch HUD */}
      {isInBattleFamily && (
        <>
          <BattleArena3D
            profile={profile}
            mode={mode}
            teamSize={mode === 'Training Ground' ? 'Solo' : teamSize}
            matchSeed={matchSeed}
            flightPath={flightPath}
            partyMembers={party.members}
            paused={screen !== 'playing'}
            controlBridgeRef={controlBridgeRef}
            remoteCombatantsRef={remoteCombatantsRef}
            takenLootIdsRef={takenLootIdsRef}
            onHudUpdate={setHudSnapshot}
            onMatchEnd={handleMatchEnd}
          />
          {screen === 'playing' && (
            <TouchHudOverlay
              hud={hudSnapshot}
              mode={mode}
              hudLayout={profile.hudLayout}
              settings={profile.settings}
              controlBridgeRef={controlBridgeRef}
              muted={muted}
              onToggleMute={() => {
                const next = !muted;
                setMuted(next);
                audioSys.setMuted(next);
              }}
              onPause={() => {
                document.exitPointerLock?.();
                setScreen('paused');
              }}
            />
          )}
        </>
      )}

      {screen === 'paused' && (
        <PauseModal
          onResume={() => setScreen('playing')}
          onLeave={() => {
            multiplayer.leaveMatch();
            setScreen('lobby');
          }}
        />
      )}

      {screen === 'gameover' && matchResult && (
        <MatchResultModal
          result={matchResult}
          onReturnLobby={() => setScreen('lobby')}
          onPlayAgain={() => setScreen('matchmaking')}
        />
      )}
    </div>
  );
}
