import { GAME_CONFIG } from "../config";
import { STORAGE_KEYS, getString, setString } from "../core/storage";
import { pickRunTracks } from "../game/formulas";
import type { EnemyTier, MusicTrack, PowerUpKind } from "../types";

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}

type EnergyBoltSoundVariant =
  | "normal"
  | "wolfram"
  | "smg"
  | "homing"
  | "detonator"
  | "scatter"
  | "rapid";
type SniperSoundVariant = "normal" | "stardust" | "carpet" | "excavate";
type ElectricSoundVariant = "normal" | "induction" | "highVoltage" | "superconductor" | "miniZap";
type BlastSoundVariant = "detonator" | "bomb" | "thermo" | "fireworks" | "flare";
type WingmanSoundVariant = "normal" | "fusion" | "swarm";
type ArtillerySoundVariant = "lock" | "impact" | "napalm" | "rapid";
type FlashShockSoundVariant = "normal" | "horizon" | "obliterate" | "heavenFall";
type CelestialSoundVariant = "normal" | "crystal" | "memoryRain" | "fadingTears";
type HeatWaveSoundVariant = "normal" | "frost" | "radiation" | "solarWind";
type ScorchFlameSoundVariant = "normal" | "blazing" | "gas" | "raging";
type ArcaneBeamSoundVariant = "normal" | "reflection" | "sweep" | "disintegration";
type SatelliteSoundVariant = "normal" | "antigravity" | "rock" | "nova";
type EmFieldSoundVariant = "pulse" | "surge" | "empStun" | "monarch";
type MagneticWaveSoundVariant = "normal" | "frost" | "bloom" | "polarity";
type VoidRiftSoundVariant = "spawn" | "fracture";
type OverclockSoundVariant = "normal" | "algorithm" | "shortBurst" | "overheat";
type ShieldSoundVariant = "gain" | "break" | "barrier";

export class SoundManager {
  private ctx: AudioContext | null = null;
  muted: boolean;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;

  private readonly baseMusicVolume: number;
  private readonly crossfadeMs: number;
  private readonly syncThresholdSec: number;
  private readonly tracks: MusicTrack[];
  private readonly sfxLastPlayedAt = new Map<string, number>();

  private currentTrack: MusicTrack | null = null;
  private lastTrackId: string | null = null;
  private sessionMenuTrack: MusicTrack | null = null;
  private runPlaylist: MusicTrack[] = [];
  private runPlaylistIndex = 0;
  private normalAudio: HTMLAudioElement | null = null;
  private underscoreAudio: HTMLAudioElement | null = null;
  private isSingleStem = false;
  private pendingSeekSec = 0;
  private menuResumeState: { trackId: string; timeSec: number } | null = null;

  private musicActive = false;
  private musicPaused = false;
  private isBossMusic = false;
  private isInGameRun = false;
  private musicBlend = 0; // 0 = underscore, 1 = normal
  private lastMusicTick = 0;
  private syncTimerId: number | null = null;
  private rafId: number | null = null;
  private playbackMode: "repeat" | "sequential" = "repeat";
  private onTrackChangeCallback: ((track: MusicTrack) => void) | null = null;
  private warmedRunPlaylist: MusicTrack[] = [];
  private readonly preloadedTracks = new Map<
    string,
    { normal: HTMLAudioElement; underscore: HTMLAudioElement | null }
  >();
  private readonly retriedAudio = new WeakSet<HTMLAudioElement>();

  constructor() {
    this.muted = this.loadMutedState();
    this.masterVolume = this.loadVolumeKey(STORAGE_KEYS.SOUND_VOLUME);
    this.musicVolume = this.loadVolumeKey(STORAGE_KEYS.MUSIC_VOLUME);
    this.sfxVolume = this.loadVolumeKey(STORAGE_KEYS.SFX_VOLUME);
    this.playbackMode = this.loadPlaybackMode();

    const musicCfg = GAME_CONFIG.MUSIC;
    this.baseMusicVolume = musicCfg.VOLUME;
    this.crossfadeMs = musicCfg.CROSSFADE_MS;
    this.syncThresholdSec = musicCfg.SYNC_THRESHOLD_SEC;
    this.tracks = musicCfg.TRACKS;

    if (typeof window !== "undefined") {
      const unlockOnGesture = () => {
        this.ensureContext();
        this.resumeActiveAudioIfNeeded();
      };
      // Lắng nghe cả click & touchend vì Safari/iOS và một số trình duyệt mobile không mở khóa HTMLAudio bằng pointerdown.
      window.addEventListener("pointerdown", unlockOnGesture, { capture: true, passive: true });
      window.addEventListener("click", unlockOnGesture, { capture: true, passive: true });
      window.addEventListener("touchend", unlockOnGesture, { capture: true, passive: true });
      window.addEventListener("keydown", unlockOnGesture, { capture: true, passive: true });
    }
  }

  private loadPlaybackMode(): "repeat" | "sequential" {
    const raw = getString(STORAGE_KEYS.MUSIC_PLAYBACK_MODE);
    return raw === "sequential" ? "sequential" : "repeat";
  }

  getPlaybackMode(): "repeat" | "sequential" {
    return this.playbackMode;
  }

  setPlaybackMode(mode: "repeat" | "sequential"): void {
    this.playbackMode = mode;
    setString(STORAGE_KEYS.MUSIC_PLAYBACK_MODE, mode);
    const isLoop = this.isInGameRun || mode === "repeat";
    if (this.normalAudio) this.normalAudio.loop = isLoop;
    if (this.underscoreAudio) this.underscoreAudio.loop = isLoop;
    if (!this.isInGameRun) {
      const currentId = this.currentTrack?.id;
      const isMenuTrack = Boolean(
        currentId && GAME_CONFIG.MUSIC.MENU_TRACKS.some((t) => t.id === currentId)
      );
      if (mode === "repeat" && currentId && isMenuTrack) {
        this.setMenuTrack(currentId);
      } else if (mode === "sequential") {
        setString(STORAGE_KEYS.MENU_MUSIC_PINNED, "0");
      }
    }
  }

  setOnTrackChange(callback: ((track: MusicTrack) => void) | null): void {
    this.onTrackChangeCallback = callback;
  }

  private handleTrackEnded(): void {
    if (this.isInGameRun) return;
    const menuTracks = GAME_CONFIG.MUSIC.MENU_TRACKS;
    const isMenuTrack = menuTracks.some((t) => t.id === this.currentTrack?.id);

    if (isMenuTrack) {
      const currentIndex = menuTracks.findIndex((t) => t.id === this.currentTrack?.id);
      const nextIndex = currentIndex >= 0 ? (currentIndex + 1) % menuTracks.length : 0;
      const nextTrack = menuTracks[nextIndex];
      const started = this.startMenuMusic(nextTrack.id);
      this.onTrackChangeCallback?.(started);
      return;
    }

    if (this.runPlaylist.length > 0) {
      const next = this.advanceRunTrack();
      if (next) {
        this.onTrackChangeCallback?.(next);
        return;
      }
      this.runPlaylistIndex = 0;
      const first = this.runPlaylist[0];
      if (first) {
        const started = this.startMusic(this.isBossMusic, first.id);
        this.onTrackChangeCallback?.(started);
      }
      return;
    }

    const gameTracks = this.tracks;
    const currIdx = gameTracks.findIndex((t) => t.id === this.currentTrack?.id);
    const nextIdx = currIdx >= 0 ? (currIdx + 1) % gameTracks.length : 0;
    const started = this.startMusic(this.isBossMusic, gameTracks[nextIdx].id);
    this.onTrackChangeCallback?.(started);
  }

