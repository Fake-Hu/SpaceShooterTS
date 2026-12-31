import Phaser from "phaser";
import { GAME_CONFIG } from "../config";
import type { StageId } from "../types";

interface StarItem {
  sprite: Phaser.GameObjects.Image;
  speedX: number;
  speedY: number;
}

interface MicroStarItem {
  sprite: Phaser.GameObjects.Image;
  baseAlpha: number;
  phase: number;
  speed: number;
}

interface NebulaItem {
  sprite: Phaser.GameObjects.Image;
  speedX: number;
  speedY: number;
  boundH: number;
  active: boolean;
}

interface PlanetItem {
  sprite: Phaser.GameObjects.Image;
  speedX: number;
  speedY: number;
  boundR: number;
  active: boolean;
}

interface StarlightRibbonItem {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  baseAlpha: number;
  phase: number;
  pulseSpeed: number;
}

interface ShootingStarState {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  baseAlpha: number;
  active: boolean;
}

const BAND_PALETTES: Array<[number, number]> = [
  [0x9333ea, 0x3b0764],
  [0xdb2777, 0x581c87],
  [0x4f46e5, 0x1e1b4b],
  [0x0e7490, 0x312e81]
];

const STAGE_2_BAND_PALETTES: Array<[number, number]> = [
  [0xf59e0b, 0x0e7490],
  [0x2dd4bf, 0x1e3a8a],
  [0x38bdf8, 0xb45309]
];

const STAGE_2_STAR_TINTS: readonly number[] = [0xfef08a, 0xa5f3fc, 0x99f6e4, 0xffffff];
const STAGE_2_RIBBON_TINTS: readonly number[] = [0xfde68a, 0x67e8f9, 0x5eead4, 0xfbbf24];
const CLOUD_COUNT = 7;
const MICRO_STAR_COUNT = 45;
const NEBULA_POOL_SIZE = 3;
const PLANET_POOL_SIZE = 2;
const RIBBON_POOL_SIZE = 14;

export class PhaserBackground {
  private scene: Phaser.Scene;
  private width: number;
  private height: number;
  private stageId: StageId = "galaxy_sea";

  private bandContainer: Phaser.GameObjects.Container;
  private bandClouds: Phaser.GameObjects.Image[] = [];
  private microStars: MicroStarItem[] = [];
  private nebulae: NebulaItem[] = [];
  private planets: PlanetItem[] = [];
  private stars: StarItem[] = [];
  private starlightRibbons: StarlightRibbonItem[] = [];
  private shootingStar: ShootingStarState;
  private readonly playDimOverlay: Phaser.GameObjects.Rectangle;

  private bandBaseX = 0;
  private bandBaseY = 0;
  private parallaxX = 0;
  private parallaxY = 0;
  private playDimAlpha = 0;

  private nextNebulaTimer = 0;
  private nextPlanetTimer = 0;
  private nextShootingStarTimer = 0;

  constructor(scene: Phaser.Scene, width: number, height: number) {
    this.scene = scene;
    this.width = width;
    this.height = height;

    this.bandContainer = scene.add.container(width * 0.5, height * 0.5).setDepth(-15);
    this.playDimOverlay = scene.add
      .rectangle(width * 0.5, height * 0.5, width, height, GAME_CONFIG.JUICE.BG_COLOR, 1)
      .setScrollFactor(0)
      .setDepth(-10)
      .setAlpha(0)
      .setVisible(false);

    const ssSprite = scene.add.image(-100, -100, "bg_shooting_star").setDepth(-11).setVisible(false);
    this.shootingStar = {
      sprite: ssSprite,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      baseAlpha: 0.45,
      active: false
    };

    this.initBandPools();
    this.initNebulaAndPlanetPools();
    this.initStaticStarfield();
    this.initStarlightRibbonPool();
    this.reset("galaxy_sea");
  }

