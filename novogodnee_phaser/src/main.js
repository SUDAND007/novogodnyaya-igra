import * as THREE from 'three';
import './style.css';

const host = document.querySelector('#game');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bb7ce);
scene.fog = new THREE.Fog(0x9bb7ce, 19, 42);

const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 100);
camera.position.set(0, 7.6, 19.5);
camera.lookAt(0, 1.25, 0);

const renderer = new THREE.WebGLRenderer({ antialias:true, powerPreference:'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
host.appendChild(renderer.domElement);

const hemi = new THREE.HemisphereLight(0xdceeff, 0x536176, 2.1);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe6c1, 3.2);
sun.position.set(-5, 12, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.camera.left = -13; sun.shadow.camera.right = 13;
sun.shadow.camera.top = 13; sun.shadow.camera.bottom = -13;
sun.shadow.bias = -0.00025;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x9bcaff, 1.1);
fill.position.set(7,5,-8); scene.add(fill);

const mat = (color, roughness=.8, metalness=0) => new THREE.MeshStandardMaterial({color,roughness,metalness});
const snowMat = mat(0xe5f0f5);
const darkSnowMat = mat(0xb9cbd8);
const woodMat = mat(0x654b3e);
const wallMat = mat(0x34475c);
const windowMat = new THREE.MeshStandardMaterial({color:0xffd18a,emissive:0xffa53d,emissiveIntensity:1.2});
const ground = new THREE.Mesh(new THREE.PlaneGeometry(34,34),snowMat);
ground.rotation.x=-Math.PI/2; ground.position.y=-.12; ground.receiveShadow=true; scene.add(ground);
// A clearly visible, bounded play lane keeps the player inside the scene.
const lane = new THREE.Mesh(new THREE.PlaneGeometry(13.2,19),mat(0xd7e5ec));
lane.rotation.x=-Math.PI/2; lane.position.set(0,-.105,2.1); lane.receiveShadow=true; scene.add(lane);
for (const x of [-6.65,6.65]) {
  const rail=box(.22,.42,19,mat(0xa9c5d5),x,.08,2.1);
  rail.castShadow=true;
  for(let z=-6.5;z<11;z+=2.2) box(.28,.62,.22,mat(0xeaf4f8),x,.22,z);
}
for (const x of [-4.4,0,4.4]) {
  const stripe=new THREE.Mesh(new THREE.BoxGeometry(.035,.012,16),mat(0xc0d4df));
  stripe.position.set(x,-.085,2.1); scene.add(stripe);
}

function box(w,h,d,material,x,y,z, parent=scene) {
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
  mesh.position.set(x,y,z); mesh.castShadow=true; mesh.receiveShadow=true; parent.add(mesh); return mesh;
}
function tree(x,z,scale=1) {
  const group=new THREE.Group(); group.position.set(x,0,z); group.scale.setScalar(scale); scene.add(group);
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.13,.2,1.25,7),woodMat); trunk.position.y=.6; trunk.castShadow=true; group.add(trunk);
  for(let i=0;i<3;i++){
    const crown=new THREE.Mesh(new THREE.ConeGeometry(1.05-i*.2,1.65,7),mat(i===1?0x28594d:0x1e493f));
    crown.position.y=1.35+i*.72; crown.castShadow=true; crown.receiveShadow=true; group.add(crown);
    const cap=new THREE.Mesh(new THREE.ConeGeometry(.91-i*.18,.18,7),snowMat); cap.position.y=1.35+i*.72+.55; group.add(cap);
  }
  for(let i=0;i<5;i++){const bulb=new THREE.Mesh(new THREE.SphereGeometry(.075,8,8),mat([0xffcf79,0xd66b73,0x9ec9e8][i%3],.3));bulb.position.set(Math.sin(i*2.2)*(.45+i*.08),1.25+i*.36,Math.cos(i*2.2)*.55);group.add(bulb);}
}
function building(x,z,w,h,color) {
  const g=new THREE.Group(); g.position.set(x,h/2,z); scene.add(g);
  const body=box(w,h,1.1,mat(color),0,0,0,g);
  const roof=box(w+.25,.22,1.35,mat(0xc9d8e1),0,h/2+.1,0,g);
  for(let y=-h/2+1.1;y<h/2-.4;y+=1.55) for(let xx=-w/2+.65;xx<w/2-.3;xx+=1.35){
    box(.58,.78,.045,windowMat,xx,y,.58,g);
    box(.68,.08,.08,mat(0x263b50),xx,y-.43,.59,g);
  }
  return g;
}
building(-7.6, -8, 5.3, 10, 0x46596e);
building(7.7, -9, 5.5, 11, 0x394f66);
building(0,-13,7.5,8,0x53677a);
tree(-10,1,1.35); tree(10,0,1.4); tree(-8,-5,.9); tree(8,-5,1.05);
for(let i=0;i<7;i++){const drift=new THREE.Mesh(new THREE.SphereGeometry(.055,7,7),snowMat);drift.position.set(-10+i*3.3,.04,4.2);drift.scale.set(1,.4,1.7);scene.add(drift);}

