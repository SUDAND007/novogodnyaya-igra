import Phaser from 'phaser';
import './style.css';

// «Новогодняя история: Миланка и Никита»
// Один неподвижный экран 16:9: праздничная аркада во дворе многоэтажки.
const W = 1280;
const H = 720;
const GROUND_Y = 622;
const TARGET_SCORE = 670;
const PALETTE = {
  ink: 0x302b35,
  night: 0x14283d,
  navy: 0x1d3853,
  snow: 0xe7edf1,
  warm: 0xffd995,
  berry: 0xa53d50,
  pine: 0x2d594d,
  paper: 0x28435b
};

const DIFFICULTIES = {
  easy:   { label: 'ЛЁГКАЯ', spawn: 1120, fall: 0.78, hazard: 1.35, speed: 265 },
  normal: { label: 'СРЕДНЯЯ', spawn: 900, fall: 1,    hazard: 1,    speed: 300 },
  hard:   { label: 'СЛОЖНАЯ', spawn: 730, fall: 1.22, hazard: 0.78, speed: 335 }
};

class WinterStory extends Phaser.Scene {
  constructor() {
    super('winter-story');
    this.heroName = 'nikita';
    this.difficulty = 'normal';
    this.bestScore = 0;
    this.score = 0;
    this.lives = 3;
    this.started = false;
    this.paused = false;
    this.invulnerable = false;
    this.touch = { left: false, right: false, jump: false, jumpQueued: false };
    this.comboCount = 0; this.lastPositiveCollectAt = 0;
    this.jumpBufferUntil = 0; this.lastGroundedAt = -Infinity;
    this.slowUntil = 0;
    this.stunUntil = 0;
    this.slideUntil = 0;
    this.cooperArrived = false;
    this.kuzyaArrived = false;
    this.boarTriggered = false;
    this.poleTriggered = false;
    this.finalStarted = false;
    this.lastWindTime = 0;
    this.windPower = 0;
    this.facing = 1;
    this.autoStartAfterRestart = false;
    this.introActive = false;
  }

  preload() {
    // The current courtyard is assembled from independent scene textures in createCourtyardArt().
    // Photo/painted reference files remain in public/art but are not stretched over the playable scene.
  }

  create() {
    // Reset every run-scoped flag; Phaser may reuse the Scene instance on restart.
    this.score = 0; this.lives = 3; this.started = false; this.paused = false;
    this.invulnerable = false; this.finalStarted = false; this.gameOverShown = false;
    this.introActive = false;
    this.touch = { left: false, right: false, jump: false, jumpQueued: false };
    this.comboCount = 0; this.lastPositiveCollectAt = 0;
    this.jumpBufferUntil = 0; this.lastGroundedAt = -Infinity;
    this.time.paused = false;
    this.slowUntil = 0; this.stunUntil = 0; this.slideUntil = 0;
    this.cooperArrived = false; this.kuzyaArrived = false;
    this.boarTriggered = false; this.poleTriggered = false; this.boarActive = false; this.poleActive = false;
    this.windPower = 0; this.lastWindTime = 0; this.facing = 1;
    this.physics.world.setBounds(0, 0, W, H);
    this.physics.world.resume();
    this.tweens.resumeAll();
    this.cameras.main.setBounds(0, 0, W, H).setScroll(0, 0);
    this.difficulty = this.readDifficulty();
    this.bestScore = this.readBestScore();
    this.makeArt();
    // Build the environment as independent planes on every run. The painted plate remains in public/art as a visual reference, but is no longer stretched over the whole scene.
    this.createCourtyardArt();
    this.paintWorld();
    this.makeSnow();
    this.createAtmosphere();
    this.keys = this.input.keyboard.addKeys({
      left: 'A', right: 'D', leftArrow: 'LEFT', rightArrow: 'RIGHT',
      jump: 'SPACE', jumpW: 'W', up: 'UP', esc: 'ESC'
    });
    this.createAmbientFriends();
    this.createMenu();
    this.input.on('pointerdown', pointer => { this.pointerStartY = pointer.y; });
    this.input.on('pointerup', pointer => {
      if (this.started && !this.paused && !this.introActive && this.pointerStartY !== undefined && this.pointerStartY - pointer.y > 55) this.touch.jumpQueued = true;
      this.pointerStartY = undefined;
    });
    if (this.autoStartAfterRestart) { this.autoStartAfterRestart = false; this.startGame(); }
    this.input.keyboard.on('keydown-ESC', () => {
      if (this.started && !this.finalStarted) this.togglePause();
    });
  }

  readDifficulty() {
    try {
      const saved = localStorage.getItem('winter-story-difficulty');
      return DIFFICULTIES[saved] ? saved : 'normal';
    } catch { return 'normal'; }
  }

  saveDifficulty(value) {
    this.difficulty = value;
    try { localStorage.setItem('winter-story-difficulty', value); } catch { /* storage may be unavailable */ }
  }

  readBestScore() {
    try {
      const value = Number(localStorage.getItem('winter-story-best-score'));
      return Number.isFinite(value) ? Phaser.Math.Clamp(Math.floor(value), 0, TARGET_SCORE) : 0;
    } catch { return 0; }
  }

  saveBestScore(value) {
    try { localStorage.setItem('winter-story-best-score', String(value)); } catch { /* storage may be unavailable */ }
  }

  makeArt() {
    const textureKeys = [
      'nikita-idle','nikita-run-0','nikita-run-1','nikita-jump','nikita-fall','nikita-hurt','nikita-hold',
      'milanka-idle','milanka-run-0','milanka-run-1','milanka-jump','milanka-fall','milanka-hurt','milanka-hold',
      'gift','mandarin','sparkler','icicle','alarm','cactus','boar-0','boar-1','pole-guy','cooper','kuzya',
      'parachute','drool','puddle','star','heart','fir','snow-dot'
    ];
    textureKeys.forEach(key => { if (this.textures.exists(key)) this.textures.remove(key); });
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    this.drawHero(g, 'nikita', 'idle', 0);
    this.drawHero(g, 'nikita', 'run', -1);
    this.drawHero(g, 'nikita', 'run', 1);
    this.drawHero(g, 'nikita', 'jump', 0);
    this.drawHero(g, 'nikita', 'fall', 0);
    this.drawHero(g, 'nikita', 'hurt', 0);
    this.drawHero(g, 'nikita', 'hold', 0);
    this.drawHero(g, 'milanka', 'idle', 0);
    this.drawHero(g, 'milanka', 'run', -1);
    this.drawHero(g, 'milanka', 'run', 1);
    this.drawHero(g, 'milanka', 'jump', 0);
    this.drawHero(g, 'milanka', 'fall', 0);
    this.drawHero(g, 'milanka', 'hurt', 0);
    this.drawHero(g, 'milanka', 'hold', 0);
    this.drawItems(g);
    this.drawBoar(g, 0);
    this.drawBoar(g, 1);
    this.drawPoleTrickster(g);
    this.drawCooper(g);
    this.drawKuzya(g);
    this.drawParachute(g);
    this.drawDrool(g);
    this.drawPuddle(g);
    this.drawStar(g);
    this.drawHearts(g);
    this.drawFirTexture(g);
    this.drawSnowTexture(g);
    g.destroy();
  }

  drawHero(g, name, pose, phase) {
    g.clear();
    const girl = name === 'milanka';
    const run = pose === 'run';
    const jumping = pose === 'jump' || pose === 'fall';
    const hurt = pose === 'hurt';
    const lean = run ? phase * 3 : (hurt ? -7 : 0);
    const legSwing = run ? phase * 10 : (jumping ? -5 : 0);
    // Hand-inked silhouette and soft snow shadow.
    g.fillStyle(0x102033, 0.28); g.fillEllipse(64, 148, 66, 12);
    // Boots and legs.
    g.lineStyle(15, PALETTE.ink, 1); g.lineBetween(49, 112, 43 + legSwing, 137); g.lineBetween(80, 112, 84 - legSwing, 137);
    g.lineStyle(10, girl ? 0x63445c : 0x34445d, 1); g.lineBetween(49, 112, 43 + legSwing, 135); g.lineBetween(80, 112, 84 - legSwing, 135);
    g.fillStyle(0x252c39); g.fillRoundedRect(28 + legSwing, 132, 28, 13, 6); g.fillRoundedRect(72 - legSwing, 132, 28, 13, 6);
    g.fillStyle(0xe4e9ec); g.fillRect(33 + legSwing, 133, 16, 3); g.fillRect(77 - legSwing, 133, 16, 3);
    // Coat body: two layers give it a stitched, storybook shape.
    g.fillStyle(PALETTE.ink); g.fillRoundedRect(30 + lean, 59, 70, 70, 23);
    g.fillStyle(girl ? 0x9e527b : 0x315e82); g.fillRoundedRect(34 + lean, 62, 62, 64, 20);
    g.fillStyle(girl ? 0xc4769d : 0x4c7da1); g.fillRoundedRect(40 + lean, 68, 49, 49, 15);
    g.fillStyle(girl ? 0x7d3e67 : 0x244562); g.fillRoundedRect(36 + lean, 105, 59, 17, 7);
    g.lineStyle(2, 0xead8c2, 0.8); g.lineBetween(66 + lean, 74, 66 + lean, 116);
    g.fillStyle(0xf6d58f); g.fillCircle(66 + lean, 84, 2.4); g.fillCircle(66 + lean, 96, 2.4);
    g.fillStyle(girl ? 0xe5aec8 : 0x7ca3bd); g.fillRoundedRect(42 + lean, 105, 17, 10, 4); g.fillRoundedRect(73 + lean, 105, 17, 10, 4);
    // Arms and mittens.
    const armLeftY = pose === 'hold' ? 82 : 104 + (run ? -phase * 7 : 0);
    const armRightY = pose === 'hold' ? 82 : 99 + (run ? phase * 7 : 0);
    const armLeftX = pose === 'hold' ? 106 : 20 + lean;
    const armRightX = pose === 'hold' ? 117 : 108 + lean;
    g.lineStyle(16, PALETTE.ink, 1); g.lineBetween(38 + lean, 78, armLeftX, armLeftY); g.lineBetween(92 + lean, 78, armRightX, armRightY);
    g.lineStyle(11, girl ? 0xa65a83 : 0x3c6b8f, 1); g.lineBetween(38 + lean, 78, armLeftX, armLeftY); g.lineBetween(92 + lean, 78, armRightX, armRightY);
    g.fillStyle(0x713949); g.fillCircle(armLeftX, armLeftY + 3, 8); g.fillCircle(armRightX, armRightY + 3, 8);
    // Neck, scarf and tail.
    g.fillStyle(0xb77b5e); g.fillRoundedRect(55 + lean, 48, 23, 18, 7);
    g.fillStyle(girl ? 0xf0c7dc : 0xb83f50); g.fillRoundedRect(43 + lean, 52, 48, 13, 6);
    g.fillRoundedRect(79 + lean, 60, 12, 39, 5);
    g.fillStyle(girl ? 0xffe6f0 : 0xe36a66); g.fillCircle(49 + lean, 58, 2.5); g.fillCircle(84 + lean, 58, 2.5);
    // Face and ears, outlined with warm skin shading.
    g.fillStyle(PALETTE.ink); g.fillEllipse(66 + lean, 35, 57, 57);
    g.fillStyle(0xc98969); g.fillEllipse(66 + lean, 35, 49, 51);
    g.fillStyle(0xe1aa83); g.fillEllipse(68 + lean, 39, 38, 38);
    g.fillStyle(0xb7775c); g.fillCircle(42 + lean, 38, 6); g.fillCircle(90 + lean, 38, 6);
    // Hair / hat silhouettes are intentionally distinct; photo likeness comes later.
    if (girl) {
      g.fillStyle(0x392b2c); g.fillEllipse(66 + lean, 16, 59, 28);
      g.fillRoundedRect(39 + lean, 16, 14, 69, 8); g.fillRoundedRect(80 + lean, 16, 14, 69, 8);
      g.fillStyle(0x604039); g.fillEllipse(66 + lean, 18, 47, 19);
      g.fillStyle(0xc76c98); g.fillRoundedRect(39 + lean, 7, 54, 15, 7);
      g.fillStyle(0xe9a9c5); g.fillRoundedRect(43 + lean, 8, 46, 8, 4);
      g.fillStyle(0xffdfec); g.fillCircle(66 + lean, 8, 7);
    } else {
      g.fillStyle(0x302a28); g.fillEllipse(66 + lean, 17, 58, 26);
      g.fillStyle(0x263e58); g.fillRoundedRect(39 + lean, 8, 54, 17, 7);
      g.fillStyle(0x9fb7c9); g.fillRoundedRect(39 + lean, 20, 54, 5, 2);
      g.fillStyle(0x45352e); g.fillTriangle(43 + lean, 24, 53 + lean, 11, 58 + lean, 26);
    }
    // Eyes, eyebrows, nose, cheeks and a small smile.
    g.fillStyle(0x2e2527); g.fillRoundedRect(54 + lean, 34, 5, 7, 2); g.fillRoundedRect(75 + lean, 34, 5, 7, 2);
    g.fillStyle(0xfff0d7); g.fillCircle(55 + lean, 35, 1.4); g.fillCircle(76 + lean, 35, 1.4);
    g.lineStyle(2.2, 0x49302e, 1); g.lineBetween(52 + lean, 29, 60 + lean, 28); g.lineBetween(73 + lean, 28, 81 + lean, 29);
    g.fillStyle(0xb85c60, 0.65); g.fillCircle(49 + lean, 46, 5); g.fillCircle(83 + lean, 46, 5);
    g.fillStyle(0x80483e); g.fillEllipse(67 + lean, 43, 4, 3);
    g.lineStyle(2, 0x81484a, 1); g.beginPath(); g.arc(67 + lean, 47, 7, 0.25, 2.85, false); g.strokePath();
    // Pose accents.
    if (jumping) {
      g.lineStyle(2, 0xf8e2b4, 0.85); g.lineBetween(20, 78, 11, 68); g.lineBetween(110, 75, 120, 63);
    }
    if (hurt) {
      g.fillStyle(0xffdc83); g.fillCircle(100, 19, 5); g.fillCircle(111, 28, 3); g.fillCircle(95, 34, 2);
    }
    const key = `${name}-${pose}${run ? `-${phase < 0 ? 0 : 1}` : ''}`;
    g.generateTexture(key, 128, 164);
  }