  private initBandPools(): void {
    for (let i = 0; i < CLOUD_COUNT; i++) {
      const cloud = this.scene.add.image(0, 0, "bg_band_cloud").setBlendMode("ADD");
      this.bandContainer.add(cloud);
      this.bandClouds.push(cloud);
    }
    for (let i = 0; i < MICRO_STAR_COUNT; i++) {
      const ms = this.scene.add.image(0, 0, "bg_star");
      this.bandContainer.add(ms);
      this.microStars.push({
        sprite: ms,
        baseAlpha: 0.25,
        phase: 0,
        speed: 0.02
      });
    }
  }

  private initNebulaAndPlanetPools(): void {
    for (let i = 0; i < NEBULA_POOL_SIZE; i++) {
      const sprite = this.scene.add
        .image(0, 0, "bg_nebula_0")
        .setDepth(-14)
        .setBlendMode("ADD")
        .setVisible(false);
      this.nebulae.push({ sprite, speedX: 0, speedY: 0, boundH: 0, active: false });
    }
    for (let i = 0; i < PLANET_POOL_SIZE; i++) {
      const sprite = this.scene.add
        .image(0, 0, "bg_planet_0")
        .setDepth(-13)
        .setVisible(false);
      this.planets.push({ sprite, speedX: 0, speedY: 0, boundR: 0, active: false });
    }
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.playDimOverlay.setPosition(width * 0.5, height * 0.5).setSize(width, height);
  }

  private rand(min: number, max: number): number {
    return min + Math.random() * (max - min);
  }

  private initStaticStarfield(): void {
    for (let i = 0; i < 65; i++) {
      const large = Math.random() < 0.3;
      const sprite = this.scene.add
        .image(Math.random() * this.width, Math.random() * this.height, "bg_star")
        .setDepth(-12)
        .setScale(large ? 0.5 : 0.3)
        .setAlpha(large ? 0.85 : 0.45);
      this.stars.push({
        sprite,
        speedX: 0,
        speedY: 0.6 + Math.random() * 1.8
      });
    }
  }

  private initStarlightRibbonPool(): void {
    for (let i = 0; i < RIBBON_POOL_SIZE; i++) {
      const sprite = this.scene.add
        .image(0, 0, "bg_starlight_streak")
        .setDepth(-13.5)
        .setBlendMode("ADD")
        .setVisible(false);
      this.starlightRibbons.push({
        sprite,
        vx: 0,
        vy: 0,
        baseAlpha: 0.1,
        phase: 0,
        pulseSpeed: 0.02
      });
    }
  }