const lampGroup=new THREE.Group(); lampGroup.position.set(-5.4,0,1.4); scene.add(lampGroup);
const pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.1,4.1,8),mat(0x26394b));pole.position.y=2.05;pole.castShadow=true;lampGroup.add(pole);
const lampHead=new THREE.Mesh(new THREE.BoxGeometry(.8,.48,.65),mat(0x293d50));lampHead.position.y=4.1;lampGroup.add(lampHead);
const lampGlass=new THREE.Mesh(new THREE.BoxGeometry(.54,.28,.42),new THREE.MeshStandardMaterial({color:0xffd98e,emissive:0xffb94d,emissiveIntensity:2}));lampGlass.position.y=4.05;lampGroup.add(lampGlass);
const lampLight=new THREE.PointLight(0xffc979,16,8,2);lampLight.position.set(0,3.8,0);lampGroup.add(lampLight);

// Character: deliberately simple low-poly 3D winter adventurer, not a flat sprite.
const hero=new THREE.Group(); hero.position.set(0,0,3.1); scene.add(hero);
const coat=mat(0x315f89), coatLight=mat(0x477da8), skin=mat(0xc88f70), hair=mat(0x302a2b), scarf=mat(0xb84250), boots=mat(0x202a38), mitten=mat(0x743c45);
function sphere(parent,r,material,x,y,z,sx=1,sy=1,sz=1){const m=new THREE.Mesh(new THREE.SphereGeometry(r,14,10),material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;parent.add(m);return m;}
function limb(parent,a,b,r,material){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),dir=new THREE.Vector3().subVectors(B,A);const m=new THREE.Mesh(new THREE.CylinderGeometry(r*.78,r,dir.length(),9),material);m.position.copy(A).add(B).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());m.castShadow=true;parent.add(m);return m;}
const torso=new THREE.Group();torso.position.y=1.12;hero.add(torso);
sphere(torso,.58,coat,0,0,0,.82,1.15,.62);
sphere(torso,.46,coatLight,0,.08,.17,.82,1.05,.48);
box(.17,.8,.08,scarf,-.1,.05,.57,torso);
sphere(torso,.13,scarf,.1,.48,.53,1.6,.65,.55);
const head=new THREE.Group();head.position.set(0,1.92,0);hero.add(head);
sphere(head,.49,skin,0,0,0,.88,1.02,.86);
sphere(head,.49,hair,0,.34,-.03,1.02,.52,.94);
sphere(head,.14,hair,-.37,.08,.02,.65,1.6,.7);sphere(head,.14,hair,.37,.08,.02,.65,1.6,.7);
const hat=sphere(head,.51,mat(0x263d57),0,.55,0,1,.26,.92);
const hatBand=new THREE.Mesh(new THREE.CylinderGeometry(.46,.48,.12,16),mat(0x9bb6c7));hatBand.position.y=.42;head.add(hatBand);
for(const x of [-.17,.17]){sphere(head,.045,mat(0x29252a),x,.02,.414,1,1, .55);sphere(head,.014,mat(0xffffff),x-.012,.04,.45);}
sphere(head,.055,skin,0,-.12,.43,1,.7,.8);
const arms=[];
for(const side of [-1,1]){
  const arm=new THREE.Group();arm.position.set(side*.43,.33,0);torso.add(arm);
  limb(arm,[0,0,0],[side*.22,-.48,.08],.14,coatLight);
  sphere(arm,.16,mitten,side*.22,-.5,.1);arms.push(arm);
}
const legs=[];
for(const side of [-1,1]){
  const leg=new THREE.Group();leg.position.set(side*.22,.47,0);hero.add(leg);
  limb(leg,[0,0,0],[side*.04,-.35,0],.15,mat(0x34465a));
  box(.31,.17,.48,boots,side*.04,-.38,.13,leg);legs.push(leg);
}
const shadow=new THREE.Mesh(new THREE.CircleGeometry(.72,24),new THREE.MeshBasicMaterial({color:0x23374a,transparent:true,opacity:.22}));shadow.rotation.x=-Math.PI/2;shadow.position.set(0,.015,3.1);scene.add(shadow);

