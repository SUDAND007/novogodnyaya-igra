import Phaser from 'phaser';
import './style.css';

const W = 1280;
const H = 720;
const FLOOR = 650;

class WinterAdventure extends Phaser.Scene {
  constructor() {
    super('adventure');
    this.heroName = 'nikita';
    this.level = 0;
    this.score = 0;
    this.lives = 3;
    this.started = false;
    this.invulnerable = false;
    this.touch = { left: false, right: false, jump: false };
    this.levelNames = ['ЗИМНИЙ ДВОР', 'ЗАСНЕЖЕННЫЙ ПАРК', 'НОВОГОДНЯЯ ПЛОЩАДЬ'];
  }

  create() {
    this.physics.world.setBounds(0, 0, W, H);
    this.cameras.main.setBounds(0, 0, W, H).setScroll(0, 0);
    this.makeArt();
    this.keys = this.input.keyboard.addKeys('A,D,LEFT,RIGHT,SPACE,W,UP,ESC');
    this.buildBackdrop();
    this.buildHud();
    this.buildControls();
    this.makeSnow();
    this.buildStage();
    this.showTitle();
  }

  makeArt() {
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    const hero = (name, girl, step) => {
      g.clear();
      // soft ground shadow
      g.fillStyle(0x10243b, 0.42); g.fillEllipse(48, 105, 48, 10);
      // back leg and boot
      g.lineStyle(10, girl ? 0x49334e : 0x25364e, 1); g.lineBetween(39, 78, 35 + step * 3, 94);
      g.lineStyle(11, 0x17263b, 1); g.lineBetween(35 + step * 3, 94, 29 + step * 3, 98);
      // coat silhouette and padded hood
      g.fillStyle(girl ? 0x9d4c83 : 0x315b85); g.fillRoundedRect(23, 43, 51, 47, 15);
      g.fillStyle(girl ? 0xd887b8 : 0x477da9); g.fillRoundedRect(28, 48, 41, 38, 11);
      g.fillStyle(girl ? 0x743c70 : 0x203d63); g.fillRoundedRect(28, 72, 41, 14, 5);
      // zipper, pockets and buttons
      g.lineStyle(2, 0xf3d7b4, 0.9); g.lineBetween(49, 51, 49, 82);
      g.fillStyle(0xffdf9a); g.fillCircle(49, 61, 2); g.fillCircle(49, 70, 2);
      g.fillStyle(girl ? 0xf0b6d5 : 0x8db7d8); g.fillRoundedRect(31, 72, 12, 8, 3); g.fillRoundedRect(55, 72, 12, 8, 3);
      // arms, mittens
      g.lineStyle(11, girl ? 0x9d4c83 : 0x315b85, 1); g.lineBetween(27, 54, 15, 72); g.lineBetween(70, 54, 81, 69);
      g.fillStyle(0x7d3146); g.fillCircle(14, 74, 7); g.fillCircle(83, 71, 7);
      // neck and scarf
      g.fillStyle(0xe9b995); g.fillRect(42, 37, 14, 11);
      g.fillStyle(girl ? 0xffd2e7 : 0xc8444d); g.fillRoundedRect(37, 39, 25, 9, 4);
      g.fillRoundedRect(55, 43, 8, 22, 3);
      // head and ears
      g.fillStyle(0xe9b995); g.fillCircle(49, 26, 19); g.fillCircle(31, 28, 4); g.fillCircle(67, 28, 4);
      // hair / hat, distinct silhouettes
      if (girl) {
        g.fillStyle(0x59362f); g.fillEllipse(49, 14, 39, 22);
        g.fillRoundedRect(29, 15, 10, 48, 5); g.fillRoundedRect(59, 15, 10, 48, 5);
        g.fillStyle(0x75483a); g.fillCircle(32, 57, 5); g.fillCircle(66, 57, 5);
        g.fillStyle(0xe7a8c8); g.fillRoundedRect(28, 3, 42, 9, 5);
        g.fillStyle(0xffe6f0); g.fillCircle(49, 4, 5);
      } else {
        g.fillStyle(0x3c302b); g.fillEllipse(49, 13, 39, 18);
        g.fillStyle(0x263e5a); g.fillRoundedRect(28, 7, 42, 10, 4);
        g.fillStyle(0xe5edf5); g.fillRoundedRect(27, 12, 44, 5, 2);
      }
      // face, eyes, brows, smile
      g.fillStyle(0x392b2b); g.fillRect(40, 25, 4, 4); g.fillRect(55, 25, 4, 4);
      g.lineStyle(2, 0x392b2b, 1); g.lineBetween(39, 20, 45, 19); g.lineBetween(54, 19, 60, 20);
      g.lineStyle(2, 0xa64c54, 1); g.beginPath(); g.arc(49, 31, 6, 0.25, 2.85, false); g.strokePath();
      g.fillStyle(0xf19b9b, 0.45); g.fillCircle(36, 32, 4); g.fillCircle(62, 32, 4);
      // front leg and boot
      g.lineStyle(10, girl ? 0x49334e : 0x25364e, 1); g.lineBetween(57, 83, 61 - step * 3, 96);
      g.fillStyle(0x17263b); g.fillRoundedRect(53 - step * 3, 92, 18, 9, 4);
      g.fillStyle(0xdce9f5); g.fillRect(28, 97, 8, 2);
      g.generateTexture(name, 96, 110);
    };
    hero('nikita-0', false, -1); hero('nikita-1', false, 1);
    hero('milanka-0', true, -1); hero('milanka-1', true, 1);

    // Cactus obstacle: winter pot, spikes and snow cap.
    g.clear();
    g.fillStyle(0x7d4d37); g.fillRoundedRect(8, 55, 48, 18, 5);
    g.fillStyle(0x39865e); g.fillRoundedRect(18, 15, 29, 48, 13);
    g.fillRoundedRect(5, 34, 20, 11, 5); g.fillRoundedRect(5, 28, 10, 20, 5);
    g.fillRoundedRect(40, 31, 18, 11, 5); g.fillRoundedRect(48, 22, 10, 20, 5);
    g.fillStyle(0xf4f8ff); g.fillEllipse(32, 17, 40, 12);
    g.fillStyle(0xffd56c); g.fillCircle(28, 36, 3); g.fillCircle(40, 36, 3);
    g.generateTexture('cactus', 64, 78);

    // Boar enemy with scarf and animated body poses.
    const boar = (name, shift) => {
      g.clear();
      g.fillStyle(0x18263b, 0.35); g.fillEllipse(36, 62, 62, 10);
      g.fillStyle(0x855a3e); g.fillEllipse(34 + shift, 39, 54, 35);
      g.fillStyle(0xa97854); g.fillEllipse(51 + shift, 39, 27, 24);
      g.fillStyle(0x6a4534); g.fillTriangle(16, 25, 19, 8, 30, 22); g.fillTriangle(36, 22, 47, 7, 49, 29);
      g.fillStyle(0x33231e); g.fillCircle(56 + shift, 34, 3);
      g.fillStyle(0xd7b49a); g.fillEllipse(60 + shift, 46, 17, 11);
      g.fillStyle(0x493126); g.fillCircle(56 + shift, 46, 2); g.fillCircle(64 + shift, 46, 2);
      g.fillStyle(0xc74454); g.fillRoundedRect(25, 29, 24, 8, 3); g.fillRect(42, 34, 6, 13);
      g.fillStyle(0x4d3025); g.fillRoundedRect(15, 51, 10, 12, 3); g.fillRoundedRect(44, 51, 10, 12, 3);
      g.fillStyle(0xf4f7fb); g.fillEllipse(32, 22, 38, 7);
      g.generateTexture(name, 76, 70);
    };
    boar('boar-0', 0); boar('boar-1', 3);

    // The tall-pole trickster, a comic moving obstacle.
    g.clear();
    g.fillStyle(0x26364d); g.fillRoundedRect(30, 25, 9, 75, 4);
    g.fillStyle(0xb77b4f); g.fillCircle(34, 15, 13);
    g.fillStyle(0x342d32); g.fillEllipse(34, 7, 28, 12);
    g.fillStyle(0x233d61); g.fillRoundedRect(20, 28, 29, 36, 8);
    g.fillStyle(0xc84a54); g.fillRoundedRect(18, 37, 33, 7, 3);
    g.fillStyle(0xe8c59d); g.fillCircle(29, 15, 2); g.fillCircle(39, 15, 2);
    g.fillStyle(0x17263b); g.fillRoundedRect(26, 60, 8, 40, 3); g.fillRoundedRect(36, 60, 8, 40, 3);
    g.fillStyle(0xf2f6fc); g.fillEllipse(34, 102, 31, 6);
    g.generateTexture('pole-guy', 70, 110);

    // Friendly Cooper and Kuzya cameo portraits for checkpoints.
    g.clear();
    g.fillStyle(0x25212a, 0.3); g.fillEllipse(36, 64, 60, 10);
    g.fillStyle(0xc99a72); g.fillEllipse(36, 39, 49, 39);
    g.fillStyle(0x4c3028); g.fillEllipse(15, 28, 18, 26); g.fillEllipse(57, 28, 18, 26);
    g.fillStyle(0xe9c8a7); g.fillEllipse(36, 45, 30, 22);
    g.fillStyle(0x292321); g.fillCircle(27, 34, 4); g.fillCircle(45, 34, 4); g.fillEllipse(36, 44, 7, 5);
    g.fillStyle(0x302a2b); g.fillEllipse(36, 52, 8, 4);
    g.generateTexture('cooper', 72, 72);
    g.clear();
    g.fillStyle(0x394554); g.fillEllipse(36, 42, 50, 37);
    g.fillStyle(0x657386); g.fillTriangle(13, 27, 16, 2, 31, 21); g.fillTriangle(41, 21, 57, 2, 60, 28);
    g.fillStyle(0xd4dce6); g.fillEllipse(36, 48, 28, 18);
    g.fillStyle(0x1d2631); g.fillCircle(27, 35, 3); g.fillCircle(45, 35, 3);
    g.fillStyle(0xe9a6a6); g.fillTriangle(30, 52, 42, 52, 36, 60);
    g.generateTexture('kuzya', 72, 72);

    // Gifts, mandarins, sparkler and checkpoint star.
    g.clear();
    g.fillStyle(0xb9324a); g.fillRoundedRect(5, 13, 42, 34, 5);
    g.fillStyle(0xffd77e); g.fillRect(22, 13, 8, 34); g.fillRect(5, 25, 42, 6);
    g.lineStyle(4, 0xffe6a5); g.beginPath(); g.arc(21, 12, 9, 3.2, 6.1); g.strokePath(); g.beginPath(); g.arc(31, 12, 9, 3.3, 6.2); g.strokePath();
    g.generateTexture('gift', 52, 52);
    g.clear();
    g.fillStyle(0xef9228); g.fillCircle(23, 26, 19); g.fillStyle(0xffc15d); g.fillCircle(17, 20, 6);
    g.fillStyle(0x498c4e); g.fillEllipse(30, 6, 15, 7); g.lineStyle(1, 0xffd58b); g.strokeCircle(23, 26, 17);
    g.generateTexture('mandarin', 48, 48);
    g.clear();
    g.lineStyle(4, 0xe9e9ee); g.lineBetween(27, 25, 27, 54); g.lineStyle(3, 0xffcf61); g.lineBetween(27, 25, 27, 3);
    g.fillStyle(0xffe58b); g.fillCircle(27, 8, 7); g.lineStyle(2, 0xfff2bd); g.lineBetween(27, -2, 27, 0); g.lineBetween(17, 8, 10, 8); g.lineBetween(37, 8, 44, 8);
    g.generateTexture('sparkler', 54, 58);
    g.clear();
    g.fillStyle(0xffd56c); g.fillPoints([{x:24,y:0},{x:30,y:17},{x:48,y:18},{x:34,y:29},{x:39,y:48},{x:24,y:37},{x:9,y:48},{x:14,y:29},{x:0,y:18},{x:18,y:17}], true);
    g.generateTexture('star', 48, 48);
    g.destroy();
  }