  reset(stageId: StageId = "galaxy_sea"): void {
    this.stageId = stageId;
    const isStage2 = stageId === "drifting_starlight";

    // Dải ngân hà / dải ánh sao (tái sử dụng pool đám mây và sao nhỏ, không destroy/add mới)
    const palettes = isStage2 ? STAGE_2_BAND_PALETTES : BAND_PALETTES;
    const palette = palettes[Math.floor(Math.random() * palettes.length)];
    const bandWidth = isStage2 ? this.rand(135, 195) : this.rand(110, 165);
    this.bandBaseX = isStage2 ? this.width * 0.5 : this.rand(this.width * 0.25, this.width * 0.75);
    this.bandBaseY = this.height * 0.5;
    this.parallaxX = 0;
    this.parallaxY = 0;
    this.bandContainer.setPosition(this.bandBaseX, this.bandBaseY);
    this.playDimAlpha = 0;
    this.playDimOverlay.setAlpha(0).setVisible(false);
    const s2Angle = Math.random() < 0.5 ? this.rand(0.68, 0.92) : this.rand(-0.92, -0.68);
    this.bandContainer.setRotation(isStage2 ? s2Angle : this.rand(-0.55, 0.55));

    for (let i = 0; i < this.bandClouds.length; i++) {
      const t = i / (this.bandClouds.length - 1) - 0.5;
      const radius = this.rand(bandWidth * 0.7, bandWidth * 1.15);
      this.bandClouds[i]
        .setPosition(
          this.rand(-bandWidth * 0.35, bandWidth * 0.35),
          t * this.height * 1.2 + this.rand(-30, 30)
        )
        .setTint(i % 2 === 0 ? palette[0] : palette[1])
        .setAlpha(isStage2 ? this.rand(0.045, 0.085) : this.rand(0.035, 0.065))
        .setScale((radius * 2) / 220);
    }

    const microMoteLimit = Math.floor(this.microStars.length / 3);
    for (let i = 0; i < this.microStars.length; i++) {
      const spread = (Math.random() + Math.random() - 1) * bandWidth * 0.65;
      const baseAlpha = isStage2 ? this.rand(0.22, 0.52) : this.rand(0.14, 0.38);
      const texKey = isStage2 && i < microMoteLimit ? "bg_starlight_mote" : "bg_star";
      const item = this.microStars[i];
      item.sprite
        .setTexture(texKey)
        .setPosition(spread, this.rand(-this.height * 0.75, this.height * 0.75))
        .setScale(texKey === "bg_starlight_mote" ? this.rand(0.28, 0.55) : this.rand(0.18, 0.32))
        .setAlpha(baseAlpha);
      if (isStage2) {
        item.sprite.setTint(STAGE_2_STAR_TINTS[i % STAGE_2_STAR_TINTS.length]);
      } else {
        item.sprite.clearTint();
      }
      item.baseAlpha = baseAlpha;
      item.phase = this.rand(0, Math.PI * 2);
      item.speed = isStage2 ? this.rand(0.025, 0.06) : this.rand(0.015, 0.04);
    }

    // Cập nhật trường sao parallax theo màn (gom các sao cùng texture liền nhau để gộp batch)
    const starMoteLimit = Math.floor(this.stars.length / 5);
    for (let i = 0; i < this.stars.length; i++) {
      const star = this.stars[i];
      const large = i % 3 === 0;
      if (isStage2) {
        const useMote = i < starMoteLimit;
        star.sprite
          .setTexture(useMote ? "bg_starlight_mote" : "bg_star")
          .setTint(STAGE_2_STAR_TINTS[i % STAGE_2_STAR_TINTS.length])
          .setScale(useMote ? this.rand(0.32, 0.6) : large ? 0.52 : 0.32)
          .setAlpha(large ? 0.9 : 0.55);
        star.speedY = 0.7 + Math.random() * 1.9;
        star.speedX = -(0.22 + star.speedY * 0.16);
      } else {
        star.sprite
          .setTexture("bg_star")
          .clearTint()
          .setScale(large ? 0.5 : 0.3)
          .setAlpha(large ? 0.85 : 0.45);
        star.speedX = 0;
        star.speedY = 0.6 + Math.random() * 1.8;
      }
    }

    // Các dải ánh sao dạt trôi chéo (chỉ bật ở Màn 2: Ánh Sao Trôi)
    const driftAngle = -0.34;
    for (let i = 0; i < this.starlightRibbons.length; i++) {
      const r = this.starlightRibbons[i];
      if (!isStage2) {
        r.sprite.setVisible(false);
        continue;
      }
      const speed = this.rand(0.75, 1.95);
      r.vx = Math.cos(driftAngle + Math.PI * 0.5) * speed * 0.95;
      r.vy = Math.sin(driftAngle + Math.PI * 0.5) * speed * 1.05;
      r.baseAlpha = this.rand(0.07, 0.16);
      r.phase = this.rand(0, Math.PI * 2);
      r.pulseSpeed = this.rand(0.015, 0.035);
      r.sprite
        .setPosition(this.rand(0, this.width), this.rand(0, this.height))
        .setRotation(driftAngle + this.rand(-0.08, 0.08))
        .setScale(this.rand(0.75, 1.8), this.rand(0.65, 1.35))
        .setTint(STAGE_2_RIBBON_TINTS[i % STAGE_2_RIBBON_TINTS.length])
        .setAlpha(r.baseAlpha)
        .setVisible(true);
    }

    // Ẩn toàn bộ tinh vân & hành tinh trong pool rồi kích hoạt lại
    for (const n of this.nebulae) {
      n.active = false;
      n.sprite.setVisible(false);
    }
    for (const p of this.planets) {
      p.active = false;
      p.sprite.setVisible(false);
    }

    const initialNebulae = isStage2 ? 2 : 1 + Math.floor(Math.random() * 2);
    for (let i = 0; i < initialNebulae; i++) {
      this.spawnNebula(this.rand(50, this.height - 80));
    }
    if (isStage2 || Math.random() < 0.45) {
      this.spawnPlanet(this.rand(40, this.height * 0.45));
    }

    this.shootingStar.active = false;
    this.shootingStar.sprite.setVisible(false);

    this.nextNebulaTimer = this.rand(140, 420);
    this.nextPlanetTimer = this.rand(240, 780);
    this.nextShootingStarTimer = isStage2 ? this.rand(70, 220) : this.rand(120, 420);
  }