const items=[];
const itemMaterials={gift:mat(0xb93f50),mandarin:mat(0xf28b2f),icicle:new THREE.MeshStandardMaterial({color:0x9fe5f5,roughness:.2,metalness:.12,transparent:true,opacity:.94})};
function makeItem(type,x,y,z){
  const g=new THREE.Group();g.position.set(x,y,z);g.userData={type,phase:Math.random()*6};
  if(type==='gift'){
    const body=new THREE.Mesh(new THREE.BoxGeometry(.72,.65,.62),itemMaterials.gift);body.castShadow=true;g.add(body);
    const ribbon=box(.13,.68,.67,mat(0xf6d68d),0,0,0,g);const cross=box(.74,.12,.67,mat(0xf6d68d),0,.04,0,g);
    const bow1=sphere(g,.2,mat(0xffe5a7),-.16,.4,0,1,.55,.65),bow2=sphere(g,.2,mat(0xffe5a7),.16,.4,0,1,.55,.65);
  } else if(type==='mandarin'){
    const fruit=new THREE.Mesh(new THREE.SphereGeometry(.38,16,12),itemMaterials.mandarin);fruit.scale.set(1,.9,1);fruit.castShadow=true;g.add(fruit);
    const leaf=new THREE.Mesh(new THREE.SphereGeometry(.13,8,6),mat(0x39744c));leaf.position.set(.13,.36,0);leaf.scale.set(1,.35,.55);g.add(leaf);
  } else {
    const ice=new THREE.Mesh(new THREE.ConeGeometry(.24,.95,7),itemMaterials.icicle);
    ice.rotation.x=Math.PI; ice.position.y=-.08; ice.castShadow=true; g.add(ice);
    const glint=new THREE.Mesh(new THREE.ConeGeometry(.055,.65,5),new THREE.MeshBasicMaterial({color:0xe9fbff}));
    glint.rotation.x=Math.PI; glint.position.set(-.09,-.08,.12); g.add(glint);
  }
  scene.add(g);items.push(g);return g;
}
const snowCount=950, snowPositions=new Float32Array(snowCount*3);
for(let i=0;i<snowCount;i++){snowPositions[i*3]=(Math.random()-.5)*27;snowPositions[i*3+1]=Math.random()*15;snowPositions[i*3+2]=(Math.random()-.5)*25;}
const snowGeo=new THREE.BufferGeometry();snowGeo.setAttribute('position',new THREE.BufferAttribute(snowPositions,3));
const snowPoints=new THREE.Points(snowGeo,new THREE.PointsMaterial({color:0xffffff,size:.075,transparent:true,opacity:.82,depthWrite:false}));scene.add(snowPoints);

const hud=document.createElement('div');hud.className='hud';hud.innerHTML='<div class="hud-card"><span class="hud-label">ТВОИ ОЧКИ</span><strong class="hud-value" id="score">0</strong><span class="hud-note">🎁 +15　🍊 +10　🧊 −20</span></div><div class="hud-help"><b>← →</b> или <b>A / D</b> — ходить<br><b>ПРОБЕЛ</b> или <b>↑</b> — прыгать<br><span>Оставайся между снежными бортиками</span></div>';
host.appendChild(hud);
const controls=document.createElement('div');controls.id='controls';controls.innerHTML='<div class="control-side"><button class="touch-btn" data-key="left">←</button><button class="touch-btn" data-key="right">→</button></div><button class="touch-btn" data-key="jump">↑</button>';host.appendChild(controls);
const scoreNode=hud.querySelector('#score');
let score=0, spawnClock=0, elapsed=0, jumpVelocity=0, heroY=0, move=0, stepClock=0;
const footprints=[];
const held={left:false,right:false};
const keys={};
window.addEventListener('keydown',e=>{keys[e.code]=true;if(['ArrowLeft','ArrowRight','ArrowUp','Space'].includes(e.code))e.preventDefault();});
window.addEventListener('keyup',e=>{keys[e.code]=false;});
controls.querySelectorAll('button').forEach(btn=>{
  const k=btn.dataset.key;
  const down=e=>{e.preventDefault();if(k==='jump'){if(heroY<=.01)jumpVelocity=7.4;}else held[k]=true;};
  const up=e=>{e.preventDefault();if(k!=='jump')held[k]=false;};
  btn.addEventListener('pointerdown',down);btn.addEventListener('pointerup',up);btn.addEventListener('pointerleave',up);btn.addEventListener('pointercancel',up);
});
function spawn(){
  const types=['gift','mandarin','icicle'];const type=types[Math.floor(Math.random()*types.length)];
  makeItem(type,THREE.MathUtils.randFloat(-5.45,5.45),THREE.MathUtils.randFloat(9,11),3.1);
}
function resize(){
  const w=host.clientWidth,h=host.clientHeight;
  if(!w||!h)return;
  camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
}
window.addEventListener('resize',resize);new ResizeObserver(resize).observe(host);resize();