  buildBackdrop() {
    this.back = this.add.graphics().setDepth(0);
    this.paintBackdrop(0);
  }

  paintBackdrop(index) {
    const b = this.back;
    b.clear();
    const skies = [0x142c4b, 0x233d59, 0x342d50];
    b.fillGradientStyle(skies[index], skies[index], 0x7188a2, 0x7188a2, 1);
    b.fillRect(0, 0, W, H);
    for (let i = 0; i < 100; i++) {
      const x = (i * 173) % W, y = 25 + ((i * 89) % 310);
      b.fillStyle(0xffffff, 0.45); b.fillCircle(x, y, i % 3 === 0 ? 2 : 1);
    }
    if (index === 0) this.drawApartment(b);
    if (index === 1) this.drawPark(b);
    if (index === 2) this.drawSquare(b);
    // snow banks and a fixed foreground path
    b.fillStyle(0xe6eef7); b.fillRect(0, 548, W, 172);
    b.fillStyle(0xb7c9dc); b.fillEllipse(640, 590, 930, 94);
    b.fillStyle(0xe0eaf4); b.fillEllipse(640, 576, 880, 64);
    b.fillStyle(0xffffff, 0.7);
    for (let i = 0; i < 48; i++) b.fillEllipse((i * 137) % W, 555 + (i % 6) * 22, 20 + (i % 4) * 8, 4);
    this.drawFir(b, 75, 505); this.drawFir(b, 190, 520); this.drawFir(b, 1090, 520); this.drawFir(b, 1200, 505);
    b.fillStyle(0x6e8299); b.fillRect(0, 622, W, 5);
    for (let x = 0; x < W; x += 95) b.fillRect(x, 615, 4, 31);
  }