  private spawnNebula(yOverride: number | null = null): void {
    let slot: NebulaItem | undefined;
    for (let i = 0; i < this.nebulae.length; i++) {
      if (!this.nebulae[i].active) {
        slot = this.nebulae[i];
        break;
      }
    }
    if (!slot) return;

    const isStage2 = this.stageId === "drifting_starlight";
    const texIdx = Math.floor(Math.random() * 4);
    const scaleX = this.rand(0.8, 1.45);
    const scaleY = this.rand(0.7, 1.25);
    const radius = this.rand(110, 200);
    const displayScaleX = (radius * 2 * scaleX) / 256;
    const displayScaleY = (radius * 2 * scaleY) / 256;
    const boundH = radius * Math.max(scaleX, scaleY);

    slot.sprite
      .setTexture(isStage2 ? `bg_nebula_s2_${texIdx}` : `bg_nebula_${texIdx}`)
      .setPosition(
        this.rand(20, this.width - 20),
        yOverride !== null ? yOverride : -boundH - this.rand(20, 100)
      )
      .setScale(displayScaleX, displayScaleY)
      .setRotation(this.rand(0, Math.PI * 2))
      .setAlpha(isStage2 ? this.rand(0.1, 0.19) : this.rand(0.09, 0.17))
      .setVisible(true);
    slot.speedX = isStage2 ? this.rand(-0.14, -0.05) : 0;
    slot.speedY = this.rand(0.11, 0.25);
    slot.boundH = boundH;
    slot.active = true;
  }

  private spawnPlanet(yOverride: number | null = null): void {
    let slot: PlanetItem | undefined;
    for (let i = 0; i < this.planets.length; i++) {
      if (!this.planets[i].active) {
        slot = this.planets[i];
        break;
      }
    }
    if (!slot) return;

    const isStage2 = this.stageId === "drifting_starlight";
    const idx = Math.floor(Math.random() * (isStage2 ? 4 : 6));
    const radius = this.rand(22, 54);
    const scale = radius / 50;

    slot.sprite
      .setTexture(isStage2 ? `bg_planet_s2_${idx}` : `bg_planet_${idx}`)
      .setPosition(
        this.rand(radius + 16, this.width - radius - 16),
        yOverride !== null ? yOverride : -radius - this.rand(35, 90)
      )
      .setScale(scale)
      .setRotation(this.rand(-0.45, 0.45))
      .setAlpha(this.rand(0.75, 0.92))
      .setVisible(true);
    slot.speedX = isStage2 ? this.rand(-0.08, -0.02) : 0;
    slot.speedY = this.rand(0.18, 0.38);
    slot.boundR = radius;
    slot.active = true;
  }

