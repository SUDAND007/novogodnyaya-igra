import Phaser from 'phaser';
import './style.css';

const W = 1280;
const H = 720;

class CourtyardScene extends Phaser.Scene {
  constructor() {
    super('courtyard');
    this.score = 0;
    this.hearts = 3;
    this.selectedHero = 'nikita';
    this.started = false;
    this.invulnerable = false;
    this.touch = { left: false, right: false, jump: false };
  }

  create() {
    this.cameras.main.setBounds(0, 0, W, H).setScroll(0, 0);
    this.physics.world.setBounds(0, 0, W, H);
    this.makeTextures();
    this.drawCourtyard();
    this.createWorld();
    this.createHud();
    this.createTouchControls();
    this.showMenu();
    this.createSnow();
    this.keys = this.input.keyboard.addKeys('A,D,LEFT,RIGHT,SPACE,W,UP,ESC');
    this.scale.on('resize', () => this.cameras.main.setScroll(0, 0));
  }

  makeTextures() {
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    // Two distinct, readable adventurer silhouettes.
    g.clear();
    g.fillStyle(0x17253b); g.fillEllipse(32, 80, 42, 10);
    g.fillStyle(0x263e60); g.fillRoundedRect(14, 33, 36, 42, 9);
    g.fillStyle(0xe9edf4); g.fillRoundedRect(15, 35, 34, 36, 8);
    g.fillStyle(0x253a5a); g.fillRoundedRect(15, 57, 34, 16, 5);
    g.fillStyle(0xf0c7a6); g.fillCircle(32, 20, 15);
    g.fillStyle(0x28334b); g.fillRoundedRect(16, 5, 33, 10, 5); g.fillRect(20, 2, 25, 7);
    g.fillStyle(0x28334b); g.fillCircle(27, 20, 2); g.fillCircle(38, 20, 2);
    g.fillStyle(0x9d263c); g.fillRoundedRect(8, 37, 9, 31, 4); g.fillRoundedRect(47, 37, 9, 31, 4);
    g.fillStyle(0x17253b); g.fillRoundedRect(17, 69, 12, 13, 4); g.fillRoundedRect(35, 69, 12, 13, 4);
    g.generateTexture('hero-nikita', 64, 88);

    g.clear();
    g.fillStyle(0x17253b); g.fillEllipse(32, 80, 42, 10);
    g.fillStyle(0x713b65); g.fillRoundedRect(13, 34, 38, 41, 10);
    g.fillStyle(0xe8a9c5); g.fillRoundedRect(15, 38, 34, 34, 8);
    g.fillStyle(0x7d426e); g.fillRoundedRect(15, 58, 34, 15, 5);
    g.fillStyle(0xf0c7a6); g.fillCircle(32, 20, 15);
    g.fillStyle(0x5b302c); g.fillEllipse(32, 12, 34, 20); g.fillRoundedRect(14, 13, 8, 42, 4); g.fillRoundedRect(42, 13, 8, 42, 4);
    g.fillStyle(0x28334b); g.fillCircle(27, 20, 2); g.fillCircle(38, 20, 2);
    g.fillStyle(0xe8a9c5); g.fillRoundedRect(8, 39, 9, 29, 4); g.fillRoundedRect(47, 39, 9, 29, 4);
    g.fillStyle(0x17253b); g.fillRoundedRect(17, 69, 12, 13, 4); g.fillRoundedRect(35, 69, 12, 13, 4);
    g.generateTexture('hero-milanka', 64, 88);

    g.clear();
    g.fillStyle(0xc73c48); g.fillRoundedRect(3, 8, 34, 29, 4); g.fillStyle(0xffd98a); g.fillRect(17, 8, 6, 29); g.fillRect(3, 19, 34, 5); g.fillStyle(0xffedb5); g.fillTriangle(13, 8, 20, 0, 27, 8); g.generateTexture('gift', 40, 40);
    g.clear();
    g.fillStyle(0xf39b27); g.fillCircle(18, 19, 15); g.fillStyle(0xffc15c); g.fillCircle(13, 13, 5); g.fillStyle(0x5b9c50); g.fillEllipse(23, 3, 13, 6); g.generateTexture('mandarin', 38, 38);
    g.clear();
    g.fillStyle(0x24784b); g.fillTriangle(20, 0, 2, 34, 38, 34); g.fillStyle(0x17603c); g.fillTriangle(20, 12, 0, 48, 40, 48); g.fillStyle(0x805234); g.fillRect(16, 43, 8, 12); g.fillStyle(0xffe6a1); g.fillCircle(20, 17, 3); g.generateTexture('tree', 40, 58);
    g.clear();
    g.fillStyle(0x5b3b2b); g.fillRoundedRect(5, 18, 31, 22, 6); g.fillStyle(0x8b6242); g.fillCircle(30, 22, 10); g.fillStyle(0x29211e); g.fillCircle(36, 25, 3); g.fillStyle(0xe9d1b3); g.fillCircle(16, 24, 3); g.fillStyle(0x33231e); g.fillCircle(12, 42, 5); g.fillCircle(31, 42, 5); g.generateTexture('boar', 44, 50);
    g.destroy();
  }