  private loadVolumeKey(key: string): number {
    const raw = getString(key);
    if (raw === null) return 1;
    const val = parseFloat(raw);
    return Number.isFinite(val) ? Math.max(0, Math.min(1, val)) : 1;
  }

  private configureActiveAudio(audio: HTMLAudioElement): HTMLAudioElement {
    audio.loop = this.isInGameRun || this.playbackMode === "repeat";
    audio.preload = "auto";
    audio.volume = 0;
    audio.muted = this.muted;

    audio.addEventListener("loadedmetadata", () => {
      if (audio !== this.normalAudio && audio !== this.underscoreAudio) return;
      if (this.pendingSeekSec > 0 && audio === this.normalAudio) {
        const targetSec = this.pendingSeekSec;
        this.pendingSeekSec = 0;
        try {
          const maxSec =
            Number.isFinite(audio.duration) && audio.duration > 0.2
              ? audio.duration - 0.1
              : targetSec;
          audio.currentTime = Math.max(0, Math.min(targetSec, maxSec));
        } catch {
          // Bỏ qua nếu không thể tua
        }
      }
      if (!this.isSingleStem && this.musicActive && !this.musicPaused) {
        this.syncTracks(true);
      }
    });

    audio.addEventListener("canplay", () => {
      if (audio !== this.normalAudio && audio !== this.underscoreAudio) return;
      if (!this.musicActive || this.musicPaused) return;
      if (audio.paused) {
        audio.play().catch(() => {});
      }
      if (!this.isSingleStem) {
        this.syncTracks(true);
      }
    });

    audio.addEventListener("error", () => {
      if (audio !== this.normalAudio && audio !== this.underscoreAudio) return;
      if (!this.musicActive || this.musicPaused) return;
      if (this.retriedAudio.has(audio)) return;
      this.retriedAudio.add(audio);
      window.setTimeout(() => {
        if ((audio !== this.normalAudio && audio !== this.underscoreAudio) || !this.musicActive || this.musicPaused) {
          return;
        }
        try {
          audio.load();
          audio.play().catch(() => {});
        } catch {
          // Bỏ qua nếu không thể nạp lại
        }
      }, 600);
    });

    audio.addEventListener("ended", () => {
      if (audio !== this.normalAudio) return;
      if (!this.musicActive || this.musicPaused) return;
      if (!this.isInGameRun && this.playbackMode === "sequential") {
        this.handleTrackEnded();
      } else {
        try {
          audio.currentTime = 0;
          audio.play().catch(() => {});
          if (!this.isSingleStem && this.underscoreAudio) {
            this.underscoreAudio.currentTime = 0;
            if (this.underscoreAudio.paused) this.underscoreAudio.play().catch(() => {});
          }
        } catch {
          // Bỏ qua lỗi phát lại
        }
      }
    });

    return audio;
  }

  private createMusicTrack(src: string): HTMLAudioElement {
    return this.configureActiveAudio(new Audio(src));
  }

  private createPreloadAudio(src: string): HTMLAudioElement {
    const audio = new Audio(src);
    audio.preload = "auto";
    audio.volume = 0;
    audio.muted = true;
    return audio;
  }

  private releaseAudioElement(audio: HTMLAudioElement | null): void {
    if (!audio) return;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }

  private preloadTrack(track: MusicTrack | null | undefined): void {
    if (!track || typeof Audio === "undefined") return;
    if (this.currentTrack?.id === track.id || this.preloadedTracks.has(track.id)) return;

    while (this.preloadedTracks.size >= 2) {
      const oldestKey = this.preloadedTracks.keys().next().value;
      if (!oldestKey) break;
      const oldPair = this.preloadedTracks.get(oldestKey);
      this.preloadedTracks.delete(oldestKey);
      if (oldPair) {
        this.releaseAudioElement(oldPair.normal);
        this.releaseAudioElement(oldPair.underscore);
      }
    }

    const singleStem = track.normalSrc === track.underscoreSrc;
    this.preloadedTracks.set(track.id, {
      normal: this.createPreloadAudio(track.normalSrc),
      underscore: singleStem ? null : this.createPreloadAudio(track.underscoreSrc)
    });
  }

  warmRunMusic(): void {
    if (this.tracks.length === 0) return;
    const avoidId = this.currentTrack?.id ?? this.lastTrackId;
    if (
      this.warmedRunPlaylist.length === 0 ||
      (avoidId && this.warmedRunPlaylist[0]?.id === avoidId && this.tracks.length > 1)
    ) {
      this.warmedRunPlaylist = pickRunTracks(
        this.tracks,
        GAME_CONFIG.MUSIC.RUN_TRACK_COUNT,
        avoidId
      );
    }
    const first = this.warmedRunPlaylist[0];
    if (first) {
      this.preloadTrack(first);
    }
  }

  private disposeAudioPair(): void {
    this.releaseAudioElement(this.normalAudio);
    this.releaseAudioElement(this.underscoreAudio);
    this.normalAudio = null;
    this.underscoreAudio = null;
  }

  private loadTrackPair(track: MusicTrack, resumeTimeSec = 0): void {
    this.disposeAudioPair();
    this.currentTrack = track;
    this.lastTrackId = track.id;
    this.isSingleStem = track.normalSrc === track.underscoreSrc;
    this.pendingSeekSec = resumeTimeSec > 0 ? resumeTimeSec : 0;

    const preloaded = this.preloadedTracks.get(track.id);
    if (preloaded) {
      this.preloadedTracks.delete(track.id);
      this.normalAudio = this.configureActiveAudio(preloaded.normal);
      this.underscoreAudio = this.isSingleStem
        ? null
        : this.configureActiveAudio(
            preloaded.underscore ?? new Audio(track.underscoreSrc)
          );
      if (this.pendingSeekSec > 0 && this.normalAudio.readyState >= 1) {
        const targetSec = this.pendingSeekSec;
        this.pendingSeekSec = 0;
        try {
          const maxSec =
            Number.isFinite(this.normalAudio.duration) && this.normalAudio.duration > 0.2
              ? this.normalAudio.duration - 0.1
              : targetSec;
          this.normalAudio.currentTime = Math.max(0, Math.min(targetSec, maxSec));
        } catch {
          // Bỏ qua nếu không thể tua
        }
      }
      return;
    }

    this.normalAudio = this.createMusicTrack(track.normalSrc);
    this.underscoreAudio = this.isSingleStem ? null : this.createMusicTrack(track.underscoreSrc);
  }