  private triggerShootingStar(): void {
    const isStage2 = this.stageId === "drifting_starlight";
    const fromLeft = isStage2 ? false : Math.random() < 0.5;
    const startX = fromLeft ? this.rand(-20, this.width * 0.45) : this.rand(this.width * 0.45, this.width + 20);
    const startY = this.rand(15, this.height * 0.52);
    const speed = isStage2 ? this.rand(8.5, 14) : this.rand(7.5, 13);
    const angle = fromLeft ? this.rand(0.4, 0.9) : this.rand(Math.PI - 0.95, Math.PI - 0.35);

    const ss = this.shootingStar;
    ss.vx = Math.cos(angle) * speed;
    ss.vy = Math.sin(angle) * speed;
    ss.life = 0;
    ss.maxLife = this.rand(26, 46);
    ss.baseAlpha = isStage2 ? this.rand(0.45, 0.72) : this.rand(0.35, 0.58);
    ss.active = true;
    ss.sprite
      .setPosition(startX, startY)
      .setRotation(angle)
      .setScale(this.rand(0.55, 1.15), 1)
      .setAlpha(0)
      .setVisible(true);
    if (isStage2) {
      ss.sprite.setTint(Math.random() < 0.55 ? 0xfde047 : 0x5eead4);
    } else {
      ss.sprite.clearTint();
    }
  }

