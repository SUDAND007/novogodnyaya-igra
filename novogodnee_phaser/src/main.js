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
    this.score = 0;
    this.lives = 3;
    this.started = false;
    this.paused = false;
    this.invulnerable = false;
    this.touch = { left: false, right: false, jump: false };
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
  }

  preload() {
    this.load.image('courtyard-painting', '/art/courtyard-storybook.svg');
    this.load.image('courtyard-photo', '/art/photo_2026-12-29_16-03-45.jpg');
    this.load.image('foreground-spruce', '/art/foreground-spruce.png');
    this.load.image('snowy-shrub', '/art/snowy-shrub.png');
    this.load.image('winter-bench', '/art/winter-bench.png');
    this.load.image('street-lamp', '/art/street-lamp.png');
  }

  create() {
    // Reset every run-scoped flag; Phaser may reuse the Scene instance on restart.
    this.score = 0; this.lives = 3; this.started = false; this.paused = false;
    this.invulnerable = false; this.finalStarted = false; this.gameOverShown = false;
    this.touch = { left: false, right: false, jump: false };
    this.slowUntil = 0; this.stunUntil = 0; this.slideUntil = 0;
    this.cooperArrived = false; this.kuzyaArrived = false;
    this.boarTriggered = false; this.poleTriggered = false; this.boarActive = false; this.poleActive = false;
    this.windPower = 0; this.lastWindTime = 0; this.facing = 1;
    this.physics.world.setBounds(0, 0, W, H);
    this.cameras.main.setBounds(0, 0, W, H).setScroll(0, 0);
    this.difficulty = this.readDifficulty();
    this.makeArt();
    this.paintWorld();
    this.makeSnow();
    this.keys = this.input.keyboard.addKeys({
      left: 'A', right: 'D', leftArrow: 'LEFT', rightArrow: 'RIGHT',
      jump: 'SPACE', jumpW: 'W', up: 'UP', esc: 'ESC'
    });
    this.createAmbientFriends();
    this.createMenu();
    this.input.on('pointerdown', pointer => { this.pointerStartY = pointer.y; });
    this.input.on('pointerup', pointer => {
      if (this.started && this.pointerStartY !== undefined && this.pointerStartY - pointer.y > 55) this.touch.jump = true;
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
    g.fillStyle(0x142438, 0.3); g.fillEllipse(47, 127, 65, 10);
    g.lineStyle(11, 0x2f2c36, 1); g.lineBetween(48, 35, 53, 121);
    g.lineStyle(6, 0x80654e, 1); g.lineBetween(48, 35, 53, 121);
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

  paintWorld() {
    // Full-screen hand-illustrated environment; the camera stays locked to this frame.
    this.add.image(0, 0, 'courtyard-photo')
      .setOrigin(0, 0)
      .setDisplaySize(W, H)
      .setDepth(0);

    // Soft foreground haze separates the playable lane from the distant facade.
    const atmosphere = this.add.graphics().setDepth(1);
    atmosphere.fillStyle(0xd8e4e6, 0.075);
    atmosphere.fillEllipse(640, 552, 1320, 170);
    atmosphere.fillStyle(0xf4d9a5, 0.045);
    atmosphere.fillEllipse(640, 500, 700, 230);

    // A few tiny snow ridges add irregularity to the otherwise fixed ground plane.
    const snowDetails = this.add.graphics().setDepth(2);
    snowDetails.lineStyle(2, 0xffffff, 0.36);
    snowDetails.beginPath();
    snowDetails.moveTo(0, 608); snowDetails.lineTo(115, 601); snowDetails.lineTo(214, 609);
    snowDetails.lineTo(340, 600); snowDetails.lineTo(462, 607); snowDetails.lineTo(590, 601);
    snowDetails.lineTo(725, 608); snowDetails.lineTo(850, 600); snowDetails.lineTo(1002, 607);
    snowDetails.lineTo(1140, 600); snowDetails.lineTo(1280, 606); snowDetails.strokePath();

    // Mid-ground decorations: fixed depth behind the player, never treated as platforms.
    // Soft contact shadows anchor each prop to the snowy ground.
    const propShadows = this.add.graphics().setDepth(14);
    propShadows.fillStyle(0x101d2a, 0.22);
    propShadows.fillEllipse(92, 616, 190, 27);
    propShadows.fillEllipse(374, 614, 170, 24);
    propShadows.fillEllipse(1016, 614, 220, 25);
    propShadows.fillEllipse(1180, 616, 88, 18);

    this.midgroundProps = [
      this.add.image(92, 618, 'foreground-spruce').setOrigin(0.5, 1).setDisplaySize(226, 326).setDepth(15),
      this.add.image(374, 618, 'snowy-shrub').setOrigin(0.5, 1).setDisplaySize(174, 112).setDepth(15),
      this.add.image(1016, 618, 'winter-bench').setOrigin(0.5, 1).setDisplaySize(248, 139).setDepth(15),
      this.add.image(1180, 618, 'street-lamp').setOrigin(0.5, 1).setDisplaySize(92, 278).setDepth(15)
    ];

    // A close snow lip at the bottom edge gives the camera a foreground plane.
    // It is scenery only and does not affect movement or collisions.
    const nearSnow = this.add.graphics().setDepth(25);
    nearSnow.fillStyle(0xdce7ec, 0.92);
    nearSnow.beginPath();
    nearSnow.moveTo(0, 692);
    nearSnow.lineTo(110, 681); nearSnow.lineTo(228, 690);
    nearSnow.lineTo(354, 679); nearSnow.lineTo(492, 691);
    nearSnow.lineTo(642, 682); nearSnow.lineTo(795, 692);
    nearSnow.lineTo(944, 680); nearSnow.lineTo(1090, 690);
    nearSnow.lineTo(1280, 679); nearSnow.lineTo(1280, 720);
    nearSnow.lineTo(0, 720); nearSnow.closePath(); nearSnow.fillPath();
    nearSnow.lineStyle(3, 0xffffff, 0.7);
    nearSnow.beginPath();
    nearSnow.moveTo(0, 692); nearSnow.lineTo(110, 681); nearSnow.lineTo(228, 690);
    nearSnow.lineTo(354, 679); nearSnow.lineTo(492, 691); nearSnow.lineTo(642, 682);
    nearSnow.lineTo(795, 692); nearSnow.lineTo(944, 680); nearSnow.lineTo(1090, 690);
    nearSnow.lineTo(1280, 679); nearSnow.strokePath();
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
    this.snow = this.add.particles(0, 0, 'snow-dot', {
      x: { min: -10, max: W + 10 }, y: { min: -30, max: -5 },
      lifespan: { min: 7800, max: 13500 }, speedY: { min: 28, max: 78 },
      speedX: { min: -16, max: 18 }, scale: { start: 0.7, end: 0.12 },
      alpha: { start: 0.74, end: 0.12 }, frequency: 70, quantity: 1,
      blendMode: Phaser.BlendModes.ADD
    }).setDepth(22);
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
      const rules = '← → или A / D — передвижение\nПробел, W, ↑ или экранная кнопка — прыжок\n\nПолезные предметы приносят очки.\nСосульки и будильники уменьшают счёт.\nКактус временно замедляет героя.\nОпасные столкновения отнимают сердечко.\nУ тебя три сердечка — береги их!';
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
    this.slowUntil = 0; this.stunUntil = 0; this.slideUntil = 0;
    this.windPower = 0; this.lastWindTime = 0;
    this.boarActive = false; this.poleActive = false; this.gameOverShown = false;
    this.cactusOnHero?.destroy(); this.cactusOnHero = null;
    this.menuRoot.setVisible(false);
    this.menuHero.setVisible(false);
    this.createHud();
    this.createPlayer();
    this.createControls();
    this.createGameplayGroups();
    this.startSpawnLoops();
    this.showHint('СОБИРАЙ ПРАЗДНИЧНЫЕ ПРЕДМЕТЫ');
  }

  createHud() {
    this.hud = this.add.container(0, 0).setDepth(35);
    const board = this.add.rectangle(640, 35, 1210, 54, 0x14283d, 0.83).setStrokeStyle(2, 0xc4b18b, 0.7);
    const scoreTitle = this.add.text(55, 20, 'СЧЁТ', { fontFamily: 'Georgia', fontSize: '13px', color: '#d7c8a9' });
    this.scoreText = this.add.text(55, 39, '0 / 670', { fontFamily: 'Georgia', fontSize: '22px', fontStyle: 'bold', color: '#fff0ce' }).setOrigin(0, 0.5);
    this.progressBack = this.add.rectangle(292, 39, 285, 12, 0x0a1929, 0.9).setOrigin(0, 0.5).setStrokeStyle(1, 0x8da1aa, 0.8);
    this.progressFill = this.add.rectangle(294, 39, 1, 8, 0xe6b96f).setOrigin(0, 0.5);
    const level = this.add.text(690, 37, 'ЗИМНИЙ ДВОР', { fontFamily: 'Georgia', fontSize: '16px', fontStyle: 'bold', color: '#f2e7d2' }).setOrigin(0.5);
    this.lifeIcons = [];
    for (let i = 0; i < 3; i++) this.lifeIcons.push(this.add.image(1058 + i * 40, 38, 'heart').setScale(0.58));
    const pause = this.add.rectangle(1190, 38, 55, 40, 0x304b60, 0.95).setStrokeStyle(2, 0xaebcbd).setInteractive({ useHandCursor: true });
    const pauseText = this.add.text(1190, 38, 'Ⅱ', { fontFamily: 'Georgia', fontSize: '22px', color: '#fff0d0' }).setOrigin(0.5);
    pause.on('pointerdown', () => this.togglePause());
    this.hud.add([board, scoreTitle, this.scoreText, this.progressBack, this.progressFill, level, ...this.lifeIcons, pause, pauseText]);
  }

  createPlayer() {
    this.hero = this.physics.add.sprite(168, 548, `${this.heroName}-idle`).setDepth(18);
    this.hero.setCollideWorldBounds(true).setMaxVelocity(400, 900).setDragX(1900);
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
      c.on('pointerdown', () => { this.touch[key] = true; });
      const release = () => { this.touch[key] = false; };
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
    this.physics.add.overlap(this.hero, this.fallingItems, (_, item) => this.collectFalling(item));
    this.physics.add.overlap(this.hero, this.drools, (_, drop) => this.hitByDrool(drop));
    this.physics.add.overlap(this.hero, this.puddles, (_, puddle) => this.slipOnPuddle(puddle));
  }

  startSpawnLoops() {
    const cfg = DIFFICULTIES[this.difficulty];
    this.itemSpawner = this.time.addEvent({ delay: cfg.spawn, loop: true, callback: () => this.spawnFallingItem() });
    this.windSpawner = this.time.addEvent({ delay: 7200, loop: true, callback: () => this.startWindGust() });
    this.hazardSpawner = this.time.addEvent({ delay: 15000 * cfg.hazard, loop: true, callback: () => this.tryTriggerHazard() });
    this.cooperDroolTimer = null;
  }

  spawnFallingItem() {
    if (!this.started || this.paused || this.finalStarted) return;
    const positive = ['gift', 'mandarin', 'sparkler'];
    const hazards = ['icicle', 'alarm', 'cactus'];
    const isHazard = Phaser.Math.Between(0, 99) < 27;
    const key = isHazard ? Phaser.Utils.Array.GetRandom(hazards) : Phaser.Utils.Array.GetRandom(positive);
    let x;
    if (this.boarActive) x = Phaser.Math.Between(0, 1) ? Phaser.Math.Between(80, 150) : Phaser.Math.Between(1130, 1200);
    else x = Phaser.Math.Between(100, 1180);
    const y = Phaser.Math.Between(-90, -35);
    const item = this.physics.add.image(x, y, key).setDepth(16);
    item.kind = key;
    item.body.setAllowGravity(false);
    const cfg = DIFFICULTIES[this.difficulty];
    const baseFall = key === 'icicle' ? 270 : key === 'cactus' ? 235 : 210;
    const vy = baseFall * cfg.fall * Phaser.Math.FloatBetween(0.82, 1.16);
    item.body.setVelocity(vy > 0 ? this.windPower * 0.45 : 0, vy);
    item.setScale(key === 'gift' ? 0.75 : key === 'mandarin' ? 0.72 : key === 'sparkler' ? 0.72 : key === 'cactus' ? 0.76 : 0.7);
    item.rotation = Phaser.Math.FloatBetween(-0.15, 0.15);
    if (key === 'sparkler') item.setBlendMode(Phaser.BlendModes.ADD);
    this.fallingItems.add(item);
  }

  collectFalling(item) {
    if (!item.active || !this.started) return;
    const kind = item.kind;
    if (kind === 'gift' || kind === 'mandarin' || kind === 'sparkler') {
      this.changeScore(20, `+20`);
      this.popText(item.x, item.y, '+20', '#ffe6ad');
      this.sparkBurst(item.x, item.y);
    } else if (kind === 'icicle' || kind === 'alarm') {
      this.changeScore(-20, '-20');
      this.popText(item.x, item.y, '−20', '#cfdae5');
      this.cameras.main.shake(100, 0.002);
    } else if (kind === 'cactus') {
      this.slowUntil = Math.max(this.slowUntil, this.time.now + 5000);
      this.attachCactus();
      this.popText(this.hero.x, this.hero.y - 85, 'ОЙ!', '#a7e0b0');
    }
    item.destroy();
  }

  changeScore(delta, label) {
    if (!this.started || this.finalStarted) return;
    this.score = Phaser.Math.Clamp(this.score + delta, 0, TARGET_SCORE);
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
      this.startCooperDrool();
    } });
    this.showHint('КУПЕР СПЕШИТ НА ПОМОЩЬ!');
  }

  startCooperDrool() {
    if (this.cooperDroolTimer) this.cooperDroolTimer.remove(false);
    this.cooperDroolTimer = this.time.addEvent({ delay: 2450, loop: true, callback: () => {
      if (!this.started || this.paused || this.finalStarted || !this.cooper?.active) return;
      this.fireDrool();
    } });
  }

  fireDrool() {
    const drop = this.physics.add.image(this.cooper.x - 26, this.cooper.y - 7, 'drool').setDepth(19).setScale(0.9);
    drop.kind = 'drool';
    drop.body.setAllowGravity(true);
    drop.body.setGravityY(420);
    drop.body.setVelocity(-Phaser.Math.Between(285, 365), -Phaser.Math.Between(520, 610));
    this.drools.add(drop);
    this.physics.add.collider(drop, this.ground, () => {
      if (!drop.active) return;
      const puddle = this.puddles.create(drop.x, GROUND_Y - 9, 'puddle').setDepth(14).setScale(0.8);
      puddle.used = false;
      puddle.refreshBody();
      this.time.delayedCall(5600, () => { if (puddle.active) puddle.destroy(); });
      drop.destroy();
    });
  }

  hitByDrool(drop) {
    if (!drop.active || !this.started) return;
    this.changeScore(-10);
    this.popText(this.hero.x, this.hero.y - 92, '−10', '#b9e8e6');
    drop.destroy();
  }

  slipOnPuddle(puddle) {
    if (!puddle.active || puddle.used || !this.started) return;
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
    const cat = this.add.image(1015, 85, 'kuzya').setDepth(21).setScale(0.82);
    const name = this.add.text(1015, 31, 'КУЗЯ', { fontFamily: 'Georgia', fontSize: '18px', fontStyle: 'bold', color: '#f5e5c4', stroke: '#293b50', strokeThickness: 4 }).setOrigin(0.5).setDepth(22);
    this.tweens.add({ targets: [cat, name], y: '-=160', duration: 650, ease: 'Cubic.easeIn', onComplete: () => {
      cat.setPosition(1230, -100); name.setPosition(1230, -150);
      this.tweens.add({ targets: [cat, name], y: '+=700', duration: 1550, ease: 'Quad.easeIn', onComplete: () => {
        cat.setPosition(1140, 550).setScale(0.78); name.setPosition(1140, 490);
        this.popText(1120, 455, 'Кузя +50', '#ffe2a1');
        this.changeScore(50);
        this.tweens.add({ targets: cat, y: 545, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      } });
    } });
    this.showHint('КУЗЯ ТОЖЕ ЗДЕСЬ!');
  }

  tryTriggerHazard() {
    if (!this.started || this.paused || this.finalStarted) return;
    if (!this.boarTriggered) this.startBoarCharge();
    else if (!this.poleTriggered && this.score >= 300) this.startPoleAttack();
    else if (this.score >= 470 && Phaser.Math.Between(0, 1) === 1) this.startBoarCharge();
  }

  startBoarCharge() {
    if (!this.started || this.boarActive) return;
    this.boarTriggered = true;
    this.boarActive = true;
    const warning = this.add.container(640, 150).setDepth(33);
    const board = this.add.rectangle(0, 0, 300, 58, 0x422c35, 0.92).setStrokeStyle(2, 0xe7c991);
    const text = this.add.text(0, 0, '⚠ КАБАНЧИК!', { fontFamily: 'Georgia', fontSize: '23px', fontStyle: 'bold', color: '#ffe5ae' }).setOrigin(0.5);
    warning.add([board, text]);
    this.tweens.add({ targets: warning, alpha: 0, delay: 1050, duration: 280, onComplete: () => warning.destroy() });
    this.time.delayedCall(950, () => {
      if (!this.started || this.finalStarted) { this.boarActive = false; return; }
      const fromLeft = Phaser.Math.Between(0, 1) === 0;
      this.boar = this.physics.add.sprite(fromLeft ? -75 : W + 75, 565, 'boar-0').setDepth(20).setScale(0.9);
      this.boar.setFlipX(!fromLeft);
      this.boar.body.setAllowGravity(false); this.boar.body.setSize(77, 52).setOffset(18, 23);
      this.boar.body.setVelocityX((fromLeft ? 1 : -1) * 650 * DIFFICULTIES[this.difficulty].fall);
      this.boarAnim = this.time.addEvent({ delay: 150, loop: true, callback: () => { if (this.boar?.active) this.boar.setTexture(this.boar.texture.key === 'boar-0' ? 'boar-1' : 'boar-0'); } });
      this.physics.add.overlap(this.hero, this.boar, () => this.hitByBoar());
    });
  }

  hitByBoar() {
    if (!this.boar?.active || this.invulnerable) return;
    this.changeScore(-100);
    this.slowUntil = Math.max(this.slowUntil, this.time.now + 10000);
    this.damage('boar');
    this.boar.destroy(); this.boarActive = false;
    this.popText(this.hero.x, this.hero.y - 105, '−100', '#ffb2a1');
  }

  startPoleAttack() {
    if (!this.started || this.poleActive) return;
    this.poleTriggered = true;
    this.poleActive = true;
    this.showHint('ОСТОРОЖНО!');
    const pole = this.physics.add.sprite(1290, 555, 'pole-guy').setDepth(23).setScale(0.72);
    pole.body.setAllowGravity(false); pole.body.setSize(47, 104).setOffset(27, 22);
    this.poleGuy = pole;
    this.tweens.add({ targets: pole, x: 896, duration: 620, ease: 'Cubic.easeOut', onComplete: () => {
      if (!pole.active) return;
      this.physics.add.overlap(this.hero, pole, () => this.hitByPole());
      this.time.delayedCall(1150, () => {
        if (!pole.active) return;
        this.tweens.add({ targets: pole, x: -180, duration: 750, onComplete: () => { pole.destroy(); this.poleActive = false; } });
      });
    } });
  }

  hitByPole() {
    if (!this.poleGuy?.active || this.invulnerable) return;
    this.damage('pole');
    this.hero.setVelocity(-this.facing * 250, -560);
    this.stunUntil = this.time.now + 3000;
    this.poleGuy.destroy(); this.poleActive = false;
    this.cameras.main.shake(260, 0.007);
    this.showHint('ОГЛУШЁН — ПЕРЕДОХНИ!');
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
    this.windPower = Phaser.Math.Between(-155, 155);
    this.lastWindTime = this.time.now;
    const label = this.windPower > 0 ? 'ВЕТЕР С ВОСТОКА' : 'ПОРЫВ ВЕТРА';
    this.showHint(label);
    this.tweens.add({ targets: this, windPower: 0, duration: 4200, ease: 'Sine.easeOut' });
  }

  togglePause() {
    if (!this.started || this.finalStarted) return;
    this.paused = !this.paused;
    if (this.paused) {
      this.physics.world.pause(); this.time.paused = true;
      this.pauseOverlay = this.add.container(0, 0).setDepth(70);
      const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x091727, 0.76);
      const box = this.add.rectangle(W / 2, 350, 480, 270, 0x1c344b).setStrokeStyle(3, 0xd2b98d);
      const title = this.add.text(W / 2, 285, 'ПАУЗА', { fontFamily: 'Georgia', fontSize: '38px', fontStyle: 'bold', color: '#f7e7c7' }).setOrigin(0.5);
      const resume = this.makeModalButton(W / 2, 365, 'ПРОДОЛЖИТЬ', () => this.togglePause());
      this.pauseOverlay.add([shade, box, title, resume]);
    } else {
      this.physics.world.resume(); this.time.paused = false;
      this.pauseOverlay?.destroy(); this.pauseOverlay = null;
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
    this.fallingItems?.clear(true, true); this.drools?.clear(true, true); this.puddles?.clear(true, true);
    this.controls?.setVisible(false); this.hud?.setVisible(false);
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
    this.controls?.setVisible(false); this.physics.world.pause();
    const overlay = this.add.container(0, 0).setDepth(90);
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x091727, 0.82);
    const box = this.add.rectangle(W / 2, 350, 560, 310, 0x1b3249).setStrokeStyle(3, 0xcbb58b);
    const title = this.add.text(W / 2, 278, 'ИСТОРИЯ ПРЕРВАЛАСЬ', { fontFamily: 'Georgia', fontSize: '30px', fontStyle: 'bold', color: '#f4dfbd' }).setOrigin(0.5);
    const body = this.add.text(W / 2, 340, `Собрано очков: ${this.score}\nСердечки закончились, но зима ещё не закончилась.`, { fontFamily: 'Georgia', fontSize: '18px', color: '#e5e5dc', align: 'center', lineSpacing: 8 }).setOrigin(0.5);
    const retry = this.makeModalButton(W / 2, 435, 'НАЧАТЬ ЗАНОВО', () => { this.autoStartAfterRestart = true; this.scene.restart(); });
    overlay.add([shade, box, title, body, retry]);
  }

  update(_time, delta) {
    if (!this.started || this.paused || !this.hero?.active || this.finalStarted) return;
    const dt = Math.min(delta, 34);
    const now = this.time.now;
    const left = this.keys.left.isDown || this.keys.leftArrow.isDown || this.touch.left;
    const right = this.keys.right.isDown || this.keys.rightArrow.isDown || this.touch.right;
    const jumpPressed = Phaser.Input.Keyboard.JustDown(this.keys.jump) || Phaser.Input.Keyboard.JustDown(this.keys.jumpW) || Phaser.Input.Keyboard.JustDown(this.keys.up) || this.touch.jump;
    const stunned = now < this.stunUntil;
    const sliding = now < this.slideUntil;
    const slowed = now < this.slowUntil;
    const cfg = DIFFICULTIES[this.difficulty];
    if (!stunned && !sliding) {
      let dir = 0;
      if (left) dir -= 1; if (right) dir += 1;
      if (dir !== 0) { this.facing = dir; this.hero.setVelocityX(dir * cfg.speed * (slowed ? 0.53 : 1)); }
      else this.hero.setVelocityX(0);
      if (jumpPressed && this.hero.body.blocked.down) this.hero.setVelocityY(-545);
    }
    this.touch.jump = false;
    if (this.hero.x < 52) this.hero.x = 52;
    if (this.hero.x > W - 52) this.hero.x = W - 52;
    // Character pose selection and facing.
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
    if (this.cactusOnHero?.active) {
      if (now >= this.slowUntil) { this.cactusOnHero.destroy(); this.cactusOnHero = null; }
      else this.cactusOnHero.setPosition(this.hero.x + (this.facing > 0 ? 27 : -27), this.hero.y + 37);
    }
    // Gusts gently bend falling collectibles across the fixed scene.
    this.fallingItems?.children.iterate(item => {
      if (!item?.active) return;
      item.body.setVelocityX(this.windPower + Math.sin(now / 410 + item.y / 70) * 13);
      item.rotation += (item.kind === 'alarm' ? 0.009 : 0.003) * (this.windPower >= 0 ? 1 : -1);
      if (item.y > H + 100 || item.x < -120 || item.x > W + 120) item.destroy();
    });
    this.drools?.children.iterate(drop => { if (drop?.active && (drop.y > H + 40 || drop.x < -50)) drop.destroy(); });
    if (this.boar?.active && (this.boar.x < -150 || this.boar.x > W + 150)) {
      this.boar.destroy(); this.boarActive = false; this.boarAnim?.remove(false);
    }
    if (this.poleGuy?.active && this.poleGuy.x < -200) { this.poleGuy.destroy(); this.poleActive = false; }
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
