import Phaser from 'phaser';
import './style.css';
import courtyard from './assets/winter-courtyard.png';

const W = 1280, H = 720;
class CourtyardScene extends Phaser.Scene {
  constructor(){ super('courtyard'); this.score=0; this.hearts=3; this.keys=null; this.touch={left:false,right:false,jump:false}; }
  preload(){ this.load.image('courtyard',courtyard); }
  create(){
    // The camera is intentionally fixed: the level and its platforms never follow the hero.
    this.cameras.main.setBounds(0,0,W,H).setScroll(0,0);
    this.add.image(W/2,H/2,'courtyard').setDisplaySize(W,H).setDepth(0);
    // Separate playable ground plane, independent from the painted background.
    const ground=this.add.rectangle(W/2,660,W,120,0x263e62).setDepth(2);
    ground.setStrokeStyle(3,0x9fc8f5,0.65);
    this.physics.world.setBounds(0,0,W,H);
    this.platforms=this.physics.add.staticGroup();
    this.makePlatform(0,650,1280,100);
    this.makePlatform(335,525,210,22);
    this.makePlatform(690,445,190,22);
    this.makePlatform(1000,545,170,22);
    this.player=this.physics.add.sprite(150,560,this.makeHeroTexture()).setDepth(8);
    this.player.setCollideWorldBounds(true).setBounce(0.03).setDragX(900).setMaxVelocity(300,850);
    this.physics.add.collider(this.player,this.platforms);
    this.player.body.setSize(34,76).setOffset(15,8);
    this.items=this.physics.add.staticGroup();
    [ [430,480],[780,400],[1080,500] ].forEach(([x,y])=>{
      const gift=this.add.container(x,y).setDepth(7);
      gift.add(this.add.rectangle(0,0,30,27,0xe54c58).setStrokeStyle(2,0xffd88a));
      gift.add(this.add.rectangle(0,-2,7,31,0xffd88a)); gift.add(this.add.rectangle(0,-14,31,6,0xffd88a));
      gift.setSize(34,34); this.physics.world.enable(gift); gift.body.setAllowGravity(false); gift.body.setImmovable(true); this.items.add(gift);
    });
    this.physics.add.overlap(this.player,this.items,(p,g)=>{g.destroy();this.score+=10;this.scoreText.setText(`ПОДАРКИ  ${this.score}`);this.tweens.add({targets:p,scaleX:1.16,scaleY:1.16,yoyo:true,duration:100});});
    this.keys=this.input.keyboard.addKeys('A,D,LEFT,RIGHT,SPACE,W,UP');
    this.createHud(); this.createTouchControls();
    const dot=this.make.graphics({x:0,y:0,add:false});dot.fillStyle(0xffffff,1);dot.fillCircle(4,4,4);dot.generateTexture('snow-dot',8,8);dot.destroy();
    this.snow=this.add.particles(0,0,'snow-dot',{x:{min:0,max:W},y:{min:-20,max:-5}, lifespan: {min:7000,max:14000}, speedY:{min:35,max:100}, speedX:{min:-15,max:15}, scale:{start:.6,end:.15}, alpha:{start:.7,end:.15}, frequency:70, quantity:1}).setDepth(10);
    this.add.text(W/2,85,'ЗИМНИЙ ДВОР',{fontFamily:'Arial',fontSize:'18px',fontStyle:'bold',color:'#ffffff',stroke:'#182c49',strokeThickness:5}).setOrigin(.5).setDepth(11).setAlpha(.85);
    this.add.text(W/2,111,'Демонстрация новой графической основы',{fontFamily:'Arial',fontSize:'12px',color:'#e4efff',stroke:'#182c49',strokeThickness:3}).setOrigin(.5).setDepth(11).setAlpha(.8);
  }
  makeHeroTexture(){
    if(this.textures.exists('hero')) return 'hero';
    const g=this.make.graphics({x:0,y:0,add:false});
    g.fillStyle(0x17253b);g.fillEllipse(32,77,43,12);
    g.fillStyle(0xe9edf4);g.fillRoundedRect(14,26,37,48,11);
    g.fillStyle(0x273b59);g.fillRoundedRect(14,55,37,20,7);
    g.fillStyle(0xf0c7a6);g.fillCircle(32,17,15);
    g.fillStyle(0x28334b);g.fillRoundedRect(16,3,33,10,5);g.fillRect(19,0,26,7);
    g.fillStyle(0x28334b);g.fillCircle(27,17,2);g.fillCircle(38,17,2);
    g.fillStyle(0x9d263c);g.fillRoundedRect(9,31,8,35,4);g.fillRoundedRect(48,31,8,35,4);
    g.fillStyle(0x17253b);g.fillRoundedRect(17,70,12,12,4);g.fillRoundedRect(35,70,12,12,4);
    g.generateTexture('hero',64,88);g.destroy();return 'hero';
  }
  makePlatform(x,y,w,h){
    const p=this.add.rectangle(x+w/2,y+h/2,w,h,0x536e91).setDepth(5).setStrokeStyle(2,0xd7eaff,.85);
    this.add.rectangle(x+w/2,y,w,7,0xf1f7ff).setDepth(6);
    this.physics.add.existing(p,true);this.platforms.add(p);
  }
  createHud(){
    const panel=this.add.rectangle(18,18,245,48,0x071326,.78).setOrigin(0).setDepth(20).setStrokeStyle(1,0x9ebde4,.5);
    this.scoreText=this.add.text(34,31,'ПОДАРКИ  0',{fontFamily:'Arial',fontSize:'17px',fontStyle:'bold',color:'#fff'}).setDepth(21);
    this.add.text(1090,29,'♥  ♥  ♥',{fontFamily:'Arial',fontSize:'24px',color:'#ff6d82'}).setDepth(21);
  }
  createTouchControls(){
    const make=(x,label,key)=>{const b=this.add.circle(x,620,42,0x071326,.65).setDepth(30).setStrokeStyle(2,0xe5f0ff,.8);this.add.text(x,620,label,{fontSize:'25px',fontStyle:'bold',color:'#fff'}).setOrigin(.5).setDepth(31);b.setInteractive();b.on('pointerdown',()=>this.touch[key]=true);b.on('pointerup',()=>this.touch[key]=false);b.on('pointerout',()=>this.touch[key]=false);};
    make(75,'‹','left');make(175,'›','right');make(W-90,'↑','jump');
  }
  update(){
    const left=this.keys.A.isDown||this.keys.LEFT.isDown||this.touch.left;
    const right=this.keys.D.isDown||this.keys.RIGHT.isDown||this.touch.right;
    const jump=Phaser.Input.Keyboard.JustDown(this.keys.SPACE)||Phaser.Input.Keyboard.JustDown(this.keys.W)||Phaser.Input.Keyboard.JustDown(this.keys.UP)||this.touch.jump;
    if(left) this.player.setVelocityX(-230); else if(right) this.player.setVelocityX(230); else this.player.setVelocityX(0);
    if(jump&&this.player.body.blocked.down) this.player.setVelocityY(-510);
    if(this.player.body.blocked.down){this.player.setScale(1,1);} else {this.player.setScale(1,.98);}
    this.touch.jump=false;
  }
}
// Tiny procedural particle texture keeps the project self-contained.
const game=new Phaser.Game({type:Phaser.AUTO,parent:'game',width:W,height:H,backgroundColor:'#09172b',transparent:false,physics:{default:'arcade',arcade:{gravity:{y:1150},debug:false}},scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},render:{antialias:true,roundPixels:true},scene:[CourtyardScene]});
const scene=game.scene.getScene('courtyard');
game.events.once('ready',()=>{});