  update(dtFactor: number, shouldMove: boolean, playerNormX = 0.5, playerNormY = 0.5): void {
    const dimCfg = GAME_CONFIG.JUICE.BACKGROUND_PLAY_DIM;
    const dtSec = (dtFactor * GAME_CONFIG.PHYSICS.FRAME_MS) / 1000;
    const targetDim = shouldMove ? dimCfg.PLAY_DIM_ALPHA : 0;
    if (this.playDimAlpha !== targetDim) {
      const k = 1 - Math.exp(-dimCfg.TRANSITION_SPEED * dtSec);
      this.playDimAlpha += (targetDim - this.playDimAlpha) * k;
      if (Math.abs(targetDim - this.playDimAlpha) < 0.004) {
        this.playDimAlpha = targetDim;
      }
      this.playDimOverlay.setAlpha(this.playDimAlpha).setVisible(this.playDimAlpha > 0.004);
    }

    if (!shouldMove) {
      if (this.parallaxX !== 0 || this.parallaxY !== 0) {
        const k = 1 - Math.exp(-dimCfg.PARALLAX_SMOOTH * dtSec);
        this.parallaxX *= 1 - k;
        this.parallaxY *= 1 - k;
        if (Math.abs(this.parallaxX) < 0.05) this.parallaxX = 0;
        if (Math.abs(this.parallaxY) < 0.05) this.parallaxY = 0;
        this.bandContainer.setPosition(
          this.bandBaseX + this.parallaxX * 0.45,
          this.bandBaseY + this.parallaxY * 0.45
        );
      }
      return;
    }

    const isStage2 = this.stageId === "drifting_starlight";

    // Parallax nhẹ theo vị trí tàu người chơi (chỉ trong trận)
    const prevPx = this.parallaxX;
    const prevPy = this.parallaxY;
    const targetPx = (0.5 - playerNormX) * dimCfg.PARALLAX_MAX_X;
    const targetPy = (0.5 - playerNormY) * dimCfg.PARALLAX_MAX_Y;
    const pBlend = 1 - Math.exp(-dimCfg.PARALLAX_SMOOTH * dtSec);
    this.parallaxX += (targetPx - this.parallaxX) * pBlend;
    this.parallaxY += (targetPy - this.parallaxY) * pBlend;
    const dpX = this.parallaxX - prevPx;
    const dpY = this.parallaxY - prevPy;
    this.bandContainer.setPosition(
      this.bandBaseX + this.parallaxX * 0.45,
      this.bandBaseY + this.parallaxY * 0.45
    );

    // Micro stars twinkle
    for (const ms of this.microStars) {
      ms.phase += ms.speed * dtFactor;
      ms.sprite.setAlpha(ms.baseAlpha * (0.65 + 0.35 * Math.sin(ms.phase)));
    }

    // Dải ánh sao trôi (Màn 2)
    if (isStage2) {
      for (const r of this.starlightRibbons) {
        r.phase += r.pulseSpeed * dtFactor;
        r.sprite.x += r.vx * dtFactor;
        r.sprite.y += r.vy * dtFactor;
        r.sprite.setAlpha(r.baseAlpha * (0.7 + 0.3 * Math.sin(r.phase)));
        if (r.sprite.y > this.height + 90 || r.sprite.x < -140) {
          r.sprite.x = this.rand(60, this.width + 120);
          r.sprite.y = -70;
        }
      }
    }

    // Nebulae
    let activeNebulae = 0;
    for (let i = 0; i < this.nebulae.length; i++) {
      const neb = this.nebulae[i];
      if (!neb.active) continue;
      neb.sprite.x += neb.speedX * dtFactor + dpX * 0.65;
      neb.sprite.y += neb.speedY * dtFactor + dpY * 0.65;
      if (neb.sprite.y - neb.boundH > this.height + 50 || neb.sprite.x + neb.boundH < -60) {
        neb.active = false;
        neb.sprite.setVisible(false);
      } else {
        activeNebulae++;
      }
    }
    this.nextNebulaTimer -= dtFactor;
    if (this.nextNebulaTimer <= 0 && activeNebulae < NEBULA_POOL_SIZE) {
      this.spawnNebula();
      this.nextNebulaTimer = this.rand(240, 560);
    }

    // Planets
    let activePlanets = 0;
    for (let i = 0; i < this.planets.length; i++) {
      const p = this.planets[i];
      if (!p.active) continue;
      p.sprite.x += p.speedX * dtFactor + dpX * 0.85;
      p.sprite.y += p.speedY * dtFactor + dpY * 0.85;
      if (p.sprite.y - p.boundR - 40 > this.height || p.sprite.x + p.boundR + 40 < -60) {
        p.active = false;
        p.sprite.setVisible(false);
      } else {
        activePlanets++;
      }
    }
    this.nextPlanetTimer -= dtFactor;
    if (this.nextPlanetTimer <= 0 && activePlanets < PLANET_POOL_SIZE) {
      this.spawnPlanet();
      this.nextPlanetTimer = this.rand(600, 1440);
    }

    // Parallax stars
    for (const star of this.stars) {
      star.sprite.x += star.speedX * dtFactor + dpX * 1.15;
      star.sprite.y += star.speedY * dtFactor + dpY * 1.15;
      if (star.sprite.x < -8) star.sprite.x = this.width + 8;
      else if (star.sprite.x > this.width + 8) star.sprite.x = -8;
      if (star.sprite.y > this.height + 4) {
        star.sprite.y = -4;
        star.sprite.x = Math.random() * this.width;
      }
    }

    // Shooting star
    const ss = this.shootingStar;
    if (!ss.active) {
      this.nextShootingStarTimer -= dtFactor;
      if (this.nextShootingStarTimer <= 0) {
        this.triggerShootingStar();
        this.nextShootingStarTimer = isStage2 ? this.rand(90, 260) : this.rand(220, 620);
      }
    } else {
      ss.sprite.x += ss.vx * dtFactor;
      ss.sprite.y += ss.vy * dtFactor;
      ss.life += dtFactor;
      const progress = ss.life / ss.maxLife;
      const fade = progress < 0.2 ? progress / 0.2 : Math.max(0, 1 - (progress - 0.2) / 0.8);
      ss.sprite.setAlpha(ss.baseAlpha * fade);
      if (ss.life >= ss.maxLife) {
        ss.active = false;
        ss.sprite.setVisible(false);
      }
    }
  }
}