  drawApartment(b) {
    // layered residential facade with many individual windows, balconies and entry
    b.fillStyle(0x1b2e47); b.fillRect(270, 95, 740, 460);
    b.fillStyle(0x496580); b.fillRect(286, 110, 708, 435);
    b.fillStyle(0x263d58); b.fillRect(260, 88, 760, 24);
    b.fillStyle(0x718ba4); b.fillRect(286, 135, 708, 8);
    for (let row = 0; row < 8; row++) for (let col = 0; col < 10; col++) {
      const x = 305 + col * 68, y = 155 + row * 46;
      const lit = (row * 11 + col * 7) % 6 < 2;
      b.fillStyle(0x17283d); b.fillRect(x - 4, y - 4, 49, 37);
      b.fillStyle(lit ? 0xf4d99e : 0x9bb7d1); b.fillRect(x, y, 42, 29);
      b.fillStyle(0x334c68); b.fillRect(x + 19, y, 3, 29); b.fillRect(x, y + 14, 42, 3);
      if ((row + col) % 2 === 0) {
        b.fillStyle(0x253b56); b.fillRect(x - 6, y + 30, 54, 5);
        b.fillStyle(0x9eb5c9); b.fillRect(x - 6, y + 35, 54, 3);
        b.lineStyle(1, 0xaec3d7, 0.8); b.strokeRect(x - 2, y + 21, 46, 16);
        b.lineBetween(x + 10, y + 21, x + 10, y + 37); b.lineBetween(x + 32, y + 21, x + 32, y + 37);
      }
    }
    b.fillStyle(0x17263b); b.fillRoundedRect(585, 393, 112, 155, 7);
    b.fillStyle(0x101d30); b.fillRect(598, 410, 86, 138);
    b.fillStyle(0x8fb2d0); b.fillRect(608, 423, 66, 5);
    b.fillStyle(0xffdf9b); b.fillRect(616, 441, 50, 5); b.fillCircle(667, 492, 3);
    b.fillStyle(0x263f5a); b.fillRect(570, 380, 142, 14);
    b.fillStyle(0xf3d58f, 0.16); b.fillCircle(642, 466, 75);
    for (const x of [225, 1050]) this.drawLamp(b, x, 395);
  }