  drawCourtyard() {
    const bg = this.add.graphics().setDepth(0);
    // Night sky and distant snowy skyline.
    bg.fillGradientStyle(0x132b4a, 0x132b4a, 0x496b8e, 0x496b8e, 1);
    bg.fillRect(0, 0, W, H);
    bg.fillStyle(0xf1f6ff, 0.13);
    for (let i = 0; i < 95; i++) {
      const x = (i * 173) % W, y = 35 + ((i * 97) % 310);
      bg.fillCircle(x, y, (i % 3) + 1);
    }
    // Distant buildings.
    bg.fillStyle(0x243d5c, 1);
    bg.fillRect(0, 270, 180, 260); bg.fillRect(1060, 235, 220, 295);
    bg.fillStyle(0x9ab5d1, 0.24);
    for (let y = 295; y < 500; y += 42) for (let x = 15; x < 165; x += 38) bg.fillRect(x, y, 19, 24);
    for (let y = 260; y < 500; y += 42) for (let x = 1080; x < 1260; x += 40) bg.fillRect(x, y, 20, 24);

    // Main apartment block with depth, roof, balconies and lit windows.
    bg.fillStyle(0x182b43); bg.fillRect(300, 112, 680, 420);
    bg.fillStyle(0x405b78); bg.fillRect(315, 120, 650, 404);
    bg.fillStyle(0x536e8b); bg.fillRect(315, 120, 650, 24);
    bg.fillStyle(0x263c58); bg.fillRect(295, 105, 690, 18);
    bg.fillStyle(0x7890a8); bg.fillRect(320, 145, 640, 7);
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 9; col++) {
        const x = 340 + col * 68, y = 165 + row * 49;
        const lit = (row * 7 + col * 3) % 5 === 0;
        bg.fillStyle(0x17283d); bg.fillRect(x - 3, y - 3, 48, 37);
        bg.fillStyle(lit ? 0xf6d99a : 0x9bb7ce, lit ? 0.95 : 0.78);
        bg.fillRect(x, y, 42, 30);
        bg.fillStyle(0x344c67); bg.fillRect(x + 19, y, 3, 30); bg.fillRect(x, y + 14, 42, 3);
        if (col % 2 === 1 && row < 6) {
          bg.fillStyle(0x263b55); bg.fillRect(x - 5, y + 32, 52, 5);
          bg.fillStyle(0x9db4c9); bg.fillRect(x - 5, y + 36, 52, 3);
          bg.lineStyle(1, 0x9db4c9, 0.8); bg.strokeRect(x - 2, y + 22, 46, 15);
          bg.lineBetween(x + 10, y + 22, x + 10, y + 37); bg.lineBetween(x + 32, y + 22, x + 32, y + 37);
        }
      }
    }
    // Entrance and canopy.
    bg.fillStyle(0x17263b); bg.fillRoundedRect(588, 390, 105, 142, 8);
    bg.fillStyle(0x243c59); bg.fillRect(600, 404, 81, 128);
    bg.fillStyle(0x101e31); bg.fillRect(610, 415, 61, 117);
    bg.fillStyle(0xf3d28a, 0.95); bg.fillRect(619, 430, 42, 5); bg.fillCircle(655, 472, 3);
    bg.fillStyle(0x9bb7d1); bg.fillRect(576, 386, 130, 9);
    bg.fillStyle(0x182b43); bg.fillRect(570, 375, 142, 12);
    bg.fillStyle(0xffe2a2, 0.35); bg.fillCircle(640, 445, 55);

    // Street lamps.
    for (const x of [235, 1035]) {
      bg.fillStyle(0x17283c); bg.fillRect(x - 4, 385, 8, 175);
      bg.fillStyle(0x263f5c); bg.fillCircle(x, 380, 15);
      bg.fillStyle(0xffe5a5); bg.fillCircle(x, 380, 8);
      bg.fillStyle(0xffe6aa, 0.12); bg.fillCircle(x, 380, 42);
    }

    // Snow-covered ground and path.
    bg.fillStyle(0xdce9f5); bg.fillRect(0, 535, W, 185);
    bg.fillStyle(0xb7cbe0); bg.fillEllipse(640, 584, 820, 95);
    bg.fillStyle(0x849fbb); bg.fillEllipse(640, 600, 770, 50);
    bg.fillStyle(0xd9e5ef); bg.fillEllipse(640, 587, 750, 45);
    bg.fillStyle(0xffffff, 0.8);
    for (let i = 0; i < 55; i++) bg.fillEllipse((i * 131) % W, 548 + (i % 7) * 20, 18 + (i % 4) * 8, 4);
    // Snowy fir trees along the courtyard.
    for (const x of [65, 145, 1120, 1200]) {
      bg.fillStyle(0x1b4c42); bg.fillTriangle(x, 405, x - 42, 535, x + 42, 535);
      bg.fillStyle(0x286653); bg.fillTriangle(x, 440, x - 48, 560, x + 48, 560);
      bg.fillStyle(0xf2f7fc); bg.fillTriangle(x, 418, x - 31, 510, x + 31, 510);
      bg.fillStyle(0x79563b); bg.fillRect(x - 5, 535, 10, 25);
      bg.fillStyle(0xf4d98d); bg.fillCircle(x, 475, 4);
    }
    // Low foreground fence.
    bg.lineStyle(5, 0x6d829a, 0.9); bg.lineBetween(0, 620, 1280, 620);
    for (let x = 0; x < W; x += 90) { bg.lineStyle(4, 0x71879f); bg.lineBetween(x, 606, x, 646); }
    bg.setDepth(0);
  }

  createWorld() {
    this.platforms = this.physics.add.staticGroup();
    this.makePlatform(0, 650, 1280, 70);
    this.makePlatform(345, 525, 175, 18);
    this.makePlatform(770, 470, 175, 18);
    this.makePlatform(1015, 555, 145, 18);

    this.hero = this.physics.add.sprite(120, 550, 'hero-nikita').setDepth(8);
    this.hero.setCollideWorldBounds(true).setBounce(0).setDragX(1000).setMaxVelocity(310, 900);
    this.hero.body.setSize(34, 76).setOffset(15, 8);
    this.physics.add.collider(this.hero, this.platforms);

    this.collectibles = this.physics.add.staticGroup();
    [[245, 595, 'gift'], [410, 475, 'mandarin'], [575, 595, 'gift'], [835, 420, 'mandarin'], [1080, 505, 'gift'], [1170, 595, 'mandarin']].forEach(([x, y, key]) => {
      const item = this.collectibles.create(x, y, key).setDepth(7);
      item.refreshBody();
    });
    this.physics.add.overlap(this.hero, this.collectibles, (_, item) => {
      if (!item.active) return;
      item.disableBody(true, true);
      this.score += item.texture.key === 'gift' ? 20 : 10;
      this.scoreText.setText('ПОДАРКИ  ' + this.score);
      this.tweens.add({ targets: this.hero, scaleX: 1.14, scaleY: 1.14, yoyo: true, duration: 100 });
    });

    this.hazards = this.physics.add.staticGroup();
    [[690, 605, 'tree'], [960, 605, 'boar']].forEach(([x, y, key]) => {
      const hazard = this.hazards.create(x, y, key).setDepth(7);
      hazard.setScale(key === 'tree' ? 0.85 : 0.95);
      hazard.refreshBody();
    });
    this.physics.add.overlap(this.hero, this.hazards, () => this.takeDamage());

    this.goal = this.add.rectangle(1220, 575, 38, 110, 0xffd77d, 0.0).setDepth(6);
    this.physics.add.existing(this.goal, true);
    this.physics.add.overlap(this.hero, this.goal, () => this.finishLevel());
    this.hero.setVisible(false);
  }

  makePlatform(x, y, w, h) {
    const p = this.add.rectangle(x + w / 2, y + h / 2, w, h, 0x49627e).setDepth(5).setStrokeStyle(2, 0xe7f2ff, 0.9);
    this.add.rectangle(x + w / 2, y, w, 5, 0xffffff).setDepth(6);
    this.physics.add.existing(p, true);
    this.platforms.add(p);
    p.body.updateFromGameObject();
  }

  createHud() {
    this.add.rectangle(18, 16, 250, 48, 0x071326, 0.82).setOrigin(0).setDepth(20).setStrokeStyle(1, 0xb9d2ee, 0.5);
    this.scoreText = this.add.text(34, 30, 'ПОДАРКИ  0', { fontFamily: 'Arial', fontSize: '18px', fontStyle: 'bold', color: '#ffffff' }).setDepth(21);
    this.heartsText = this.add.text(1070, 25, '♥  ♥  ♥', { fontFamily: 'Arial', fontSize: '28px', color: '#ff7188' }).setDepth(21);
    this.add.text(W / 2, 26, 'ЗИМНИЙ ДВОР', { fontFamily: 'Arial', fontSize: '16px', fontStyle: 'bold', color: '#ffffff', stroke: '#172d49', strokeThickness: 4 }).setOrigin(0.5).setDepth(21);
  }

  createTouchControls() {
    const make = (x, label, key) => {
      const circle = this.add.circle(x, 635, 42, 0x071326, 0.78).setDepth(30).setStrokeStyle(2, 0xe5f0ff, 0.9);
      this.add.text(x, 635, label, { fontFamily: 'Arial', fontSize: '27px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5).setDepth(31);
      circle.setInteractive();
      circle.on('pointerdown', () => { this.touch[key] = true; });
      const release = () => { this.touch[key] = false; };
      circle.on('pointerup', release); circle.on('pointerout', release); circle.on('pointerupoutside', release);
    };
    make(75, '‹', 'left');
    make(175, '›', 'right');
    make(W - 90, '↑', 'jump');
    this.touchObjects = this.children.list.filter(o => o.depth >= 30);
    this.touchObjects.forEach(o => o.setVisible(false));
  }

  createSnow() {
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0xffffff, 1); g.fillCircle(4, 4, 4); g.generateTexture('snow-dot', 8, 8); g.destroy();
    this.snow = this.add.particles(0, 0, 'snow-dot', {
      x: { min: 0, max: W }, y: { min: -20, max: -5 }, lifespan: { min: 7500, max: 14000 },
      speedY: { min: 28, max: 82 }, speedX: { min: -13, max: 13 }, scale: { start: 0.65, end: 0.12 },
      alpha: { start: 0.7, end: 0.1 }, frequency: 65, quantity: 1
    }).setDepth(15);
  }

  showMenu() {
    this.menu = this.add.container(0, 0).setDepth(50);
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x061226, 0.65);
    const panel = this.add.rectangle(W / 2, 355, 560, 440, 0x122b49, 0.97).setStrokeStyle(3, 0xc4d9ef, 0.85);
    const title = this.add.text(W / 2, 205, 'НОВОГОДНЕЕ ПРИКЛЮЧЕНИЕ', { fontFamily: 'Arial', fontSize: '31px', fontStyle: 'bold', color: '#fff2c9', stroke: '#18314d', strokeThickness: 6 }).setOrigin(0.5);
    const subtitle = this.add.text(W / 2, 248, 'Помоги вернуть подарки в зимний двор!', { fontFamily: 'Arial', fontSize: '18px', color: '#d9e9fa' }).setOrigin(0.5);
    const choose = this.add.text(W / 2, 302, 'ВЫБЕРИ ПЕРСОНАЖА', { fontFamily: 'Arial', fontSize: '15px', fontStyle: 'bold', color: '#a9c5e3' }).setOrigin(0.5);
    this.nikitaChoice = this.makeChoice(490, 'НИКИТА', 'hero-nikita');
    this.milankaChoice = this.makeChoice(790, 'МИЛАНКА', 'hero-milanka');
    this.startButton = this.add.rectangle(W / 2, 490, 260, 62, 0xc43e51).setStrokeStyle(3, 0xffdba0, 1).setInteractive({ useHandCursor: true });
    const startText = this.add.text(W / 2, 490, 'НАЧАТЬ ИГРУ', { fontFamily: 'Arial', fontSize: '22px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    this.startButton.on('pointerdown', () => this.startGame());
    this.startButton.on('pointerover', () => this.startButton.setFillStyle(0xe05261));
    this.startButton.on('pointerout', () => this.startButton.setFillStyle(0xc43e51));
    const controls = this.add.text(W / 2, 555, 'Управление: A / D или ← / → · Пробел / ↑ — прыжок', { fontFamily: 'Arial', fontSize: '14px', color: '#c4d7ed' }).setOrigin(0.5);
    const note = this.add.text(W / 2, 592, 'Собирай подарки и мандарины, избегай препятствий!', { fontFamily: 'Arial', fontSize: '14px', color: '#c4d7ed' }).setOrigin(0.5);
    this.menu.add([shade, panel, title, subtitle, choose, this.nikitaChoice, this.milankaChoice, this.startButton, startText, controls, note]);
    this.selectHero('nikita');
  }

  makeChoice(x, label, texture) {
    const group = this.add.container(x, 390);
    const card = this.add.rectangle(0, 0, 190, 118, 0x254466).setStrokeStyle(2, 0x7898b9);
    const avatar = this.add.image(0, -8, texture).setScale(0.68);
    const caption = this.add.text(0, 48, label, { fontFamily: 'Arial', fontSize: '16px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    card.setInteractive({ useHandCursor: true });
    card.on('pointerdown', () => this.selectHero(texture === 'hero-nikita' ? 'nikita' : 'milanka'));
    avatar.setInteractive({ useHandCursor: true });
    avatar.on('pointerdown', () => this.selectHero(texture === 'hero-nikita' ? 'nikita' : 'milanka'));
    group.add([card, avatar, caption]);
    group.setSize(190, 118);
    return group;
  }

  selectHero(hero) {
    this.selectedHero = hero;
    if (this.nikitaChoice) this.nikitaChoice.getAt(0).setStrokeStyle(3, hero === 'nikita' ? 0xffd98a : 0x7898b9);
    if (this.milankaChoice) this.milankaChoice.getAt(0).setStrokeStyle(3, hero === 'milanka' ? 0xffd98a : 0x7898b9);
  }

  startGame() {
    if (this.started) return;
    this.started = true;
    this.score = 0; this.hearts = 3; this.invulnerable = false;
    this.scoreText.setText('ПОДАРКИ  0'); this.updateHearts();
    this.hero.setTexture(this.selectedHero === 'nikita' ? 'hero-nikita' : 'hero-milanka');
    this.hero.setPosition(120, 550).setVelocity(0, 0).setVisible(true).setAlpha(1);
    this.collectibles.children.iterate(item => item.enableBody(false, item.x, item.y, true, true));
    this.hazards.children.iterate(item => item.setVisible(true));
    this.touchObjects.forEach(o => o.setVisible(true));
    this.menu.destroy();
  }

  updateHearts() {
    this.heartsText.setText('♥  '.repeat(this.hearts) + '♡  '.repeat(3 - this.hearts));
  }

  takeDamage() {
    if (!this.started || this.invulnerable) return;
    this.hearts -= 1; this.updateHearts();
    if (this.hearts <= 0) { this.endGame(false); return; }
    this.invulnerable = true;
    this.hero.setAlpha(0.35);
    this.time.delayedCall(1300, () => { this.invulnerable = false; if (this.hero.active) this.hero.setAlpha(1); });
    this.hero.setVelocityY(-260);
  }

  finishLevel() { this.endGame(true); }

  endGame(won) {
    this.started = false;
    this.hero.setVelocity(0, 0);
    this.touchObjects.forEach(o => o.setVisible(false));
    const panel = this.add.container(0, 0).setDepth(60);
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x061226, 0.72);
    const box = this.add.rectangle(W / 2, 355, 510, 270, 0x122b49).setStrokeStyle(3, 0xc4d9ef);
    const title = this.add.text(W / 2, 290, won ? 'ПОБЕДА!' : 'ПОПРОБУЕМ ЕЩЁ?', { fontFamily: 'Arial', fontSize: '34px', fontStyle: 'bold', color: won ? '#ffe4a3' : '#ffffff' }).setOrigin(0.5);
    const result = this.add.text(W / 2, 350, 'Собрано подарков: ' + this.score, { fontFamily: 'Arial', fontSize: '20px', color: '#dceafa' }).setOrigin(0.5);
    const button = this.add.rectangle(W / 2, 425, 230, 58, 0xc43e51).setStrokeStyle(2, 0xffdba0).setInteractive({ useHandCursor: true });
    const label = this.add.text(W / 2, 425, 'ИГРАТЬ СНОВА', { fontFamily: 'Arial', fontSize: '19px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    panel.add([shade, box, title, result, button, label]);
    button.on('pointerdown', () => { panel.destroy(); this.scene.restart(); });
  }

  update() {
    if (!this.started || !this.hero?.active) return;
    const left = this.keys.A.isDown || this.keys.LEFT.isDown || this.touch.left;
    const right = this.keys.D.isDown || this.keys.RIGHT.isDown || this.touch.right;
    const jump = Phaser.Input.Keyboard.JustDown(this.keys.SPACE) || Phaser.Input.Keyboard.JustDown(this.keys.W) ||
      Phaser.Input.Keyboard.JustDown(this.keys.UP) || this.touch.jump;
    if (left) this.hero.setVelocityX(-245);
    else if (right) this.hero.setVelocityX(245);
    else this.hero.setVelocityX(0);
    if (jump && this.hero.body.blocked.down) this.hero.setVelocityY(-525);
    this.touch.jump = false;
    if (this.hero.y > H + 80) this.takeDamage();
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W,
  height: H,
  backgroundColor: '#0b1c34',
  physics: { default: 'arcade', arcade: { gravity: { y: 1150 }, debug: false } },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  render: { antialias: true, roundPixels: true },
  scene: [CourtyardScene]
});