const clock=new THREE.Clock();
function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),.04);elapsed+=dt;
  const left=keys.ArrowLeft||keys.KeyA||held.left,right=keys.ArrowRight||keys.KeyD||held.right;
  move=(right?1:0)-(left?1:0);
  hero.position.x=THREE.MathUtils.clamp(hero.position.x+move*5.2*dt,-5.75,5.75);
  if((keys.Space||keys.ArrowUp||keys.KeyW)&&heroY<=.01)jumpVelocity=7.4;
  if(jumpVelocity!==0||heroY>0){heroY+=jumpVelocity*dt;jumpVelocity-=19*dt;if(heroY<0){heroY=0;jumpVelocity=0;}}
  hero.position.y=heroY;
  const run=Math.abs(move)>.1 && heroY<.03;
  legs[0].rotation.x=run?Math.sin(elapsed*10)*.58:THREE.MathUtils.lerp(legs[0].rotation.x,0,.18);
  legs[1].rotation.x=run?-Math.sin(elapsed*10)*.58:THREE.MathUtils.lerp(legs[1].rotation.x,0,.18);
  arms[0].rotation.x=run?-Math.sin(elapsed*10)*.28:Math.sin(elapsed*2)*.025;
  arms[1].rotation.x=run?Math.sin(elapsed*10)*.28:Math.sin(elapsed*2)*.025;
  // Alternating soft footprints are left on the snow while walking.
  if(run){stepClock+=dt;if(stepClock>.24){stepClock=0;const side=footprints.length%2===0?-.2:.2;
    const mark=new THREE.Mesh(new THREE.CircleGeometry(.105,12),new THREE.MeshBasicMaterial({color:0x7895a8,transparent:true,opacity:.34,depthWrite:false}));
    mark.rotation.x=-Math.PI/2;mark.rotation.z=(Math.random()-.5)*.25;
    mark.position.set(hero.position.x-move*.34+side,.002,3.1+side*.65);mark.scale.set(.72,1.35,1);scene.add(mark);footprints.push({mesh:mark,age:0});
    if(footprints.length>42){const old=footprints.shift();scene.remove(old.mesh);old.mesh.material.dispose();}
  }}
  for(let i=footprints.length-1;i>=0;i--){const fp=footprints[i];fp.age+=dt;fp.mesh.material.opacity=Math.max(0,.34-fp.age*.035);if(fp.age>8){scene.remove(fp.mesh);fp.mesh.material.dispose();footprints.splice(i,1);}}
  hero.rotation.z=THREE.MathUtils.lerp(hero.rotation.z,-move*.12,.12);
  shadow.position.x=hero.position.x;shadow.scale.setScalar(1-heroY*.045);
  spawnClock+=dt;if(spawnClock>1.45){spawnClock=0;spawn();}
  for(let i=items.length-1;i>=0;i--){
    const item=items[i];item.position.y-=(item.userData.type==='icicle'?2.15:2.45)*dt;item.rotation.y+=dt*.72;item.rotation.z=Math.sin(elapsed*2+item.userData.phase)*.12;
    if(item.position.distanceTo(new THREE.Vector3(hero.position.x,heroY+1.05,hero.position.z))<.95){
      const points=item.userData.type==='gift'?15:item.userData.type==='mandarin'?10:-20;
      score+=points;scoreNode.textContent=String(score);scoreNode.classList.toggle('score-negative',points<0);scene.remove(item);items.splice(i,1);continue;
    }
    if(item.position.y<-.3){scene.remove(item);items.splice(i,1);}
  }
  const pos=snowGeo.attributes.position;
  for(let i=0;i<snowCount;i++){let y=pos.array[i*3+1]-dt*(1.4+(i%5)*.16);if(y<0)y=14;pos.array[i*3+1]=y;pos.array[i*3]+=Math.sin(elapsed+i)*dt*.12;}
  pos.needsUpdate=true;
  renderer.render(scene,camera);
}
spawn();spawn();animate();

console.info('Winter 3D prototype ready: Three.js scene, player controls, falling collectibles and score.');