  drawPark(b) {
    b.fillStyle(0x243f55); b.fillEllipse(230, 380, 390, 240); b.fillEllipse(1030, 370, 430, 250);
    for (let i = 0; i < 7; i++) {
      const x = 80 + i * 180;
      b.fillStyle(0x4a6170); b.fillRect(x, 310 + (i % 3) * 20, 15, 230);
      b.fillStyle(0x315f50); b.fillCircle(x + 8, 290 + (i % 3) * 20, 65);
      b.fillStyle(0x497e68); b.fillCircle(x - 23, 320 + (i % 3) * 20, 42);
      b.fillStyle(0xeaf2fa, 0.85); b.fillEllipse(x + 5, 250 + (i % 3) * 20, 75, 18);
    }
    // frozen pond and wooden bridge
    b.fillStyle(0x8db6ce, 0.85); b.fillEllipse(640, 535, 440, 105);
    b.lineStyle(7, 0x75563f); b.strokeEllipse(640, 530, 450, 110);
    b.fillStyle(0x9c7657); b.fillRect(430, 500, 420, 13);
    b.fillStyle(0xdceaf4); b.fillRect(430, 492, 420, 6);
    this.drawLamp(b, 300, 410); this.drawLamp(b, 980, 410);
  }

  drawSquare(b) {
    // festive town square with a large decorated tree and market stalls
    b.fillStyle(0x293d5b); b.fillRect(0, 250, W, 300);
    b.fillStyle(0x405e7a); b.fillRect(0, 280, W, 270);
    for (let x = 80; x < 1220; x += 180) {
      b.fillStyle(0x172b44); b.fillRect(x, 360, 120, 155);
      b.fillStyle(0x9eb8ce); b.fillRect(x + 12, 375, 96, 80);
      b.fillStyle(0xc44a53); b.fillRect(x - 8, 350, 136, 18);
      b.fillStyle(0xffdf9b); b.fillRect(x + 28, 390, 8, 55); b.fillRect(x + 72, 390, 8, 55);
    }
    b.fillStyle(0x214f45); b.fillTriangle(640, 95, 490, 530, 790, 530);
    b.fillStyle(0x2d7058); b.fillTriangle(640, 165, 465, 575, 815, 575);
    b.fillStyle(0xffdf82); b.fillCircle(640, 100, 19);
    for (let i = 0; i < 28; i++) {
      const y = 180 + i * 13, x = 640 + Math.sin(i * 0.9) * (y - 130) * 0.35;
      b.fillStyle(i % 3 === 0 ? 0xffd66d : 0xfff0bd); b.fillCircle(x, y, 5);
    }
    this.drawLamp(b, 280, 400); this.drawLamp(b, 1000, 400);
  }