  private snapshotMenuResumePosition(nextTrackId: string): void {
    if (!this.musicActive || !this.currentTrack || !this.normalAudio) return;
    const selectedMenuId = this.getMenuTrack().id;
    if (this.currentTrack.id === selectedMenuId && nextTrackId !== selectedMenuId) {
      const pos = this.normalAudio.currentTime;
      if (Number.isFinite(pos) && pos > 0.25) {
        this.menuResumeState = { trackId: selectedMenuId, timeSec: pos };
      }
    }
  }

  private resumeActiveAudioIfNeeded(): void {
    if (!this.musicActive || this.musicPaused || !this.normalAudio) return;
    this.applyMusicVolumes();
    if (this.isSingleStem || !this.underscoreAudio) {
      if (this.normalAudio.paused) {
        this.normalAudio.play().catch(() => {});
      }
      return;
    }
    this.syncTracks(true);
    if (this.normalAudio.paused) this.normalAudio.play().catch(() => {});
    if (this.underscoreAudio.paused) this.underscoreAudio.play().catch(() => {});
    this.startMusicLoop();
  }

  getTrackById(trackId: string | null): MusicTrack | null {
    if (!trackId) return null;
    return this.tracks.find((t) => t.id === trackId) ?? null;
  }

  selectRandomTrack(): MusicTrack {
    if (this.tracks.length === 1) return this.tracks[0];
    const candidates = this.tracks.filter((t) => t.id !== this.lastTrackId);
    const pool = candidates.length > 0 ? candidates : this.tracks;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  getMenuTracks(): readonly MusicTrack[] {
    return GAME_CONFIG.MUSIC.MENU_TRACKS;
  }

  getInGameTracks(): readonly MusicTrack[] {
    return this.tracks;
  }

  private isMenuMusicPinned(): boolean {
    return getString(STORAGE_KEYS.MENU_MUSIC_PINNED) === "1";
  }

  private pickRandomMenuTrack(avoidId: string | null = null): MusicTrack {
    const menuTracks = GAME_CONFIG.MUSIC.MENU_TRACKS;
    if (menuTracks.length <= 1) return menuTracks[0];
    const candidates = avoidId ? menuTracks.filter((t) => t.id !== avoidId) : menuTracks;
    const pool = candidates.length > 0 ? candidates : menuTracks;
    return pool[Math.floor(Math.random() * pool.length)] || menuTracks[0];
  }

  getMenuTrack(): MusicTrack {
    const menuTracks = GAME_CONFIG.MUSIC.MENU_TRACKS;
    if (this.isMenuMusicPinned()) {
      const savedId = getString(STORAGE_KEYS.MENU_MUSIC_ID);
      if (savedId) {
        const found = menuTracks.find((t) => t.id === savedId);
        if (found) {
          this.sessionMenuTrack = found;
          return found;
        }
      }
    }
    if (this.sessionMenuTrack) {
      return this.sessionMenuTrack;
    }
    const lastId = getString(STORAGE_KEYS.MENU_MUSIC_ID);
    const randomTrack = this.pickRandomMenuTrack(lastId);
    this.sessionMenuTrack = randomTrack;
    setString(STORAGE_KEYS.MENU_MUSIC_ID, randomTrack.id);
    return randomTrack;
  }

  setMenuTrack(trackId: string): MusicTrack | null {
    const menuTracks = GAME_CONFIG.MUSIC.MENU_TRACKS;
    const found = menuTracks.find((t) => t.id === trackId);
    if (!found) return null;
    this.sessionMenuTrack = found;
    setString(STORAGE_KEYS.MENU_MUSIC_ID, found.id);
    setString(STORAGE_KEYS.MENU_MUSIC_PINNED, "1");
    if (this.menuResumeState && this.menuResumeState.trackId !== found.id) {
      this.menuResumeState = null;
    }
    return found;
  }

  setRandomMenuTrackMode(): MusicTrack {
    setString(STORAGE_KEYS.MENU_MUSIC_PINNED, "0");
    this.menuResumeState = null;
    const avoidId = this.currentTrack?.id ?? getString(STORAGE_KEYS.MENU_MUSIC_ID);
    const randomTrack = this.pickRandomMenuTrack(avoidId);
    this.sessionMenuTrack = randomTrack;
    setString(STORAGE_KEYS.MENU_MUSIC_ID, randomTrack.id);
    return this.startMenuMusic(randomTrack.id);
  }

  getCurrentTrackId(): string | null {
    return this.musicActive && this.currentTrack ? this.currentTrack.id : null;
  }

  playMenuTrack(trackId: string): MusicTrack {
    if (this.playbackMode === "repeat") {
      this.setMenuTrack(trackId);
    } else {
      setString(STORAGE_KEYS.MENU_MUSIC_PINNED, "0");
    }
    return this.startMenuMusic(trackId);
  }

  startMenuMusic(trackId?: string): MusicTrack {
    this.isInGameRun = false;
    this.runPlaylist = [];
    this.runPlaylistIndex = 0;
    const explicit = trackId
      ? GAME_CONFIG.MUSIC.MENU_TRACKS.find((t) => t.id === trackId) ?? null
      : null;
    const track = explicit || this.getMenuTrack();
    if (explicit) {
      this.sessionMenuTrack = explicit;
      setString(STORAGE_KEYS.MENU_MUSIC_ID, explicit.id);
    }

    // Nhạc thông minh: bài đang chọn đã/đang phát thì không nạp lại hay tua về đầu
    if (this.musicActive && this.currentTrack?.id === track.id && this.normalAudio) {
      const shouldLoop = this.playbackMode === "repeat";
      this.normalAudio.loop = shouldLoop;
      if (this.underscoreAudio) this.underscoreAudio.loop = shouldLoop;
      this.musicPaused = false;
      this.isBossMusic = false;
      this.musicBlend = 1;
      this.applyMusicVolumes();
      this.resumeActiveAudioIfNeeded();
      if (this.isSingleStem) this.stopMusicLoop();
      return this.currentTrack;
    }

    this.snapshotMenuResumePosition(track.id);
    const resumeAtSec =
      this.menuResumeState && this.menuResumeState.trackId === track.id
        ? this.menuResumeState.timeSec
        : 0;
    if (this.menuResumeState?.trackId === track.id) {
      this.menuResumeState = null;
    }

    this.loadTrackPair(track, resumeAtSec);
    this.musicActive = true;
    this.musicPaused = false;
    this.isBossMusic = false;
    this.musicBlend = 1;

    if (resumeAtSec <= 0) {
      try {
        if (this.normalAudio) this.normalAudio.currentTime = 0;
        if (this.underscoreAudio) this.underscoreAudio.currentTime = 0;
      } catch {
        // Bỏ qua nếu metadata chưa nạp
      }
    }

    this.applyMusicVolumes();
    this.normalAudio?.play().catch(() => {});
    if (!this.isSingleStem) {
      this.underscoreAudio?.play().catch(() => {});
    }
    this.stopMusicLoop();

    if (this.playbackMode === "sequential") {
      const menuTracks = GAME_CONFIG.MUSIC.MENU_TRACKS;
      const idx = menuTracks.findIndex((t) => t.id === track.id);
      if (idx >= 0 && menuTracks.length > 1) {
        this.preloadTrack(menuTracks[(idx + 1) % menuTracks.length]);
      }
    }
    return track;
  }

  previewGameTrack(trackId: string, isBossVariant = true): MusicTrack | null {
    const track = this.getTrackById(trackId);
    if (!track) return null;

    this.isInGameRun = false;
    this.runPlaylist = [];
    this.runPlaylistIndex = 0;

    if (this.musicActive && this.currentTrack?.id === track.id && this.normalAudio) {
      const shouldLoop = this.playbackMode === "repeat";
      this.normalAudio.loop = shouldLoop;
      if (this.underscoreAudio) this.underscoreAudio.loop = shouldLoop;
      this.musicPaused = false;
      this.setBossMusic(isBossVariant);
      this.applyMusicVolumes();
      this.resumeActiveAudioIfNeeded();
      return this.currentTrack;
    }

    this.snapshotMenuResumePosition(track.id);
    return this.startMusic(isBossVariant, track.id);
  }

  getTrackByIdAny(trackId: string): MusicTrack | null {
    return (
      this.tracks.find((t) => t.id === trackId) ||
      GAME_CONFIG.MUSIC.MENU_TRACKS.find((t) => t.id === trackId) ||
      null
    );
  }

  startRunMusic(
    trackCount = GAME_CONFIG.MUSIC.RUN_TRACK_COUNT,
    isBossActive = false
  ): MusicTrack {
    this.menuResumeState = null;
    this.isInGameRun = true;
    if (this.warmedRunPlaylist.length > 0 && trackCount === GAME_CONFIG.MUSIC.RUN_TRACK_COUNT) {
      this.runPlaylist = this.warmedRunPlaylist;
      this.warmedRunPlaylist = [];
    } else {
      this.warmedRunPlaylist = [];
      this.runPlaylist = pickRunTracks(this.tracks, trackCount, this.lastTrackId);
    }
    this.runPlaylistIndex = 0;
    const first = this.runPlaylist[0];
    const started = this.startMusic(isBossActive, first ? first.id : null);
    if (this.runPlaylist.length > 1) {
      this.preloadTrack(this.runPlaylist[1]);
    }
    return started;
  }

  advanceRunTrack(): MusicTrack | null {
    if (!this.isInGameRun || this.tracks.length === 0) {
      this.setBossMusic(false);
      return null;
    }
    if (this.runPlaylistIndex + 1 < this.runPlaylist.length) {
      this.runPlaylistIndex += 1;
      const nextTrack = this.runPlaylist[this.runPlaylistIndex];
      const started = this.startMusic(false, nextTrack.id);
      if (this.runPlaylistIndex + 1 < this.runPlaylist.length) {
        this.preloadTrack(this.runPlaylist[this.runPlaylistIndex + 1]);
      }
      return started;
    }
    this.runPlaylist = pickRunTracks(
      this.tracks,
      GAME_CONFIG.MUSIC.RUN_TRACK_COUNT,
      this.currentTrack?.id ?? this.lastTrackId
    );
    this.runPlaylistIndex = 0;
    const nextTrack = this.runPlaylist[0];
    if (!nextTrack) {
      this.setBossMusic(false);
      return null;
    }
    const started = this.startMusic(false, nextTrack.id);
    if (this.runPlaylist.length > 1) {
      this.preloadTrack(this.runPlaylist[1]);
    }
    return started;
  }

  getCurrentTrackTitle(): string {
    return this.currentTrack ? this.currentTrack.title : "";
  }

  private applyMusicVolumes(): void {
    if (!this.normalAudio) return;
    const effectiveMusicVol = this.baseMusicVolume * this.masterVolume * this.musicVolume;
    if (this.isSingleStem || !this.underscoreAudio) {
      this.normalAudio.volume = Math.max(0, Math.min(1, effectiveMusicVol));
      this.normalAudio.muted = this.muted;
      return;
    }
    const normalVol = Math.max(0, Math.min(1, effectiveMusicVol * this.musicBlend));
    const underVol = Math.max(0, Math.min(1, effectiveMusicVol * (1 - this.musicBlend)));
    this.normalAudio.volume = normalVol;
    this.underscoreAudio.volume = underVol;
    this.normalAudio.muted = this.muted;
    this.underscoreAudio.muted = this.muted;
  }

  setMasterVolume(vol01: number): number {
    this.masterVolume = Math.max(0, Math.min(1, vol01));
    setString(STORAGE_KEYS.SOUND_VOLUME, String(this.masterVolume));
    this.applyMusicVolumes();
    return this.masterVolume;
  }

  setMusicVolume(vol01: number): number {
    this.musicVolume = Math.max(0, Math.min(1, vol01));
    setString(STORAGE_KEYS.MUSIC_VOLUME, String(this.musicVolume));
    this.applyMusicVolumes();
    return this.musicVolume;
  }

  setSfxVolume(vol01: number): number {
    this.sfxVolume = Math.max(0, Math.min(1, vol01));
    setString(STORAGE_KEYS.SFX_VOLUME, String(this.sfxVolume));
    return this.sfxVolume;
  }

  private syncTracks(forceTargetToActive = true): void {
    if (this.isSingleStem || !this.normalAudio || !this.underscoreAudio) return;
    const active = this.isBossMusic ? this.normalAudio : this.underscoreAudio;
    const inactive = this.isBossMusic ? this.underscoreAudio : this.normalAudio;

    // Chỉ đồng bộ khi cả hai stem đã nạp đủ buffer để phát (HAVE_FUTURE_DATA) và đang chạy, tránh ép Range request lại gây trễ.
    if (active.readyState < 3 || inactive.readyState < 3) return;
    if (active.paused || inactive.paused) return;

    const drift = Math.abs(active.currentTime - inactive.currentTime);
    if (drift > this.syncThresholdSec) {
      if (forceTargetToActive) {
        inactive.currentTime = active.currentTime;
      } else {
        active.currentTime = inactive.currentTime;
      }
    }
  }

  private startMusicLoop(): void {
    if (this.isSingleStem || !this.normalAudio || !this.underscoreAudio) {
      this.stopMusicLoop();
      return;
    }
    if (this.syncTimerId === null) {
      this.syncTimerId = window.setInterval(() => {
        if (!this.musicActive || this.musicPaused || this.isSingleStem) {
          this.stopMusicLoop();
          return;
        }
        if (this.normalAudio?.paused && this.normalAudio.readyState >= 3) {
          this.normalAudio.play().catch(() => {});
        }
        if (this.underscoreAudio?.paused && this.underscoreAudio.readyState >= 3) {
          this.underscoreAudio.play().catch(() => {});
        }
        this.syncTracks(true);
      }, 500);
    }

    const targetBlend = this.isBossMusic ? 1 : 0;
    if (this.musicBlend === targetBlend || this.rafId !== null) return;

    this.lastMusicTick = performance.now();
    const tick = (now: number) => {
      if (!this.musicActive || this.musicPaused || this.isSingleStem) {
        this.rafId = null;
        return;
      }

      const dtMs = Math.min(100, Math.max(0, now - this.lastMusicTick));
      this.lastMusicTick = now;

      const desiredBlend = this.isBossMusic ? 1 : 0;
      if (this.musicBlend !== desiredBlend) {
        const step = this.crossfadeMs > 0 ? dtMs / this.crossfadeMs : 1;
        if (this.musicBlend < desiredBlend) {
          this.musicBlend = Math.min(desiredBlend, this.musicBlend + step);
        } else {
          this.musicBlend = Math.max(desiredBlend, this.musicBlend - step);
        }
        this.applyMusicVolumes();
      }

      if (this.musicBlend !== desiredBlend) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.rafId = null;
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopMusicLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.syncTimerId !== null) {
      window.clearInterval(this.syncTimerId);
      this.syncTimerId = null;
    }
  }

  startMusic(isBossActive = false, trackId: string | null = null): MusicTrack {
    const track = this.getTrackById(trackId) || this.selectRandomTrack();
    this.loadTrackPair(track);

    this.musicActive = true;
    this.musicPaused = false;
    this.isBossMusic = Boolean(isBossActive);
    this.musicBlend = this.isSingleStem || this.isBossMusic ? 1 : 0;

    try {
      if (this.normalAudio) this.normalAudio.currentTime = 0;
      if (this.underscoreAudio) this.underscoreAudio.currentTime = 0;
    } catch {
      // Bỏ qua nếu metadata chưa nạp xong
    }

    this.applyMusicVolumes();
    this.normalAudio?.play().catch(() => {});
    if (!this.isSingleStem) {
      this.underscoreAudio?.play().catch(() => {});
    }
    this.startMusicLoop();
    return track;
  }

  setBossMusic(isBossActive: boolean): void {
    if (this.isSingleStem) return;
    const nextState = Boolean(isBossActive);
    if (this.isBossMusic === nextState) return;

    if (this.normalAudio && this.underscoreAudio) {
      const prevActive = this.isBossMusic ? this.normalAudio : this.underscoreAudio;
      const nextActive = nextState ? this.normalAudio : this.underscoreAudio;
      if (prevActive.readyState >= 1 && nextActive.readyState >= 1) {
        if (Math.abs(prevActive.currentTime - nextActive.currentTime) > 0.02) {
          nextActive.currentTime = prevActive.currentTime;
        }
      }
    }

    this.isBossMusic = nextState;
    if (this.musicActive && !this.musicPaused && this.normalAudio && this.underscoreAudio) {
      if (this.normalAudio.paused) this.normalAudio.play().catch(() => {});
      if (this.underscoreAudio.paused) this.underscoreAudio.play().catch(() => {});
      this.startMusicLoop();
    }
  }

  pauseMusic(): void {
    if (!this.musicActive || this.musicPaused) return;
    this.musicPaused = true;
    this.stopMusicLoop();
    this.normalAudio?.pause();
    this.underscoreAudio?.pause();
  }

  resumeMusic(): void {
    if (!this.musicActive || !this.musicPaused || !this.normalAudio) return;
    if (!this.isSingleStem && !this.underscoreAudio) return;
    this.musicPaused = false;
    this.applyMusicVolumes();
    this.resumeActiveAudioIfNeeded();
  }

  stopMusic(): void {
    this.musicActive = false;
    this.musicPaused = false;
    this.isInGameRun = false;
    this.pendingSeekSec = 0;
    this.runPlaylist = [];
    this.runPlaylistIndex = 0;
    this.stopMusicLoop();
    for (const audio of [this.normalAudio, this.underscoreAudio]) {
      if (!audio) continue;
      audio.pause();
      try {
        audio.currentTime = 0;
      } catch {
        // Bỏ qua nếu chưa sẵn sàng
      }
    }
  }

  loadMutedState(): boolean {
    return getString(STORAGE_KEYS.SOUND_MUTED) === "1";
  }

  saveMutedState(): void {
    setString(STORAGE_KEYS.SOUND_MUTED, this.muted ? "1" : "0");
  }

  ensureContext(): AudioContext | null {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    this.saveMutedState();
    this.applyMusicVolumes();
    if (!this.muted) {
      this.ensureContext();
      this.resumeActiveAudioIfNeeded();
    }
    return this.muted;
  }

  private getEffectiveSfxScale(): number {
    return this.muted ? 0 : this.masterVolume * this.sfxVolume;
  }

  private canPlaySfx(tag: string, minIntervalMs: number): boolean {
    const now = performance.now();
    const last = this.sfxLastPlayedAt.get(tag) ?? -Infinity;
    if (now - last < minIntervalMs) return false;
    this.sfxLastPlayedAt.set(tag, now);
    return true;
  }

  private jitter(spread = 0.08): number {
    return 1 + (Math.random() * 2 - 1) * spread;
  }

  playTone(
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    durationSec: number,
    volume = 0.08,
    delaySec = 0
  ): void {
    const sfxScale = this.getEffectiveSfxScale();
    if (sfxScale <= 0.001) return;
    const effectiveVol = volume * sfxScale;
    if (effectiveVol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, startFreq), now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + durationSec);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(Math.max(0.0001, effectiveVol), now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.01);
    } catch {
      // Bỏ qua lỗi audio nếu trình duyệt chưa cho phát
    }
  }

  // Hiệu ứng âm thanh UI kiểu Sci-Fi Arcade
  playUIHover(): void {
    this.playTone("sine", 920, 1180, 0.035, 0.025);
  }

  playUIClick(): void {
    this.playTone("triangle", 640, 960, 0.055, 0.05);
  }

  playUIBack(): void {
    this.playTone("triangle", 540, 340, 0.06, 0.045);
  }

  // ===== Âm thanh 6 kỹ năng (Juice-2: tái sử dụng synth gọn, biến thiên cao độ nhẹ, chặn chồng tiếng) =====
  playSkillEnergyBolt(variant: EnergyBoltSoundVariant): void {
    if (!this.canPlaySfx("skill_bolt", 25)) return;
    const p = this.jitter(0.06);
    if (variant === "wolfram") {
      this.playTone("sawtooth", 500 * p, 140 * p, 0.08, 0.048);
      this.playTone("sine", 920 * p, 260 * p, 0.05, 0.03);
      return;
    }
    if (variant === "detonator") {
      this.playTone("square", 460 * p, 150 * p, 0.075, 0.05);
      return;
    }
    if (variant === "smg" || variant === "rapid") {
      this.playTone("square", 760 * p, 280 * p, 0.048, 0.038);
      return;
    }
    if (variant === "scatter") {
      this.playTone("square", 590 * p, 200 * p, 0.07, 0.046);
      return;
    }
    this.playTone("square", 660 * p, 220 * p, 0.062, 0.046);
  }

  playSkillSniper(variant: SniperSoundVariant): void {
    const p = this.jitter(0.05);
    if (variant === "excavate") {
      this.playTone("sawtooth", 240 * p, 65 * p, 0.24, 0.085);
      this.playTone("sine", 1120 * p, 220 * p, 0.16, 0.065);
      this.playNoiseBurst(0.24, 1100, 120, 0.1);
      return;
    }
    if (variant === "carpet") {
      if (!this.canPlaySfx("skill_sniper_carpet", 35)) return;
      this.playTone("triangle", 960 * p, 260 * p, 0.07, 0.045);
      this.playNoiseBurst(0.11, 1300, 180, 0.06);
      return;
    }
    if (!this.canPlaySfx("skill_sniper", 35)) return;
    if (variant === "stardust") {
      this.playTone("sine", 1280 * p, 420 * p, 0.08, 0.048);
      this.playTone("triangle", 820 * p, 300 * p, 0.06, 0.036);
      return;
    }
    this.playTone("sine", 1160 * p, 320 * p, 0.09, 0.055);
    this.playTone("triangle", 540 * p, 180 * p, 0.07, 0.04);
  }

  playSkillElectric(variant: ElectricSoundVariant): void {
    const p = this.jitter(0.09);
    if (variant === "miniZap") {
      if (!this.canPlaySfx("skill_minizap", 55)) return;
      this.playTone("sawtooth", 1380 * p, 520 * p, 0.042, 0.028);
      return;
    }
    if (variant === "superconductor") {
      if (!this.canPlaySfx("skill_elec_super", 40)) return;
      this.playNoiseBurst(0.12, 1900, 460, 0.065, "bandpass");
      this.playTone("sawtooth", 520 * p, 155 * p, 0.11, 0.05);
      return;
    }
    if (!this.canPlaySfx("skill_elec", 35)) return;
    this.playNoiseBurst(0.085, 2200, 650, 0.05, "bandpass");
    this.playTone("sawtooth", 860 * p, 280 * p, 0.068, 0.038);
  }

  playSkillFireBombLaunch(isThermo = false): void {
    if (!this.canPlaySfx("skill_bomb_launch", 35)) return;
    const p = this.jitter(0.06);
    if (isThermo) {
      this.playTone("triangle", 250 * p, 90 * p, 0.14, 0.07);
      return;
    }
    this.playTone("triangle", 340 * p, 125 * p, 0.085, 0.05);
  }

  playSkillBlast(variant: BlastSoundVariant): void {
    const p = this.jitter(0.08);
    if (variant === "thermo") {
      if (!this.canPlaySfx("skill_blast_thermo", 45)) return;
      this.playNoiseBurst(0.32, 950, 95, 0.12);
      this.playTone("sawtooth", 145 * p, 45 * p, 0.28, 0.075);
      return;
    }
    if (variant === "detonator" || variant === "fireworks") {
      if (!this.canPlaySfx("skill_blast_pop", 35)) return;
      this.playNoiseBurst(0.11, 1450, 190, 0.06);
      this.playTone("triangle", 250 * p, 85 * p, 0.09, 0.042);
      return;
    }
    if (!this.canPlaySfx("skill_blast_bomb", 40)) return;
    this.playNoiseBurst(0.16, 1150, 130, 0.08);
    this.playTone("sawtooth", 180 * p, 58 * p, 0.14, 0.048);
  }

  playSkillWingman(variant: WingmanSoundVariant): void {
    const p = this.jitter(0.08);
    if (variant === "swarm") {
      if (!this.canPlaySfx("skill_wingman_swarm", 45)) return;
      this.playTone("sine", 420 * p, 780 * p, 0.07, 0.038);
      return;
    }
    if (!this.canPlaySfx("skill_wingman", 35)) return;
    if (variant === "fusion") {
      this.playTone("triangle", 880 * p, 440 * p, 0.04, 0.034);
      return;
    }
    this.playTone("triangle", 960 * p, 480 * p, 0.048, 0.036);
  }

  playSkillEnergyOrb(): void {
    if (!this.canPlaySfx("skill_orb", 45)) return;
    const p = this.jitter(0.07);
    this.playTone("sine", 520 * p, 820 * p, 0.075, 0.042);
  }

  playSkillArtillery(variant: ArtillerySoundVariant): void {
    const p = this.jitter(0.06);
    if (variant === "lock") {
      if (!this.canPlaySfx("skill_artillery_lock", 65)) return;
      this.playTone("sine", 1040 * p, 1460 * p, 0.06, 0.032);
      return;
    }
    if (variant === "napalm") {
      if (!this.canPlaySfx("skill_artillery_napalm", 55)) return;
      this.playNoiseBurst(0.36, 900, 85, 0.13);
      this.playTone("sawtooth", 135 * p, 42 * p, 0.3, 0.085);
      return;
    }
    if (!this.canPlaySfx("skill_artillery_hit", 45)) return;
    this.playNoiseBurst(0.2, 1150, 120, variant === "rapid" ? 0.085 : 0.095);
    this.playTone("sawtooth", 190 * p, 56 * p, 0.16, 0.056);
  }

  playSkillFlashShock(variant: FlashShockSoundVariant): void {
    const p = this.jitter(0.06);
    if (variant === "heavenFall") {
      if (!this.canPlaySfx("skill_flash_slash", 40)) return;
      this.playNoiseBurst(0.11, 2600, 720, 0.065, "bandpass");
      this.playTone("sawtooth", 960 * p, 180 * p, 0.095, 0.06);
      return;
    }
    if (variant === "obliterate") {
      if (!this.canPlaySfx("skill_flash_oblit", 50)) return;
      this.playNoiseBurst(0.15, 2200, 480, 0.06, "bandpass");
      this.playTone("triangle", 640 * p, 1180 * p, 0.12, 0.05);
      return;
    }
    if (!this.canPlaySfx("skill_flash_sweep", 70)) return;
    if (variant === "horizon") {
      this.playNoiseBurst(0.24, 2400, 420, 0.08, "bandpass");
      this.playTone("sine", 780 * p, 1480 * p, 0.2, 0.062);
      this.playTone("triangle", 320 * p, 120 * p, 0.18, 0.05);
      return;
    }
    this.playNoiseBurst(0.2, 2000, 380, 0.065, "bandpass");
    this.playTone("sine", 620 * p, 1240 * p, 0.17, 0.052);
  }

  playSkillCelestial(variant: CelestialSoundVariant): void {
    if (!this.canPlaySfx("skill_celestial", 38)) return;
    const p = this.jitter(0.08);
    if (variant === "crystal") {
      this.playTone("sine", 980 * p, 1480 * p, 0.09, 0.045);
      this.playTone("triangle", 520 * p, 180 * p, 0.1, 0.04);
      return;
    }
    if (variant === "memoryRain") {
      this.playTone("sine", 1180 * p, 660 * p, 0.14, 0.048);
      this.playTone("triangle", 880 * p, 440 * p, 0.12, 0.032, 0.03);
      return;
    }
    if (variant === "fadingTears") {
      this.playNoiseBurst(0.14, 1300, 170, 0.065);
      this.playTone("sawtooth", 310 * p, 95 * p, 0.12, 0.042);
      return;
    }
    this.playNoiseBurst(0.11, 1450, 210, 0.055);
    this.playTone("triangle", 420 * p, 120 * p, 0.095, 0.04);
  }

  playSkillHeatWave(variant: HeatWaveSoundVariant): void {
    if (!this.canPlaySfx("skill_heatwave", 65)) return;
    const p = this.jitter(0.06);
    if (variant === "frost") {
      this.playNoiseBurst(0.22, 2400, 620, 0.062, "bandpass");
      this.playTone("sine", 860 * p, 420 * p, 0.16, 0.048);
      return;
    }
    if (variant === "solarWind") {
      this.playNoiseBurst(0.32, 1600, 180, 0.11);
      this.playTone("sawtooth", 260 * p, 72 * p, 0.28, 0.07);
      return;
    }
    this.playNoiseBurst(0.18, 1750, 320, variant === "radiation" ? 0.065 : 0.075, "bandpass");
    this.playTone("sawtooth", 340 * p, 120 * p, 0.15, 0.045);
  }

  playSkillScorchFlame(variant: ScorchFlameSoundVariant): void {
    if (!this.canPlaySfx("skill_flame", 115)) return;
    const p = this.jitter(0.09);
    if (variant === "raging") {
      this.playNoiseBurst(0.16, 1050, 240, 0.078);
      this.playTone("sawtooth", 190 * p, 95 * p, 0.11, 0.042);
      return;
    }
    if (variant === "gas") {
      this.playNoiseBurst(0.14, 1650, 480, 0.058, "bandpass");
      return;
    }
    this.playNoiseBurst(0.14, 1150, 290, variant === "blazing" ? 0.065 : 0.054);
  }

  playSkillArcaneBeam(variant: ArcaneBeamSoundVariant): void {
    if (!this.canPlaySfx("skill_arcane_beam", 90)) return;
    const p = this.jitter(0.05);
    if (variant === "sweep") {
      this.playTone("sawtooth", 520 * p, 980 * p, 0.24, 0.042);
      this.playNoiseBurst(0.18, 2200, 650, 0.045, "bandpass");
      return;
    }
    if (variant === "reflection") {
      this.playTone("triangle", 820 * p, 1340 * p, 0.16, 0.048);
      this.playTone("sine", 420 * p, 640 * p, 0.18, 0.04);
      return;
    }
    if (variant === "disintegration") {
      this.playTone("sawtooth", 680 * p, 310 * p, 0.15, 0.042);
      return;
    }
    this.playTone("sine", 620 * p, 920 * p, 0.2, 0.046);
    this.playTone("triangle", 310 * p, 460 * p, 0.16, 0.03);
  }

  playSkillSatellite(variant: SatelliteSoundVariant): void {
    if (!this.canPlaySfx("skill_satellite", 65)) return;
    const p = this.jitter(0.07);
    if (variant === "nova") {
      this.playTone("sawtooth", 240 * p, 460 * p, 0.28, 0.056);
      this.playNoiseBurst(0.24, 1400, 260, 0.065, "bandpass");
      return;
    }
    if (variant === "rock") {
      this.playNoiseBurst(0.08, 1200, 320, 0.048);
      this.playTone("triangle", 320 * p, 160 * p, 0.08, 0.038);
      return;
    }
    this.playTone("sine", 540 * p, variant === "antigravity" ? 860 * p : 720 * p, 0.11, 0.04);
  }

  playSkillEmField(variant: EmFieldSoundVariant): void {
    if (variant === "empStun") {
      if (!this.canPlaySfx("skill_em_stun", 75)) return;
      const p = this.jitter(0.08);
      this.playTone("square", 980 * p, 260 * p, 0.09, 0.04);
      this.playNoiseBurst(0.08, 2800, 900, 0.042, "bandpass");
      return;
    }
    if (variant === "surge") {
      if (!this.canPlaySfx("skill_em_surge", 180)) return;
      const p = this.jitter(0.05);
      this.playTone("sawtooth", 220 * p, 520 * p, 0.2, 0.05);
      this.playNoiseBurst(0.16, 2000, 420, 0.052, "bandpass");
      return;
    }
    if (variant === "monarch") {
      if (!this.canPlaySfx("skill_em_monarch", 80)) return;
      const p = this.jitter(0.05);
      this.playTone("triangle", 460 * p, 920 * p, 0.12, 0.045);
      return;
    }
    if (!this.canPlaySfx("skill_em_pulse", 180)) return;
    this.playTone("sine", 340 * this.jitter(0.06), 240, 0.08, 0.025);
  }

  playSkillMagneticWave(variant: MagneticWaveSoundVariant): void {
    if (!this.canPlaySfx("skill_mag_wave", 120)) return;
    const p = this.jitter(0.06);
    if (variant === "frost") {
      this.playTone("triangle", 760 * p, 260 * p, 0.2, 0.048);
      this.playNoiseBurst(0.16, 2800, 900, 0.048, "bandpass");
      return;
    }
    if (variant === "bloom") {
      this.playTone("sawtooth", 210 * p, 480 * p, 0.18, 0.046);
      this.playNoiseBurst(0.14, 1600, 320, 0.052, "bandpass");
      return;
    }
    if (variant === "polarity") {
      this.playTone("square", 320 * p, 110 * p, 0.18, 0.042);
      this.playNoiseBurst(0.12, 1200, 260, 0.05);
      return;
    }
    this.playTone("sine", 260 * p, 88 * p, 0.22, 0.06);
    this.playNoiseBurst(0.14, 1400, 300, 0.042, "bandpass");
  }

  playSkillVoidRift(variant: VoidRiftSoundVariant): void {
    if (!this.canPlaySfx("skill_void_rift", 160)) return;
    const p = this.jitter(0.05);
    if (variant === "fracture") {
      this.playTone("sawtooth", 140 * p, 58 * p, 0.34, 0.058);
      this.playNoiseBurst(0.24, 980, 180, 0.058, "bandpass");
      return;
    }
    this.playTone("triangle", 190 * p, 92 * p, 0.26, 0.048);
    this.playNoiseBurst(0.16, 760, 220, 0.036, "bandpass");
  }

  playSkillOverclock(variant: OverclockSoundVariant): void {
    if (!this.canPlaySfx("skill_overclock", 220)) return;
    const p = this.jitter(0.04);
    if (variant === "overheat") {
      this.playTone("sawtooth", 240 * p, 680 * p, 0.26, 0.052);
      this.playTone("triangle", 360 * p, 960 * p, 0.22, 0.036);
      return;
    }
    if (variant === "shortBurst") {
      this.playTone("square", 320 * p, 840 * p, 0.16, 0.04);
      return;
    }
    if (variant === "algorithm") {
      this.playTone("sine", 480 * p, 960 * p, 0.22, 0.046);
      this.playTone("triangle", 720 * p, 1280 * p, 0.14, 0.03);
      return;
    }
    this.playTone("triangle", 300 * p, 640 * p, 0.2, 0.048);
  }

  playSkillShield(variant: ShieldSoundVariant): void {
    if (!this.canPlaySfx(`skill_shield_${variant}`, 120)) return;
    const p = this.jitter(0.05);
    if (variant === "gain") {
      this.playTone("sine", 420 * p, 780 * p, 0.18, 0.046);
      return;
    }
    if (variant === "barrier") {
      this.playTone("triangle", 680 * p, 1220 * p, 0.22, 0.055);
      this.playNoiseBurst(0.16, 2600, 720, 0.05, "bandpass");
      return;
    }
    this.playTone("sawtooth", 560 * p, 180 * p, 0.16, 0.05);
    this.playNoiseBurst(0.12, 2200, 520, 0.048, "bandpass");
  }

  // ===== Âm trúng đòn & hạ địch theo cỡ sát thương / bậc quái (không âm chí mạng) =====
  playHit(damageRatio = 1): void {
    if (!this.canPlaySfx("hit", 30)) return;
    const p = this.jitter(0.08);
    if (damageRatio > 10) {
      this.playTone("triangle", 240 * p, 75 * p, 0.085, 0.072);
      this.playTone("sine", 120 * p, 55 * p, 0.07, 0.05);
      return;
    }
    if (damageRatio > 4) {
      this.playTone("triangle", 280 * p, 95 * p, 0.065, 0.065);
      return;
    }
    if (damageRatio > 1.5) {
      this.playTone("triangle", 330 * p, 130 * p, 0.052, 0.058);
      return;
    }
    this.playTone("triangle", 380 * p, 165 * p, 0.042, 0.048);
  }

  playEnemyDeath(tier: EnemyTier): void {
    if (tier === "boss") {
      this.playExplosion(true);
      return;
    }
    if (!this.canPlaySfx("enemy_death", 32)) return;
    const p = this.jitter(0.1);
    if (tier === "super") {
      this.playNoiseBurst(0.28, 1000, 95, 0.125);
      this.playTone("sawtooth", 150 * p, 42 * p, 0.28, 0.08);
      return;
    }
    if (tier === "elite") {
      this.playNoiseBurst(0.22, 1100, 105, 0.11);
      this.playTone("sawtooth", 165 * p, 44 * p, 0.22, 0.07);
      return;
    }
    this.playNoiseBurst(0.18, 1200 * p, 110, 0.095);
    this.playTone("sawtooth", 180 * p, 42 * p, 0.18, 0.06);
  }

  // GĐ4 (§8.1): âm "tink" giòn khi nhặt hạt EXP, cao độ tăng theo chuỗi nhặt liên tiếp (đã giới hạn).
  playExpPickup(chainCount: number): void {
    const maxChain = GAME_CONFIG.EXP_ORBS.PICKUP_CHAIN_MAX;
    const clamped = Math.max(0, Math.min(maxChain, Math.floor(chainCount)));
    const baseFreq = 780 * Math.pow(2, clamped / maxChain);
    this.playTone("sine", baseFreq, baseFreq * 1.35, 0.065, 0.055);
  }

  // GĐ6 (§8.3): âm thanh khi nhặt 6 loại Power-up.
  playPowerUp(kind: PowerUpKind): void {
    if (kind === "heal") {
      this.playTone("sine", 523, 784, 0.09, 0.08, 0);
      this.playTone("sine", 659, 1046, 0.12, 0.08, 0.07);
      return;
    }
    if (kind === "cdrBoost") {
      this.playTone("sine", 698, 1046, 0.07, 0.07, 0);
      this.playTone("triangle", 988, 1480, 0.11, 0.07, 0.05);
      return;
    }
    if (kind === "atkBoost") {
      this.playTone("triangle", 440, 660, 0.08, 0.08, 0);
      this.playTone("triangle", 660, 990, 0.12, 0.08, 0.06);
      return;
    }
    if (kind === "critBoost") {
      this.playTone("sawtooth", 587, 880, 0.06, 0.05, 0);
      this.playTone("triangle", 880, 1397, 0.13, 0.07, 0.05);
      return;
    }
    if (kind === "expBoost") {
      this.playTone("sine", 659, 988, 0.08, 0.07, 0);
      this.playTone("sine", 880, 1318, 0.12, 0.07, 0.06);
      return;
    }
    this.playTone("sine", 587, 880, 0.09, 0.08, 0);
    this.playTone("triangle", 880, 1318, 0.15, 0.08, 0.07);
  }

  private explosionBufferSmall: AudioBuffer | null = null;
  private explosionBufferBig: AudioBuffer | null = null;
  private explosionBufferCtx: AudioContext | null = null;

  private getExplosionBuffer(ctx: AudioContext, isBig: boolean): AudioBuffer {
    if (this.explosionBufferCtx !== ctx) {
      this.explosionBufferCtx = ctx;
      this.explosionBufferSmall = null;
      this.explosionBufferBig = null;
    }
    const cached = isBig ? this.explosionBufferBig : this.explosionBufferSmall;
    if (cached) return cached;

    const duration = isBig ? 0.48 : 0.28;
    const sampleRate = ctx.sampleRate;
    const frameCount = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frameCount);
    }
    if (isBig) this.explosionBufferBig = buffer;
    else this.explosionBufferSmall = buffer;
    return buffer;
  }

  private playNoiseBurst(
    durationSec: number,
    startCutoffHz: number,
    endCutoffHz: number,
    volume: number,
    filterType: BiquadFilterType = "lowpass"
  ): void {
    const sfxScale = this.getEffectiveSfxScale();
    if (sfxScale <= 0.001) return;
    const effectiveVol = volume * sfxScale;
    if (effectiveVol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const isBig = durationSec > 0.28;
      const noise = ctx.createBufferSource();
      noise.buffer = this.getExplosionBuffer(ctx, isBig);

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(Math.max(40, startCutoffHz), ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(40, endCutoffHz),
        ctx.currentTime + durationSec
      );

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(effectiveVol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationSec);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start();
      noise.stop(ctx.currentTime + durationSec + 0.02);
    } catch {
      // Bỏ qua nếu context chưa sẵn sàng
    }
  }

  playExplosion(isBig = false): void {
    const duration = isBig ? 0.48 : 0.18;
    const volume = isBig ? 0.16 : 0.1;
    this.playNoiseBurst(duration, isBig ? 900 : 1200, 110, volume);
    this.playTone("sawtooth", isBig ? 140 : 180, 40, duration, volume * 0.65);
  }

  playPlayerHit(): void {
    this.playTone("sawtooth", 210, 70, 0.22, 0.12);
  }

  playBossWarning(): void {
    this.playTone("sawtooth", 340, 240, 0.22, 0.11, 0);
    this.playTone("sawtooth", 340, 220, 0.28, 0.11, 0.28);
  }

  playGameOver(): void {
    this.playTone("triangle", 440, 392, 0.16, 0.1, 0);
    this.playTone("triangle", 349, 294, 0.18, 0.1, 0.18);
    this.playTone("triangle", 262, 165, 0.34, 0.11, 0.38);
  }
}
