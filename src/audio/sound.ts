import { createAudioPlayer } from 'expo-audio';

export type SoundEffect =
  | 'place'
  | 'start'
  | 'hit'
  | 'shoot'
  | 'aeroblast'
  | 'sacred_fire'
  | 'brave_bird'
  | 'recover'
  | 'whirlwind'
  | 'dragon_claw'
  | 'mega_evolution'
  | 'dragon_ascent'
  | 'earthquake'
  | 'rock_slide'
  | 'victory'
  | 'muda'
  | 'wryyy'
  | 'time_stop'
  | 'road_roller';

const AUDIO_SOURCES: Record<SoundEffect, any> = {
  place: require('../../assets/audio/place.wav'),
  start: require('../../assets/audio/start.wav'),
  hit: require('../../assets/audio/hit.wav'),
  shoot: require('../../assets/audio/shoot.wav'),
  aeroblast: require('../../assets/audio/aeroblast.wav'),
  sacred_fire: require('../../assets/audio/sacred_fire.wav'),
  brave_bird: require('../../assets/audio/brave_bird.wav'),
  recover: require('../../assets/audio/recover.wav'),
  whirlwind: require('../../assets/audio/whirlwind.wav'),
  dragon_claw: require('../../assets/audio/dragon_claw.wav'),
  mega_evolution: require('../../assets/audio/mega_evolution.wav'),
  dragon_ascent: require('../../assets/audio/dragon_ascent.wav'),
  earthquake: require('../../assets/audio/earthquake.wav'),
  rock_slide: require('../../assets/audio/rock_slide.wav'),
  victory: require('../../assets/audio/victory.wav'),
  muda: require('../../assets/audio/muda.wav'),
  wryyy: require('../../assets/audio/wryyy.wav'),
  time_stop: require('../../assets/audio/time_stop.mp3'),
  road_roller: require('../../assets/audio/road_roller.mp3'),
};

const BGM_SOURCE = require('../../assets/audio/bgm.wav');

// Giãn cách tối thiểu (ms) giữa các lần phát cùng một hiệu ứng để tránh chồng âm
const THROTTLE_MS: Record<SoundEffect, number> = {
  hit: 90,
  shoot: 75,
  aeroblast: 160,
  sacred_fire: 160,
  brave_bird: 150,
  whirlwind: 160,
  recover: 180,
  dragon_claw: 120,
  mega_evolution: 300,
  dragon_ascent: 200,
  earthquake: 200,
  rock_slide: 200,
  place: 60,
  start: 200,
  victory: 400,
  muda: 50,
  wryyy: 400,
  time_stop: 500,
  road_roller: 500,
};

// Giãn cách toàn cục tối thiểu giữa 2 âm thanh bất kỳ (tối đa 40 âm/giây) bảo vệ luồng âm thanh native
const GLOBAL_MIN_INTERVAL_MS = 25;

class SoundManager {
  private players: Partial<Record<SoundEffect, any>> = {};
  private bgmPlayer: any = null;
  private muted = false;
  private isBgmPlaying = false;
  private bgmLevel = 0; // độ căng thẳng nhạc nền đang áp (đã lượng tử 0.05)
  private lastGlobalPlay = 0;
  private lastPlayTime: Partial<Record<SoundEffect, number>> = {};

  get isMuted() {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.bgmPlayer) {
      if (this.muted) {
        this.bgmPlayer.pause();
      } else if (this.isBgmPlaying) {
        this.bgmPlayer.play();
      }
    }
    return this.muted;
  }

  startBgm(volume = 0.45) {
    this.isBgmPlaying = true;
    this.bgmLevel = 0;
    try {
      if (!this.bgmPlayer) {
        this.bgmPlayer = createAudioPlayer(BGM_SOURCE);
        this.bgmPlayer.loop = true;
      }
      this.bgmPlayer.volume = volume;
      this.bgmPlayer.setPlaybackRate(1);
      if (!this.muted) {
        this.bgmPlayer.seekTo(0);
        this.bgmPlayer.play();
      }
    } catch {
      // Bỏ qua nếu môi trường không hỗ trợ audio
    }
  }

  /** Nhạc dồn: level 0..1 -> tốc độ 1.0..1.3x và âm lượng 0.45..0.7. Chỉ gọi native khi đổi đủ lớn (bước 0.05). */
  setBgmIntensity(level: number) {
    const q = Math.round(Math.max(0, Math.min(1, level)) * 20) / 20;
    if (q === this.bgmLevel) return;
    this.bgmLevel = q;
    try {
      if (this.bgmPlayer && this.isBgmPlaying) {
        this.bgmPlayer.setPlaybackRate(1 + 0.3 * q);
        this.bgmPlayer.volume = 0.45 + 0.25 * q;
      }
    } catch {
      // Bỏ qua lỗi
    }
  }

  stopBgm() {
    this.isBgmPlaying = false;
    this.bgmLevel = 0;
    try {
      if (this.bgmPlayer) {
        this.bgmPlayer.pause();
        this.bgmPlayer.setPlaybackRate(1);
        this.bgmPlayer.seekTo(0);
      }
    } catch {
      // Bỏ qua lỗi
    }
  }

  setBgmPaused(paused: boolean) {
    try {
      if (!this.bgmPlayer || !this.isBgmPlaying) return;
      if (paused) this.bgmPlayer.pause();
      else if (!this.muted) this.bgmPlayer.play();
    } catch {
      // Bỏ qua lỗi
    }
  }

  play(effect: SoundEffect, volume = 1.0) {
    if (this.muted) return;

    const now = Date.now();

    // 1. Giới hạn tần suất toàn cục: chống nghẽn native audio thread khi 50-100 quân giao tranh (muda đấm liên hoàn và ultimate Dio được ưu tiên)
    if (
      effect !== 'victory' &&
      effect !== 'start' &&
      effect !== 'muda' &&
      effect !== 'time_stop' &&
      effect !== 'road_roller' &&
      now - this.lastGlobalPlay < GLOBAL_MIN_INTERVAL_MS
    ) {
      return;
    }

    // 2. Giới hạn tần suất riêng từng hiệu ứng: chống đè âm và méo biên độ âm thanh
    const last = this.lastPlayTime[effect] ?? 0;
    const minInterval = THROTTLE_MS[effect] ?? 100;
    if (now - last < minInterval) return;

    this.lastPlayTime[effect] = now;
    this.lastGlobalPlay = now;

    try {
      let player = this.players[effect];
      if (!player) {
        player = createAudioPlayer(AUDIO_SOURCES[effect]);
        this.players[effect] = player;
      }
      player.volume = volume;
      player.seekTo(0);
      player.play();
    } catch {
      // Bỏ qua lỗi nếu môi trường không hỗ trợ âm thanh hoặc chưa có permission
    }
  }
}

export const sound = new SoundManager();