  drawLamp(b, x, y) {
    b.fillStyle(0x182a40); b.fillRect(x - 4, y, 8, 175);
    b.fillStyle(0x263f5c); b.fillCircle(x, y - 7, 16);
    b.fillStyle(0xffe4a0); b.fillCircle(x, y - 7, 8);
    b.fillStyle(0xffe6aa, 0.1); b.fillCircle(x, y - 7, 48);
  }

  drawFir(b, x, y) {
    b.fillStyle(0x1b4d43); b.fillTriangle(x, y - 120, x - 43, y, x + 43, y);
    b.fillStyle(0x2a6b55); b.fillTriangle(x, y - 85, x - 50, y + 35, x + 50, y + 35);
    b.fillStyle(0xf4f8fc, 0.9); b.fillTriangle(x, y - 112, x - 31, y - 12, x + 31, y - 12);
    b.fillStyle(0x79563b); b.fillRect(x - 5, y, 10, 27);
    b.fillStyle(0xffdf82); b.fillCircle(x, y - 54, 4); b.fillCircle(x - 17, y - 5, 3); b.fillCircle(x + 18, y - 29, 3);
  }

  buildStage() {
    if (this.platforms) this.platforms.clear(true, true);
    if (this.items) this.items.clear(true, true);
    if (this.enemies) this.enemies.clear(true, true);
    if (this.hero) this.hero.destroy();
    if (this.goal) this.goal.destroy();
    if (this.cooper) this.cooper.destroy();
    if (this.kuzya) this.kuzya.destroy();
    this.paintBackdrop(this.level);
    this.platforms = this.physics.add.staticGroup();
    this.makePlatform(0, FLOOR, W, 70);
    const layouts = [
      { platforms: [[320, 525, 175], [700, 470, 175], [1000, 545, 150]], items: [[220, 590, 'gift'], [390, 475, 'mandarin'], [575, 590, 'sparkler'], [775, 420, 'mandarin'], [1055, 495, 'gift'], [1170, 590, 'mandarin']], enemies: [[610, 602, 'cactus'], [900, 600, 'boar'], [1110, 540, 'pole-guy']] },
      { platforms: [[260, 525, 170], [590, 470, 170], [910, 520, 180]], items: [[170, 590, 'mandarin'], [340, 475, 'gift'], [670, 420, 'sparkler'], [830, 590, 'gift'], [1000, 470, 'mandarin'], [1160, 590, 'sparkler']], enemies: [[480, 600, 'boar'], [760, 600, 'cactus'], [1080, 485, 'pole-guy']] },
      { platforms: [[300, 525, 170], [620, 465, 170], [930, 520, 170]], items: [[190, 590, 'gift'], [380, 475, 'sparkler'], [700, 410, 'mandarin'], [860, 590, 'gift'], [1010, 470, 'sparkler'], [1170, 590, 'gift']], enemies: [[520, 600, 'cactus'], [800, 600, 'boar'], [1080, 485, 'pole-guy']] }
    ];
    const layout = layouts[this.level];
    layout.platforms.forEach(([x, y, w]) => this.makePlatform(x, y, w, 18));
    this.hero = this.physics.add.sprite(95, 550, this.heroName + '-0').setDepth(12);
    this.hero.setCollideWorldBounds(true).setDragX(1200).setMaxVelocity(330, 950);
    this.hero.body.setSize(42, 91).setOffset(27, 12);
    this.physics.add.collider(this.hero, this.platforms);

    this.items = this.physics.add.staticGroup();
    layout.items.forEach(([x, y, key]) => {
      const item = this.items.create(x, y, key).setDepth(10);
      item.refreshBody();
      this.tweens.add({ targets: item, y: y - 9, duration: 900 + (x % 5) * 90, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });
    this.physics.add.overlap(this.hero, this.items, (_, item) => this.collect(item));

    this.enemies = this.physics.add.group({ allowGravity: false, immovable: true });
    layout.enemies.forEach(([x, y, key], i) => {
      const enemy = this.enemies.create(x, y, key).setDepth(11);
      enemy.kind = key;
      enemy.baseX = x;
      enemy.setImmovable(true);
      enemy.body.setAllowGravity(false);
      if (key === 'cactus') { enemy.body.setSize(42, 62).setOffset(11, 10); }
      if (key === 'boar') { enemy.body.setSize(57, 43).setOffset(9, 16); }
      if (key === 'pole-guy') { enemy.body.setSize(38, 90).setOffset(16, 10); }
      this.tweens.add({ targets: enemy, x: x + (i % 2 ? -75 : 75), duration: 1500 + i * 260, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      if (key === 'boar') this.time.addEvent({ delay: 230, loop: true, callback: () => { if (enemy.active) enemy.setTexture(enemy.texture.key === 'boar-0' ? 'boar-1' : 'boar-0'); } });
    });
    this.physics.add.overlap(this.hero, this.enemies, (_, enemy) => this.hitEnemy(enemy));

    // Friendly pets are a checkpoint cameo, not hazards.
    if (this.level === 1) {
      this.cooper = this.add.image(1100, 575, 'cooper').setDepth(10).setScale(0.82);
      this.kuzya = this.add.image(1170, 575, 'kuzya').setDepth(10).setScale(0.82);
      this.add.text(1135, 520, 'Купер и Кузя!', { fontFamily: 'Arial', fontSize: '15px', color: '#ffffff', stroke: '#29435f', strokeThickness: 4 }).setOrigin(0.5).setDepth(11);
    }
    this.goal = this.add.rectangle(1240, 570, 30, 150, 0xffffff, 0).setDepth(9);
    this.physics.add.existing(this.goal, true);
    this.physics.add.overlap(this.hero, this.goal, () => this.completeStage());
    this.stageLabel.setText(this.levelNames[this.level]);
  }

  makePlatform(x, y, w, h) {
    const p = this.add.rectangle(x + w / 2, y + h / 2, w, h, 0x607d9a).setDepth(7).setStrokeStyle(2, 0xf2f7fc, 0.9);
    this.add.rectangle(x + w / 2, y, w, 5, 0xffffff).setDepth(8);
    this.physics.add.existing(p, true);
    this.platforms.add(p);
    p.body.updateFromGameObject();
  }

  buildHud() {
    this.add.rectangle(16, 14, 265, 50, 0x071326, 0.82).setOrigin(0).setDepth(30).setStrokeStyle(1, 0xc4d9ef, 0.55);
    this.scoreLabel = this.add.text(31, 29, '★ 0', { fontFamily: 'Arial', fontSize: '21px', fontStyle: 'bold', color: '#fff1c8' }).setDepth(31);
    this.stageLabel = this.add.text(W / 2, 27, this.levelNames[0], { fontFamily: 'Arial', fontSize: '17px', fontStyle: 'bold', color: '#ffffff', stroke: '#172d49', strokeThickness: 4 }).setOrigin(0.5).setDepth(31);
    this.lifeLabel = this.add.text(1060, 23, '♥ ♥ ♥', { fontFamily: 'Arial', fontSize: '28px', color: '#ff7188' }).setDepth(31);
  }

  buildControls() {
    const add = (x, label, action) => {
      const c = this.add.circle(x, 620, 43, 0x071326, 0.78).setDepth(40).setStrokeStyle(2, 0xe5f0ff);
      this.add.text(x, 620, label, { fontFamily: 'Arial', fontSize: '29px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5).setDepth(41);
      c.setInteractive();
      c.on('pointerdown', () => { this.touch[action] = true; });
      const up = () => { this.touch[action] = false; };
      c.on('pointerup', up); c.on('pointerout', up); c.on('pointerupoutside', up);
      return [c, this.children.list[this.children.list.length - 1]];
    };
    this.controlObjects = [...add(78, '‹', 'left'), ...add(180, '›', 'right'), ...add(1190, '↑', 'jump')];
    this.controlObjects.forEach(o => o.setVisible(false));
  }

  makeSnow() {
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0xffffff); g.fillCircle(4, 4, 4); g.generateTexture('snow-particle', 8, 8); g.destroy();
    this.snow = this.add.particles(0, 0, 'snow-particle', {
      x: { min: 0, max: W }, y: { min: -20, max: -5 }, lifespan: { min: 8000, max: 14000 },
      speedY: { min: 25, max: 76 }, speedX: { min: -12, max: 12 }, scale: { start: 0.65, end: 0.12 },
      alpha: { start: 0.75, end: 0.12 }, frequency: 65, quantity: 1
    }).setDepth(20);
  }

  showTitle() {
    this.menu = this.add.container(0, 0).setDepth(60);
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x061226, 0.72);
    const panel = this.add.rectangle(W / 2, 355, 610, 480, 0x122b49, 0.97).setStrokeStyle(3, 0xc4d9ef);
    const title = this.add.text(W / 2, 180, 'НОВОГОДНЕЕ ПРИКЛЮЧЕНИЕ', { fontFamily: 'Arial', fontSize: '32px', fontStyle: 'bold', color: '#fff0c6', stroke: '#18314d', strokeThickness: 6 }).setOrigin(0.5);
    const story = this.add.text(W / 2, 226, 'Кто-то спрятал новогодние подарки во дворе!\nНайди их и помоги друзьям встретить праздник.', { fontFamily: 'Arial', fontSize: '17px', color: '#d9e9fa', align: 'center', lineSpacing: 7 }).setOrigin(0.5);
    const choose = this.add.text(W / 2, 294, 'ВЫБЕРИ ГЕРОЯ', { fontFamily: 'Arial', fontSize: '15px', fontStyle: 'bold', color: '#a9c5e3' }).setOrigin(0.5);
    this.nikitaCard = this.makeHeroCard(490, 'НИКИТА', 'nikita-0', 'nikita');
    this.milankaCard = this.makeHeroCard(790, 'МИЛАНКА', 'milanka-0', 'milanka');
    this.startButton = this.add.rectangle(W / 2, 500, 260, 62, 0xc43e51).setStrokeStyle(3, 0xffdba0).setInteractive({ useHandCursor: true });
    const startText = this.add.text(W / 2, 500, 'НАЧАТЬ ПРИКЛЮЧЕНИЕ', { fontFamily: 'Arial', fontSize: '19px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    this.startButton.on('pointerdown', () => this.startAdventure());
    this.add.text(W / 2, 562, '← → / A D — движение     ПРОБЕЛ / ↑ — прыжок', { fontFamily: 'Arial', fontSize: '14px', color: '#d2e1f1' }).setOrigin(0.5);
    this.add.text(W / 2, 592, 'Собирай подарки, мандарины и бенгальские огни!', { fontFamily: 'Arial', fontSize: '14px', color: '#f4dba4' }).setOrigin(0.5);
    this.menu.add([shade, panel, title, story, choose, this.nikitaCard, this.milankaCard, this.startButton, startText]);
    this.selectHero('nikita');
  }

  makeHeroCard(x, label, texture, id) {
    const card = this.add.container(x, 390);
    const plate = this.add.rectangle(0, 0, 200, 135, 0x254466).setStrokeStyle(2, 0x7898b9).setInteractive({ useHandCursor: true });
    const avatar = this.add.image(0, -13, texture).setScale(0.68);
    const name = this.add.text(0, 50, label, { fontFamily: 'Arial', fontSize: '16px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    plate.on('pointerdown', () => this.selectHero(id));
    avatar.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.selectHero(id));
    card.add([plate, avatar, name]);
    return card;
  }

  selectHero(id) {
    this.heroName = id;
    if (this.nikitaCard) this.nikitaCard.getAt(0).setStrokeStyle(3, id === 'nikita' ? 0xffd98a : 0x7898b9);
    if (this.milankaCard) this.milankaCard.getAt(0).setStrokeStyle(3, id === 'milanka' ? 0xffd98a : 0x7898b9);
  }

  startAdventure() {
    if (this.started) return;
    this.started = true;
    this.score = 0; this.lives = 3; this.level = 0;
    this.scoreLabel.setText('★ 0'); this.updateLives();
    this.menu.destroy();
    this.controlObjects.forEach(o => o.setVisible(true));
    this.buildStage();
  }

  collect(item) {
    if (!item.active) return;
    const points = item.texture.key === 'gift' ? 25 : item.texture.key === 'sparkler' ? 30 : 10;
    this.score += points;
    this.scoreLabel.setText('★ ' + this.score);
    const burst = this.add.text(item.x, item.y - 20, '+' + points, { fontFamily: 'Arial', fontSize: '19px', fontStyle: 'bold', color: '#fff0a8', stroke: '#74442d', strokeThickness: 4 }).setDepth(50);
    this.tweens.add({ targets: burst, y: burst.y - 45, alpha: 0, duration: 650, onComplete: () => burst.destroy() });
    item.disableBody(true, true);
    this.tweens.add({ targets: this.hero, scaleX: 1.12, scaleY: 1.12, yoyo: true, duration: 100 });
  }

  updateLives() {
    this.lifeLabel.setText('♥ '.repeat(this.lives) + '♡ '.repeat(3 - this.lives));
  }

  hitEnemy(enemy) {
    if (!this.started || this.invulnerable || !enemy.active) return;
    // A downward stomp defeats the moving boar; other collisions cost a heart.
    if (enemy.kind === 'boar' && this.hero.body.velocity.y > 100 && this.hero.y < enemy.y - 7) {
      enemy.disableBody(true, true);
      this.hero.setVelocityY(-350);
      this.score += 40; this.scoreLabel.setText('★ ' + this.score);
      return;
    }
    this.damage();
  }

  damage() {
    if (!this.started || this.invulnerable) return;
    this.lives--; this.updateLives();
    if (this.lives <= 0) { this.finish(false); return; }
    this.invulnerable = true;
    this.hero.setTint(0xff9aa7);
    this.hero.setVelocityY(-330);
    this.time.delayedCall(1400, () => {
      this.invulnerable = false;
      if (this.hero?.active) this.hero.clearTint();
    });
  }

  completeStage() {
    if (!this.started) return;
    if (this.level < 2) {
      this.started = false;
      this.controlObjects.forEach(o => o.setVisible(false));
      const next = this.level + 1;
      this.showMessage('УРОВЕНЬ ПРОЙДЕН!', this.levelNames[next] + ' ждёт впереди', 'ПРОДОЛЖИТЬ', () => {
        this.level = next;
        this.started = true;
        this.touch = { left: false, right: false, jump: false };
        this.buildStage();
        this.controlObjects.forEach(o => o.setVisible(true));
      });
    } else {
      this.finish(true);
    }
  }

  showMessage(titleText, bodyText, buttonText, action) {
    const overlay = this.add.container(0, 0).setDepth(80);
    const shade = this.add.rectangle(W / 2, H / 2, W, H, 0x061226, 0.72);
    const box = this.add.rectangle(W / 2, 355, 540, 270, 0x122b49).setStrokeStyle(3, 0xc4d9ef);
    const title = this.add.text(W / 2, 290, titleText, { fontFamily: 'Arial', fontSize: '32px', fontStyle: 'bold', color: '#ffe4a3' }).setOrigin(0.5);
    const body = this.add.text(W / 2, 350, bodyText, { fontFamily: 'Arial', fontSize: '20px', color: '#dceafa' }).setOrigin(0.5);
    const button = this.add.rectangle(W / 2, 425, 240, 58, 0xc43e51).setStrokeStyle(2, 0xffdba0).setInteractive({ useHandCursor: true });
    const label = this.add.text(W / 2, 425, buttonText, { fontFamily: 'Arial', fontSize: '19px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    overlay.add([shade, box, title, body, button, label]);
    button.on('pointerdown', () => { overlay.destroy(); action(); });
  }

  finish(won) {
    this.started = false;
    this.controlObjects.forEach(o => o.setVisible(false));
    this.showMessage(won ? 'С НОВЫМ ГОДОМ!' : 'ПОПРОБУЕМ ЕЩЁ?', won ? 'Подарки возвращены, праздник спасён!' : 'Собрано очков: ' + this.score, 'ИГРАТЬ СНОВА', () => this.scene.restart());
  }

  update() {
    if (!this.started || !this.hero?.active) return;
    const left = this.keys.A.isDown || this.keys.LEFT.isDown || this.touch.left;
    const right = this.keys.D.isDown || this.keys.RIGHT.isDown || this.touch.right;
    const jump = Phaser.Input.Keyboard.JustDown(this.keys.SPACE) ||
      Phaser.Input.Keyboard.JustDown(this.keys.W) || Phaser.Input.Keyboard.JustDown(this.keys.UP) || this.touch.jump;
    if (left) this.hero.setVelocityX(-250);
    else if (right) this.hero.setVelocityX(250);
    else this.hero.setVelocityX(0);
    if (jump && this.hero.body.blocked.down) this.hero.setVelocityY(-540);
    this.touch.jump = false;
    if (Math.abs(this.hero.body.velocity.x) > 20) {
      const frame = Math.floor(this.time.now / 150) % 2;
      this.hero.setTexture(this.heroName + '-' + frame);
    } else this.hero.setTexture(this.heroName + '-0');
    if (this.hero.x < 30) this.hero.x = 30;
    if (this.hero.y > H + 80) this.damage();
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W,
  height: H,
  backgroundColor: '#0b1c34',
  physics: { default: 'arcade', arcade: { gravity: { y: 1250 }, debug: false } },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  render: { antialias: true, roundPixels: true },
  scene: [WinterAdventure]
});