  drawItems(g) {
    // Present: hand-painted paper wrap, folded ribbon and ink outline.
    g.clear();
    g.fillStyle(0x392b32); g.fillRoundedRect(8, 19, 54, 47, 7);
    g.fillStyle(0x9f354b); g.fillRoundedRect(11, 16, 51, 47, 6);
    g.fillStyle(0xc95a61); g.fillRoundedRect(15, 20, 43, 38, 5);
    g.fillStyle(0xffd88d); g.fillRect(31, 17, 10, 45); g.fillRect(12, 34, 49, 8);
    g.lineStyle(3, 0x61434a, 1); g.strokeRect(31, 17, 10, 45);
    g.fillStyle(0xf7dba4); g.fillEllipse(27, 13, 19, 13); g.fillEllipse(45, 13, 19, 13); g.fillCircle(36, 14, 5);
    g.generateTexture('gift', 72, 76);
    // Mandarin with textured dimples and tiny leaf.
    g.clear();
    g.fillStyle(0x4b3029); g.fillCircle(35, 38, 29); g.fillStyle(0xe78628); g.fillCircle(35, 35, 27);
    g.fillStyle(0xf6a849); g.fillEllipse(27, 26, 13, 16); g.fillStyle(0xd66c1e); g.fillCircle(20, 45, 1); g.fillCircle(46, 25, 1); g.fillCircle(47, 47, 1); g.fillCircle(31, 52, 1);
    g.fillStyle(0x47724a); g.fillEllipse(43, 8, 18, 8); g.lineStyle(2, 0x4e3b2e); g.lineBetween(35, 12, 35, 19);
    g.generateTexture('mandarin', 70, 70);
    // Sparkler, glowing warmly.
    g.clear();
    g.lineStyle(5, 0x3b3440, 1); g.lineBetween(34, 35, 40, 75); g.lineStyle(3, 0xd8dbe0); g.lineBetween(34, 35, 40, 75);
    g.fillStyle(0xffd56a, 0.18); g.fillCircle(29, 22, 24); g.fillStyle(0xffe5a0); g.fillCircle(29, 22, 9); g.fillStyle(0xffffff); g.fillCircle(29, 22, 3);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.lineStyle(2, 0xffeab7); g.lineBetween(29 + Math.cos(a) * 12, 22 + Math.sin(a) * 12, 29 + Math.cos(a) * 21, 22 + Math.sin(a) * 21); }
    g.generateTexture('sparkler', 78, 82);
    // Falling icicle.
    g.clear();
    g.fillStyle(0x9bb7c8, 0.3); g.fillTriangle(17, 4, 51, 4, 34, 72);
    g.fillStyle(0xbfe0ec); g.fillTriangle(20, 3, 48, 3, 34, 67);
    g.fillStyle(0xf5fbff, 0.8); g.fillTriangle(23, 5, 31, 5, 30, 45);
    g.lineStyle(2, 0x7797ad, 0.8); g.lineBetween(20, 3, 34, 67); g.lineBetween(48, 3, 34, 67);
    g.generateTexture('icicle', 68, 76);
    // Alarm clock, a comic nuisance.
    g.clear();
    g.fillStyle(0x3b2d36); g.fillCircle(36, 39, 32); g.fillStyle(0xc84a55); g.fillCircle(36, 36, 29);
    g.fillStyle(0xf7e5c4); g.fillCircle(36, 36, 22); g.lineStyle(3, 0x5c4448); g.strokeCircle(36, 36, 22);
    g.lineStyle(3, 0x493b42); g.lineBetween(36, 36, 36, 20); g.lineBetween(36, 36, 49, 42);
    g.fillStyle(0xedd8ad); g.fillCircle(36, 36, 3); g.fillStyle(0x5a4446); g.fillRoundedRect(13, 2, 15, 7, 4); g.fillRoundedRect(44, 2, 15, 7, 4);
    g.generateTexture('alarm', 72, 76);
    // Cactus in a festive pot: collision gives a short, comic slow effect.
    g.clear();
    g.fillStyle(0x3a2b31); g.fillRoundedRect(13, 52, 52, 23, 6); g.fillStyle(0xa34b49); g.fillRoundedRect(15, 50, 48, 21, 5);
    g.fillStyle(0x367b61); g.fillRoundedRect(28, 11, 23, 48, 11); g.fillRoundedRect(9, 32, 24, 12, 6); g.fillRoundedRect(9, 25, 11, 23, 5); g.fillRoundedRect(46, 28, 22, 12, 6); g.fillRoundedRect(57, 21, 11, 22, 5);
    g.fillStyle(0xf5f2e8); g.fillEllipse(39, 13, 33, 12); g.fillStyle(0xffd88d); g.fillCircle(35, 35, 2); g.fillCircle(45, 35, 2);
    g.generateTexture('cactus', 78, 82);
  }

  drawBoar(g, phase) {
    g.clear();
    const dx = phase ? 3 : -2;
    g.fillStyle(0x142231, 0.28); g.fillEllipse(51, 75, 100, 15);
    g.fillStyle(0x3a2930); g.fillEllipse(52 + dx, 48, 92, 48);
    g.fillStyle(0x80563e); g.fillEllipse(52 + dx, 44, 83, 43);
    g.fillStyle(0xa97755); g.fillEllipse(79 + dx, 48, 39, 34);
    g.fillStyle(0x583a31); g.fillTriangle(18, 34, 24, 7, 43, 31); g.fillTriangle(54, 29, 71, 8, 77, 37);
    g.fillStyle(0x33262b); g.fillCircle(89 + dx, 42, 4);
    g.fillStyle(0xe1bf9c); g.fillEllipse(93 + dx, 58, 22, 13); g.fillStyle(0x674331); g.fillCircle(89 + dx, 57, 2); g.fillCircle(98 + dx, 57, 2);
    g.fillStyle(0x9e3f52); g.fillRoundedRect(40, 30, 39, 10, 4); g.fillRect(67, 35, 9, 17);
    g.fillStyle(0xf0e9dc); g.fillEllipse(47, 24, 49, 9);
    g.fillStyle(0x4b302a); g.fillRoundedRect(23 + phase * 6, 65, 16, 15, 5); g.fillRoundedRect(65 - phase * 6, 65, 16, 15, 5);
    g.lineStyle(2, 0x2c252b, 1); g.strokeCircle(52 + dx, 47, 39);
    g.generateTexture(`boar-${phase}`, 116, 88);
  }

  drawPoleTrickster(g) {
    g.clear();
    // Performer is separate from the shaft so the pole can remain vertical while he spins.
    g.fillStyle(0x3a2932); g.fillRoundedRect(24, 45, 50, 49, 12);
    g.fillStyle(0x345f7e); g.fillRoundedRect(27, 43, 44, 43, 11);
    g.fillStyle(0xb74450); g.fillRoundedRect(25, 57, 48, 10, 4);
    g.fillStyle(0x3a2932); g.fillCircle(48, 26, 23); g.fillStyle(0xc38b68); g.fillCircle(48, 26, 19);
    g.fillStyle(0x342a2b); g.fillEllipse(47, 12, 43, 17); g.fillStyle(0x202c3c); g.fillRoundedRect(28, 8, 39, 9, 4);
    g.fillStyle(0x30252a); g.fillCircle(41, 26, 3); g.fillCircle(56, 26, 3); g.fillStyle(0xf2eee3); g.fillRect(39, 36, 19, 3);
    g.fillStyle(0x273c55); g.fillRoundedRect(30, 84, 13, 37, 5); g.fillRoundedRect(52, 84, 13, 37, 5);
    g.generateTexture('pole-guy', 100, 140);
  }

  drawCooper(g) {
    g.clear();
    g.fillStyle(0x152333, 0.3); g.fillEllipse(48, 91, 82, 13);
    g.fillStyle(0x342b2e); g.fillEllipse(48, 53, 76, 67);
    g.fillStyle(0x9d7158); g.fillEllipse(48, 54, 63, 56);
    g.fillStyle(0x50342e); g.fillEllipse(18, 31, 29, 42); g.fillEllipse(78, 31, 29, 42);
    g.fillStyle(0xc39777); g.fillEllipse(49, 64, 44, 33);
    g.fillStyle(0x2a2529); g.fillEllipse(31, 49, 8, 8); g.fillEllipse(65, 49, 8, 8); g.fillEllipse(49, 65, 15, 10);
    g.fillStyle(0x181d26); g.fillEllipse(49, 76, 11, 6);
    // Signature dark sweater with two pale stripes.
    g.fillStyle(0x1d2029); g.fillRoundedRect(13, 76, 70, 27, 12);
    g.fillStyle(0xf0e7dc); g.fillRoundedRect(20, 82, 55, 4, 2); g.fillRoundedRect(20, 92, 55, 4, 2);
    g.generateTexture('cooper', 98, 112);
  }

  drawKuzya(g) {
    g.clear();
    // Loaf-shaped striped tabby cat.
    g.fillStyle(0x152536, 0.25); g.fillEllipse(48, 76, 84, 13);
    g.fillStyle(0x333b49); g.fillEllipse(48, 51, 75, 50);
    g.fillStyle(0x697789); g.fillEllipse(48, 47, 64, 43);
    g.fillStyle(0x3b4654); g.fillTriangle(19, 35, 24, 4, 42, 29); g.fillTriangle(53, 29, 75, 4, 80, 38);
    g.fillStyle(0xbcc4cc); g.fillEllipse(48, 57, 39, 23);
    g.fillStyle(0x343b47); g.fillCircle(36, 41, 3); g.fillCircle(60, 41, 3); g.fillStyle(0xc8d57e); g.fillCircle(37, 42, 1.7); g.fillCircle(61, 42, 1.7);
    g.fillStyle(0x9e6870); g.fillTriangle(44, 51, 53, 51, 48, 56);
    g.lineStyle(3, 0x424b59); g.lineBetween(26, 35, 37, 48); g.lineBetween(32, 29, 42, 43); g.lineBetween(66, 31, 57, 45); g.lineBetween(72, 37, 61, 49);
    g.lineStyle(2, 0x3b414b); g.lineBetween(24, 58, 38, 59); g.lineBetween(58, 59, 73, 58);
    g.generateTexture('kuzya', 96, 94);
  }

  drawParachute(g) {
    g.clear();
    g.fillStyle(0x2e2a35); g.fillEllipse(48, 27, 94, 48);
    g.fillStyle(0xc14856); g.fillEllipse(48, 26, 88, 42);
    g.fillStyle(0xe9c98f); g.fillTriangle(48, 5, 16, 35, 48, 28); g.fillTriangle(48, 5, 80, 35, 48, 28);
    g.lineStyle(2, 0x5c4a4b); g.lineBetween(15, 28, 42, 82); g.lineBetween(81, 28, 54, 82); g.lineBetween(31, 17, 44, 82); g.lineBetween(65, 17, 52, 82);
    g.generateTexture('parachute', 96, 96);
  }

  drawDrool(g) {
    g.clear();
    g.fillStyle(0x90b9ba, 0.95); g.fillEllipse(13, 13, 19, 13); g.fillStyle(0xd5efeb, 0.9); g.fillCircle(9, 10, 3);
    g.generateTexture('drool', 28, 28);
  }

  drawPuddle(g) {
    g.clear();
    g.fillStyle(0x33424b, 0.25); g.fillEllipse(40, 18, 78, 18); g.fillStyle(0x7da7a3, 0.78); g.fillEllipse(40, 14, 72, 15);
    g.fillStyle(0xd8eee5, 0.55); g.fillEllipse(25, 10, 18, 4);
    g.generateTexture('puddle', 84, 30);
  }

  drawStar(g) {
    g.clear();
    g.fillStyle(0xffdc8c); g.fillPoints([{ x: 24, y: 0 }, { x: 30, y: 17 }, { x: 48, y: 18 }, { x: 34, y: 29 }, { x: 39, y: 48 }, { x: 24, y: 37 }, { x: 9, y: 48 }, { x: 14, y: 29 }, { x: 0, y: 18 }, { x: 18, y: 17 }], true);
    g.generateTexture('star', 48, 48);
  }

  drawHearts(g) {
    g.clear();
    g.fillStyle(0xe95f75);
    g.fillCircle(18, 17, 12); g.fillCircle(38, 17, 12); g.fillTriangle(7, 22, 49, 22, 28, 48);
    g.generateTexture('heart', 56, 52);
  }

  drawFirTexture(g) {
    g.clear();
    g.fillStyle(0x382d2e); g.fillRect(25, 112, 20, 44);
    g.fillStyle(0x1d443e); g.fillTriangle(35, 0, 0, 105, 70, 105);
    g.fillStyle(0x2f6553); g.fillTriangle(35, 39, -7, 140, 77, 140);
    g.fillStyle(0xe5edf0); g.fillTriangle(35, 3, 15, 65, 56, 65);
    g.fillStyle(0xf2d78f); g.fillCircle(35, 64, 5); g.fillCircle(18, 103, 4); g.fillCircle(54, 119, 4);
    g.generateTexture('fir', 70, 160);
  }

  drawSnowTexture(g) {
    g.clear(); g.fillStyle(0xffffff); g.fillCircle(5, 5, 4); g.generateTexture('snow-dot', 10, 10);
  }

  createCourtyardArt() {
    // Hand-painted procedural artwork. Each texture is a real scene layer or isolated prop,
    // so the character can sit between the environment planes instead of on top of a photo.
    const makeLayer = (key, width, height, paint) => {
      if (this.textures.exists(key)) this.textures.remove(key);
      const texture = this.textures.createCanvas(key, width, height);
      const ctx = texture.getContext();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      paint(ctx, width, height);
      texture.refresh();
    };

    const rounded = (ctx, x, y, w, h, r, fill, stroke, lineWidth = 1) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.lineWidth = lineWidth; ctx.strokeStyle = stroke; ctx.stroke(); }
    };

    const speckle = (ctx, seed, count, x0, y0, x1, y1, palette, alpha = 0.18) => {
      let state = seed >>> 0;
      const random = () => {
        state = (state * 1664525 + 1013904223) >>> 0;
        return state / 4294967296;
      };
      for (let i = 0; i < count; i++) {
        const x = x0 + random() * (x1 - x0);
        const y = y0 + random() * (y1 - y0);
        const r = 0.35 + random() * 1.35;
        ctx.globalAlpha = alpha * (0.35 + random() * 0.65);
        ctx.fillStyle = palette[Math.floor(random() * palette.length)];
        ctx.beginPath();
        ctx.ellipse(x, y, r * 1.7, r, random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    makeLayer('courtyard-backdrop', W, H, (c) => {
      const sky = c.createLinearGradient(0, 0, 0, 590);
      sky.addColorStop(0, '#14283e');
      sky.addColorStop(0.42, '#304a60');
      sky.addColorStop(0.78, '#718795');
      sky.addColorStop(1, '#9baeb4');
      c.fillStyle = sky;
      c.fillRect(0, 0, W, H);

      const duskGlow = c.createRadialGradient(660, 350, 25, 660, 350, 650);
      duskGlow.addColorStop(0, 'rgba(255,215,164,0.17)');
      duskGlow.addColorStop(0.45, 'rgba(198,213,218,0.07)');
      duskGlow.addColorStop(1, 'rgba(15,35,55,0)');
      c.fillStyle = duskGlow;
      c.fillRect(0, 0, W, 620);

      // Distant apartment blocks soften the skyline behind the main courtyard house.
      const farBlocks = [
        [-35, 245, 245, 330], [1080, 222, 245, 355], [175, 300, 112, 260], [1000, 284, 115, 275]
      ];
      farBlocks.forEach((b, i) => {
        const g = c.createLinearGradient(b[0], b[1], b[0] + b[2], b[1] + b[3]);
        g.addColorStop(0, i % 2 ? '#263d53' : '#20364c');
        g.addColorStop(1, i % 2 ? '#172c43' : '#30485d');
        c.fillStyle = g;
        c.fillRect(b[0], b[1], b[2], b[3]);
        c.strokeStyle = 'rgba(193,210,217,0.24)';
        c.lineWidth = 3;
        c.beginPath(); c.moveTo(b[0], b[1] + 8); c.lineTo(b[0] + b[2], b[1] + 3); c.stroke();
        for (let row = 0; row < 5; row++) {
          for (let col = 0; col < 3; col++) {
            const wx = b[0] + 18 + col * 68;
            const wy = b[1] + 28 + row * 57;
            const lit = (row * 3 + col + i) % 5 === 1;
            rounded(c, wx, wy, 35, 29, 2, lit ? '#d9b77f' : '#71899a', '#172b40', 3);
            c.fillStyle = lit ? 'rgba(255,226,168,0.32)' : 'rgba(20,40,59,0.34)';
            c.fillRect(wx + 4, wy + 4, 8, 20);
          }
        }
      });

      // Main five-storey apartment block, with a slightly irregular inked silhouette.
      c.beginPath();
      c.moveTo(268, 133); c.lineTo(281, 112); c.lineTo(1007, 112); c.lineTo(1025, 135);
      c.lineTo(1012, 570); c.lineTo(276, 570); c.closePath();
      const facade = c.createLinearGradient(260, 145, 1040, 570);
      facade.addColorStop(0, '#536d80');
      facade.addColorStop(0.42, '#405c73');
      facade.addColorStop(1, '#293f57');
      c.fillStyle = facade; c.fill();
      c.lineWidth = 8; c.strokeStyle = '#172d43'; c.stroke();

      // Roof, deep overhang and uneven snow resting on the ledge.
      c.fillStyle = '#1b3046';
      c.beginPath(); c.moveTo(249, 128); c.lineTo(278, 91); c.lineTo(1014, 91); c.lineTo(1040, 129);
      c.lineTo(1025, 143); c.lineTo(265, 143); c.closePath(); c.fill();
      c.strokeStyle = '#0f2237'; c.lineWidth = 5; c.stroke();
      c.fillStyle = '#dce7e9';
      c.beginPath(); c.moveTo(260, 107); c.quadraticCurveTo(365, 99, 470, 103);
      c.quadraticCurveTo(620, 96, 760, 103); c.quadraticCurveTo(895, 96, 1028, 109);
      c.lineTo(1035, 123); c.quadraticCurveTo(870, 116, 730, 121);
      c.quadraticCurveTo(520, 113, 375, 122); c.lineTo(254, 123); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.48)'; c.lineWidth = 2; c.stroke();

      // Floor bands and vertical seams give the facade architectural depth.
      for (let row = 0; row < 7; row++) {
        const y = 157 + row * 55;
        c.fillStyle = row % 2 ? 'rgba(151,177,188,0.13)' : 'rgba(12,31,49,0.12)';
        c.fillRect(281, y + 38, 730, 5);
        c.strokeStyle = 'rgba(190,207,211,0.14)';
        c.lineWidth = 1;
        c.beginPath(); c.moveTo(284, y + 44); c.lineTo(1010, y + 44); c.stroke();
      }

      // Recessed windows, lit rooms, reflections, sills and individual balcony rails.
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 10; col++) {
          const x = 299 + col * 69;
          const y = 158 + row * 55;
          const lit = ((row * 7 + col * 3) % 11) < 4;
          rounded(c, x - 5, y - 5, 53, 43, 3, '#172b40', '#243c52', 2);
          const glass = c.createLinearGradient(x, y, x + 44, y + 32);
          if (lit) {
            glass.addColorStop(0, '#f2d69a'); glass.addColorStop(0.55, '#c38f5c'); glass.addColorStop(1, '#805e50');
          } else {
            glass.addColorStop(0, '#9bb5c1'); glass.addColorStop(0.55, '#668398'); glass.addColorStop(1, '#3c596f');
          }
          c.fillStyle = glass; c.fillRect(x, y, 43, 31);
          c.fillStyle = lit ? 'rgba(255,236,190,0.32)' : 'rgba(224,241,245,0.22)';
          c.beginPath(); c.moveTo(x + 4, y + 2); c.lineTo(x + 15, y + 2); c.lineTo(x + 15, y + 27); c.lineTo(x + 4, y + 20); c.closePath(); c.fill();
          c.fillStyle = '#2c465c'; c.fillRect(x + 20, y, 3, 31); c.fillRect(x, y + 15, 43, 2);
          c.strokeStyle = 'rgba(226,236,235,0.65)'; c.lineWidth = 2; c.strokeRect(x - 2, y - 2, 47, 35);
          c.fillStyle = '#233b52'; c.fillRect(x - 7, y + 32, 54, 6);
          c.fillStyle = 'rgba(218,231,231,0.5)'; c.fillRect(x - 7, y + 32, 54, 2);

          if ((row + col) % 3 !== 1) {
            c.fillStyle = '#304a60'; c.fillRect(x - 8, y + 38, 56, 4);
            c.strokeStyle = '#a4b8bd'; c.lineWidth = 1.5;
            c.beginPath(); c.moveTo(x - 5, y + 27); c.lineTo(x + 47, y + 27);
            c.lineTo(x + 47, y + 49); c.moveTo(x - 5, y + 27); c.lineTo(x - 5, y + 49);
            for (let k = 1; k < 5; k++) { c.moveTo(x - 5 + k * 10, y + 27); c.lineTo(x - 5 + k * 10, y + 49); }
            c.stroke();
            c.fillStyle = 'rgba(17,34,51,0.5)'; c.fillRect(x - 7, y + 48, 56, 3);
          }
        }
      }

      // Drain pipes, panel seams, subtle worn plaster and repairs.
      c.strokeStyle = 'rgba(19,39,57,0.7)'; c.lineWidth = 7;
      c.beginPath(); c.moveTo(286, 146); c.lineTo(286, 559); c.moveTo(1004, 142); c.lineTo(1004, 559); c.stroke();
      c.strokeStyle = 'rgba(174,194,201,0.55)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(293, 145); c.lineTo(293, 552); c.moveTo(997, 145); c.lineTo(997, 552); c.stroke();
      c.strokeStyle = 'rgba(17,36,55,0.3)'; c.lineWidth = 2;
      for (let i = 0; i < 10; i++) {
        const x = 316 + i * 68;
        c.beginPath(); c.moveTo(x, 145); c.lineTo(x - 2, 555); c.stroke();
      }
      speckle(c, 177, 1150, 280, 142, 1018, 560, ['#c5d2d3', '#182f45', '#d2bd9b'], 0.12);

      // Entrance alcove with warm glass, dark wood, stone steps and a canopy of snow.
      c.fillStyle = '#1a3046'; rounded(c, 558, 396, 177, 175, 7, '#1d344b', '#12273b', 5);
      rounded(c, 582, 413, 129, 151, 3, '#101f31', '#78909b', 3);
      const doorGlass = c.createLinearGradient(585, 415, 705, 560);
      doorGlass.addColorStop(0, '#edc98d'); doorGlass.addColorStop(0.5, '#b8865b'); doorGlass.addColorStop(1, '#624d4c');
      c.fillStyle = doorGlass; c.fillRect(590, 420, 113, 136);
      c.fillStyle = 'rgba(255,236,188,0.34)'; c.fillRect(597, 427, 29, 120); c.fillRect(663, 427, 29, 120);
      c.fillStyle = '#314b60'; c.fillRect(645, 419, 4, 139);
      c.fillStyle = '#473b39'; rounded(c, 638, 476, 18, 83, 4, '#463638', '#1b2935', 2);
      c.fillStyle = '#f9df9e'; c.beginPath(); c.arc(657, 500, 4, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#243b51'; c.fillRect(540, 384, 211, 17);
      c.fillStyle = '#e5ece9'; c.beginPath(); c.moveTo(539, 385); c.quadraticCurveTo(645, 373, 752, 384); c.lineTo(748, 393); c.quadraticCurveTo(642, 388, 540, 396); c.closePath(); c.fill();
      c.fillStyle = '#273d51'; c.fillRect(552, 567, 187, 11);
      c.fillStyle = '#aebfc2'; c.fillRect(531, 578, 229, 9);
      c.fillStyle = '#8197a1'; c.fillRect(551, 587, 188, 5);
      rounded(c, 762, 447, 25, 46, 3, '#20394f', '#9caeb2', 1);
      c.fillStyle = '#e2c88f'; c.fillRect(768, 454, 13, 3);
      c.fillStyle = '#14273a'; c.beginPath(); c.arc(774, 475, 2, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(774, 485, 2, 0, Math.PI * 2); c.fill();

      // The entrance and selected windows cast a restrained amber bloom onto the facade.
      const doorGlow = c.createRadialGradient(646, 495, 8, 646, 495, 185);
      doorGlow.addColorStop(0, 'rgba(255,205,127,0.20)');
      doorGlow.addColorStop(1, 'rgba(255,205,127,0)');
      c.fillStyle = doorGlow; c.fillRect(455, 315, 390, 285);

      // Snow dust, falling flecks and distant tree silhouettes.
      for (const x of [25, 115, 1190, 1250]) {
        c.fillStyle = 'rgba(13,31,48,0.64)';
        c.beginPath(); c.moveTo(x, 550); c.lineTo(x - 48, 475); c.lineTo(x - 22, 481);
        c.lineTo(x - 67, 405); c.lineTo(x - 31, 425); c.lineTo(x, 342);
        c.lineTo(x + 27, 423); c.lineTo(x + 62, 399); c.lineTo(x + 26, 482); c.lineTo(x + 51, 474); c.closePath(); c.fill();
      }
      speckle(c, 29, 260, 0, 0, W, 550, ['#eff5f1', '#c4d5dc', '#f7dcae'], 0.28);
      c.globalAlpha = 1;
    });

    makeLayer('courtyard-yard', W, H, (c) => {
      const ground = c.createLinearGradient(0, 520, 0, H);
      ground.addColorStop(0, '#9aadb4'); ground.addColorStop(0.18, '#d7e1e2');
      ground.addColorStop(0.58, '#edf1ee'); ground.addColorStop(1, '#bccbd0');
      c.fillStyle = ground;
      c.beginPath(); c.moveTo(0, 535); c.quadraticCurveTo(210, 516, 360, 540);
      c.quadraticCurveTo(560, 552, 735, 530); c.quadraticCurveTo(1000, 510, 1280, 539);
      c.lineTo(1280, 720); c.lineTo(0, 720); c.closePath(); c.fill();

      // Blue-grey shadows from the building and trees stretch across the snow.
      const cast = c.createLinearGradient(0, 545, 0, 650);
      cast.addColorStop(0, 'rgba(37,61,79,0.24)'); cast.addColorStop(1, 'rgba(37,61,79,0)');
      c.fillStyle = cast;
      c.beginPath(); c.moveTo(255, 545); c.lineTo(1060, 545); c.lineTo(1280, 655);
      c.lineTo(0, 655); c.closePath(); c.fill();

      // Low hedge and snow-covered fence behind the playable lane.
      for (let i = 0; i < 17; i++) {
        const x = i * 82 - 10;
        const y = 532 + Math.sin(i * 1.7) * 7;
        const g = c.createRadialGradient(x + 30, y - 18, 3, x + 30, y - 12, 72);
        g.addColorStop(0, '#456b64'); g.addColorStop(1, '#1e4243');
        c.fillStyle = g;
        c.beginPath(); c.ellipse(x + 28, y, 53, 32 + (i % 3) * 4, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(237,244,240,0.9)';
        c.beginPath(); c.ellipse(x + 26, y - 17, 43, 12, -0.07, Math.PI, Math.PI * 2); c.fill();
      }
      c.strokeStyle = 'rgba(40,61,74,0.82)'; c.lineWidth = 5;
      c.beginPath(); c.moveTo(0, 545); c.lineTo(W, 545); c.moveTo(0, 579); c.lineTo(W, 579); c.stroke();
      c.strokeStyle = 'rgba(190,207,211,0.78)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(0, 541); c.lineTo(W, 541); c.moveTo(0, 575); c.lineTo(W, 575); c.stroke();
      for (let x = 34; x < W; x += 94) {
        c.fillStyle = '#263f52'; c.fillRect(x, 525, 7, 66);
        c.fillStyle = '#c6d4d7'; c.fillRect(x + 1, 529, 2, 55);
        c.fillStyle = '#e7eeee'; c.beginPath(); c.ellipse(x + 3, 527, 9, 4, 0, 0, Math.PI * 2); c.fill();
      }

      // A softly trodden courtyard path; it sits behind the character and gameplay items.
      const path = c.createLinearGradient(480, 560, 770, 720);
      path.addColorStop(0, 'rgba(114,137,148,0.24)');
      path.addColorStop(0.5, 'rgba(117,139,147,0.18)');
      path.addColorStop(1, 'rgba(240,245,242,0.02)');
      c.fillStyle = path;
      c.beginPath(); c.moveTo(486, 550); c.bezierCurveTo(560, 579, 505, 635, 410, 720);
      c.lineTo(890, 720); c.bezierCurveTo(775, 639, 805, 591, 720, 548); c.closePath(); c.fill();

      // Snow mounds and wind-shaped ridges, drawn with layered translucent brush strokes.
      for (let i = 0; i < 8; i++) {
        const x = i * 178 - 42;
        const y = 610 + Math.sin(i * 1.9) * 8;
        c.fillStyle = i % 2 ? 'rgba(255,255,255,0.45)' : 'rgba(151,174,184,0.15)';
        c.beginPath(); c.ellipse(x + 70, y, 120, 24 + (i % 3) * 6, 0, Math.PI, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.62)'; c.lineWidth = 2;
        c.beginPath(); c.ellipse(x + 66, y - 5, 82, 12, 0, Math.PI * 1.08, Math.PI * 1.9); c.stroke();
      }

      // Delicate boot prints leading from the entrance toward the foreground.
      for (let i = 0; i < 8; i++) {
        const x = 620 + (i % 2 ? 18 : -16) + i * 3;
        const y = 600 + i * 13;
        c.fillStyle = 'rgba(74,99,114,0.14)';
        c.beginPath(); c.ellipse(x, y, 5, 10, -0.18, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(x + 38, y + 11, 5, 10, 0.18, 0, Math.PI * 2); c.fill();
      }
      speckle(c, 504, 950, 0, 540, W, 720, ['#ffffff', '#b6c8cf', '#8fa7b4'], 0.19);
    });

    makeLayer('courtyard-spruce', 230, 370, (c, w, h) => {
      c.save(); c.translate(w / 2, h - 8);
      c.shadowColor = 'rgba(12,28,38,0.34)'; c.shadowBlur = 18; c.shadowOffsetY = 7;
      c.fillStyle = '#493b34'; c.beginPath(); c.moveTo(-17, -12); c.lineTo(-14, -86); c.lineTo(15, -86); c.lineTo(18, -12); c.closePath(); c.fill();
      c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
      const tiers = [
        { top: -350, bottom: -240, half: 54, color: '#173e3b', light: '#2c6152' },
        { top: -282, bottom: -151, half: 82, color: '#1b4942', light: '#39745e' },
        { top: -203, bottom: -54, half: 111, color: '#1d5147', light: '#447d63' }
      ];
      tiers.forEach((t, i) => {
        const g = c.createLinearGradient(-t.half, t.top, t.half, t.bottom);
        g.addColorStop(0, '#102f34'); g.addColorStop(0.48, t.color); g.addColorStop(1, t.light);
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(0, t.top);
        c.bezierCurveTo(-t.half * 0.25, t.top + 38, -t.half * 0.72, t.top + 42, -t.half, t.bottom - 4);
        c.bezierCurveTo(-t.half * 0.58, t.bottom + 5, -t.half * 0.25, t.bottom - 18, 0, t.bottom);
        c.bezierCurveTo(t.half * 0.23, t.bottom - 18, t.half * 0.61, t.bottom + 5, t.half, t.bottom - 4);
        c.bezierCurveTo(t.half * 0.73, t.top + 42, t.half * 0.22, t.top + 36, 0, t.top);
        c.closePath(); c.fill();
        c.strokeStyle = '#122f32'; c.lineWidth = 4; c.stroke();
        // Individual branch fans, so the silhouette reads as layered boughs, not a triangle.
        for (let branch = 0; branch < 7; branch++) {
          const y = t.top + 24 + branch * ((t.bottom - t.top - 38) / 7);
          const spread = ((y - t.top) / (t.bottom - t.top)) * t.half * 0.87;
          c.strokeStyle = branch % 2 ? 'rgba(82,139,105,0.64)' : 'rgba(9,43,43,0.75)';
          c.lineWidth = 3;
          c.beginPath(); c.moveTo(0, y - 8); c.quadraticCurveTo(-spread * 0.45, y + 4, -spread, y + 19); c.stroke();
          c.beginPath(); c.moveTo(0, y - 8); c.quadraticCurveTo(spread * 0.45, y + 4, spread, y + 19); c.stroke();
        }
        // Broken ribbons of snow on the upper edge of every tier.
        c.strokeStyle = 'rgba(238,246,243,0.94)'; c.lineWidth = 7 - i;
        c.beginPath(); c.moveTo(-t.half * 0.88, t.bottom - 10);
        c.quadraticCurveTo(-t.half * 0.46, t.top + 51, 0, t.top + 16);
        c.quadraticCurveTo(t.half * 0.45, t.top + 52, t.half * 0.88, t.bottom - 10); c.stroke();
        c.strokeStyle = 'rgba(255,255,255,0.48)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(-t.half * 0.55, t.bottom - 17);
        c.quadraticCurveTo(0, t.top + 48, t.half * 0.53, t.bottom - 16); c.stroke();
      });
      // Fine needles and tiny warm lights.
      for (let i = 0; i < 58; i++) {
        const y = -320 + (i * 47 % 248);
        const spread = 12 + ((y + 320) / 248) * 96;
        const x = Math.sin(i * 12.31) * spread;
        c.strokeStyle = i % 3 ? 'rgba(104,157,119,0.68)' : 'rgba(8,38,39,0.75)';
        c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.sin(i) * 8, y + 11); c.stroke();
      }
      const lights = [[-20,-276],[25,-245],[-48,-183],[52,-152],[-72,-107],[16,-82],[79,-68],[-2,-315]];
      lights.forEach((p, i) => {
        const glow = c.createRadialGradient(p[0], p[1], 1, p[0], p[1], 17);
        glow.addColorStop(0, 'rgba(255,225,155,0.7)'); glow.addColorStop(1, 'rgba(255,205,125,0)');
        c.fillStyle = glow; c.beginPath(); c.arc(p[0], p[1], 17, 0, Math.PI * 2); c.fill();
        c.fillStyle = i % 2 ? '#e7c786' : '#f5e1b5'; c.beginPath(); c.arc(p[0], p[1], 3.5, 0, Math.PI * 2); c.fill();
      });
      c.restore();
      // Snow around the roots makes the tree sit in the yard instead of floating.
      const mound = c.createLinearGradient(0, h - 38, 0, h);
      mound.addColorStop(0, '#f5f7f2'); mound.addColorStop(1, '#b9c9ce');
      c.fillStyle = mound; c.beginPath(); c.ellipse(w / 2, h - 9, 93, 18, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 3;
      c.beginPath(); c.ellipse(w / 2 - 5, h - 14, 67, 9, -0.06, Math.PI, Math.PI * 2); c.stroke();
    });

    makeLayer('courtyard-shrub', 210, 135, (c, w, h) => {
      c.fillStyle = 'rgba(24,43,52,0.25)'; c.beginPath(); c.ellipse(105, 121, 95, 12, 0, 0, Math.PI * 2); c.fill();
      const blobs = [[40,82,39,37],[77,65,48,49],[122,77,47,45],[166,89,35,31],[100,99,75,33]];
      blobs.forEach((b, i) => {
        const g = c.createRadialGradient(b[0] - 12, b[1] - 17, 3, b[0], b[1], b[2]);
        g.addColorStop(0, i % 2 ? '#5d8874' : '#4e7b6e'); g.addColorStop(0.72, '#315a50'); g.addColorStop(1, '#1c3e3e');
        c.fillStyle = g; c.beginPath(); c.ellipse(b[0], b[1], b[2], b[3], 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(16,43,44,0.7)'; c.lineWidth = 3; c.stroke();
      });
      c.fillStyle = 'rgba(240,246,242,0.92)';
      [[38,59,31,10],[84,38,39,12],[135,54,34,11],[173,76,23,8],[104,76,47,10]].forEach(p => {
        c.beginPath(); c.ellipse(p[0], p[1], p[2], p[3], -0.08, Math.PI, Math.PI * 2); c.fill();
      });
      c.strokeStyle = 'rgba(255,255,255,0.62)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(22,69); c.quadraticCurveTo(80,30,130,54); c.quadraticCurveTo(158,55,184,75); c.stroke();
      speckle(c, 22, 150, 17, 46, 190, 118, ['#a8c6b6','#1b4140','#e4ece4'], 0.24);
    });

    makeLayer('courtyard-bench', 270, 165, (c) => {
      c.fillStyle = 'rgba(19,34,43,0.3)'; c.beginPath(); c.ellipse(133, 149, 122, 13, 0, 0, Math.PI * 2); c.fill();
      // Forged cast-iron sides and feet.
      c.strokeStyle = '#1d2b37'; c.lineWidth = 12;
      c.beginPath(); c.moveTo(48, 88); c.lineTo(39, 139); c.lineTo(65, 139);
      c.moveTo(220, 88); c.lineTo(229, 139); c.lineTo(204, 139); c.stroke();
      c.strokeStyle = '#61717a'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(47, 91); c.lineTo(40, 134); c.moveTo(219, 91); c.lineTo(226, 134); c.stroke();
      // Backrest iron frame.
      c.strokeStyle = '#263845'; c.lineWidth = 9;
      c.beginPath(); c.moveTo(44, 91); c.lineTo(44, 28); c.quadraticCurveTo(44, 18, 57, 18);
      c.lineTo(211, 18); c.quadraticCurveTo(225, 18, 225, 32); c.lineTo(225, 91); c.stroke();
      c.strokeStyle = '#8f9da0'; c.lineWidth = 2;
      for (let x = 62; x < 215; x += 27) { c.beginPath(); c.moveTo(x, 27); c.lineTo(x, 84); c.stroke(); }
      // Wooden slats, with grain and rounded edges.
      for (let i = 0; i < 4; i++) {
        const y = 32 + i * 14;
        const wood = c.createLinearGradient(0, y, 0, y + 11);
        wood.addColorStop(0, '#a8754d'); wood.addColorStop(0.45, '#795338'); wood.addColorStop(1, '#4b382f');
        rounded(c, 48, y, 173, 11, 4, wood, '#322c2c', 2);
        c.strokeStyle = 'rgba(231,181,125,0.38)'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(61, y + 4); c.quadraticCurveTo(120, y + 7, 200, y + 3); c.stroke();
      }
      const seat = c.createLinearGradient(0, 91, 0, 116);
      seat.addColorStop(0, '#b88253'); seat.addColorStop(0.55, '#805638'); seat.addColorStop(1, '#4c362d');
      rounded(c, 35, 91, 201, 20, 5, seat, '#2b2c31', 3);
      for (let i = 0; i < 4; i++) {
        c.strokeStyle = 'rgba(228,179,119,0.42)'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(47, 97 + i * 4); c.lineTo(223, 97 + i * 4); c.stroke();
      }
      // Uneven snow cap on the seat and the top rail.
      c.fillStyle = '#eaf0ed';
      c.beginPath(); c.moveTo(35, 90); c.quadraticCurveTo(55, 83, 78, 88); c.quadraticCurveTo(121, 82, 160, 88);
      c.quadraticCurveTo(199, 83, 237, 91); c.lineTo(233, 98); c.quadraticCurveTo(150, 93, 35, 99); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(41, 28); c.quadraticCurveTo(130, 19, 229, 29); c.lineTo(227, 35); c.quadraticCurveTo(130, 28, 43, 36); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(43, 91); c.quadraticCurveTo(130, 82, 229, 91); c.stroke();
    });

    makeLayer('courtyard-lamp', 115, 310, (c) => {
      const halo = c.createRadialGradient(58, 68, 3, 58, 68, 102);
      halo.addColorStop(0, 'rgba(255,221,157,0.28)'); halo.addColorStop(1, 'rgba(255,221,157,0)');
      c.fillStyle = halo; c.fillRect(0, 0, 115, 185);
      c.fillStyle = 'rgba(14,29,39,0.28)'; c.beginPath(); c.ellipse(58, 299, 45, 8, 0, 0, Math.PI * 2); c.fill();
      const metal = c.createLinearGradient(43, 0, 70, 0);
      metal.addColorStop(0, '#111e2a'); metal.addColorStop(0.35, '#53616a'); metal.addColorStop(0.6, '#293d4b'); metal.addColorStop(1, '#101c28');
      rounded(c, 52, 73, 13, 219, 5, metal, '#0f1d29', 2);
      rounded(c, 44, 284, 30, 11, 4, '#243744', '#111e28', 2);
      c.strokeStyle = '#1b2b38'; c.lineWidth = 8;
      c.beginPath(); c.moveTo(58, 78); c.lineTo(58, 28); c.quadraticCurveTo(58, 14, 43, 14); c.lineTo(26, 14); c.stroke();
      rounded(c, 20, 4, 77, 12, 4, '#263a49', '#101e2b', 3);
      rounded(c, 27, 16, 62, 65, 7, '#1b2c3b', '#0d1b27', 4);
      c.fillStyle = '#415766'; c.beginPath(); c.moveTo(34, 24); c.lineTo(82, 24); c.lineTo(76, 67); c.lineTo(39, 67); c.closePath(); c.fill();
      const lampGlass = c.createLinearGradient(33, 25, 82, 68);
      lampGlass.addColorStop(0, '#fff0bd'); lampGlass.addColorStop(0.5, '#edc67f'); lampGlass.addColorStop(1, '#b77f50');
      c.fillStyle = lampGlass; c.fillRect(36, 27, 44, 37);
      c.fillStyle = 'rgba(255,255,224,0.35)'; c.fillRect(40, 29, 9, 31);
      c.fillStyle = '#293c49'; c.fillRect(53, 26, 3, 40);
      c.fillStyle = '#1a2c39'; c.fillRect(29, 65, 58, 8);
      c.fillStyle = '#dce7e5'; c.beginPath(); c.moveTo(23, 18); c.quadraticCurveTo(57, 10, 93, 18); c.lineTo(88, 24); c.quadraticCurveTo(57, 18, 28, 24); c.closePath(); c.fill();
      c.fillStyle = '#dce7e5'; c.beginPath(); c.ellipse(58, 7, 45, 5, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(29, 18); c.quadraticCurveTo(57, 12, 89, 18); c.stroke();
      const spill = c.createRadialGradient(58, 50, 2, 58, 50, 53);
      spill.addColorStop(0, 'rgba(255,224,158,0.18)'); spill.addColorStop(1, 'rgba(255,224,158,0)');
      c.fillStyle = spill; c.fillRect(5, 0, 105, 130);
    });

    makeLayer('courtyard-foreground', W, H, (c) => {
      // Low snow lip: its irregular crest establishes a near plane without hiding the player.
      const snow = c.createLinearGradient(0, 674, 0, 720);
      snow.addColorStop(0, 'rgba(246,249,245,0.92)');
      snow.addColorStop(0.38, 'rgba(218,231,232,0.97)');
      snow.addColorStop(1, '#a9bec6');
      c.fillStyle = snow;
      c.beginPath(); c.moveTo(0, 697); c.quadraticCurveTo(87, 678, 155, 695);
      c.quadraticCurveTo(252, 706, 348, 691); c.quadraticCurveTo(465, 679, 560, 697);
      c.quadraticCurveTo(695, 708, 807, 690); c.quadraticCurveTo(954, 676, 1065, 696);
      c.quadraticCurveTo(1174, 707, 1280, 686); c.lineTo(1280, 720); c.lineTo(0, 720); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.92)'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(0, 697); c.quadraticCurveTo(87, 678, 155, 695);
      c.quadraticCurveTo(252, 706, 348, 691); c.quadraticCurveTo(465, 679, 560, 697);
      c.quadraticCurveTo(695, 708, 807, 690); c.quadraticCurveTo(954, 676, 1065, 696);
      c.quadraticCurveTo(1174, 707, 1280, 686); c.stroke();

      // Out-of-focus fir boughs at the extreme edges frame the play space like a stage.
      const branch = (x, y, flip) => {
        c.save(); c.translate(x, y); c.scale(flip, 1);
        c.strokeStyle = '#173b39'; c.lineWidth = 15; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(42, 18, 111, 63); c.stroke();
        for (let i = 0; i < 8; i++) {
          const bx = 18 + i * 12; const by = 10 + i * 6;
          c.strokeStyle = i % 2 ? '#326454' : '#244e47'; c.lineWidth = 7;
          c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - 12, by + 20); c.moveTo(bx, by); c.lineTo(bx + 16, by + 19); c.stroke();
        }
        c.strokeStyle = 'rgba(243,248,244,0.9)'; c.lineWidth = 5;
        c.beginPath(); c.moveTo(4, 2); c.quadraticCurveTo(42, 16, 91, 51); c.stroke();
        c.restore();
      };
      branch(0, 590, 1); branch(1280, 578, -1);
      speckle(c, 83, 280, 0, 670, W, 720, ['#ffffff','#c2d3d8','#92a9b5'], 0.3);
    });
  }

  paintWorld() {
    // Layer stack: distant skyline/building, courtyard surface, separate props,
    // the playable character, then the near snow lip and framing branches.
    this.add.image(0, 0, 'courtyard-backdrop')
      .setOrigin(0, 0)
      .setDepth(0);

    this.add.image(0, 0, 'courtyard-yard')
      .setOrigin(0, 0)
      .setDepth(5);

    // Background silhouettes stay behind the character.
    this.add.image(105, 620, 'courtyard-spruce')
      .setOrigin(0.5, 1)
      .setScale(0.92)
      .setDepth(10);

    this.add.image(360, 620, 'courtyard-shrub')
      .setOrigin(0.5, 1)
      .setDepth(12);

    // Interactive-lane decorations occupy their own midground depth.
    this.midgroundProps = [
      this.add.image(1010, 620, 'courtyard-bench')
        .setOrigin(0.5, 1)
        .setDepth(15),
      this.add.image(1180, 620, 'courtyard-lamp')
        .setOrigin(0.5, 1)
        .setDepth(15)
    ];

    // Near-camera snow and fir branches frame the bottom and edges.
    this.add.image(0, 0, 'courtyard-foreground')
      .setOrigin(0, 0)
      .setDepth(26);
  }

  drawDistantRoofline(b) {
    b.fillStyle(0x23384d); b.fillRect(0, 244, W, 325);
    b.fillStyle(0x172b42); b.fillRect(0, 256, 185, 302); b.fillRect(1090, 238, 190, 325);
    b.fillStyle(0x9bacb9, 0.55); b.fillRect(0, 252, 185, 6); b.fillRect(1090, 245, 190, 6);
    for (const x of [25, 74, 123, 1120, 1170, 1220]) {
      for (let y = 292; y < 520; y += 64) {
        b.fillStyle((x + y) % 3 ? 0x57718a : 0xd6b77f, 0.6); b.fillRect(x, y, 27, 35);
      }
    }
  }

  drawApartment(b) {
    // Five-storey courtyard building, with a hand-inked roof and asymmetrical details.
    b.fillStyle(0x15283d); b.fillRect(268, 102, 747, 465);
    b.fillStyle(0x38536a); b.fillRect(282, 116, 718, 440);
    b.fillStyle(0x243b52); b.fillRect(259, 94, 765, 28);
    b.fillStyle(0x90a7b3); b.fillRect(276, 111, 731, 7);
    b.fillStyle(0xe2e8e4); b.fillEllipse(646, 104, 765, 21);
    b.fillStyle(0xb8c8ce); b.fillEllipse(654, 99, 710, 12);
    // Vertical facade columns and floor bands.
    for (let row = 0; row < 7; row++) {
      const y = 151 + row * 55;
      b.fillStyle(row % 2 ? 0x526d7f : 0x496579); b.fillRect(285, y + 38, 710, 4);
      b.fillStyle(0x2d465e, 0.65); b.fillRect(285, y, 710, 2);
      for (let col = 0; col < 10; col++) {
        const x = 300 + col * 68;
        const lit = ((row * 7 + col * 3) % 9) < 3;
        b.fillStyle(0x172a3d); b.fillRoundedRect(x - 5, y - 4, 51, 39, 2);
        b.fillStyle(lit ? 0xe5bd78 : 0x8faabb); b.fillRect(x, y, 42, 30);
        b.fillStyle(lit ? 0xffe3a8 : 0x526d82, lit ? 0.35 : 0.8); b.fillRect(x + 4, y + 4, 14, 21);
        b.fillStyle(0x334c61); b.fillRect(x + 19, y, 3, 30); b.fillRect(x, y + 14, 42, 2);
        // Sills and occasional balconies.
        b.fillStyle(0x273e55); b.fillRect(x - 6, y + 30, 54, 5);
        if ((row + col) % 3 !== 1) {
          b.fillStyle(0x9fb1b9); b.fillRect(x - 7, y + 34, 56, 3);
          b.lineStyle(1, 0xa9bbc3, 0.78); b.strokeRect(x - 3, y + 20, 48, 17);
          b.lineBetween(x + 10, y + 20, x + 10, y + 37); b.lineBetween(x + 22, y + 20, x + 22, y + 37); b.lineBetween(x + 34, y + 20, x + 34, y + 37);
        }
      }
    }
    // Main entrance with canopy, lit glass and stone steps.
    b.fillStyle(0x1d2b3c); b.fillRoundedRect(566, 397, 160, 174, 8);
    b.fillStyle(0x111f30); b.fillRoundedRect(584, 410, 124, 160, 5);
    b.fillStyle(0x4d7183); b.fillRect(595, 426, 102, 124);
    b.fillStyle(0xf2c986); b.fillRect(604, 434, 84, 104);
    b.fillStyle(0xe5d6b7, 0.6); b.fillRect(612, 441, 27, 94); b.fillRect(654, 441, 27, 94);
    b.fillStyle(0x314c60); b.fillRect(646, 426, 3, 124);
    b.fillStyle(0x493c3c); b.fillRoundedRect(638, 481, 18, 86, 5);
    b.fillStyle(0xffe4a6); b.fillCircle(663, 496, 4);
    b.fillStyle(0x27394a); b.fillRect(547, 386, 198, 17);
    b.fillStyle(0xe3e9e5); b.fillRect(550, 384, 193, 5);
    b.fillStyle(0x24394c); b.fillRect(553, 563, 188, 12);
    b.fillStyle(0xc2d0d5); b.fillRect(535, 573, 220, 10);
    // Address plaque and old intercom.
    b.fillStyle(0x1d334a); b.fillRoundedRect(754, 449, 26, 45, 4); b.fillStyle(0xe2c68d); b.fillRect(759, 455, 16, 3);
    b.fillStyle(0x17283b); b.fillCircle(788, 474, 3); b.fillCircle(788, 486, 3);
    // Warm glow from entrance and two windows.
    b.fillStyle(0xffd58b, 0.075); b.fillCircle(648, 490, 170); b.fillStyle(0xffe0a2, 0.04); b.fillCircle(410, 250, 140);
    // Snowy ledge above the entrance.
    b.fillStyle(0xe9efed); b.fillEllipse(644, 390, 202, 20); b.fillStyle(0xc0ccd0); b.fillRect(555, 391, 177, 6);
  }

  drawStreetLamp(b, x, y) {
    b.fillStyle(0xffd995, 0.055); b.fillCircle(x, y - 45, 104);
    b.fillStyle(0x1c2b3b); b.fillRoundedRect(x - 5, y - 4, 10, 180, 4);
    b.fillStyle(0x263b4e); b.fillRoundedRect(x - 17, y - 65, 34, 28, 8);
    b.fillStyle(0x384f60); b.fillRoundedRect(x - 21, y - 74, 42, 10, 5);
    b.fillStyle(0xf2d89e); b.fillRoundedRect(x - 9, y - 61, 18, 18, 6);
    b.fillStyle(0xffe0a4, 0.22); b.fillCircle(x, y - 52, 23);
    b.fillStyle(0x182b3d); b.fillRoundedRect(x - 19, y + 166, 38, 10, 4);
  }

  drawWoodenPlanters(b, x, y) {
    b.fillStyle(0x5d4637); b.fillRoundedRect(x - 37, y - 4, 74, 25, 5);
    b.fillStyle(0x826047); b.fillRect(x - 31, y - 1, 62, 7);
    b.lineStyle(2, 0x3c3133); b.strokeRect(x - 31, y - 1, 62, 19);
    b.lineStyle(3, 0xb38a5b, 0.8); b.lineBetween(x - 15, y, x - 15, y + 17); b.lineBetween(x + 5, y, x + 5, y + 17);
  }

  makeSnow() {
    // Three particle depths: distant dust, mid-air flakes, and soft near-camera snow.
    this.snowFar = this.add.particles(0, 0, 'snow-dot', {
      x: { min: -10, max: W + 10 }, y: { min: -30, max: -5 },
      lifespan: { min: 11000, max: 16000 }, speedY: { min: 12, max: 27 },
      speedX: { min: -7, max: 9 }, scale: { start: 0.34, end: 0.08 },
      alpha: { start: 0.24, end: 0.04 }, frequency: 125, quantity: 1
    }).setDepth(3);

    this.snowMid = this.add.particles(0, 0, 'snow-dot', {
      x: { min: -10, max: W + 10 }, y: { min: -30, max: -5 },
      lifespan: { min: 8500, max: 12500 }, speedY: { min: 27, max: 54 },
      speedX: { min: -13, max: 16 }, scale: { start: 0.62, end: 0.15 },
      alpha: { start: 0.5, end: 0.08 }, frequency: 88, quantity: 1
    }).setDepth(16);

    this.snow = this.add.particles(0, 0, 'snow-dot', {
      x: { min: -10, max: W + 10 }, y: { min: -30, max: -5 },
      lifespan: { min: 6200, max: 9300 }, speedY: { min: 58, max: 104 },
      speedX: { min: -25, max: 29 }, scale: { start: 1.05, end: 0.2 },
      alpha: { start: 0.7, end: 0.1 }, frequency: 72, quantity: 1,
      blendMode: Phaser.BlendModes.ADD
    }).setDepth(27);
  }

  createAtmosphere() {
    // Soft, independent light and fog textures add depth without covering gameplay.
    const makeCanvasTexture = (key, width, height, paint) => {
      if (this.textures.exists(key)) this.textures.remove(key);
      const texture = this.textures.createCanvas(key, width, height);
      const ctx = texture.getContext();
      paint(ctx, width, height);
      texture.refresh();
    };

    makeCanvasTexture('courtyard-warm-glow', 256, 256, (ctx) => {
      const glow = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
      glow.addColorStop(0, 'rgba(255,221,157,0.46)');
      glow.addColorStop(0.22, 'rgba(255,193,112,0.22)');
      glow.addColorStop(0.58, 'rgba(255,177,104,0.07)');
      glow.addColorStop(1, 'rgba(255,177,104,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 256, 256);
    });

    makeCanvasTexture('courtyard-star-glint', 18, 18, (ctx) => {
      const glow = ctx.createRadialGradient(9, 9, 0, 9, 9, 9);
      glow.addColorStop(0, 'rgba(255,244,218,0.95)');
      glow.addColorStop(0.28, 'rgba(224,235,239,0.62)');
      glow.addColorStop(1, 'rgba(224,235,239,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 18, 18);
      ctx.strokeStyle = 'rgba(255,246,225,0.62)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(9, 1); ctx.lineTo(9, 17); ctx.moveTo(1, 9); ctx.lineTo(17, 9); ctx.stroke();
    });

    makeCanvasTexture('courtyard-winter-mist', W, 132, (ctx) => {
      const mist = ctx.createLinearGradient(0, 0, 0, 132);
      mist.addColorStop(0, 'rgba(178,199,210,0)');
      mist.addColorStop(0.48, 'rgba(178,199,210,0.075)');
      mist.addColorStop(1, 'rgba(178,199,210,0)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, 0, W, 132);
      // Broken, hand-painted wisps keep the haze from looking like a flat stripe.
      for (let i = 0; i < 18; i++) {
        const x = (i * 97) % W;
        const y = 28 + ((i * 31) % 70);
        const w = 80 + ((i * 23) % 130);
        const cloud = ctx.createRadialGradient(x, y, 2, x, y, w);
        cloud.addColorStop(0, 'rgba(210,222,226,0.075)');
        cloud.addColorStop(1, 'rgba(210,222,226,0)');
        ctx.fillStyle = cloud;
        ctx.fillRect(Math.max(0, x - w), Math.max(0, y - 38), w * 2, 76);
      }
    });

    this.lampGlow = this.add.image(1178, 448, 'courtyard-warm-glow')
      .setDisplaySize(370, 370)
      .setBlendMode(Phaser.BlendModes.SCREEN)
      .setAlpha(0.78)
      .setDepth(14);
    this.entryGlow = this.add.image(646, 526, 'courtyard-warm-glow')
      .setDisplaySize(270, 230)
      .setBlendMode(Phaser.BlendModes.SCREEN)
      .setAlpha(0.34)
      .setDepth(13);

    this.skyGlints = [
      [94, 72], [206, 44], [392, 91], [548, 56], [782, 84],
      [1032, 54], [1168, 102], [1218, 62], [674, 29]
    ].map(([x, y], index) => {
      const glint = this.add.image(x, y, 'courtyard-star-glint')
        .setDepth(4)
        .setScale(index % 3 === 0 ? 0.9 : 0.62)
        .setAlpha(0.18 + (index % 2) * 0.08);
      this.tweens.add({
        targets: glint,
        alpha: { from: 0.12, to: index % 2 ? 0.48 : 0.34 },
        scale: { from: 0.58, to: index % 3 === 0 ? 1.0 : 0.78 },
        duration: 1700 + index * 190,
        yoyo: true,
        repeat: -1,
        delay: index * 170,
        ease: 'Sine.easeInOut'
      });
      return glint;
    });

    this.winterMist = this.add.image(-18, 505, 'courtyard-winter-mist')
      .setOrigin(0, 0.5)
      .setAlpha(0.72)
      .setDepth(14);

    this.tweens.add({
      targets: this.lampGlow,
      alpha: { from: 0.68, to: 0.86 },
      scaleX: { from: 1.0, to: 1.045 },
      scaleY: { from: 1.0, to: 1.045 },
      duration: 2450,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
    this.tweens.add({
      targets: this.entryGlow,
      alpha: { from: 0.27, to: 0.39 },
      duration: 3100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
    this.tweens.add({
      targets: this.winterMist,
      x: 24,
      alpha: { from: 0.48, to: 0.76 },
      duration: 14500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
  }

  createAmbientFriends() {
    this.cooperWindow = this.add.image(945, 318, 'cooper').setDepth(6).setScale(0.55).setAlpha(0.96);
    this.kuzyaRoof = this.add.image(1001, 102, 'kuzya').setDepth(6).setScale(0.52).setAlpha(0.96);
  }

  createMenu() {
    this.menuRoot = this.add.container(0, 0).setDepth(50);
    const tint = this.add.rectangle(W / 2, H / 2, W, H, 0x0b1a2a, 0.42);
    this.menuRoot.add(tint);
    // Framed title board: textured, warm and visually part of the courtyard.
    const header = this.add.container(0, 0);
    const plate = this.add.rectangle(640, 93, 760, 112, 0x182c42, 0.83).setStrokeStyle(3, 0xc2a77b, 0.92);
    const inner = this.add.rectangle(640, 93, 744, 96, 0x233d53, 0.42).setStrokeStyle(1, 0xe0d4b8, 0.45);
    const title = this.add.text(640, 68, 'НОВОГОДНЯЯ ИСТОРИЯ', { fontFamily: 'Georgia', fontSize: '39px', fontStyle: 'bold', color: '#f6e8c9', stroke: '#352e35', strokeThickness: 7 }).setOrigin(0.5);
    const sub = this.add.text(640, 119, 'МИЛАНКА И НИКИТА', { fontFamily: 'Georgia', fontSize: '17px', fontStyle: 'bold', color: '#e9c98e', letterSpacing: 4 }).setOrigin(0.5);
    header.add([plate, inner, title, sub]);
    this.menuRoot.add(header);
    this.menuHero = this.add.image(205, 494, 'nikita-idle').setDepth(51).setScale(1.07);
    this.menuRoot.add(this.menuHero);
    const leftPanel = this.add.rectangle(405, 410, 285, 440, 0x1a3047, 0.91).setStrokeStyle(3, 0xb89c70, 0.9);
    const rightPanel = this.add.rectangle(850, 410, 560, 440, 0x172d44, 0.91).setStrokeStyle(3, 0xb89c70, 0.9);
    this.menuRoot.add([leftPanel, rightPanel]);
    this.menuTabs = {};
    const tabs = [
      ['play', 'ИГРАТЬ'], ['character', 'ПЕРСОНАЖ'], ['story', 'ИСТОРИЯ'], ['rules', 'ПРАВИЛА'], ['settings', 'НАСТРОЙКИ']
    ];
    tabs.forEach(([id, label], index) => {
      const y = 250 + index * 79;
      const btn = this.add.rectangle(405, y, 236, 58, 0x304c62, 0.95).setStrokeStyle(2, 0x9aafba).setInteractive({ useHandCursor: true });
      const txt = this.add.text(405, y, label, { fontFamily: 'Georgia', fontSize: '19px', fontStyle: 'bold', color: '#f1e7d2' }).setOrigin(0.5);
      btn.on('pointerdown', () => this.showMenuPage(id));
      this.menuRoot.add([btn, txt]);
      this.menuTabs[id] = { btn, txt };
    });
    this.menuContent = this.add.container(0, 0).setDepth(52);
    this.menuRoot.add(this.menuContent);
    this.showMenuPage('play');
    this.tweens.add({ targets: this.menuHero, y: 488, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  showMenuPage(page) {
    this.menuContent.removeAll(true);
    this.activeMenuPage = page;
    Object.entries(this.menuTabs).forEach(([id, parts]) => {
      parts.btn.setFillStyle(id === page ? 0x8b4b4d : 0x304c62, 0.98);
      parts.btn.setStrokeStyle(3, id === page ? 0xf0cf91 : 0x9aafba);
      parts.txt.setColor(id === page ? '#fff1d2' : '#f1e7d2');
    });
    const cx = 850;
    const heading = (text) => this.add.text(cx, 252, text, { fontFamily: 'Georgia', fontSize: '29px', fontStyle: 'bold', color: '#f3dfb8', stroke: '#192a3b', strokeThickness: 4 }).setOrigin(0.5);
    const paragraph = (text, y = 315, size = 19) => this.add.text(cx, y, text, { fontFamily: 'Georgia', fontSize: `${size}px`, color: '#e4e6df', align: 'center', lineSpacing: 8, wordWrap: { width: 470 } }).setOrigin(0.5, 0);
    if (page === 'play') {
      this.menuContent.add([heading('ТВОЁ ЗИМНЕЕ ПРИКЛЮЧЕНИЕ'), paragraph('В знакомом заснеженном дворе начинается необычный праздничный день. Выбери героя, собирай подарки и помоги вернуть волшебство Нового года.', 307, 19)]);
      const button = this.add.rectangle(cx, 490, 265, 66, 0x9e3f50).setStrokeStyle(3, 0xf0d49c).setInteractive({ useHandCursor: true });
      const label = this.add.text(cx, 490, 'НАЧАТЬ ИГРУ', { fontFamily: 'Georgia', fontSize: '23px', fontStyle: 'bold', color: '#fff3d8' }).setOrigin(0.5);
      button.on('pointerdown', () => this.startGame());
      this.menuContent.add([button, label]);
      this.menuContent.add(this.add.text(cx, 557, '670 очков — и праздничная история получит свой финал.', { fontFamily: 'Georgia', fontSize: '15px', color: '#d7c49f' }).setOrigin(0.5));
      this.menuContent.add(this.add.text(cx, 590, `ЛУЧШИЙ РЕЗУЛЬТАТ: ${this.bestScore}`, { fontFamily: 'Georgia', fontSize: '17px', fontStyle: 'bold', color: '#ffe0a2' }).setOrigin(0.5));
    } else if (page === 'character') {
      this.menuContent.add(heading('ВЫБЕРИ СВОЕГО ГЕРОЯ'));
      this.menuContent.add(paragraph('У каждого героя свой образ, но приключение и его правила одинаковы.', 292, 17));
      this.addCharacterCard(704, 'НИКИТА', 'nikita-idle', 'nikita', 'Зимняя одежда, тёплый шарф и готовность к приключению.');
      this.addCharacterCard(996, 'МИЛАНКА', 'milanka-idle', 'Розовая зимняя одежда и собственный сказочный характер.');
    } else if (page === 'story') {
      this.menuContent.add([heading('НЕБОЛЬШАЯ ЗИМНЯЯ ИСТОРИЯ'), paragraph('Накануне праздника обычный двор наполняется странными событиями. По снегу разлетаются подарки, зимний ветер меняет их путь, а впереди ждёт немало неожиданных встреч.\n\nТебе предстоит пройти через этот день и сделать его по-настоящему новогодним.', 305, 19)]);
      this.menuContent.add(this.add.image(cx, 545, 'gift').setScale(0.55));
      this.menuContent.add(this.add.image(cx - 78, 548, 'mandarin').setScale(0.48));
      this.menuContent.add(this.add.image(cx + 78, 548, 'sparkler').setScale(0.48));
    } else if (page === 'rules') {
      this.menuContent.add(heading('КАК ИГРАТЬ'));
      const rules = '← → или A / D — передвижение\nПробел, W, ↑ или экранная кнопка — прыжок\nПрыжок срабатывает даже чуть раньше приземления.\n\nПодарки, мандарины и бенгальские огни: +20.\nТри полезных предмета подряд дают ещё +10.\nСосульки и будильники: −20.\nКактус замедляет на 5 секунд.\nКупер: капли −10, лужи заставляют скользить.\nКабанчик отнимает 100 очков и сердечко.\nУ тебя три сердечка — береги их!';
      this.menuContent.add(paragraph(rules, 300, 18));
      this.menuContent.add(this.add.text(cx, 576, 'Цель — набрать 670 очков.', { fontFamily: 'Georgia', fontSize: '20px', fontStyle: 'bold', color: '#ffdfa2' }).setOrigin(0.5));
    } else if (page === 'settings') {
      this.menuContent.add([heading('НАСТРОЙКИ СЛОЖНОСТИ'), paragraph('Выбери темп приключения. Основные события и финал останутся одинаковыми.', 292, 17)]);
      const options = [
        ['easy', 'ЛЁГКАЯ', 'Больше времени на реакцию'],
        ['normal', 'СРЕДНЯЯ', 'Сбалансированный темп'],
        ['hard', 'СЛОЖНАЯ', 'Быстрее и насыщеннее']
      ];
      options.forEach(([id, label, hint], i) => {
        const y = 390 + i * 76;
        const selected = this.difficulty === id;
        const btn = this.add.rectangle(cx, y, 390, 58, selected ? 0x8b4b4d : 0x2d4a60, 0.98).setStrokeStyle(2, selected ? 0xf0cf91 : 0x8ea7b8).setInteractive({ useHandCursor: true });
        const name = this.add.text(cx - 155, y - 7, label, { fontFamily: 'Georgia', fontSize: '18px', fontStyle: 'bold', color: '#fff0d4' }).setOrigin(0, 0.5);
        const note = this.add.text(cx - 155, y + 15, hint, { fontFamily: 'Georgia', fontSize: '13px', color: '#d7e0df' }).setOrigin(0, 0.5);
        const mark = this.add.text(cx + 160, y, selected ? '✓' : '○', { fontFamily: 'Georgia', fontSize: '25px', color: '#ffe2a6' }).setOrigin(0.5);
        btn.on('pointerdown', () => { this.saveDifficulty(id); this.showMenuPage('settings'); });
        this.menuContent.add([btn, name, note, mark]);
      });
    }
  }

  addCharacterCard(x, label, texture, id, description) {
    const active = this.heroName === id;
    const card = this.add.rectangle(x, 444, 240, 260, active ? 0x38566a : 0x243d54, 0.98).setStrokeStyle(3, active ? 0xf0ce91 : 0x8199a8).setInteractive({ useHandCursor: true });
    const avatar = this.add.image(x, 400, texture).setScale(0.75);
    const title = this.add.text(x, 502, label, { fontFamily: 'Georgia', fontSize: '19px', fontStyle: 'bold', color: '#fff0d5' }).setOrigin(0.5);
    const desc = this.add.text(x, 546, description, { fontFamily: 'Georgia', fontSize: '13px', color: '#dfe3dd', align: 'center', wordWrap: { width: 205 } }).setOrigin(0.5, 0);
    const select = () => { this.heroName = id; this.menuHero.setTexture(`${id}-idle`); this.showMenuPage('character'); };
    card.on('pointerdown', select); avatar.setInteractive({ useHandCursor: true }).on('pointerdown', select);
    this.menuContent.add([card, avatar, title, desc]);
  }

  startGame() {
    if (this.started) return;
    this.score = 0; this.lives = 3;
    this.started = true; this.paused = false; this.finalStarted = false;
    this.invulnerable = false; this.cooperArrived = false; this.kuzyaArrived = false;
    this.boarTriggered = false; this.poleTriggered = false;
    this.comboCount = 0; this.lastPositiveCollectAt = 0;
    this.jumpBufferUntil = 0; this.lastGroundedAt = -Infinity;
    this.touch = { left: false, right: false, jump: false, jumpQueued: false };
    this.slowUntil = 0; this.stunUntil = 0; this.slideUntil = 0;
    this.windPower = 0; this.lastWindTime = 0;
    this.boarActive = false; this.poleActive = false; this.gameOverShown = false;
    this.cactusOnHero?.destroy(); this.cactusOnHero = null;
    this.menuRoot.setVisible(false);
    this.menuHero.setVisible(false);
    this.createHud();
    this.updateComboHud();
    this.createPlayer();
    this.createControls();
    this.createGameplayGroups();
    this.playStartIntro();
  }

  playStartIntro() {
    this.introActive = true;
    this.controls?.setVisible(false);
    this.facing = -1;
    this.hero.setPosition(646, 548).setTexture(`${this.heroName}-run-0`).setFlipX(true);
    this.hero.body.setAllowGravity(false);
    this.hero.setVelocity(-245, 0);

    const caption = this.add.text(W / 2, 236, 'НОЧЬ ПЕРЕД ПРАЗДНИКОМ', {
      fontFamily: 'Georgia', fontSize: '24px', fontStyle: 'bold',
      color: '#f5e5c4', stroke: '#1b3045', strokeThickness: 6,
      letterSpacing: 3
    }).setOrigin(0.5).setDepth(34).setAlpha(0);
    this.tweens.add({
      targets: caption, alpha: 0.96, y: 220,
      duration: 450, ease: 'Sine.easeOut'
    });

    this.introRunTimer = this.time.addEvent({
      delay: 140, loop: true,
      callback: () => {
        if (!this.hero?.active || !this.introActive) return;
        const next = this.hero.texture.key.endsWith('-0') ? '1' : '0';
        this.hero.setTexture(`${this.heroName}-run-${next}`);
      }
    });

    this.introTimer = this.time.delayedCall(1950, () => {
      if (!this.started || this.finalStarted) return;
      this.introActive = false;
      this.introRunTimer?.remove(false);
      this.hero.body.setAllowGravity(true);
      this.hero.setVelocity(0, 0);
      this.hero.setTexture(`${this.heroName}-idle`).setFlipX(false);
      this.facing = 1;
      this.controls?.setVisible(true);
      this.startSpawnLoops();
      this.showHint('СОБИРАЙ ПРАЗДНИЧНЫЕ ПРЕДМЕТЫ');
      this.tweens.add({
        targets: caption, alpha: 0, y: 195, duration: 420,
        onComplete: () => caption.destroy()
      });
    });
  }

  spawnJumpPuff() {
    // A small snow burst makes the jump feel connected to the ground.
    for (let i = 0; i < 6; i++) {
      const puff = this.add.image(
        this.hero.x + Phaser.Math.Between(-26, 26),
        GROUND_Y - Phaser.Math.Between(1, 7),
        'snow-dot'
      ).setDepth(19).setScale(Phaser.Math.FloatBetween(0.35, 0.8)).setAlpha(0.72);
      this.tweens.add({
        targets: puff,
        x: puff.x + Phaser.Math.Between(-30, 30),
        y: puff.y - Phaser.Math.Between(8, 24),
        alpha: 0,
        scale: 0.05,
        duration: Phaser.Math.Between(220, 390),
        ease: 'Sine.easeOut',
        onComplete: () => puff.destroy()
      });
    }
  }

  createHud() {
    this.hud = this.add.container(0, 0).setDepth(35);
    const board = this.add.rectangle(640, 35, 1210, 54, 0x14283d, 0.83).setStrokeStyle(2, 0xc4b18b, 0.7);
    const scoreTitle = this.add.text(55, 20, 'СЧЁТ', { fontFamily: 'Georgia', fontSize: '13px', color: '#d7c8a9' });
    this.scoreText = this.add.text(55, 39, '0 / 670', { fontFamily: 'Georgia', fontSize: '22px', fontStyle: 'bold', color: '#fff0ce' }).setOrigin(0, 0.5);
    this.progressBack = this.add.rectangle(292, 39, 285, 12, 0x0a1929, 0.9).setOrigin(0, 0.5).setStrokeStyle(1, 0x8da1aa, 0.8);
    this.progressFill = this.add.rectangle(294, 39, 1, 8, 0xe6b96f).setOrigin(0, 0.5);
    this.recordText = this.add.text(195, 38, `РЕКОРД ${this.bestScore}`, { fontFamily: 'Georgia', fontSize: '13px', fontStyle: 'bold', color: '#dfcfad' }).setOrigin(0.5);
    const level = this.add.text(690, 37, 'ЗИМНИЙ ДВОР', { fontFamily: 'Georgia', fontSize: '16px', fontStyle: 'bold', color: '#f2e7d2' }).setOrigin(0.5);
    this.comboText = this.add.text(918, 37, 'СЕРИЯ —', { fontFamily: 'Georgia', fontSize: '15px', fontStyle: 'bold', color: '#d7e0df' }).setOrigin(0.5);
    this.lifeIcons = [];
    for (let i = 0; i < 3; i++) this.lifeIcons.push(this.add.image(1058 + i * 40, 38, 'heart').setScale(0.58));
    const pause = this.add.rectangle(1190, 38, 55, 40, 0x304b60, 0.95).setStrokeStyle(2, 0xaebcbd).setInteractive({ useHandCursor: true });
    const pauseText = this.add.text(1190, 38, 'Ⅱ', { fontFamily: 'Georgia', fontSize: '22px', color: '#fff0d0' }).setOrigin(0.5);
    pause.on('pointerdown', () => this.togglePause());
    this.hud.add([board, scoreTitle, this.scoreText, this.recordText, this.progressBack, this.progressFill, level, this.comboText, ...this.lifeIcons, pause, pauseText]);
  }

  createPlayer() {
    this.jumpBufferUntil = 0;
    this.lastGroundedAt = -Infinity;
    this.heroShadow = this.add.ellipse(646, GROUND_Y + 4, 68, 15, 0x091827, 0.34)
      .setDepth(17);
    this.hero = this.physics.add.sprite(646, 548, `${this.heroName}-idle`).setDepth(18);
    // Horizontal acceleration is handled in update(); a small body drag keeps
    // knockback and puddle slides from feeling endless without fighting the input smoothing.
    this.hero.setCollideWorldBounds(true).setMaxVelocity(400, 900).setDragX(0);
    this.hero.body.setSize(49, 78).setOffset(39, 75);
    const ground = this.add.rectangle(W / 2, GROUND_Y + 45, W, 90, 0xffffff, 0).setDepth(2);
    this.physics.add.existing(ground, true);
    this.ground = ground;
    this.physics.add.collider(this.hero, this.ground);
  }

  createControls() {
    this.controls = this.add.container(0, 0).setDepth(42);
    const make = (x, y, symbol, key) => {
      const c = this.add.circle(x, y, 37, 0x14283d, 0.76).setStrokeStyle(2, 0xe4d6b8, 0.8).setInteractive();
      const t = this.add.text(x, y - 1, symbol, { fontFamily: 'Georgia', fontSize: '31px', fontStyle: 'bold', color: '#fff1d7' }).setOrigin(0.5);
      c.on('pointerdown', () => {
        if (key === 'jump') this.touch.jumpQueued = true;
        else this.touch[key] = true;
      });
      const release = () => { if (key !== 'jump') this.touch[key] = false; };
      c.on('pointerup', release); c.on('pointerout', release); c.on('pointerupoutside', release);
      this.controls.add([c, t]);
    };
    make(66, 665, '‹', 'left'); make(154, 665, '›', 'right'); make(1193, 655, '↑', 'jump');
    this.controls.setVisible(true);
  }

  createGameplayGroups() {
    this.fallingItems = this.physics.add.group({ allowGravity: false });
    this.drools = this.physics.add.group();
    this.puddles = this.physics.add.staticGroup();
    this.boarGroup = this.physics.add.group({ allowGravity: false });
    this.poleGroup = this.physics.add.group({ allowGravity: false });
    // Collisions are registered once; each spawned object joins its persistent group.
    this.physics.add.overlap(this.hero, this.fallingItems, (_, item) => this.collectFalling(item));
    this.physics.add.overlap(this.hero, this.drools, (_, drop) => this.hitByDrool(drop));
    this.physics.add.overlap(this.hero, this.puddles, (_, puddle) => this.slipOnPuddle(puddle));
    this.physics.add.overlap(this.hero, this.boarGroup, (_, boar) => this.hitByBoar(boar));
    this.physics.add.overlap(this.hero, this.poleGroup, (_, pole) => this.hitByPole(pole));
    this.physics.add.collider(this.drools, this.ground, drop => this.landDrool(drop));
  }

  startSpawnLoops() {
    const cfg = DIFFICULTIES[this.difficulty];
    // Put the first collectible into the playfield immediately; subsequent items use the difficulty cadence.
    this.spawnFallingItem();
    this.itemSpawner = this.time.addEvent({ delay: cfg.spawn, loop: true, callback: () => this.spawnFallingItem() });
    this.windSpawner = this.time.addEvent({ delay: 7200, loop: true, callback: () => this.startWindGust() });
    this.hazardSpawner = this.time.addEvent({ delay: 15000 * cfg.hazard, loop: true, callback: () => this.tryTriggerHazard() });
    this.cooperDroolTimer = null;
  }

  spawnFallingItem() {
    if (!this.started || this.paused || this.finalStarted) return;
    const positive = ['gift', 'mandarin', 'sparkler'];
    const hazards = ['icicle', 'alarm', 'cactus'];
    const progress = this.score / TARGET_SCORE;
    const hazardChance = 27 + Math.floor(progress * 6);
    const isHazard = Phaser.Math.Between(0, 99) < hazardChance;
    const key = isHazard ? Phaser.Utils.Array.GetRandom(hazards) : Phaser.Utils.Array.GetRandom(positive);
    let x;
    if (this.boarActive) x = Phaser.Math.Between(0, 1) ? Phaser.Math.Between(80, 150) : Phaser.Math.Between(1130, 1200);
    else x = Phaser.Math.Between(100, 1180);
    const y = Phaser.Math.Between(-90, -35);
    // Keep falling objects in front of the foreground overlay and snow layers, but below the HUD.
    const item = this.physics.add.image(x, y, key).setDepth(30);
    item.kind = key;
    item.collected = false;
    item.driftPhase = Phaser.Math.FloatBetween(0, Math.PI * 2);
    item.driftAmount = key === 'sparkler' ? 18 : 10;
    item.body.setAllowGravity(false);
    const cfg = DIFFICULTIES[this.difficulty];
    const baseFall = key === 'icicle' ? 270 : key === 'cactus' ? 235 : 210;
    const intensity = 1 + progress * 0.22;
    const vy = baseFall * cfg.fall * intensity * Phaser.Math.FloatBetween(0.82, 1.16);
    item.body.setVelocity(vy > 0 ? this.windPower * 0.45 : 0, vy);
    item.setScale(key === 'gift' ? 0.75 : key === 'mandarin' ? 0.72 : key === 'sparkler' ? 0.72 : key === 'cactus' ? 0.76 : 0.7);
    item.rotation = Phaser.Math.FloatBetween(-0.15, 0.15);
    if (key === 'sparkler') item.setBlendMode(Phaser.BlendModes.ADD);
    this.fallingItems.add(item);
  }

  collectFalling(item) {
    if (!item?.active || item.collected || !this.started || this.paused || this.finalStarted) return;
    item.collected = true;
    const kind = item.kind;
    const now = this.time.now;
    if (kind === 'gift' || kind === 'mandarin' || kind === 'sparkler') {
      this.comboCount = now - this.lastPositiveCollectAt <= 4200 ? this.comboCount + 1 : 1;
      this.lastPositiveCollectAt = now;
      this.changeScore(20, '+20');
      this.popText(item.x, item.y, '+20', '#ffe6ad');
      this.sparkBurst(item.x, item.y);
      if (!this.finalStarted && this.comboCount > 0 && this.comboCount % 3 === 0) {
        this.changeScore(10, 'combo');
        this.popText(item.x, item.y - 30, 'СЕРИЯ +10', '#f7d58d');
        this.sparkBurst(item.x, item.y - 18);
      }
      this.updateComboHud();
    } else if (kind === 'icicle' || kind === 'alarm') {
      this.comboCount = 0; this.lastPositiveCollectAt = 0; this.updateComboHud();
      this.changeScore(-20, '-20');
      this.popText(item.x, item.y, '−20', '#cfdae5');
      this.cameras.main.shake(100, 0.002);
    } else if (kind === 'cactus') {
      this.comboCount = 0; this.lastPositiveCollectAt = 0; this.updateComboHud();
      this.slowUntil = Math.max(this.slowUntil, now + 5000);
      this.attachCactus();
      this.popText(this.hero.x, this.hero.y - 85, 'ОЙ!', '#a7e0b0');
      this.showHint('КАКТУС ЗАМЕДЛЯЕТ НА 5 СЕКУНД');
    }
    item.destroy();
  }

  changeScore(delta, label) {
    if (!this.started || this.finalStarted) return;
    this.score = Phaser.Math.Clamp(this.score + delta, 0, TARGET_SCORE);
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.saveBestScore(this.bestScore);
    }
    this.updateScoreHud();
    if (label && delta < 0) this.cameras.main.flash(90, 115, 145, 165, false);
    if (!this.cooperArrived && this.score >= 190) this.arriveCooper();
    if (!this.kuzyaArrived && this.score >= 410) this.arriveKuzya();
    if (this.score >= TARGET_SCORE) this.startFinal();
  }

  updateScoreHud() {
    if (!this.scoreText) return;
    this.scoreText.setText(`${this.score} / ${TARGET_SCORE}`);
    this.progressFill.width = Math.max(1, 281 * this.score / TARGET_SCORE);
    if (this.recordText) this.recordText.setText(`РЕКОРД ${this.bestScore}`);
  }

  updateComboHud() {
    if (!this.comboText) return;
    this.comboText.setText(this.comboCount > 0 ? `СЕРИЯ ×${this.comboCount}` : 'СЕРИЯ —');
    this.comboText.setColor(this.comboCount >= 3 ? '#ffe0a2' : '#d7e0df');
    this.comboText.setScale(this.comboCount >= 3 ? 1.08 : 1);
  }

  arriveCooper() {
    this.cooperArrived = true;
    if (this.cooperWindow) this.cooperWindow.setVisible(false);
    const parachute = this.add.image(1078, 258, 'parachute').setDepth(19).setScale(0.8);
    this.cooper = this.add.image(1078, 294, 'cooper').setDepth(20).setScale(0.73);
    this.tweens.add({ targets: [parachute, this.cooper], y: '+=265', duration: 2700, ease: 'Sine.easeInOut', onComplete: () => {
      parachute.destroy();
      this.cooper.setPosition(1080, 548).setScale(0.78);
      this.popText(1080, 487, 'Купер +50', '#ffe2a1');
      this.changeScore(50);
      if (this.started && !this.finalStarted) this.startCooperDrool();
    } });
    this.showHint('КУПЕР СПЕШИТ НА ПОМОЩЬ!');
  }

  startCooperDrool() {
    if (this.cooperDroolTimer) this.cooperDroolTimer.remove(false);
    if (!this.started || this.paused || this.finalStarted) return;
    this.cooperDroolTimer = this.time.addEvent({ delay: 2450, loop: true, callback: () => {
      if (!this.started || this.paused || this.finalStarted || !this.cooper?.active) return;
      this.fireDrool();
    } });
  }

  fireDrool() {
    if (!this.started || this.paused || this.finalStarted || !this.cooper?.active) return;
    const drop = this.physics.add.image(this.cooper.x - 26, this.cooper.y - 7, 'drool').setDepth(19).setScale(0.9);
    drop.kind = 'drool';
    drop.landed = false;
    drop.hit = false;
    drop.body.setAllowGravity(true);
    drop.body.setGravityY(420);
    drop.body.setVelocity(-Phaser.Math.Between(285, 365), -Phaser.Math.Between(520, 610));
    this.drools.add(drop);
  }

  landDrool(drop) {
    if (!drop?.active || drop.landed || !this.started || this.paused || this.finalStarted) return;
    drop.landed = true;
    const puddle = this.puddles.create(drop.x, GROUND_Y - 9, 'puddle').setDepth(14).setScale(0.8);
    puddle.used = false;
    puddle.refreshBody();
    this.time.delayedCall(5600, () => { if (puddle.active) puddle.destroy(); });
    drop.destroy();
  }

  hitByDrool(drop) {
    if (!drop?.active || drop.hit || !this.started || this.paused || this.finalStarted) return;
    drop.hit = true;
    this.changeScore(-10);
    this.popText(this.hero.x, this.hero.y - 92, '−10', '#b9e8e6');
    drop.destroy();
  }

  slipOnPuddle(puddle) {
    if (!puddle?.active || puddle.used || !this.started || this.paused || this.finalStarted) return;
    puddle.used = true;
    this.slideUntil = this.time.now + 2000;
    this.hero.setVelocityX(-this.facing * 355);
    this.popText(this.hero.x, this.hero.y - 90, 'СКОЛЬЗКО!', '#d2f0ef');
    this.time.delayedCall(2000, () => { if (puddle.active) puddle.destroy(); });
  }

  attachCactus() {
    if (this.cactusOnHero?.active) this.cactusOnHero.destroy();
    this.cactusOnHero = this.add.image(this.hero.x + 23, this.hero.y + 38, 'cactus').setDepth(24).setScale(0.34).setAngle(14);
  }

  arriveKuzya() {
    this.kuzyaArrived = true;
    if (this.kuzyaRoof) this.kuzyaRoof.setVisible(false);
    // Kuzya arrives from the sky under a parachute, then settles beside Cooper.
    const parachute = this.add.image(1015, -115, 'parachute').setDepth(20).setScale(0.78);
    const cat = this.add.image(1015, -65, 'kuzya').setDepth(21).setScale(0.82);
    const name = this.add.text(1015, -135, 'КУЗЯ', { fontFamily: 'Georgia', fontSize: '18px', fontStyle: 'bold', color: '#f5e5c4', stroke: '#293b50', strokeThickness: 4 }).setOrigin(0.5).setDepth(22);
    this.tweens.add({ targets: [parachute, cat, name], y: '+=650', duration: 2850, ease: 'Sine.easeInOut', onComplete: () => {
      parachute.destroy();
      cat.setPosition(1140, 550).setScale(0.78);
      name.setPosition(1140, 490);
      this.popText(1120, 455, 'Кузя +50', '#ffe2a1');
      this.changeScore(50);
      if (!this.started || this.finalStarted) return;
      this.tweens.add({ targets: cat, y: 545, duration: 850, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } });
    this.showHint('КУЗЯ СПУСКАЕТСЯ С НЕБА!');
  }

  tryTriggerHazard() {
    if (!this.started || this.paused || this.finalStarted || this.boarActive || this.poleActive) return;
    if (!this.boarTriggered) this.startBoarCharge();
    else if (!this.poleTriggered && this.score >= 300) this.startPoleAttack();
    else if (this.score >= 470 && Phaser.Math.Between(0, 1) === 1) this.startBoarCharge();
  }

  startBoarCharge() {
    if (!this.started || this.boarActive) return;
    this.boarTriggered = true;
    this.boarActive = true;
    const fromLeft = Phaser.Math.Between(0, 1) === 0;
    const warning = this.add.container(640, 150).setDepth(33);
    const board = this.add.rectangle(0, 0, 370, 58, 0x422c35, 0.92).setStrokeStyle(2, 0xe7c991);
    const direction = fromLeft ? 'СЛЕВА →' : '← СПРАВА';
    const text = this.add.text(0, 0, `⚠ КАБАНЧИК ${direction}`, { fontFamily: 'Georgia', fontSize: '22px', fontStyle: 'bold', color: '#ffe5ae' }).setOrigin(0.5);
    warning.add([board, text]);
    this.tweens.add({ targets: warning, alpha: 0, delay: 1050, duration: 280, onComplete: () => warning.destroy() });
    this.time.delayedCall(950, () => {
      if (!this.started || this.finalStarted) { this.boarActive = false; return; }
      this.boar = this.physics.add.sprite(fromLeft ? -75 : W + 75, 565, 'boar-0').setDepth(20).setScale(0.9);
      this.boarGroup.add(this.boar);
      this.boar.setFlipX(!fromLeft);
      this.boar.body.setAllowGravity(false); this.boar.body.setSize(77, 52).setOffset(18, 23);
      const pace = 1 + (this.score / TARGET_SCORE) * 0.14;
      this.boar.body.setVelocityX((fromLeft ? 1 : -1) * 650 * DIFFICULTIES[this.difficulty].fall * pace);
      this.boarAnim = this.time.addEvent({ delay: 150, loop: true, callback: () => {
        if (this.boar?.active) this.boar.setTexture(this.boar.texture.key === 'boar-0' ? 'boar-1' : 'boar-0');
        else this.boarAnim?.remove(false);
      } });
    });
  }

  hitByBoar(boar = this.boar) {
    if (!boar?.active) return;
    if (this.invulnerable) {
      boar.destroy(); this.boarActive = false; this.boarAnim?.remove(false);
      return;
    }
    this.changeScore(-100);
    this.slowUntil = Math.max(this.slowUntil, this.time.now + 10000);
    this.damage('boar');
    boar.destroy(); this.boarActive = false;
    this.boarAnim?.remove(false);
    this.popText(this.hero.x, this.hero.y - 105, '−100', '#ffb2a1');
  }

  startPoleAttack() {
    if (!this.started || this.poleActive) return;
    this.poleTriggered = true;
    this.poleActive = true;
    const warning = this.add.container(640, 145).setDepth(34);
    const board = this.add.rectangle(0, 0, 470, 66, 0x392b37, 0.96).setStrokeStyle(3, 0xe7c991);
    const warningText = this.add.text(0, 0, '⚠ ВНИМАНИЕ! ПАРЕНЬ НА ШЕСТЕ!', {
      fontFamily: 'Georgia', fontSize: '22px', fontStyle: 'bold', color: '#ffe5ae'
    }).setOrigin(0.5);
    warning.add([board, warningText]);
    this.showHint('ПАРЕНЬ НА ШЕСТЕ — ГОТОВЬСЯ ПРЫГАТЬ!');
    this.tweens.add({ targets: warning, scale: 1.07, yoyo: true, repeat: 2, duration: 300, ease: 'Sine.easeInOut' });
    this.time.delayedCall(1900, () => {
      warning.destroy();
      if (!this.started || this.paused || this.finalStarted) { this.poleActive = false; return; }
      // The wooden shaft is independent: only the performer rotates.
      const shaft = this.add.rectangle(1290, 555, 12, 270, 0x795b43).setStrokeStyle(3, 0x342b2d).setDepth(22);
      const pole = this.physics.add.sprite(1290, 555, 'pole-guy').setDepth(23).setScale(0.72);
      pole.body.setAllowGravity(false);
      pole.body.setSize(48, 104).setOffset(26, 20);
      this.poleShaft = shaft;
      this.poleGuy = pole;
      this.poleGroup.add(pole);
      this.tweens.add({ targets: [pole, shaft], x: 896, duration: 850, ease: 'Cubic.easeOut', onComplete: () => {
        if (!pole.active) return;
        this.poleSpin = this.tweens.add({ targets: pole, angle: 360, duration: 520, repeat: 3, ease: 'Linear' });
        this.time.delayedCall(2200, () => {
          if (!pole.active) return;
          this.tweens.add({ targets: [pole, shaft], x: -180, duration: 900, ease: 'Cubic.easeIn', onComplete: () => {
            pole.destroy(); shaft.destroy(); this.poleShaft = null; this.poleActive = false;
          } });
        });
      } });
    });
  }

  hitByPole(pole = this.poleGuy) {
    if (!pole?.active) return;
    if (this.invulnerable) { pole.destroy(); this.poleShaft?.destroy(); this.poleShaft = null; this.poleActive = false; return; }
    this.damage('pole');
    // The performer enters from the right and travels left: the hero is thrown the same way.
    this.stunUntil = this.time.now + 4200;
    this.hero.setVelocity(0, 0);
    this.hero.setAngle(90);
    this.tweens.add({ targets: this.hero, x: 72, duration: 720, ease: 'Cubic.easeOut' });
    pole.destroy(); this.poleShaft?.destroy(); this.poleShaft = null; this.poleActive = false;
    this.poleSpin?.stop();
    this.cameras.main.shake(300, 0.008);
    this.showHint('СБИЛ С НОГ — ПРИДЁТСЯ ПОЛЕЖАТЬ!');
  }

  damage(source = 'normal') {
    if (this.invulnerable || !this.started || this.finalStarted) return;
    this.lives = Math.max(0, this.lives - 1);
    this.updateLives();
    this.invulnerable = true;
    this.hero.setTint(0xffa4a8);
    if (source === 'boar') this.hero.setVelocityX(-this.facing * 260);
    this.hero.setVelocityY(-430);
    this.cameras.main.shake(220, 0.005);
    this.time.delayedCall(1500, () => {
      this.invulnerable = false;
      if (this.hero?.active) this.hero.clearTint();
    });
    if (this.lives <= 0) this.finishGame(false);
  }

  updateLives() {
    if (!this.lifeIcons) return;
    this.lifeIcons.forEach((heart, i) => {
      heart.setAlpha(i < this.lives ? 1 : 0.24);
      heart.setTint(i < this.lives ? 0xffffff : 0x71808d);
    });
  }

  startWindGust() {
    if (!this.started || this.finalStarted) return;
    const intensity = 1 + (this.score / TARGET_SCORE) * 0.22;
    this.windPower = Phaser.Math.Between(-155, 155) * intensity;
    this.lastWindTime = this.time.now;
    const label = this.windPower > 0 ? 'ВЕТЕР С ВОСТОКА' : 'ПОРЫВ ВЕТРА';
    this.showHint(label);
    this.tweens.add({ targets: this, windPower: 0, duration: 4200, ease: 'Sine.easeOut' });
  }

  togglePause() {
    if (!this.started || this.finalStarted) return;
    this.paused = !this.paused;
    if (this.paused) {
      this.touch = { left: false, right: false, jump: false, jumpQueued: false };
      this.tweens.pauseAll();
      this.physics.world.pause(); this.time.paused = true;
      this.controls?.setVisible(false);
      this.pauseOverlay = this.add.container(0, 0).setDepth(70);
      const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x091727, 0.78);
      const box = this.add.rectangle(W / 2, 385, 500, 330, 0x1c344b).setStrokeStyle(3, 0xd2b98d);
      const title = this.add.text(W / 2, 270, 'ПАУЗА', { fontFamily: 'Georgia', fontSize: '38px', fontStyle: 'bold', color: '#f7e7c7' }).setOrigin(0.5);
      const status = this.add.text(W / 2, 300, `СЧЁТ ${this.score} / ${TARGET_SCORE}   •   РЕКОРД ${this.bestScore}`, { fontFamily: 'Georgia', fontSize: '15px', color: '#e1d4b8' }).setOrigin(0.5);
      const resume = this.makeModalButton(W / 2, 340, 'ПРОДОЛЖИТЬ', () => this.togglePause());
      const restart = this.makeModalButton(W / 2, 415, 'НАЧАТЬ ЗАНОВО', () => {
        this.autoStartAfterRestart = true; this.scene.restart();
      });
      const menu = this.makeModalButton(W / 2, 490, 'В ГЛАВНОЕ МЕНЮ', () => {
        this.autoStartAfterRestart = false; this.scene.restart();
      });
      this.pauseOverlay.add([shade, box, title, status, resume, restart, menu]);
    } else {
      this.physics.world.resume(); this.time.paused = false;
      this.pauseOverlay?.destroy(); this.pauseOverlay = null;
      this.tweens.resumeAll();
      this.controls?.setVisible(!this.introActive);
    }
  }

  makeModalButton(x, y, label, action) {
    const group = this.add.container(x, y);
    const button = this.add.rectangle(0, 0, 240, 54, 0x994452).setStrokeStyle(2, 0xf2d39b).setInteractive({ useHandCursor: true });
    const text = this.add.text(0, 0, label, { fontFamily: 'Georgia', fontSize: '18px', fontStyle: 'bold', color: '#fff1d8' }).setOrigin(0.5);
    button.on('pointerdown', action);
    group.add([button, text]);
    return group;
  }

  showHint(message) {
    if (this.hintLabel?.active) this.hintLabel.destroy();
    this.hintLabel = this.add.text(W / 2, 110, message, { fontFamily: 'Georgia', fontSize: '17px', fontStyle: 'bold', color: '#fff0c8', stroke: '#24384c', strokeThickness: 5, backgroundColor: '#22394bbd', padding: { x: 13, y: 8 } }).setOrigin(0.5).setDepth(34);
    const currentHint = this.hintLabel;
    this.tweens.add({ targets: currentHint, alpha: 0, delay: 1700, duration: 500, onComplete: () => {
      if (currentHint?.active) currentHint.destroy();
      if (this.hintLabel === currentHint) this.hintLabel = null;
    } });
  }

  popText(x, y, text, color) {
    const label = this.add.text(x, y, text, { fontFamily: 'Georgia', fontSize: '20px', fontStyle: 'bold', color, stroke: '#243344', strokeThickness: 4 }).setOrigin(0.5).setDepth(32);
    this.tweens.add({ targets: label, y: y - 47, alpha: 0, duration: 900, onComplete: () => label.destroy() });
  }

  sparkBurst(x, y) {
    for (let i = 0; i < 5; i++) {
      const star = this.add.image(x + Phaser.Math.Between(-12, 12), y + Phaser.Math.Between(-8, 8), 'star').setDepth(31).setScale(0.16);
      this.tweens.add({ targets: star, x: star.x + Phaser.Math.Between(-40, 40), y: star.y - Phaser.Math.Between(25, 65), alpha: 0, scale: 0.02, duration: 520, onComplete: () => star.destroy() });
    }
  }

  startFinal() {
    if (this.finalStarted) return;
    this.finalStarted = true; this.started = false;
    this.itemSpawner?.remove(false); this.windSpawner?.remove(false); this.hazardSpawner?.remove(false); this.cooperDroolTimer?.remove(false);
    this.boarAnim?.remove(false);
    this.fallingItems?.clear(true, true); this.drools?.clear(true, true); this.puddles?.clear(true, true);
    this.boarGroup?.clear(true, true); this.poleGroup?.clear(true, true);
    this.controls?.setVisible(false); this.hud?.setVisible(false); this.heroShadow?.setVisible(false);
    this.tweens.killAll();
    if (this.boar?.active) this.boar.destroy(); if (this.poleGuy?.active) this.poleGuy.destroy();
    this.hero.setVelocity(0, 0); this.hero.body.enable = false;
    this.showFinalScene();
  }

  showFinalScene() {
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x10243b, 0.5).setDepth(55);
    const glow = this.add.circle(W / 2, 454, 235, 0xffd68c, 0.11).setDepth(56);
    this.tweens.add({ targets: glow, scale: 1.18, alpha: 0.18, duration: 2100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.hero.setDepth(62).setTexture(`${this.heroName}-hold`).setPosition(620, 550).setScale(1.18);
    const partner = this.heroName === 'nikita' ? 'milanka' : 'nikita';
    const beloved = this.add.image(685, 385, `${partner}-jump`).setDepth(61).setScale(0.88).setAngle(-12);
    this.tweens.add({ targets: beloved, y: 492, angle: -22, duration: 1800, ease: 'Sine.easeOut', onComplete: () => {
      beloved.setPosition(682, 475).setAngle(-18).setScale(0.82);
      const headline = this.add.text(W / 2, 165, 'С НОВЫМ ГОДОМ!', { fontFamily: 'Georgia', fontSize: '47px', fontStyle: 'bold', color: '#fff0cc', stroke: '#613e42', strokeThickness: 8 }).setOrigin(0.5).setDepth(70);
      const sub = this.add.text(W / 2, 220, 'Праздник снова вместе с вами.', { fontFamily: 'Georgia', fontSize: '21px', color: '#f4dfb9', stroke: '#283b4b', strokeThickness: 4 }).setOrigin(0.5).setDepth(70);
      for (let i = 0; i < 17; i++) {
        const heart = this.add.image(Phaser.Math.Between(200, 1080), Phaser.Math.Between(245, 600), 'heart').setDepth(65).setScale(Phaser.Math.FloatBetween(0.22, 0.48)).setAlpha(0.86);
        this.tweens.add({ targets: heart, y: heart.y - Phaser.Math.Between(80, 200), x: heart.x + Phaser.Math.Between(-45, 45), alpha: 0, duration: Phaser.Math.Between(1700, 3200), repeat: -1, delay: Phaser.Math.Between(0, 1500) });
      }
      this.finalButtons = this.add.container(0, 0).setDepth(80);
      const again = this.makeModalButton(640, 620, 'СЫГРАТЬ ЕЩЁ', () => { this.autoStartAfterRestart = true; this.scene.restart(); });
      this.finalButtons.add(again);
      } });
  }

  finishGame(won) {
    if (this.gameOverShown) return;
    this.gameOverShown = true; this.started = false; this.paused = true;
    this.itemSpawner?.remove(false); this.windSpawner?.remove(false); this.hazardSpawner?.remove(false); this.cooperDroolTimer?.remove(false);
    this.boarAnim?.remove(false);
    this.fallingItems?.clear(true, true); this.drools?.clear(true, true); this.puddles?.clear(true, true);
    this.boarGroup?.clear(true, true); this.poleGroup?.clear(true, true);
    this.controls?.setVisible(false); this.hud?.setVisible(false); this.heroShadow?.setVisible(false);
    this.tweens.killAll();
    this.hero?.body && (this.hero.body.enable = false);
    this.physics.world.pause();
    const overlay = this.add.container(0, 0).setDepth(90);
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x091727, 0.82);
    const box = this.add.rectangle(W / 2, 350, 560, 340, 0x1b3249).setStrokeStyle(3, 0xcbb58b);
    const title = this.add.text(W / 2, 278, 'ИСТОРИЯ ПРЕРВАЛАСЬ', { fontFamily: 'Georgia', fontSize: '30px', fontStyle: 'bold', color: '#f4dfbd' }).setOrigin(0.5);
    const body = this.add.text(W / 2, 340, `Собрано очков: ${this.score}\nЛучший результат: ${this.bestScore}\nСердечки закончились, но зима ещё не закончилась.`, { fontFamily: 'Georgia', fontSize: '18px', color: '#e5e5dc', align: 'center', lineSpacing: 8 }).setOrigin(0.5);
    const retry = this.makeModalButton(W / 2, 425, 'НАЧАТЬ ЗАНОВО', () => { this.autoStartAfterRestart = true; this.scene.restart(); });
    const menu = this.makeModalButton(W / 2, 490, 'В ГЛАВНОЕ МЕНЮ', () => { this.autoStartAfterRestart = false; this.scene.restart(); });
    overlay.add([shade, box, title, body, retry, menu]);
  }

  update(_time, delta) {
    if (!this.started || this.paused || !this.hero?.active || this.finalStarted) return;
    if (this.introActive) {
      this.heroShadow?.setPosition(this.hero.x, GROUND_Y + 4);
      return;
    }
    const dt = Math.min(delta, 50) / 1000;
    const now = this.time.now;
    const left = this.keys.left.isDown || this.keys.leftArrow.isDown || this.touch.left;
    const right = this.keys.right.isDown || this.keys.rightArrow.isDown || this.touch.right;
    const jumpPressed =
      Phaser.Input.Keyboard.JustDown(this.keys.jump) ||
      Phaser.Input.Keyboard.JustDown(this.keys.jumpW) ||
      Phaser.Input.Keyboard.JustDown(this.keys.up) ||
      this.touch.jumpQueued || this.touch.jump;

    if (jumpPressed) this.jumpBufferUntil = now + 150;
    this.touch.jumpQueued = false;
    this.touch.jump = false;

    const grounded = this.hero.body.blocked.down;
    if (grounded) this.lastGroundedAt = now;
    const stunned = now < this.stunUntil;
    const sliding = now < this.slideUntil;
    const slowed = now < this.slowUntil;
    const cfg = DIFFICULTIES[this.difficulty];

    if (!stunned && !sliding) {
      let dir = 0;
      if (left) dir -= 1;
      if (right) dir += 1;
      if (dir !== 0) this.facing = dir;
      const targetVelocity = dir * cfg.speed * (slowed ? 0.53 : 1);
      const response = 1 - Math.exp(-dt * 13);
      this.hero.setVelocityX(Phaser.Math.Linear(this.hero.body.velocity.x, targetVelocity, response));

      const canUseCoyoteTime = now - this.lastGroundedAt <= 115;
      if (this.jumpBufferUntil > now && (grounded || canUseCoyoteTime)) {
        this.hero.setVelocityY(-545);
        this.jumpBufferUntil = 0;
        this.lastGroundedAt = -Infinity;
        this.spawnJumpPuff();
      }
    } else {
      const passiveResponse = 1 - Math.exp(-dt * (sliding ? 1.15 : 3.8));
      this.hero.setVelocityX(Phaser.Math.Linear(this.hero.body.velocity.x, 0, passiveResponse));
      this.jumpBufferUntil = 0;
    }

    if (now >= this.stunUntil && this.hero.angle !== 0) this.hero.setAngle(0);
    if (this.hero.x < 52) { this.hero.x = 52; this.hero.setVelocityX(Math.max(0, this.hero.body.velocity.x)); }
    if (this.hero.x > W - 52) { this.hero.x = W - 52; this.hero.setVelocityX(Math.min(0, this.hero.body.velocity.x)); }

    if (now < this.stunUntil || (this.invulnerable && this.hero.body.velocity.y < -100)) {
      this.hero.setTexture(`${this.heroName}-hurt`);
    } else if (!this.hero.body.blocked.down && this.hero.body.velocity.y < -40) {
      this.hero.setTexture(`${this.heroName}-jump`);
    } else if (!this.hero.body.blocked.down && this.hero.body.velocity.y > 55) {
      this.hero.setTexture(`${this.heroName}-fall`);
    } else if (Math.abs(this.hero.body.velocity.x) > 25) {
      this.hero.setTexture(`${this.heroName}-run-${Math.floor(now / 145) % 2}`);
    } else {
      this.hero.setTexture(`${this.heroName}-idle`);
    }
    this.hero.setFlipX(this.facing < 0);

    if (this.heroShadow?.active) {
      const heightAboveGround = Math.max(0, GROUND_Y - (this.hero.y + 71));
      const shadowScale = Phaser.Math.Clamp(1 - heightAboveGround / 500, 0.42, 1);
      this.heroShadow.setPosition(this.hero.x, GROUND_Y + 4);
      this.heroShadow.setScale(shadowScale, 1);
      this.heroShadow.setAlpha(0.34 - (1 - shadowScale) * 0.2);
    }

    if (this.cactusOnHero?.active) {
      if (now >= this.slowUntil) { this.cactusOnHero.destroy(); this.cactusOnHero = null; }
      else this.cactusOnHero.setPosition(this.hero.x + (this.facing > 0 ? 27 : -27), this.hero.y + 37);
    }

    if (this.comboCount > 0 && now - this.lastPositiveCollectAt > 4200) {
      this.comboCount = 0;
      this.lastPositiveCollectAt = 0;
      this.updateComboHud();
    }

    this.fallingItems?.children.iterate(item => {
      if (!item?.active) return;
      const wind = this.windPower * 0.45;
      item.body.setVelocityX(wind + Math.sin(now / 360 + item.driftPhase) * item.driftAmount);
      item.rotation += (item.kind === 'alarm' ? 0.009 : 0.003) * (this.windPower >= 0 ? 1 : -1);
      if (item.y > H + 100 || item.x < -120 || item.x > W + 120) item.destroy();
    });

    this.drools?.children.iterate(drop => {
      if (drop?.active && (drop.y > H + 40 || drop.x < -50 || drop.x > W + 50)) drop.destroy();
    });
    if (this.boar?.active && (this.boar.x < -150 || this.boar.x > W + 150)) {
      this.boar.destroy();
      this.boarActive = false;
      this.boarAnim?.remove(false);
    }
    if (this.poleGuy?.active && this.poleGuy.x < -200) {
      this.poleGuy.destroy();
      this.poleShaft?.destroy(); this.poleShaft = null;
      this.poleActive = false;
    }
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W,
  height: H,
  backgroundColor: '#10243b',
  physics: { default: 'arcade', arcade: { gravity: { y: 1180 }, debug: false } },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  render: { antialias: true, roundPixels: false },
  scene: [WinterStory]
});
