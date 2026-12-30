import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { VignetteShader } from 'three/addons/shaders/VignetteShader.js';
import './style.css';

const host = document.querySelector('#game');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xb3cadb);
scene.fog = new THREE.Fog(0xb3cadb, 34, 105);

const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 100);
camera.position.set(0, 7.6, 19.5);
camera.lookAt(0, 3.4, 0);

const renderer = new THREE.WebGLRenderer({ antialias:true, powerPreference:'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.45));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;
host.appendChild(renderer.domElement);
// Subtle cinematic finish: restrained bloom on lamps/windows plus a soft edge vignette.
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), .2, .34, .88);
composer.addPass(bloomPass);
const vignettePass = new ShaderPass(VignetteShader);
vignettePass.uniforms.offset.value = .96;
vignettePass.uniforms.darkness.value = .075;
composer.addPass(vignettePass);
// Multisampled composer buffers soften the hard edges without an extra full-screen shader pass.
if(renderer.capabilities.isWebGL2){composer.renderTarget1.samples=2;composer.renderTarget2.samples=2;}

const hemi = new THREE.HemisphereLight(0xf0f7ff, 0x91a3b2, 2.35);
scene.add(hemi);
scene.add(new THREE.AmbientLight(0xeaf4ff,.38));
const sun = new THREE.DirectionalLight(0xfff0d9, 3.0);
sun.position.set(-5, 12, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left = -26; sun.shadow.camera.right = 26;
sun.shadow.camera.top = 20; sun.shadow.camera.bottom = -20;
sun.shadow.radius = 4.5;
sun.shadow.bias = -0.00025;
scene.add(sun);
const fill = new THREE.DirectionalLight(0xd9edff, 1.55);
fill.position.set(7,5,-8); scene.add(fill);

const mat = (color, roughness=.8, metalness=0) => new THREE.MeshStandardMaterial({color,roughness,metalness});
const snowMat = mat(0xe5f0f5);
const darkSnowMat = mat(0xb9cbd8);
const woodMat = mat(0x8a5a3b);
const benchGreenMat = mat(0x39734b);
const wallMat = mat(0x34475c);
const windowMat = new THREE.MeshStandardMaterial({color:0xffd99b,emissive:0xffa53d,emissiveIntensity:1.15});
const windowOffMat=mat(0x344c61,.32,.12);
const windowCoolMat=new THREE.MeshStandardMaterial({color:0xb6d9eb,emissive:0x4c8eb5,emissiveIntensity:.75});
const windowPinkMat=new THREE.MeshStandardMaterial({color:0xf2b4c8,emissive:0xb84f78,emissiveIntensity:.62});
const windowGreenMat=new THREE.MeshStandardMaterial({color:0xc2e3b2,emissive:0x5b9b52,emissiveIntensity:.58});
const windowAmberMat=new THREE.MeshStandardMaterial({color:0xffd08a,emissive:0xe58a2c,emissiveIntensity:.95});
const windowChoices=[windowOffMat,windowMat,windowCoolMat,windowPinkMat,windowGreenMat,windowAmberMat];
const facadeTrimMat = mat(0x40556a,.62,.18);
// A subtle procedural snow grain keeps large white planes from looking like blank plastic.
const snowCanvas = document.createElement('canvas');
snowCanvas.width = snowCanvas.height = 512;
const snowCtx = snowCanvas.getContext('2d');
snowCtx.fillStyle = '#f3f7fa'; snowCtx.fillRect(0,0,512,512);
for(let i=0;i<14500;i++){
  const v=190+Math.floor(Math.random()*60);
  snowCtx.fillStyle=`rgba(${v},${v+Math.min(8,255-v)},${Math.min(255,v+12)},${.035+Math.random()*.11})`;
  const r=Math.random()*1.8+.25;
  snowCtx.beginPath();snowCtx.arc(Math.random()*512,Math.random()*512,r,0,Math.PI*2);snowCtx.fill();
}
for(let i=0;i<90;i++){
  snowCtx.fillStyle='rgba(170,190,205,.08)';
  snowCtx.beginPath();snowCtx.ellipse(Math.random()*512,Math.random()*512,Math.random()*18+4,Math.random()*8+2,Math.random()*Math.PI,0,Math.PI*2);snowCtx.fill();
}
const snowTexture = new THREE.CanvasTexture(snowCanvas);
snowTexture.wrapS=snowTexture.wrapT=THREE.RepeatWrapping;
snowTexture.repeat.set(24,16);
snowTexture.colorSpace=THREE.SRGBColorSpace;
const groundSnowMat=snowMat.clone();
groundSnowMat.map=snowTexture;groundSnowMat.bumpMap=snowTexture;groundSnowMat.bumpScale=.025;groundSnowMat.needsUpdate=true;
// Fine asphalt grain for the broad courtyard road.
const asphaltCanvas=document.createElement('canvas');asphaltCanvas.width=asphaltCanvas.height=512;
const asphaltCtx=asphaltCanvas.getContext('2d');asphaltCtx.fillStyle='#667582';asphaltCtx.fillRect(0,0,512,512);
for(let i=0;i<23000;i++){
  const shade=70+Math.floor(Math.random()*55);
  asphaltCtx.fillStyle=`rgba(${shade},${shade+9},${shade+17},${.12+Math.random()*.24})`;
  asphaltCtx.fillRect(Math.random()*512,Math.random()*512,Math.random()*2.2+.3,Math.random()*2.2+.3);
}
const asphaltTexture=new THREE.CanvasTexture(asphaltCanvas);
asphaltTexture.wrapS=asphaltTexture.wrapT=THREE.RepeatWrapping;
asphaltTexture.repeat.set(7,2);asphaltTexture.colorSpace=THREE.SRGBColorSpace;
const roadSurfaceMat=new THREE.MeshStandardMaterial({color:0xffffff,map:asphaltTexture,roughness:.92});
// Continuous lower snow floor: the playable courtyard and all space beyond its former edges.
const ground = new THREE.Mesh(new THREE.PlaneGeometry(240,160),groundSnowMat);
ground.rotation.x=-Math.PI/2; ground.position.set(0,-.12,-24); ground.receiveShadow=true; scene.add(ground);
// Open snowy courtyard: a broad horizontal road is the playable ground, without fences.
box(34,.12,3.1,mat(0xc5d5df),0,-.04,-1.55);
box(34,.22,.22,mat(0x9eb4c3),0,.02,.15);
const road=box(34,.12,5.3,roadSurfaceMat,0,-.055,3.0);
box(34,.22,.22,mat(0x9eb4c3),0,.02,5.7);
for(let x=-16;x<17;x+=4) box(2.1,.018,.12,mat(0xe8e5d7),x,-.0,3.0);
// Removed the artificial row of chunky snow mounds across the courtyard.

function box(w,h,d,material,x,y,z, parent=scene) {
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
  mesh.position.set(x,y,z); mesh.castShadow=(w*h*d)>.28; mesh.receiveShadow=true; parent.add(mesh); return mesh;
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
// Snowy firs frame the far left and right edges of the courtyard, outside the building footprint.
function edgeFir(x,z,scale=1){
  const treeGroup=new THREE.Group();treeGroup.position.set(x,0,z);treeGroup.scale.setScalar(scale);scene.add(treeGroup);
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.14,.2,1.1,8),woodMat);trunk.position.y=.55;treeGroup.add(trunk);
  for(let tier=0;tier<3;tier++){
    const crown=new THREE.Mesh(new THREE.ConeGeometry(.92-tier*.16,1.65,8),mat(tier===1?0x28594d:0x1d493d));
    crown.position.y=1.05+tier*.7;crown.castShadow=true;treeGroup.add(crown);
    const snowCap=new THREE.Mesh(new THREE.ConeGeometry(.76-tier*.13,.16,8),snowMat);
    snowCap.position.y=1.62+tier*.7;treeGroup.add(snowCap);
  }
}
edgeFir(-20.7,-9.1,1.25);
edgeFir(18.6,-9.1,1.2);
// Additional firs grow in the same outer side zones, well clear of the apartment facade.
for(const [x,z,s] of [
  [-22.4,-7.2,1.05],[-23.2,-11.2,.92],[-20.8,-14.0,1.08],[-18.9,-12.1,.82],
  [19.9,-7.0,1.0],[21.8,-10.3,1.12],[19.4,-13.6,.9],[23.0,-14.2,1.02]
]) edgeFir(x,z,s);
// Small natural snow drifts add unevenness along the outer courtyard edges, never across paths.
function snowDrift(x,z,rx,rz,h){
  const mound=new THREE.Mesh(new THREE.SphereGeometry(1,14,9),snowMat);
  mound.position.set(x,-.12+h*.42,z);mound.scale.set(rx,h,rz);mound.castShadow=true;mound.receiveShadow=true;scene.add(mound);
}
for(const [x,z,rx,rz,h] of [
  [-17.2,2.0,1.2,.85,.32],[-18.5,-1.8,1.55,1.0,.38],[-16.9,-5.0,.85,1.2,.25],
  [15.8,1.1,1.25,.9,.3],[17.1,-2.0,1.5,.9,.36],[15.4,-6.2,.95,1.1,.27],
  [-19.0,-16.2,1.5,1.0,.32],[20.5,-16.0,1.4,1.0,.34]
]) snowDrift(x,z,rx,rz,h);
// Detailed public-space furniture: slatted benches, cast-iron feet and lidded street bins.
function detailBench(group){
  const green=new THREE.MeshStandardMaterial({color:0x286443,roughness:.58,metalness:.08});
  const edge=new THREE.MeshStandardMaterial({color:0x253b36,roughness:.55,metalness:.22});
  const snowDust=new THREE.MeshStandardMaterial({color:0xe7f0f3,roughness:.98});
  // Five evenly aligned, softly rounded seat boards; no duplicate slabs or bright seam stripes.
  for(let i=0;i<5;i++){
    const board=new THREE.Mesh(new THREE.CapsuleGeometry(.075,1.72,4,8),green);
    board.rotation.z=Math.PI/2;
    board.position.set(0,.57,-.25+i*.125);
    board.scale.set(1,1,1);
    board.castShadow=true;board.receiveShadow=true;group.add(board);
  }
  // Two cast-metal side frames with low feet, rear legs and a seat support rail.
  for(const side of [-1,1]){
    const foot=new THREE.Mesh(new THREE.BoxGeometry(.14,.09,.66),edge);
    foot.position.set(side*.69,.09,.02);group.add(foot);
    const frontLeg=new THREE.Mesh(new THREE.CylinderGeometry(.055,.075,.53,10),edge);
    frontLeg.position.set(side*.69,.34,.29);frontLeg.rotation.z=-.12;frontLeg.castShadow=true;group.add(frontLeg);
    const rearLeg=new THREE.Mesh(new THREE.CylinderGeometry(.055,.075,.83,10),edge);
    rearLeg.position.set(side*.69,.49,-.32);rearLeg.rotation.z=-.18;rearLeg.castShadow=true;group.add(rearLeg);
    const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.055,.72,3,7),edge);
    arm.rotation.z=Math.PI/2;arm.position.set(0,.91,-.01);group.add(arm);
  }
  const support=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,1.48,8),edge);
  support.rotation.z=Math.PI/2;support.position.set(0,.34,.02);group.add(support);
  // Three clean backrest rails, slightly tilted back as on a park bench.
  for(let i=0;i<3;i++){
    const board=new THREE.Mesh(new THREE.CapsuleGeometry(.065,1.72,4,8),green);
    board.rotation.z=Math.PI/2;board.position.set(0,.91+i*.17,-.49);
    board.castShadow=true;group.add(board);
  }
  // Only a few thin snow deposits at the far ends of the seat.
  for(const x of [-.72,.72]){
    const cap=new THREE.Mesh(new THREE.SphereGeometry(.13,10,7),snowDust);
    cap.scale.set(1.5,.12,.45);cap.position.set(x,.67,-.25);group.add(cap);
  }
}
function detailedBin(x,z){
  const group=new THREE.Group();group.position.set(x,0,z);scene.add(group);
  const green=new THREE.MeshStandardMaterial({color:0x286443,metalness:.2,roughness:.48});
  const dark=mat(0x183e32,.65,.25),steel=mat(0x84949b,.4,.55);
  const body=new THREE.Mesh(new THREE.CylinderGeometry(.32,.37,.82,24,1),green);
  body.position.y=.43;body.castShadow=true;body.receiveShadow=true;group.add(body);
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    const rib=new THREE.Mesh(new THREE.BoxGeometry(.025,.68,.025),dark);
    rib.position.set(Math.sin(a)*.326,.43,Math.cos(a)*.326);rib.rotation.y=a;group.add(rib);
  }
  const rim=new THREE.Mesh(new THREE.TorusGeometry(.33,.045,8,24),steel);rim.rotation.x=Math.PI/2;rim.position.y=.84;group.add(rim);
  const lid=new THREE.Mesh(new THREE.CylinderGeometry(.35,.35,.095,24),green);lid.position.y=.88;lid.castShadow=true;group.add(lid);
  const opening=new THREE.Mesh(new THREE.TorusGeometry(.13,.035,8,20),dark);opening.rotation.x=Math.PI/2;opening.position.set(0,.935,.08);group.add(opening);
  const foot=new THREE.Mesh(new THREE.CylinderGeometry(.24,.27,.09,20),dark);foot.position.y=.055;group.add(foot);
  return group;
}
// Patchy snow: crusted drifts, exposed dark stones, thawed slush, twigs and low shrubs.
const stoneMat=new THREE.MeshStandardMaterial({color:0x68747a,roughness:.96});
const wetSnowMat=new THREE.MeshStandardMaterial({color:0x9caeb7,roughness:.24,metalness:.04,transparent:true,opacity:.78});
const twigMat=mat(0x554538,.95), shrubMat=mat(0x294c3c,.9);
function groundStone(x,z,s=1){
  const stone=new THREE.Mesh(new THREE.DodecahedronGeometry(.22*s,0),stoneMat);
  stone.position.set(x,.04*s,z);stone.scale.set(1.35,.48,.8);stone.rotation.y=(x-z)*.31;stone.castShadow=true;scene.add(stone);
  const snowDust=new THREE.Mesh(new THREE.SphereGeometry(.16*s,8,6),snowMat);
  snowDust.position.set(x-.04,.13*s,z-.02);snowDust.scale.set(1.3,.24,.8);scene.add(snowDust);
}
function wetPatch(x,z,sx,sz){
  const patch=new THREE.Mesh(new THREE.CircleGeometry(1,24),wetSnowMat);
  patch.rotation.x=-Math.PI/2;patch.position.set(x,.006,z);patch.scale.set(sx,sz,1);scene.add(patch);
}
function twig(x,z,angle=0){
  const branch=new THREE.Group();branch.position.set(x,.06,z);branch.rotation.y=angle;scene.add(branch);
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(.018,.03,.72,6),twigMat);stem.rotation.z=Math.PI/2;stem.position.y=.02;branch.add(stem);
  for(const side of [-1,1]){
    const off=side*.19;
    const fork=new THREE.Mesh(new THREE.CylinderGeometry(.009,.018,.32,5),twigMat);
    fork.position.set(off,.13,0);fork.rotation.z=side*.72;branch.add(fork);
  }
}
function lowShrub(x,z,s=1){
  const bush=new THREE.Group();bush.position.set(x,.02,z);bush.scale.setScalar(s);scene.add(bush);
  for(let i=0;i<7;i++){
    const a=i*Math.PI*2/7;
    const leaf=new THREE.Mesh(new THREE.SphereGeometry(.22,9,7),shrubMat);
    leaf.position.set(Math.cos(a)*.25,.18+Math.sin(a*2)*.04,Math.sin(a)*.2);
    leaf.scale.set(1.35,.65,.85);leaf.castShadow=true;bush.add(leaf);
  }
  const snow=new THREE.Mesh(new THREE.SphereGeometry(.24,9,7),snowMat);snow.position.y=.32;snow.scale.set(1.8,.3,1.25);bush.add(snow);
}
for(const [x,z,s] of [[-18,1.5,1],[ -17,-7,.8],[-19,-12,1.1],[15,1.8,.9],[17,-6,1.1],[20,-13,.9],[27,-19,.8],[31,-24,.9]])lowShrub(x,z,s);
for(const [x,z,s] of [[-16,3,.9],[-18,-3,.75],[-15,-10,1],[14,-1,.85],[17,-9,.9],[21,-16,.8],[28,-22,.9],[33,-27,.8]])groundStone(x,z,s);
for(const [x,z,sx,sz] of [[-15,0,1.5,.65],[-18,-5,1.2,.55],[14,2,1.7,.7],[17,-4,1.4,.6],[22,-13,1.5,.7],[29,-21,1.7,.8],[-12,-14,1.2,.5]])wetPatch(x,z,sx,sz);
for(const [x,z,a] of [[-17,-2,.3],[-19,-8,1.2],[15,-3,.8],[18,-11,2.1],[24,-17,.4],[30,-24,1.5]])twig(x,z,a);
// Traditional freestanding clothes racks on the far-right side, behind the fir trees.
function oldClothesRack(x,z,angle=0){
  const rack=new THREE.Group();rack.position.set(x,5.55,z);rack.rotation.y=angle;scene.add(rack);
  const iron=mat(0x3c4548,.48,.62),wood=mat(0x76563c,.76);
  for(const side of [-1,1]){
    const post=new THREE.Mesh(new THREE.CylinderGeometry(.035,.045,2.15,8),iron);
    post.position.set(side*.72,1.08,0);post.castShadow=true;rack.add(post);
    const foot=new THREE.Mesh(new THREE.CylinderGeometry(.19,.22,.09,10),iron);foot.position.set(side*.72,.08,0);rack.add(foot);
    const hook=new THREE.Mesh(new THREE.TorusGeometry(.11,.025,6,12,Math.PI*1.45),iron);
    hook.position.set(side*.72,2.2,0);hook.rotation.z=Math.PI/2;rack.add(hook);
  }
  const bar=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,1.65,8),iron);bar.rotation.z=Math.PI/2;bar.position.y=2.12;rack.add(bar);
  // A few old wooden hangers and winter coats hanging from the rail.
  for(let i=0;i<3;i++){
    const hx=-.48+i*.48;
    const hanger=new THREE.Mesh(new THREE.TorusGeometry(.16,.018,5,12,Math.PI),wood);
    hanger.position.set(hx,1.85,.08);hanger.rotation.z=Math.PI;rack.add(hanger);
    const hook=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.15,6),wood);hook.position.set(hx,2.02,.08);rack.add(hook);
    const coat=new THREE.Mesh(new THREE.BoxGeometry(.34,.72,.12),new THREE.MeshStandardMaterial({color:[0x65727a,0x765b4c,0x405e56][i],roughness:.86}));
    coat.position.set(hx,1.36,.08);coat.castShadow=true;rack.add(coat);
    const hem=new THREE.Mesh(new THREE.BoxGeometry(.37,.055,.14),wood);hem.position.set(hx,1.0,.08);rack.add(hem);
  }
}
oldClothesRack(25.5,-29.4,-.12);
oldClothesRack(28.0,-30.6,.08);
// Small wooden gazebo at the far-right map edge, partially screened by the trees.
function distantGazebo(x,z){
  const gazebo=new THREE.Group();gazebo.position.set(x,5.55,z);scene.add(gazebo);
  const wood=mat(0x79553b,.78),darkWood=mat(0x49382e,.82);
  const posts=[];
  for(const [px,pz] of [[-1.25,-1.05],[1.25,-1.05],[-1.25,1.05],[1.25,1.05]]){
    const post=new THREE.Mesh(new THREE.CylinderGeometry(.07,.1,2.25,8),wood);post.position.set(px,1.13,pz);post.castShadow=true;gazebo.add(post);posts.push(post);
    const rail=new THREE.Mesh(new THREE.BoxGeometry(2.5,.11,.11),darkWood);rail.position.set(0,.75,pz);gazebo.add(rail);
  }
  const floor=new THREE.Mesh(new THREE.BoxGeometry(2.8,.16,2.55),darkWood);floor.position.y=.18;gazebo.add(floor);
  for(const side of [-1,1]){
    const benchSeat=new THREE.Mesh(new THREE.BoxGeometry(1.7,.1,.38),wood);benchSeat.position.set(0,.58,side*.8);gazebo.add(benchSeat);
  }
  const roofShape=new THREE.Shape();roofShape.moveTo(-1.75,2.15);roofShape.lineTo(0,3.55);roofShape.lineTo(1.75,2.15);roofShape.closePath();
  const roof=new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape,{depth:2.95,bevelEnabled:true,bevelSegments:2,bevelSize:.04,bevelThickness:.03}),mat(0x465b68,.7));
  roof.position.z=-1.475;roof.castShadow=true;gazebo.add(roof);
  const snowRoof=new THREE.Mesh(new THREE.BoxGeometry(3.4,.09,3.0),snowMat);snowRoof.position.y=2.35;gazebo.add(snowRoof);
}
distantGazebo(35.5,-28.4);
// One dominant five-storey apartment block and its entrance courtyard.
const apartment=new THREE.Group(); apartment.position.set(0,0,-9.2); scene.add(apartment);
box(26.9,9.5,1.25,mat(0xa6b6c1,.9),3.05,4.75,0,apartment);
box(27.25,.35,1.5,mat(0xe0e8ed),3.05,9.62,0,apartment);
box(27.0,.28,1.34,mat(0x61798a),3.05,.18,.04,apartment);
for(let floor=0;floor<5;floor++){
  const y=1.15+floor*1.72;
  for(let col=0;col<13;col++){
    const x=-9.15+col*2.03;
    // Keep only the ground-floor window bays beside all three entrances clear.
    if(floor<2&&[1,4,5,8].includes(col))continue;
    const pattern=(floor*5+col*7+3)%13;
    const paneMat=pattern<2?windowOffMat:pattern<5?windowCoolMat:pattern===5?windowPinkMat:pattern===6?windowGreenMat:pattern===7?windowAmberMat:windowMat;
    box(.92,1.12,.075,paneMat,x,y,.67,apartment);
    // A few windows carry tiny indoor holiday lights rather than a uniform flat glow.
    if(pattern>=9 && (floor+col)%2===0){
      const cordPoints=[];
      for(let k=0;k<7;k++)cordPoints.push(new THREE.Vector3(x-.38+k*.127,y-.28+Math.sin(k/6*Math.PI)*.11,.785));
      const cordCurve=new THREE.CatmullRomCurve3(cordPoints);
      const cord=new THREE.Mesh(new THREE.TubeGeometry(cordCurve,16,.012,5,false),mat(0x344b44,.9));
      apartment.add(cord);
      const bulbMats=[windowPinkMat,windowGreenMat,windowAmberMat,windowCoolMat];
      for(let k=0;k<5;k++){
        const bulb=new THREE.Mesh(new THREE.SphereGeometry(.035,8,7),bulbMats[(k+floor+col)%bulbMats.length]);
        bulb.position.copy(cordCurve.getPoint(.12+k*.19));bulb.position.z=.81;apartment.add(bulb);
      }
    }
    // Deep, individually framed double-pane windows with a proper sill and mullion.
    box(.045,1.2,.085,facadeTrimMat,x-.49,y,.725,apartment);
    box(.045,1.2,.085,facadeTrimMat,x+.49,y,.725,apartment);
    box(1.02,.045,.085,facadeTrimMat,x,y+.585,.725,apartment);
    box(1.08,.085,.13,mat(0x33495d,.58,.18),x,y-.62,.735,apartment);
    box(.035,1.04,.045,mat(0x65788a,.5,.18),x,y,.765,apartment);
    box(1.0,.045,.045,mat(0x65788a,.5,.18),x,y-.02,.765,apartment);
  }
}
// Subtle horizontal floor bands and vertical corner pilasters break up the large flat facade.
for(let floor=1;floor<5;floor++){
  box(27.08,.055,.075,mat(0x536a7c,.65,.14),3.05,.34+floor*1.72,.675,apartment);
}
for(const x of [-10.25,-8.13,-4.07,0,4.07,8.13,12.2,16.35]){
  box(.075,9.2,.08,mat(0x536a7a,.72,.12),x,4.78,.675,apartment);
}
// Small roof coping and drain pipes make the building edges read as finished architecture.
box(27.45,.12,.12,mat(0xe0e8ed,.56,.14),3.05,9.82,.74,apartment);
for(const x of [-10.25,16.35]){
  const pipe=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,9.25,10),mat(0x34495a,.45,.35));
  pipe.position.set(x,4.78,.77);pipe.castShadow=true;apartment.add(pipe);
  for(const y of [.65,4.6,8.6])box(.13,.08,.15,mat(0x64798b),x,y,.78,apartment);
}
// The far-left wall bay and its added window columns are intentionally removed.
// Distant mountain backdrop: straight outer edges and a broad, level ridge for the road.
const mountainShape = new THREE.Shape();
mountainShape.moveTo(-42, 0);
mountainShape.lineTo(-42, 5.35);
mountainShape.lineTo(-15, 5.35);
mountainShape.lineTo(-10, 7.15);
mountainShape.lineTo(-5, 8.35);
mountainShape.lineTo(5, 8.35);
mountainShape.lineTo(10, 7.15);
mountainShape.lineTo(15, 5.35);
mountainShape.lineTo(42, 5.35);
mountainShape.lineTo(42, 0);
mountainShape.closePath();
const mountain = new THREE.Mesh(
  new THREE.ExtrudeGeometry(mountainShape, { depth: 2.2, bevelEnabled: false }),
  mat(0x71899a)
);
mountain.position.set(0, 0, -31.5);
mountain.receiveShadow = true;
scene.add(mountain);
// The road is a continuous horizontal strip across the raised mountain ridge.
box(84, .2, 2.0, mat(0x536273), 0, 5.38, -22.7);
box(84, .12, .16, mat(0xc7d5dc), 0, 5.51, -21.68);
box(84, .12, .16, mat(0xc7d5dc), 0, 5.51, -23.72);
for (let x = -40; x < 41; x += 4.5) {
  box(2.2, .025, .09, mat(0xe8e5d7), x, 5.49, -22.7);
}
// Detached houses stand beyond the road, with the forest farther behind them.
function distantHouse(x, z, width, height, wallColor, roofColor) {
  const g = new THREE.Group();
  g.position.set(x, 5.55, z);
  scene.add(g);
  const wall=mat(wallColor,.88), roofMat=mat(roofColor,.78), trim=mat(0xe4e9e9,.72);
  box(width,height,1.55,wall,0,height/2,0,g);
  // A true pitched gable roof with visible eaves, ridge and snow on both slopes.
  const roofShape=new THREE.Shape();
  roofShape.moveTo(-width*.62,height-.03);roofShape.lineTo(0,height+.92);
  roofShape.lineTo(width*.62,height-.03);roofShape.closePath();
  const roof=new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape,{depth:1.82,bevelEnabled:true,bevelSegments:2,bevelSize:.035,bevelThickness:.025}),roofMat);
  roof.position.z=-.91;roof.castShadow=true;roof.receiveShadow=true;g.add(roof);
  box(width*1.28,.09,1.95,trim,0,height-.02,0,g);
  // Front door, timber surround and recessed panels.
  box(.62,1.08,.075,mat(0x4c3b35),0,.55,.83,g);
  box(.72,.09,.11,trim,0,1.12,.87,g);
  box(.39,.55,.035,mat(0x705344),0,.66,.89,g);
  const knob=new THREE.Mesh(new THREE.SphereGeometry(.045,10,8),mat(0xd5b46d,.32,.7));knob.position.set(.2,.52,.94);g.add(knob);
  for(const wx of [-width*.28,width*.28]){
    box(.48,.61,.07,windowMat,wx,height*.56,.81,g);
    box(.56,.07,.10,trim,wx,height*.56-.34,.85,g);
    box(.055,.68,.09,trim,wx-.27,height*.56,.85,g);
    box(.055,.68,.09,trim,wx+.27,height*.56,.85,g);
    box(.045,.59,.045,mat(0x586b75),wx,height*.56,.895,g);
    box(.48,.045,.045,mat(0x586b75),wx,height*.56,.895,g);
    // Small timber shutters and snow caps make each house distinct.
    for(const side of [-1,1]){
      box(.13,.62,.055,mat(0x6a5141),wx+side*.36,height*.56,.84,g);
      box(.17,.045,.075,snowMat,wx+side*.36,height*.56+.34,.87,g);
    }
  }
  // Chimney with a snow-covered cap.
  const chimney=new THREE.Mesh(new THREE.BoxGeometry(.27,.8,.3),mat(0x76584b));chimney.position.set(width*.32,height+.9,-.35);chimney.castShadow=true;g.add(chimney);
  box(.38,.09,.38,snowMat,width*.32,height+1.32,-.35,g);
  // Small snow drifts along the foundation.
  for(const side of [-1,1]){
    const drift=new THREE.Mesh(new THREE.SphereGeometry(1,10,7),snowMat);
    drift.position.set(side*width*.38,.12,.48);drift.scale.set(.55,.16,.52);g.add(drift);
  }
}
// Extend the residential street well beyond both visible map edges.
const housePalette = [
  [0xb9a58f, 0x536b7d], [0x9caeaa, 0x465c70],
  [0xc3b29c, 0x536b7d], [0xaeb9a8, 0x5b6878]
];
for (let i = 0, x = -40; x <= 40; i++, x += 3.2) {
  const [wallColor, roofColor] = housePalette[i % housePalette.length];
  const depth = -26.0 - (i % 3) * .32;
  const width = 2.9 + (i % 2) * .12;
  const height = 1.85 + (i % 4) * .07;
  distantHouse(x, depth, width, height, wallColor, roofColor);
}
for (const [x, z, scale] of [
  [-23, -29.5, 1.5], [-17, -31.0, 1.25], [-10, -30.5, 1.2],
  [-3, -31.8, 1.45], [5, -31.2, 1.35], [12, -31.6, 1.2],
  [18, -30.8, 1.45], [23, -29.2, 1.5]
]) {
  const pine = new THREE.Group();
  pine.position.set(x, 5.48, z);
  scene.add(pine);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.11, .16, .9, 7), woodMat);
  trunk.position.y = .45;
  pine.add(trunk);
  for (let tier = 0; tier < 3; tier++) {
    const crown = new THREE.Mesh(
      new THREE.ConeGeometry((.9 - tier * .16) * scale, 1.55 * scale, 7),
      mat(0x244d43)
    );
    crown.position.y = .95 * scale + tier * .75 * scale;
    crown.castShadow = true;
    pine.add(crown);
    const snowCap = new THREE.Mesh(
      new THREE.ConeGeometry((.78 - tier * .14) * scale, .17 * scale, 7),
      snowMat
    );
    snowCap.position.y = 1.45 * scale + tier * .75 * scale;
    pine.add(snowCap);
  }
}
// Raised snowy terrain supports the distant houses and fills the gaps between them.
// Continuous raised snow shelf beneath the mountain ridge and every distant house.
const distantSnow = new THREE.Mesh(
  new THREE.BoxGeometry(240, .24, 15.0),
  snowMat
);
distantSnow.position.set(0, 5.43, -28.0);
distantSnow.receiveShadow = true;
scene.add(distantSnow);
// Broad snowy hill connects the lower courtyard floor to the raised mountain plateau.
// Its top surface rises smoothly in one straight slope from the courtyard toward the houses.
const hillShape = new THREE.Shape();
hillShape.moveTo(12, -.12);
hillShape.lineTo(20.5, -.12);
hillShape.lineTo(20.5, 5.43);
hillShape.closePath();
const snowyHill = new THREE.Mesh(
  new THREE.ExtrudeGeometry(hillShape, {
    depth: 240,
    bevelEnabled: false
  }),
  snowMat
);
snowyHill.rotation.y = Math.PI / 2;
snowyHill.position.x = -120;
snowyHill.receiveShadow = true;
snowyHill.castShadow = true;
scene.add(snowyHill);
// Two continuous compacted-snow paths run all the way from the lower road
// across the rising hill and onto the upper road beside the houses.
const hillPathMat = mat(0x89969d);
function hillSurfaceY(z) {
  if (z > -12.0) return -.025;
  if (z < -20.5) return 5.49;
  return -.12 + ((-z - 12.0) / 8.5) * 5.55 + .045;
}
function addHillPath(xLower, xUpper) {
  const zLower = 3.0;
  const zUpper = -22.7;
  const segments = 32;
  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const x0 = THREE.MathUtils.lerp(xLower, xUpper, t0);
    const x1 = THREE.MathUtils.lerp(xLower, xUpper, t1);
    const z0 = THREE.MathUtils.lerp(zLower, zUpper, t0);
    const z1 = THREE.MathUtils.lerp(zLower, zUpper, t1);
    const start = new THREE.Vector3(x0, hillSurfaceY(z0), z0);
    const end = new THREE.Vector3(x1, hillSurfaceY(z1), z1);
    const delta = new THREE.Vector3().subVectors(end, start);
    const pathSegment = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, .045, delta.length() + .025),
      hillPathMat
    );
    pathSegment.position.copy(start).add(end).multiplyScalar(.5);
    pathSegment.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), delta.normalize());
    pathSegment.receiveShadow = true;
    pathSegment.castShadow = true;
    scene.add(pathSegment);
  }
}
addHillPath(-17.0, -8.0);
addHillPath(13.0, 5.0);
// Wide snow-covered wings continue the terrain well beyond both ends of the mountain.
for (const side of [-1, 1]) {
  const sideSnow = new THREE.Mesh(
    new THREE.BoxGeometry(34, .24, 19),
    snowMat
  );
  sideSnow.position.set(side * 58, 5.43, -28.0);
  sideSnow.receiveShadow = true;
  scene.add(sideSnow);
}
// A continuous band of snow-dusted fir trees rises behind the houses across the full width.
function addDistantPine(x, z, scale = 1) {
  const pine = new THREE.Group();
  pine.position.set(x, 5.55, z);
  pine.scale.setScalar(scale);
  scene.add(pine);
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(.09, .14, .82, 7),
    woodMat
  );
  trunk.position.y = .41;
  pine.add(trunk);
  for (let tier = 0; tier < 3; tier++) {
    const height = 1.35;
    const radius = .78 - tier * .16;
    const crown = new THREE.Mesh(
      new THREE.ConeGeometry(radius, height, 7),
      mat(tier === 1 ? 0x28594d : 0x1e493f)
    );
    crown.position.y = .78 + tier * .62;
    crown.castShadow = true;
    pine.add(crown);
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(radius * .84, .16, 7),
      snowMat
    );
    cap.position.y = 1.28 + tier * .62;
    pine.add(cap);
  }
}
for (let i = 0, x = -43; x <= 43; i++, x += 2.35) {
  addDistantPine(x, -29.15 - (i % 3) * .12, 0.9 + (i % 4) * 0.13);
}
// Trees continue along both side edges, framing the houses and covering the map boundary.
for (const side of [-1, 1]) {
  for (let i = 0, z = -22.5; z >= -33.5; i++, z -= 2.0) {
    addDistantPine(side * (46.5 + (i % 2) * 1.0), z, 0.95 + (i % 3) * 0.12);
  }
}
// Dense side groves stand on the new snow wings, in front of the exposed mountain ends.
// Two staggered rows make the left and right background read as a continuous snowy forest.
for (const side of [-1, 1]) {
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 15; i++) {
      const x = side * (43.5 + i * 3.0);
      const z = -27.0 - row * 2.55 - (i % 2) * 0.55;
      const scale = 1.0 + ((i + row) % 3) * 0.13;
      addDistantPine(x, z, scale);
    }
  }
}
// Three clearly readable entrances: right and left stairwells, plus a central parcel door.
function entrance(x, baseY=0) {
  box(2.25,2.55,.18,mat(0x34485d),x,1.48+baseY,.69,apartment);
  box(.88,2.12,.12,mat(0x26394d),x-.47,1.34+baseY,.82,apartment);
  box(.88,2.12,.12,mat(0x314d64),x+.47,1.34+baseY,.82,apartment);
  for(const dx of [-.47,.47]) sphere(apartment,.045,mat(0xffd68a),x+dx+.28,1.25+baseY,.9);
  box(3.0,.22,1.05,mat(0x3b5268),x,2.88+baseY,1.02,apartment);
  box(.78,.28,.08,windowMat,x,3.35+baseY,.78,apartment);
  // CCTV camera and warm wall light beside the entrance.
  const cameraBody=box(.34,.2,.26,mat(0x1b2938),x+1.12,2.62+baseY,.92,apartment);
  const lens=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.08,12),mat(0x83b8d2,.25,.35));
  lens.rotation.x=Math.PI/2;lens.position.set(x+1.12,2.62+baseY,1.08);apartment.add(lens);
  box(.22,.38,.12,mat(0x293d50),x-1.12,2.35+baseY,.9,apartment);
  const glow=new THREE.Mesh(new THREE.BoxGeometry(.14,.25,.08),new THREE.MeshStandardMaterial({color:0xffd58b,emissive:0xffa93d,emissiveIntensity:1.7}));
  glow.position.set(x-1.12,2.35+baseY,.99);apartment.add(glow);
}
entrance(7.35,.82);
entrance(-7.35);
 // Central parcel pickup door with a purple Wildberries-style sign.
box(1.7,2.25,.16,mat(0x26394d),0,1.28,.72,apartment);
box(.72,1.92,.1,mat(0x40566a),0,1.2,.84,apartment);
box(1.95,.52,.16,mat(0x6d3d86),0,2.75,.86,apartment);
box(1.48,.12,.08,mat(0xf1d8a8),0,2.75,.97,apartment);
for(let i=0;i<3;i++)sphere(apartment,.055,mat(0xffd58b),-.35+i*.35,2.76,1.04);
// Restrained New Year details around the entrances only: warm garland and a wreath.
const garlandMat=new THREE.MeshStandardMaterial({color:0x2d6248,roughness:.8});
for(const entranceX of [-7.35,0,7.35]){
  const garland=new THREE.Mesh(new THREE.TorusGeometry(1.18,.045,7,32,Math.PI),garlandMat);
  garland.position.set(entranceX,3.15,.98);garland.rotation.z=Math.PI;apartment.add(garland);
  for(let j=0;j<7;j++){
    const a=Math.PI+(j/6)*Math.PI;
    const bulb=new THREE.Mesh(new THREE.SphereGeometry(.055,8,6),new THREE.MeshStandardMaterial({color:j%2?0xffd18a:0xd95c63,emissive:j%2?0x8c4c16:0x6e101b,emissiveIntensity:1.1}));
    bulb.position.set(entranceX+Math.cos(a)*1.18,3.15+Math.sin(a)*1.18,1.02);apartment.add(bulb);
  }
}
const wreath=new THREE.Mesh(new THREE.TorusGeometry(.34,.075,8,24),garlandMat);
wreath.position.set(.56,1.55,1.02);apartment.add(wreath);
// Readable parcel-point sign mounted on the central door.
const signCanvas=document.createElement('canvas');signCanvas.width=512;signCanvas.height=128;
const signCtx=signCanvas.getContext('2d');
signCtx.fillStyle='#6d3d86';signCtx.fillRect(0,0,512,128);
signCtx.fillStyle='#fff0d6';signCtx.font='bold 76px Arial';signCtx.textAlign='center';signCtx.fillText('WB',256,78);
signCtx.font='bold 23px Arial';signCtx.fillText('ПУНКТ ВЫДАЧИ',256,111);
const signTexture=new THREE.CanvasTexture(signCanvas);signTexture.colorSpace=THREE.SRGBColorSpace;
const signMesh=new THREE.Mesh(new THREE.PlaneGeometry(1.58,.4),new THREE.MeshBasicMaterial({map:signTexture}));
signMesh.position.set(0,2.76,1.055);apartment.add(signMesh);
// Tall rooftop television antenna, visible above the apartment roofline.
const antennaGroup=new THREE.Group();antennaGroup.position.set(-1.8,9.78,-9.15);scene.add(antennaGroup);
const antennaMetal=mat(0x596b78,.35,.72);
const mast=new THREE.Mesh(new THREE.CylinderGeometry(.035,.045,5.1,8),antennaMetal);mast.position.y=2.55;mast.castShadow=true;antennaGroup.add(mast);
for(const [y,w] of [[.85,1.55],[1.55,1.15],[2.25,.78],[3.0,.48],[3.72,.25]]){
  const bar=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,w,6),antennaMetal);bar.rotation.z=Math.PI/2;bar.position.y=y;antennaGroup.add(bar);
}
const antennaTip=new THREE.Mesh(new THREE.SphereGeometry(.09,10,8),new THREE.MeshStandardMaterial({color:0xff4b42,emissive:0xb51c15,emissiveIntensity:1.5}));antennaTip.position.y=5.12;antennaGroup.add(antennaTip);
// Straight staircase runs parallel to the facade: from right to left, close to the entrance wall.
const stairMat=mat(0x9aa8b1);
for(let i=0;i<11;i++){
  const step=new THREE.Mesh(new THREE.BoxGeometry(.78,.22,1.12),stairMat);
  step.position.set(10.05-i*.245,.13+i*.095,-7.55);
  step.castShadow=true;step.receiveShadow=true;scene.add(step);
}
// Solid grey concrete wedge fills the entire space beneath the rising staircase.
const stairBaseShape=new THREE.Shape();
stairBaseShape.moveTo(0,0);
stairBaseShape.lineTo(3.55,0);
stairBaseShape.lineTo(0,1.16);
stairBaseShape.closePath();
const stairFoundation=new THREE.Mesh(new THREE.ExtrudeGeometry(stairBaseShape,{depth:1.62,bevelEnabled:false}),mat(0x68747b));
stairFoundation.position.set(7.28,.02,-8.36);
stairFoundation.castShadow=true;stairFoundation.receiveShadow=true;scene.add(stairFoundation);
// Low concrete return closes the exposed underside at the left end without rising into the treads.
box(.34,.48,1.62,mat(0x68747b),7.35,.24,-7.55);
// Concrete infill beneath the upper landing, kept below the stair surface.
box(1.35,.62,1.62,mat(0x68747b),7.78,.31,-7.55);
// Top landing connects the final tread directly to the right entrance.
box(1.45,.22,1.15,stairMat,7.25,1.12,-7.92);
// Both handrails follow the same right-to-left rising line as the steps.
function stairRail(x1,y1,z,x2,y2){
  const start=new THREE.Vector3(x1,y1,z), end=new THREE.Vector3(x2,y2,z);
  const delta=new THREE.Vector3().subVectors(end,start);
  const rail=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,delta.length(),8),mat(0x536879));
  rail.position.copy(start).add(end).multiplyScalar(.5);
  rail.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
  rail.castShadow=true;scene.add(rail);
}
stairRail(10.55,.55,-8.18,7.85,1.55,-8.18);
stairRail(10.55,.55,-6.92,7.85,1.55,-6.92);
// Snow-free compacted paths connect the road, WB, left entrance and staircase foot.
const pathMat=new THREE.MeshStandardMaterial({color:0xa8b5bb,roughness:.98});
const pathEdgeMat=mat(0xdce6eb,.98);
const footprintMat=new THREE.MeshBasicMaterial({color:0x718997,transparent:true,opacity:.24,depthWrite:false});
function makePathRibbon(cx,cz,width,length,axis='z'){
  const group=new THREE.Group();group.position.set(cx,.018,cz);scene.add(group);
  const half=length/2, steps=22, left=[],right=[];
  for(let i=0;i<=steps;i++){
    const t=i/steps,along=-half+t*length;
    const wav=Math.sin(t*Math.PI*7+cx*.7)*.07+Math.sin(t*Math.PI*13+cz)*.035;
    const w=width/2+wav;
    const x=axis==='z'?wav:along, z=axis==='z'?along:wav;
    const nx=axis==='z'?1:0,nz=axis==='z'?0:1;
    left.push([x+nx*w,z+nz*w]);right.push([x-nx*w,z-nz*w]);
  }
  const shape=new THREE.Shape();
  shape.moveTo(left[0][0],-left[0][1]);
  for(let i=1;i<left.length;i++)shape.lineTo(left[i][0],-left[i][1]);
  for(let i=right.length-1;i>=0;i--)shape.lineTo(right[i][0],-right[i][1]);
  shape.closePath();
  const surface=new THREE.Mesh(new THREE.ShapeGeometry(shape),pathMat);
  surface.rotation.x=-Math.PI/2;surface.position.y=.018;surface.receiveShadow=true;group.add(surface);
  // Powdered-snow shoulders soften the edge and make the path blend into the yard.
  for(const side of [-1,1]){
    for(let i=0;i<9;i++){
      const t=(i+.35)/9,along=-half+t*length;
      const wobble=Math.sin(t*Math.PI*5+cx)*.07;
      const px=axis==='z'?side*(width*.49+wobble):along;
      const pz=axis==='z'?along:side*(width*.49+wobble);
      const drift=new THREE.Mesh(new THREE.SphereGeometry(.15,8,6),pathEdgeMat);
      drift.position.set(px,.022,pz);drift.scale.set(axis==='z'?.62:1.5,.12,axis==='z'?1.5:.62);
      group.add(drift);
    }
  }
  // Alternating shallow boot impressions in the compacted snow.
  for(let i=0;i<Math.floor(length/.62);i++){
    const along=-half+.34+i*.62;
    for(const side of [-1,1]){
      const mark=new THREE.Mesh(new THREE.CircleGeometry(.085,10),footprintMat);
      mark.rotation.x=-Math.PI/2;
      if(axis==='z')mark.position.set(side*.22,.027,along+(side===1?.12:0));
      else mark.position.set(along+(side===1?.12:0),.027,side*.22);
      mark.scale.set(.72,1.28,1);group.add(mark);
    }
  }
  return group;
}
// Footpaths are irregularly compacted snow, with soft shoulders and visible bootprints.
for(const x of [-12.64,-5.29,2.06])makePathRibbon(x,-8.45,1.85,4.9,'z');
makePathRibbon(0,-8.65,15.7,1.8,'x');
const rightApproach=makePathRibbon(10.05,-3.6,1.75,7.9,'z');

// Cars are parked on the snowy strip to the left of the central path, clear of road and walkway.
function parkedCar(x,z,color){
  const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
  const paint=new THREE.MeshStandardMaterial({color,metalness:.28,roughness:.38});
  const trim=mat(0x26343e,.58,.18),glass=new THREE.MeshPhysicalMaterial({color:0xb8d9e8,metalness:.08,roughness:.16,transparent:true,opacity:.88,clearcoat:1,clearcoatRoughness:.08});
  const chrome=new THREE.MeshStandardMaterial({color:0xd3dade,metalness:.68,roughness:.24});
  const tire=mat(0x151b21,.95),rim=new THREE.MeshStandardMaterial({color:0xb8c1c6,metalness:.72,roughness:.25});
  // Rounded compact sedan shell built from a bevelled side profile, not a rectangular block.
  const profile=new THREE.Shape();
  profile.moveTo(-1.85,.38);profile.lineTo(-1.82,.78);profile.lineTo(-1.45,.95);
  profile.lineTo(-.95,1.0);profile.lineTo(.9,.98);profile.lineTo(1.55,.83);
  profile.lineTo(1.82,.65);profile.lineTo(1.8,.4);profile.lineTo(-1.65,.36);profile.closePath();
  const shell=new THREE.Mesh(new THREE.ExtrudeGeometry(profile,{depth:1.35,bevelEnabled:true,bevelSegments:4,bevelSize:.07,bevelThickness:.045}),paint);
  shell.position.z=-.675;shell.castShadow=true;shell.receiveShadow=true;g.add(shell);
  // Raised cabin has a sloped windscreen and a short boot, with individual side glazing.
  const roofShape=new THREE.Shape();
  roofShape.moveTo(-1.02,.96);roofShape.lineTo(-.64,1.48);roofShape.lineTo(-.38,1.58);
  roofShape.lineTo(.62,1.57);roofShape.lineTo(1.02,1.23);roofShape.lineTo(1.12,.96);roofShape.closePath();
  const roof=new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape,{depth:1.12,bevelEnabled:true,bevelSegments:3,bevelSize:.035,bevelThickness:.025}),paint);
  roof.position.z=-.56;roof.castShadow=true;g.add(roof);
  for(const side of [-1,1]){
    const zSide=side*.574;
    const pane=(pts)=>{const s=new THREE.Shape();s.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)s.lineTo(...pts[i]);s.closePath();const m=new THREE.Mesh(new THREE.ShapeGeometry(s),glass);m.position.z=zSide;g.add(m);};
    pane([[-.9,1.04],[-.61,1.43],[-.39,1.48],[-.34,1.04]]);
    pane([[-.24,1.04],[-.22,1.48],[.55,1.47],[.94,1.22],[.99,1.04]]);
    box(.045,.5,.04,chrome,-.3,1.27,side*.585,g);
    box(.035,.48,.03,trim,.98,1.25,side*.585,g);
    box(.17,.04,.025,chrome,-.63,.98,side*.69,g);
    box(.17,.04,.025,chrome,.62,.97,side*.69,g);
    box(2.8,.035,.025,trim,0,.68,side*.69,g);
    box(.18,.12,.15,paint,-1.03,1.38,side*.66,g);
    for(const wx of [-1.22,1.18]){
      const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.31,.31,.17,28),tire);
      wheel.rotation.x=Math.PI/2;wheel.position.set(wx,.34,side*.65);wheel.castShadow=true;g.add(wheel);
      const wheelRim=new THREE.Mesh(new THREE.CylinderGeometry(.205,.205,.18,20),rim);
      wheelRim.rotation.x=Math.PI/2;wheelRim.position.copy(wheel.position);g.add(wheelRim);
      const hub=new THREE.Mesh(new THREE.CylinderGeometry(.065,.065,.19,12),trim);
      hub.rotation.x=Math.PI/2;hub.position.copy(wheel.position);g.add(hub);
      for(let spoke=0;spoke<6;spoke++){
        const angle=spoke*Math.PI/3;
        const bar=new THREE.Mesh(new THREE.BoxGeometry(.035,.17,.025),chrome);
        bar.position.set(wx+Math.sin(angle)*.095,.34+Math.cos(angle)*.095,side*.75);bar.rotation.z=-angle;g.add(bar);
      }
    }
  }
  const windshieldMat=new THREE.MeshPhysicalMaterial({color:0xc9e6f3,metalness:.04,roughness:.13,transparent:true,opacity:.9,clearcoat:1});
  const frontGlass=new THREE.Mesh(new THREE.BoxGeometry(.045,.43,1.02),windshieldMat);
  frontGlass.position.set(-.56,1.25,0);frontGlass.rotation.z=-.42;g.add(frontGlass);
  const rearGlass=new THREE.Mesh(new THREE.BoxGeometry(.045,.32,.98),windshieldMat);
  rearGlass.position.set(.91,1.25,0);rearGlass.rotation.z=.55;g.add(rearGlass);
  for(const side of [-1,1]){box(.035,.46,.035,chrome,-.56,1.26,side*.54,g);box(.035,.35,.035,chrome,.91,1.25,side*.54,g);}
  // Properly oriented fascia, small grille, glass lamps and bumpers.
  const front=(w,h,d,m,x,y,z=0)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(d,h,w),m);q.position.set(x,y,z);g.add(q);return q;};
  const rear=(w,h,d,m,x,y,z=0)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(d,h,w),m);q.position.set(x,y,z);g.add(q);return q;};
  front(.82,.22,.055,trim,-1.86,.72,0);
  front(.9,.035,.06,chrome,-1.89,.85,0);
  for(const side of [-1,1]){
    front(.28,.2,.05,mat(0xffedcc,.35,.08),-1.87,.88,side*.48);
    front(.2,.07,.045,mat(0xe4a04a),-1.88,.62,side*.56);
    rear(.24,.2,.06,mat(0xb72d36),1.82,.79,side*.48);
  }
  front(1.28,.13,.1,chrome,-1.82,.42,0);
  rear(1.28,.13,.1,chrome,1.82,.42,0);
  return g;
}
const blueCar=parkedCar(-14.2,1.35,0x456b82);
const redCar=parkedCar(-7.4,-2.15,0x8c514e);
blueCar.rotation.y=-0.10;
redCar.rotation.y=0.13;
// Bench is placed beyond the right-hand path, facing across it toward the parked cars.
const bench=new THREE.Group();bench.position.set(12.25,0,-4.7);bench.rotation.y=-1.43;scene.add(bench);
// Slats and cast-metal frame are added by detailBench below.
// Detailed first-generation Nexia-style four-door sedan with a correctly oriented front fascia.
function chevroletNexia(x,z){
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=.12;scene.add(g);
  const silver=new THREE.MeshStandardMaterial({color:0xb1bbc1,metalness:.34,roughness:.34});
  const highlight=new THREE.MeshStandardMaterial({color:0xd3d9dd,metalness:.32,roughness:.3});
  const dark=mat(0x172129,.55,.18), glass=new THREE.MeshStandardMaterial({color:0x20343e,metalness:.12,roughness:.2,transparent:true,opacity:.9});
  const chrome=new THREE.MeshStandardMaterial({color:0xe1e6e8,metalness:.78,roughness:.2});
  const tire=mat(0x11161b,.94), alloy=new THREE.MeshStandardMaterial({color:0xc9d0d4,metalness:.7,roughness:.28});
  const lamp=new THREE.MeshStandardMaterial({color:0xfff3d9,emissive:0x5b523e,roughness:.2});
  const red=new THREE.MeshStandardMaterial({color:0xb51e2b,emissive:0x35080b,roughness:.3});
  const rubber=mat(0x313a40,.88);
  // Slightly rounded lower body but a recognisably squared 1990s three-box silhouette.
  const bodyShape=new THREE.Shape();
  bodyShape.moveTo(-2.17,.43);bodyShape.lineTo(-2.17,.78);bodyShape.lineTo(-1.88,.96);
  bodyShape.lineTo(-1.24,1.025);bodyShape.lineTo(.98,1.025);bodyShape.lineTo(1.48,.99);
  bodyShape.lineTo(1.96,.84);bodyShape.lineTo(2.03,.54);bodyShape.lineTo(1.9,.42);bodyShape.lineTo(-1.98,.42);bodyShape.closePath();
  const body=new THREE.Mesh(new THREE.ExtrudeGeometry(bodyShape,{depth:1.78,bevelEnabled:true,bevelSegments:4,steps:1,bevelSize:.065,bevelThickness:.045}),silver);
  body.position.z=-.89;body.castShadow=true;body.receiveShadow=true;g.add(body);
  // Bonnet, boot lid, pressed panel creases and chrome window belt.
  box(1.0,.045,1.66,highlight,-1.62,1.005,0,g);
  box(.78,.045,1.65,highlight,1.62,.965,0,g);
  for(const side of [-1,1]){
    box(1.6,.025,.025,chrome,-1.65,.91,side*.82,g);
    box(1.25,.025,.025,chrome,1.28,.88,side*.82,g);
    box(3.28,.045,.035,rubber,0,.68,side*.89,g);
  }
  // Tall greenhouse and defined windscreen / rear glass.
  const cabinShape=new THREE.Shape();
  cabinShape.moveTo(-1.2,1.0);cabinShape.lineTo(-.79,1.62);cabinShape.lineTo(-.52,1.73);
  cabinShape.lineTo(.73,1.73);cabinShape.lineTo(1.24,1.38);cabinShape.lineTo(1.35,1.0);cabinShape.closePath();
  const cabin=new THREE.Mesh(new THREE.ExtrudeGeometry(cabinShape,{depth:1.46,bevelEnabled:true,bevelSegments:3,bevelSize:.035,bevelThickness:.025}),silver);
  cabin.position.z=-.73;cabin.castShadow=true;g.add(cabin);
  // Inset glass panes are deliberately lighter than the cabin trim so they read clearly.
  function glassPanel(points,z){const s=new THREE.Shape();s.moveTo(...points[0]);for(let i=1;i<points.length;i++)s.lineTo(...points[i]);s.closePath();const m=new THREE.Mesh(new THREE.ShapeGeometry(s),glass);m.position.z=z;g.add(m);}
  for(const side of [-1,1]){
    const zz=side*.748;
    glassPanel([[-1.09,1.1],[-.75,1.56],[-.55,1.64],[-.46,1.1]],zz);
    glassPanel([[-.37,1.12],[-.34,1.64],[.66,1.64],[1.12,1.34],[1.17,1.12]],zz);
    // Windshield and rear screen glazing on the front and back slopes.
    if(side===-1){
      glassPanel([[-1.12,1.12],[-.76,1.57],[-.56,1.65],[-.49,1.12]],-.02);
      glassPanel([[.76,1.64],[1.16,1.35],[1.23,1.12],[.78,1.12]],-.02);
    }
    // A-pillars, B-pillar and rear C-pillar.
    box(.065,.57,.055,silver,-.76,1.37,side*.765,g);
    box(.075,.62,.06,mat(0x7d8a91,.46,.3),-.04,1.39,side*.77,g);
    box(.065,.55,.055,silver,1.17,1.34,side*.765,g);
    for(const xx of [-.9,.45])box(.018,.58,.018,dark,xx,.79,side*.89,g);
    for(const xx of [-.58,.65])box(.19,.045,.035,chrome,xx,1.03,side*.9,g);
    // Compact rectangular mirrors, side repeater and protective moulding.
    const mirror=new THREE.Mesh(new THREE.BoxGeometry(.23,.13,.19),silver);mirror.position.set(-1.02,1.49,side*.89);mirror.castShadow=true;g.add(mirror);
    box(.16,.045,.035,chrome,-1.03,1.49,side*.99,g);
    box(.14,.07,.035,mat(0xe9c57e),-1.42,.91,side*.91,g);
    // Door handles sit above the beltline; subtle seams outline both doors.
    for(const xx of [-.58,.72])box(.16,.045,.03,chrome,xx,1.0,side*.91,g);
    // Wheels, machined rims, lug nuts and raised arch lips.
    for(const xx of [-1.34,1.34]){
      const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.405,.405,.22,36),tire);
      wheel.rotation.x=Math.PI/2;wheel.position.set(xx,.445,side*.84);wheel.castShadow=true;g.add(wheel);
      const sidewall=new THREE.Mesh(new THREE.CylinderGeometry(.335,.335,.225,36),rubber);
      sidewall.rotation.x=Math.PI/2;sidewall.position.copy(wheel.position);g.add(sidewall);
      const rim=new THREE.Mesh(new THREE.CylinderGeometry(.275,.275,.24,24),alloy);
      rim.rotation.x=Math.PI/2;rim.position.copy(wheel.position);g.add(rim);
      const hub=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.25,16),chrome);
      hub.rotation.x=Math.PI/2;hub.position.copy(wheel.position);g.add(hub);
      for(let k=0;k<8;k++){
        const a=k*Math.PI/4;
        const spoke=new THREE.Mesh(new THREE.BoxGeometry(.045,.235,.035),highlight);
        spoke.position.set(xx+Math.sin(a)*.125,.445+Math.cos(a)*.125,side*.967);spoke.rotation.z=-a;g.add(spoke);
        const lug=new THREE.Mesh(new THREE.SphereGeometry(.022,7,6),dark);
        lug.position.set(xx+Math.sin(a)*.095,.445+Math.cos(a)*.095,side*.99);g.add(lug);
      }
      const arch=new THREE.Mesh(new THREE.TorusGeometry(.435,.045,9,28,Math.PI),highlight);
      arch.rotation.z=Math.PI;arch.position.set(xx,.445,0);arch.scale.z=1.9;g.add(arch);
    }
  }
  // Cabin interior glimpses through the glass: dashboard, front seats and steering wheel.
  const interior=mat(0x303d45,.92), seatMat=mat(0x46525a,.9);
  box(1.12,.12,1.32,interior,-.34,1.19,0,g);
  for(const zz of [-.38,.38]){
    box(.48,.55,.34,seatMat,.43,1.31,zz,g);
    const back=new THREE.Mesh(new THREE.BoxGeometry(.48,.62,.12),seatMat);back.position.set(.66,1.55,zz);back.rotation.z=-.06;g.add(back);
  }
  const steering=new THREE.Mesh(new THREE.TorusGeometry(.16,.025,8,20),dark);steering.rotation.y=Math.PI/2;steering.position.set(-.6,1.4,.34);g.add(steering);
  // Correctly oriented YZ front fascia: wide transverse grille, separate lamps and bumper.
  function frontBox(width,height,depth,material,x,y,z=0){
    const m=new THREE.Mesh(new THREE.BoxGeometry(depth,height,width),material);
    m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;
  }
  function rearBox(width,height,depth,material,x,y,z=0){
    const m=new THREE.Mesh(new THREE.BoxGeometry(depth,height,width),material);
    m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;
  }
  frontBox(.92,.285,.07,dark,-2.18,.79,0);
  frontBox(1.0,.035,.09,chrome,-2.205,.955,0);
  frontBox(1.0,.035,.09,chrome,-2.205,.625,0);
  for(let k=0;k<7;k++)frontBox(.022,.22,.04,mat(0x7c898f,.48,.42),-2.225,.79,-.39+k*.13);
  // Gold Chevrolet bow-tie badge with a chrome perimeter, facing forward (toward -X).
  function bowtieShape(width,height){
    const s=new THREE.Shape();
    s.moveTo(-width/2,0);s.lineTo(-width*.31,-height*.42);s.lineTo(-width*.08,-height*.29);
    s.lineTo(width*.08,-height*.29);s.lineTo(width*.31,-height*.42);s.lineTo(width/2,0);
    s.lineTo(width*.31,height*.42);s.lineTo(width*.08,height*.29);s.lineTo(-width*.08,height*.29);
    s.lineTo(-width*.31,height*.42);s.closePath();return s;
  }
  const badgeFrame=new THREE.Mesh(new THREE.ExtrudeGeometry(bowtieShape(.37,.16),{depth:.025,bevelEnabled:true,bevelSegments:2,bevelSize:.008,bevelThickness:.008}),chrome);
  badgeFrame.rotation.y=-Math.PI/2;badgeFrame.position.set(-2.225,.79,0);badgeFrame.castShadow=true;g.add(badgeFrame);
  const badgeGold=new THREE.Mesh(new THREE.ExtrudeGeometry(bowtieShape(.30,.115),{depth:.018,bevelEnabled:true,bevelSegments:2,bevelSize:.006,bevelThickness:.006}),new THREE.MeshStandardMaterial({color:0xe1b342,metalness:.72,roughness:.23}));
  badgeGold.rotation.y=-Math.PI/2;badgeGold.position.set(-2.255,.79,0);badgeGold.castShadow=true;g.add(badgeGold);
  for(const side of [-1,1]){
    frontBox(.32,.23,.06,lamp,-2.185,.94,side*.62);
    frontBox(.23,.09,.055,mat(0xe4a04a,.4,.25),-2.19,.65,side*.64);
    rearBox(.3,.245,.07,red,2.0,.83,side*.61);
    rearBox(.23,.085,.075,mat(0xf0bd71),2.01,.68,side*.62);
  }
  frontBox(1.55,.17,.12,mat(0x858f95,.42,.48),-2.14,.47,0);
  frontBox(.46,.115,.035,mat(0xe9edef,.48,.18),-2.215,.72,0);
  rearBox(1.5,.15,.12,mat(0x858f95,.42,.48),2.02,.47,0);
  rearBox(.46,.11,.035,mat(0xdfe4e6,.48,.18),2.09,.69,0);
  // Door glass seals, wipers, fuel flap and a fine boot shut-line.
  for(const side of [-1,1]){
    box(.72,.025,.02,dark,-.94,1.045,side*.78,g);
    box(.72,.025,.02,dark,-.63,1.06,side*.78,g);
  }
  box(.24,.18,.025,mat(0x7b858b),1.72,.77,-.91,g);
  box(.025,.28,.025,dark,1.96,.72,0,g);
  // Front license plate sits flat on the bumper, not as a large floating block.
  frontBox(.42,.105,.025,mat(0xe6e9e9,.6,.1),-2.225,.51,0);
  return g;
}
const nexia=chevroletNexia(11.2,-6.4);
// Bin stands beside the bench, farther along toward the road.
const bin=new THREE.Mesh(new THREE.CylinderGeometry(.3,.34,.82,10),benchGreenMat);bin.position.set(12.35,.4,-2.0);scene.add(bin);
const binLid=box(.68,.1,.68,mat(0x285238),12.35,.84,-2.0);
// Matching green bench, bin and compacted path opposite the left entrance.
const leftPathX=-12.64;
box(1.9,.05,7.9,pathMat,leftPathX,.012,-3.6);
const leftBench=new THREE.Group();leftBench.position.set(-15.0,0,-4.2);leftBench.rotation.y=1.43;scene.add(leftBench);
// Matching frame; clean aligned seat slats are added below.
const leftBin=new THREE.Mesh(new THREE.CylinderGeometry(.3,.34,.82,10),benchGreenMat);leftBin.position.set(-14.0,.4,-2.65);scene.add(leftBin);
const leftBinLid=box(.68,.1,.68,mat(0x285238),-14.0,.84,-2.65);
detailBench(bench);
detailBench(leftBench);
// Replace the old simple bin meshes and lids with the detailed ribbed versions.
scene.remove(bin);scene.remove(binLid);scene.remove(leftBin);scene.remove(leftBinLid);
detailedBin(12.35-5.29,-2.0);
detailedBin(-14.0-.8,-2.65);

// Shift the complete courtyard arrangement slightly left, keeping the road fixed.
apartment.position.x=-6.09; // move the whole facade exactly three window bays left
for(const obj of [stairFoundation,bench,leftBench]) obj.position.x-=.8;
// Move the left bin and its lid together with the courtyard's initial shift.
leftBin.position.x-=.8;leftBinLid.position.x-=.8;
scene.children.filter(o=>o.isGroup && o!==apartment && o!==bench).forEach(o=>{});
// Shift the stairs, path strips, cars and bin as one coordinated arrangement.
for(const obj of scene.children){
  if(obj===apartment||obj===bench||obj===leftBench||obj===stairFoundation||obj===ground||obj===road)continue;
  if(obj.position && obj.position.z < -1.0) obj.position.x-=.8;
}
// Align the staircase, its approach paths, and the right-side bench/bin with the shifted right entrance.
// The cross-path along the facade stays centered on the WB entrance.
for(const obj of scene.children){
  if(obj===bench||obj===bin)continue;
  if(obj.position && obj.position.z < -6.0 && obj.position.z > -9.0 && !(Math.abs(obj.position.z+8.65)<.02 && Math.abs(obj.position.x+.8)<.02)) obj.position.x-=5.29;
}
bench.position.x-=5.29;
bin.position.x-=5.29;
binLid.position.x-=5.29;
// The Nexia is placed after the courtyard alignment transforms, so it cannot inherit
// the staircase/entrance offsets. This leaves a clear gap behind the right-hand bench.
nexia.position.set(10.4,0,-6.4);
// stairFoundation was already shifted with the staircase in the alignment loop above.
// Keep the shaped approach ribbon aligned with the shifted staircase foot.
rightApproach.position.x-=5.29;
// The right staircase approach follows the shifted stair foot instead of remaining by the old position.
scene.children.find(o=>o.isMesh && Math.abs(o.position.x-9.25)<.02 && Math.abs(o.position.z+3.6)<.02)?.position && (scene.children.find(o=>o.isMesh && Math.abs(o.position.x-9.25)<.02 && Math.abs(o.position.z+3.6)<.02).position.x-=5.29);
 // Removed the stray rectangular block in front of the staircase and the second row of chunky snow mounds.

const lampGroup=new THREE.Group(); lampGroup.position.set(-5.4,0,6.15); scene.add(lampGroup);
const pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.1,4.1,8),mat(0x26394b));pole.position.y=2.05;pole.castShadow=true;lampGroup.add(pole);
const lampHead=new THREE.Mesh(new THREE.CylinderGeometry(.34,.42,.42,10),mat(0x293d50,.42,.42));lampHead.position.y=4.1;lampHead.castShadow=true;lampGroup.add(lampHead);
const lampGlass=new THREE.Mesh(new THREE.CylinderGeometry(.255,.285,.31,12),new THREE.MeshStandardMaterial({color:0xffe2a2,emissive:0xffb94d,emissiveIntensity:2.2,transparent:true,opacity:.88}));lampGlass.position.y=4.05;lampGroup.add(lampGlass);
const lampCap=new THREE.Mesh(new THREE.ConeGeometry(.42,.2,10),mat(0x293d50,.4,.42));lampCap.position.y=4.4;lampGroup.add(lampCap);
const lampBulb=new THREE.Mesh(new THREE.SphereGeometry(.12,12,10),new THREE.MeshBasicMaterial({color:0xffe4a8}));lampBulb.position.y=4.03;lampGroup.add(lampBulb);
const lampLight=new THREE.PointLight(0xffc979,16,8,2);lampLight.position.set(0,3.8,0);lampGroup.add(lampLight);

// Character: deliberately simple low-poly 3D winter adventurer, not a flat sprite.
// Smooth stylized characters inspired by the uploaded graduation photos.
const skinMat=mat(0xd7a17f,.82), skinShade=mat(0xb77b61,.9);
const eyeMat=mat(0x263039,.45), shirtWhite=mat(0xf5f4ef,.86);
function sphere(parent,r,material,x,y,z,sx=1,sy=1,sz=1){
  const m=new THREE.Mesh(new THREE.SphereGeometry(r,20,16),material);
  m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;parent.add(m);return m;
}
function limb(parent,a,b,r,material){
  const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),dir=new THREE.Vector3().subVectors(B,A);
  const m=new THREE.Mesh(new THREE.CapsuleGeometry(r*.88,Math.max(.02,dir.length()-r*1.76),6,12),material);
  m.position.copy(A).add(B).multiplyScalar(.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());
  m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
// Custom full-body character meshes: shaped loft surfaces, swept fabric and independent rig pivots.
function makeLoftY(sections, material, segments=40, closed=true){
  const vertices=[],indices=[];
  for(const section of sections){
    const [y,rx,rz,cx=0,cz=0]=section;
    for(let i=0;i<segments;i++){
      const angle=i/segments*Math.PI*2;
      vertices.push(cx+Math.cos(angle)*rx,y,cz+Math.sin(angle)*rz);
    }
  }
  for(let row=0;row<sections.length-1;row++){
    for(let i=0;i<segments;i++){
      const a=row*segments+i,b=row*segments+(i+1)%segments;
      const d=(row+1)*segments+i,e=(row+1)*segments+(i+1)%segments;
      indices.push(a,d,b,b,d,e);
    }
  }
  if(closed){
    const bottom=vertices.length/3;vertices.push(0,sections[0][0],0);
    const top=vertices.length/3;vertices.push(0,sections[sections.length-1][0],0);
    for(let i=0;i<segments;i++){
      indices.push(bottom,i,(i+1)%segments);
      const base=(sections.length-1)*segments;
      indices.push(top,base+(i+1)%segments,base+i);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,material);mesh.castShadow=true;mesh.receiveShadow=true;
  return mesh;
}
function makeSweptTube(points,radius,material,radial=12){
  const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  const steps=Math.max(16,points.length*7),vertices=[],indices=[];
  for(let i=0;i<=steps;i++){
    const t=i/steps,p=curve.getPointAt(t),tangent=curve.getTangentAt(t).normalize();
    const reference=Math.abs(tangent.z)<.88?new THREE.Vector3(0,0,1):new THREE.Vector3(0,1,0);
    const u=new THREE.Vector3().crossVectors(tangent,reference).normalize();
    const v=new THREE.Vector3().crossVectors(tangent,u).normalize();
    const taper=.82+.18*Math.sin(Math.PI*t);
    for(let j=0;j<radial;j++){
      const angle=j/radial*Math.PI*2;
      const offset=u.clone().multiplyScalar(Math.cos(angle)*radius*taper).add(v.clone().multiplyScalar(Math.sin(angle)*radius*taper));
      vertices.push(p.x+offset.x,p.y+offset.y,p.z+offset.z);
    }
  }
  for(let i=0;i<steps;i++)for(let j=0;j<radial;j++){
    const a=i*radial+j,b=i*radial+(j+1)%radial,d=(i+1)*radial+j,e=(i+1)*radial+(j+1)%radial;
    indices.push(a,b,d,b,e,d);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,material);mesh.castShadow=true;mesh.receiveShadow=true;return mesh;
}
function makeShoe(material){
  const geo=new THREE.SphereGeometry(1,28,18);
  geo.scale(.135,.085,.245);
  const mesh=new THREE.Mesh(geo,material);mesh.position.set(0,-.73,.11);mesh.castShadow=true;return mesh;
}
function createCharacter(kind){
  const girl=kind==='milanka',root=new THREE.Group();root.name=girl?'MilankaRoot':'NikitkaRoot';
  root.position.set(0,0,4);scene.add(root);
  const M=(color,rough=.82,metal=0)=>new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal});
  const materials={
    skin:M(girl?0xe0b092:0xd9a17f,.9),skinShade:M(0xb77b61,.9),
    hair:M(girl?0xb58a55:0x9a805d,.9),shirt:M(0xf7f6f1,.85),shirtShade:M(0xdce1e2,.9),
    tie:M(0x171b22,.72),pants:M(0x20232b,.9),shoe:M(girl?0xf7f7f2:0x20232b,.58),
    pink:M(0xe9b0c5,.88),pinkLight:M(0xf5dce4,.9),ivory:M(0xfff9ef,.93),
    skirt:M(0xf5f1e9,.9),skirtShade:M(0xdedbd2,.94),
    eyeWhite:M(0xfbfaf6,.35),iris:M(0x705b49,.28),pupil:M(0x20232a,.2),white:M(0xffffff,.2),
    brow:M(girl?0x9a714c:0x80664c,.9),blush:M(0xe4a2a3,.95),
    mouth:M(0x713b40,.88),lip:M(0xc77f7b,.9),glasses:M(0xe1b8c8,.35,.15),pearl:M(0xf8f0db,.25,.12)
  };
  const torso=new THREE.Group();torso.name='TorsoPivot';torso.position.y=1.18;root.add(torso);
  // Lean anatomical silhouette under the clothing, tapering at the waist.
  torso.add(makeLoftY([[-.56,.18,.115],[-.48,.215,.14],[-.28,.232,.145],[0,.255,.155],[.24,.295,.16],[.42,.315,.145],[.51,.255,.12]],materials.skin,48));
  const shirtSections=[[-.55,.205,.135],[-.47,.235,.15],[-.24,.25,.162],[0,.27,.17],[.24,.315,.17],[.42,.33,.15],[.50,.27,.125]];
  if(!girl){
    torso.add(makeLoftY(shirtSections,materials.shirt,52));
    const placket=makeLoftY([[-.38,.014,.009,0,.174],[.35,.014,.009,0,.174]],materials.shirtShade,18);
    torso.add(placket);
    for(const y of [-.27,-.08,.11,.30]){
      const button=new THREE.Mesh(new THREE.SphereGeometry(.013,12,8),materials.shirtShade);
      button.position.set(0,y,.19);torso.add(button);
    }
    torso.add(makeSweptTube([[-.13,.45,.15],[-.18,.34,.19],[-.085,.20,.205]],.042,materials.shirt,12));
    torso.add(makeSweptTube([[.13,.45,.15],[.18,.34,.19],[.085,.20,.205]],.042,materials.shirt,12));
    const tieShape=new THREE.Shape();tieShape.moveTo(-.035,.36);tieShape.lineTo(.035,.36);tieShape.lineTo(.075,-.30);tieShape.lineTo(0,-.40);tieShape.lineTo(-.075,-.30);tieShape.closePath();
    const tie=new THREE.Mesh(new THREE.ShapeGeometry(tieShape),materials.tie);tie.name='BlackTie';tie.position.set(0,.015,.193);tie.material.side=THREE.DoubleSide;torso.add(tie);
    const tieKnot=new THREE.Mesh(new THREE.SphereGeometry(.045,16,12),materials.tie);tieKnot.position.set(0,.40,.205);tieKnot.scale.set(1,.8,.42);torso.add(tieKnot);
    const pocketShape=new THREE.Shape();pocketShape.moveTo(.18,.12);pocketShape.lineTo(.30,.12);pocketShape.lineTo(.30,-.04);pocketShape.lineTo(.18,-.04);pocketShape.closePath();
    const pocket=new THREE.Mesh(new THREE.ShapeGeometry(pocketShape),materials.shirtShade);
    pocket.position.z=.174;pocket.material.side=THREE.DoubleSide;torso.add(pocket);
    for(const side of [-1,1])torso.add(makeSweptTube([[side*.47,-.15,.02],[side*.48,-.22,.025]],.085,materials.shirtShade,10));
  }else{
    torso.add(makeLoftY(shirtSections,materials.pink,52));
    const blouse=makeLoftY([[-.43,.105,.018,0,.16],[-.25,.115,.02,0,.17],[.02,.12,.02,0,.18],[.30,.135,.02,0,.16]],materials.ivory,32);
    torso.add(blouse);
    for(const side of [-1,1]){
      torso.add(makeSweptTube([[side*.18,.42,.13],[side*.13,.30,.195],[side*.12,.04,.205],[side*.17,-.37,.17]],.055,materials.pinkLight,12));
      torso.add(makeSweptTube([[side*.28,-.35,.04],[side*.30,-.43,.045],[side*.32,-.49,.04]],.075,materials.pinkLight,12));
    }
    for(const y of [-.24,-.05,.14,.32]){
      const button=new THREE.Mesh(new THREE.SphereGeometry(.018,12,8),materials.pearl);
      button.position.set(.19,y,.21);torso.add(button);
    }
    for(let i=0;i<15;i++){
      const angle=Math.PI+i*Math.PI/14;
      const bead=new THREE.Mesh(new THREE.SphereGeometry(.019,12,8),materials.pearl);
      bead.position.set(Math.cos(angle)*.235,.43+Math.sin(angle)*.085,.17);torso.add(bead);
    }
  }
  const neck=new THREE.Mesh(new THREE.CapsuleGeometry(.085,.18,6,14),materials.skin);
  neck.position.set(0,.53,0);torso.add(neck);
  const arms=[];
  for(const side of [-1,1]){
    const label=side<0?'Left':'Right',arm=new THREE.Group();arm.name=label+'ArmPivot';
    arm.position.set(side*.32,.34,0);torso.add(arm);
    arm.add(makeSweptTube([[0,0,0],[side*.025,-.18,.005],[side*.045,-.40,.02],[side*.065,-.58,.025]],.105,girl?materials.pink:materials.shirt,16));
    arm.add(makeSweptTube([[side*.055,-.52,.025],[side*.06,-.61,.03]],.095,girl?materials.pinkLight:materials.shirtShade,12));
    const hand=new THREE.Group();hand.position.set(side*.07,-.64,.04);hand.name=label+'HandPivot';arm.add(hand);
    hand.add(makeLoftY([[-.09,.055,.04],[-.04,.073,.052],[.045,.065,.045]],materials.skin,28));
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.032;
      hand.add(makeSweptTube([[x,-.01,.035],[x+.005,-.065,.044],[x-.003,-.105,.038]],.014,materials.skin,8));
    }
    hand.add(makeSweptTube([[side*.055,.015,.02],[side*.095,-.025,.035],[side*.085,-.075,.04]],.022,materials.skin,9));
    arms.push(arm);
  }
  const head=new THREE.Group();head.name='HeadPivot';head.position.set(0,2.38,0);root.add(head);
  head.add(makeLoftY([[-.45,.115,.13],[-.38,.17,.16],[-.22,.22,.185],[0,.245,.195],[.21,.235,.185],[.37,.19,.15],[.44,.125,.11]],materials.skin,56));
  for(const side of [-1,1]){
    const ear=new THREE.Mesh(new THREE.SphereGeometry(.065,20,14),materials.skin);
    ear.position.set(side*.244,-.04,.005);ear.scale.set(.64,1,.62);head.add(ear);
    const inner=new THREE.Mesh(new THREE.SphereGeometry(.027,16,10),materials.skinShade);
    inner.position.set(side*.26,-.04,.045);inner.scale.set(.65,1,.4);head.add(inner);
  }
  head.add(makeLoftY([[.13,.245,.19],[.23,.27,.205],[.34,.235,.175],[.43,.16,.12],[.50,.075,.05],[.52,.008,.008]],materials.hair,52));
  if(girl){
    head.add(makeSweptTube([[-.21,.31,.06],[-.28,.06,.08],[-.29,-.25,.05],[-.31,-.50,0]],.072,materials.hair,14));
    head.add(makeSweptTube([[.22,.32,.06],[.28,.08,.08],[.30,-.18,.09],[.32,-.39,.06]],.072,materials.hair,14));
    head.add(makeSweptTube([[.22,.28,-.08],[.28,0,-.10],[.32,-.34,-.08],[.37,-.66,-.02],[.32,-.88,-.06]],.095,materials.hair,16));
    head.add(makeSweptTube([[.18,.16,.08],[.32,-.08,.13],[.39,-.32,.15],[.49,-.48,.16],[.46,-.62,.13],[.34,-.68,.10]],.09,materials.hair,16));
    for(let i=0;i<6;i++){
      const x=-.19+i*.075;
      head.add(makeSweptTube([[x,.40,.09],[x+.015,.30,.17],[x+.035,.18,.19]],.027,materials.hair,9));
    }
  }else{
    for(let i=0;i<9;i++){
      const x=-.25+i*.062;
      head.add(makeSweptTube([[x,.40,.075],[x+.008,.32,.17],[x+.018,.22,.19]],.033,materials.hair,10));
    }
    head.add(makeSweptTube([[-.24,.16,.01],[-.25,-.02,.025],[-.23,-.16,.02]],.055,materials.hair,10));
    head.add(makeSweptTube([[.24,.16,.01],[.25,-.02,.025],[.23,-.16,.02]],.055,materials.hair,10));
  }
  const face={eyes:[],brows:[],cheeks:[],mouthLine:null,mouthOpen:null,lowerLip:null};
  for(const x of [-.13,.13]){
    const eye=new THREE.Group();eye.position.set(x,.045,.19);head.add(eye);
    const sclera=new THREE.Mesh(new THREE.SphereGeometry(.058,24,16),materials.eyeWhite);sclera.scale.set(1,.78,.34);eye.add(sclera);
    const iris=new THREE.Mesh(new THREE.SphereGeometry(.025,20,14),materials.iris);iris.position.set(0,-.002,.019);iris.scale.set(1,1,.55);eye.add(iris);
    const pupil=new THREE.Mesh(new THREE.SphereGeometry(.013,16,12),materials.pupil);pupil.position.set(0,-.002,.032);pupil.scale.z=.5;eye.add(pupil);
    const sparkle=new THREE.Mesh(new THREE.SphereGeometry(.007,10,8),materials.white);sparkle.position.set(-.007,.01,.04);eye.add(sparkle);
    face.eyes.push(eye);
    const brow=new THREE.Group();brow.position.set(0,.148,.194);head.add(brow);
    brow.add(makeSweptTube([[-.055,0,0],[0,.014,.008],[.055,0,0]],.013,materials.hair,8));face.brows.push(brow);
    const cheek=new THREE.Mesh(new THREE.SphereGeometry(.055,18,12),materials.blush);
    cheek.position.set(x*1.12,-.14,.183);cheek.scale.set(1.25,.52,.16);cheek.material.transparent=true;cheek.material.opacity=.12;head.add(cheek);face.cheeks.push(cheek);
  }
  head.add(makeSweptTube([[0,.03,.19],[0,-.025,.215],[0,-.075,.22]],.022,materials.skinShade,10));
  const noseTip=new THREE.Mesh(new THREE.SphereGeometry(.032,18,12),materials.skin);noseTip.position.set(0,-.075,.225);noseTip.scale.set(1,.72,.72);head.add(noseTip);
  const mouthLine=new THREE.Group();mouthLine.name='MouthSmile';mouthLine.position.set(0,-.205,.195);
  mouthLine.add(makeSweptTube([[-.065,0,0],[-.032,-.014,.008],[0,-.018,.01],[.032,-.014,.008],[.065,0,0]],.009,materials.lip,8));head.add(mouthLine);face.mouthLine=mouthLine;
  const mouthOpen=new THREE.Mesh(new THREE.SphereGeometry(.042,20,14),materials.mouth);mouthOpen.name='MouthOpen';
  mouthOpen.position.set(0,-.205,.198);mouthOpen.scale.set(.9,1.15,.2);mouthOpen.visible=false;head.add(mouthOpen);face.mouthOpen=mouthOpen;
  const lowerLip=new THREE.Group();lowerLip.name='LowerLip';lowerLip.position.set(0,-.253,.2);
  lowerLip.add(makeSweptTube([[-.04,0,0],[0,-.006,.004],[.04,0,0]],.009,materials.lip,8));lowerLip.visible=false;head.add(lowerLip);face.lowerLip=lowerLip;
  if(girl){
    const frameMat=materials.glasses;
    for(const x of [-.13,.13]){
      const frame=new THREE.Mesh(new THREE.TorusGeometry(.074,.008,8,32),frameMat);frame.position.set(x,.045,.228);head.add(frame);
      head.add(makeSweptTube([[x<0?-.2:.2,.045,.21],[x<0?-.27:.27,.04,.15],[x<0?-.30:.30,.025,.02]],.007,frameMat,8));
    }
    head.add(makeSweptTube([[-.055,.045,.23],[0,.052,.24],[.055,.045,.23]],.007,frameMat,8));
  }
  const legs=[];
  for(const side of [-1,1]){
    const label=side<0?'Left':'Right',leg=new THREE.Group();leg.name=label+'LegPivot';
    leg.position.set(side*.16,.78,0);root.add(leg);
    if(girl){
      leg.add(makeLoftY([[-.68,.07,.07],[-.58,.078,.073],[-.34,.09,.08],[-.12,.105,.09],[.02,.10,.09]],materials.skin,36));
      leg.add(makeShoe(materials.shoe));
      leg.add(makeSweptTube([[-.07,-.69,.2],[0,-.68,.25],[.07,-.69,.2]],.009,materials.shirtShade,8));
    }else{
      leg.add(makeLoftY([[-.74,.095,.105],[-.68,.105,.115],[-.42,.12,.13],[-.18,.14,.14],[.04,.15,.145]],materials.pants,40));
      leg.add(makeSweptTube([[side*.015,-.15,.13],[side*.015,-.38,.125],[side*.01,-.68,.11]],.007,materials.shirtShade,8));
      leg.add(makeShoe(materials.shoe));
    }
    legs.push(leg);
  }
  const skirt=[];
  if(girl){
    const skirtPivot=new THREE.Group();skirtPivot.name='SkirtPivot';skirtPivot.position.set(0,.91,0);root.add(skirtPivot);
    for(let tier=0;tier<3;tier++){
      const upper=.235-tier*.04,lower=.34+tier*.065,y=-tier*.15;
      const layer=makeLoftY([[y,upper,upper*.62],[y-.09,lower*.9,lower*.58],[y-.18,lower,lower*.62]],materials.skirt,56,false);
      layer.name='SkirtLayer'+tier;skirtPivot.add(layer);
      const hem=new THREE.Mesh(new THREE.TorusGeometry(lower,.009,6,42),materials.skirtShade);
      hem.rotation.x=Math.PI/2;hem.position.y=y-.18;skirtPivot.add(hem);
    }
    skirt.push(skirtPivot);
  }
  const tie=girl?null:torso.getObjectByName('BlackTie');
  return {root,torso,head,arms,legs,face,skirt,tie};
}
const characters={nikitka:createCharacter('nikitka'),milanka:createCharacter('milanka')};
characters.milanka.root.visible=false;
let selectedCharacter='nikitka',activeCharacter=characters.nikitka;
let hero=activeCharacter.root,torso=activeCharacter.torso,head=activeCharacter.head;
let arms=activeCharacter.arms,legs=activeCharacter.legs,face=activeCharacter.face,skirt=activeCharacter.skirt,tie=activeCharacter.tie;
function selectCharacter(which){
  if(!characters[which])return;
  characters[selectedCharacter].root.visible=false;
  selectedCharacter=which;activeCharacter=characters[which];
  hero=activeCharacter.root;torso=activeCharacter.torso;head=activeCharacter.head;
  arms=activeCharacter.arms;legs=activeCharacter.legs;face=activeCharacter.face;skirt=activeCharacter.skirt;tie=activeCharacter.tie;
  hero.position.set(0,typeof heroY==='number'?heroY:0,4);
  hero.visible=true;
}
const shadow=new THREE.Mesh(new THREE.CircleGeometry(.72,32),new THREE.MeshBasicMaterial({color:0x23374a,transparent:true,opacity:.2}));
shadow.rotation.x=-Math.PI/2;shadow.position.set(0,.015,4);scene.add(shadow);

const items=[];
const itemMaterials={gift:mat(0xc83e50,.42,.06),mandarin:mat(0xff8a20,.62),icicle:new THREE.MeshPhysicalMaterial({color:0x9fe5f5,roughness:.12,metalness:.08,transparent:true,opacity:.9,transmission:.22,clearcoat:1})};
const activeEffects=[];let reactionTimer=0,reactionKind='';
function makeItem(type,x,y,z){
 const g=new THREE.Group();g.position.set(x,y,z);g.userData={type,phase:Math.random()*6,trailClock:0};
 if(type==='gift'){
  const gold=mat(0xffe2a1,.42,.18);
  const body=new THREE.Mesh(new THREE.BoxGeometry(.68,.62,.6),itemMaterials.gift);body.castShadow=true;body.receiveShadow=true;g.add(body);
  box(.12,.65,.63,gold,0,0,0,g);box(.7,.12,.63,gold,0,.02,0,g);box(.7,.12,.1,gold,0,.02,.31,g);
  box(.76,.13,.68,mat(0xd64b5b,.4,.08),0,.34,0,g);
  for(const side of [-1,1]){const loop=new THREE.Mesh(new THREE.TorusGeometry(.14,.045,8,14,Math.PI*1.65),gold);loop.position.set(side*.11,.48,0);loop.rotation.y=Math.PI/2;g.add(loop);}
  sphere(g,.075,gold,0,.48,0);
 }else if(type==='mandarin'){
  const fruit=new THREE.Mesh(new THREE.SphereGeometry(.37,24,18),itemMaterials.mandarin);fruit.scale.set(1,.9,1);fruit.castShadow=true;g.add(fruit);
  const dimple=new THREE.Mesh(new THREE.CircleGeometry(.075,12),mat(0xd56b1d));dimple.position.set(0,.326,0);g.add(dimple);
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(.025,.035,.09,8),mat(0x5b482b));stem.position.y=.36;g.add(stem);
  const leaf=new THREE.Mesh(new THREE.SphereGeometry(.15,12,8),mat(0x39744c));leaf.position.set(.15,.39,0);leaf.scale.set(1.35,.28,.62);leaf.rotation.z=-.3;g.add(leaf);
  for(let i=0;i<8;i++){const a=i*Math.PI/4;const pore=new THREE.Mesh(new THREE.SphereGeometry(.012,6,5),mat(0xffbd68));pore.position.set(Math.cos(a)*.29,Math.sin(a)*.25,.25);g.add(pore);}
 }else{
  const ice=new THREE.Mesh(new THREE.ConeGeometry(.25,1,9,3),itemMaterials.icicle);ice.rotation.x=Math.PI;ice.position.y=-.08;ice.castShadow=true;g.add(ice);
  const core=new THREE.Mesh(new THREE.ConeGeometry(.075,.78,7),new THREE.MeshBasicMaterial({color:0xe9fbff,transparent:true,opacity:.72}));core.rotation.x=Math.PI;core.position.set(-.075,-.08,.12);g.add(core);
  const cap=new THREE.Mesh(new THREE.SphereGeometry(.16,12,8),itemMaterials.icicle);cap.position.y=.39;cap.scale.set(1,.5,1);g.add(cap);
  for(let i=0;i<3;i++){const shard=new THREE.Mesh(new THREE.ConeGeometry(.055,.34,5),itemMaterials.icicle);shard.rotation.x=Math.PI;shard.position.set((i-1)*.14,.12,.12);g.add(shard);}
 }
 const trailMat=new THREE.MeshBasicMaterial({color:type==='gift'?0xffd98a:type==='mandarin'?0xffb05c:0xbceeff,transparent:true,opacity:.3,depthWrite:false});
 for(let i=0;i<3;i++){const streak=new THREE.Mesh(new THREE.ConeGeometry(.045,.48+i*.13,6),trailMat);streak.position.set((i-1)*.12,.62+i*.12,-.04);streak.rotation.x=Math.PI;g.add(streak);}
 scene.add(g);items.push(g);return g;
}
function burstEffect(type,x,y,z){
 const colors=type==='gift'?[0xffe2a0,0xff6d7d,0xffffff]:type==='mandarin'?[0xffa13d,0xffd16c,0x6da85b]:[0xa9eaff,0xffffff,0x78bddd];
 const group=new THREE.Group();group.position.set(x,y,z);scene.add(group);
 for(let i=0;i<(type==='icicle'?14:18);i++){const p=new THREE.Mesh(new THREE.SphereGeometry(.05,7,6),new THREE.MeshBasicMaterial({color:colors[i%colors.length],transparent:true}));const a=Math.random()*Math.PI*2;p.userData.velocity=new THREE.Vector3(Math.cos(a)*(1+Math.random()),.8+Math.random()*2,Math.sin(a)*(1+Math.random()));group.add(p);}
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.35,.035,7,24),new THREE.MeshBasicMaterial({color:colors[0],transparent:true,opacity:.85}));ring.rotation.x=Math.PI/2;group.add(ring);
 activeEffects.push({group,age:0,duration:.55});
}
function setFaceExpression(kind='neutral'){
  const happy=kind==='happy',surprised=kind==='surprised',pleased=kind==='pleased';
  face.mouthLine.visible=!surprised;face.mouthOpen.visible=surprised;face.lowerLip.visible=surprised;
  face.mouthLine.scale.set(happy?1.38:pleased?1.18:1,happy?1.35:1,1);
  face.mouthOpen.scale.set(surprised?1.0:.82,surprised?1.25:1,.24);
  face.lowerLip.position.y=surprised?-.255:-.235;
  face.brows.forEach((b,i)=>{
    b.position.y=surprised?.19:happy?.17:.15;
    b.rotation.z=(i===0?-1:1)*(surprised?.3:happy?.02:.12);
  });
  face.eyes.forEach(e=>{e.userData.openScale=surprised?1.25:happy?1.08:1;e.scale.y=e.userData.openScale;});
  face.cheeks.forEach(c=>c.material.opacity=happy||pleased?.28:.12);
}
function reactToPickup(type){
  reactionTimer=.88;reactionKind=type;
  if(type==='gift'){setFaceExpression('happy');torso.scale.set(1.08,1.12,1.08);}
  else if(type==='mandarin'){setFaceExpression('pleased');torso.scale.set(1.045,1.06,1.045);}
  else{setFaceExpression('surprised');torso.scale.set(.94,.91,.94);}
}
const snowCount=520, snowPositions=new Float32Array(snowCount*3);
for(let i=0;i<snowCount;i++){snowPositions[i*3]=(Math.random()-.5)*27;snowPositions[i*3+1]=Math.random()*15;snowPositions[i*3+2]=(Math.random()-.5)*25;}
const snowGeo=new THREE.BufferGeometry();snowGeo.setAttribute('position',new THREE.BufferAttribute(snowPositions,3));
const snowPoints=new THREE.Points(snowGeo,new THREE.PointsMaterial({color:0xffffff,size:.075,transparent:true,opacity:.82,depthWrite:false}));scene.add(snowPoints);


// Fine packed-snow tire impressions and boot tracks add scale to the courtyard.
const trackMat=new THREE.MeshBasicMaterial({color:0x9aaeba,transparent:true,opacity:.2,depthWrite:false});
for(let row=0;row<5;row++){
  for(let i=0;i<10;i++){
    const x=-17+i*3.65+(row%2)*.7;
    const z=-10.8-row*.72;
    const mark=new THREE.Mesh(new THREE.CircleGeometry(.075,9),trackMat);
    mark.rotation.x=-Math.PI/2;mark.position.set(x,.004,z);mark.scale.set(.72,1.6,1);scene.add(mark);
  }
}

const hud=document.createElement('div');hud.className='hud';hud.innerHTML='<div class="hud-card"><span class="hud-label">ТВОИ ОЧКИ</span><strong class="hud-value" id="score">0</strong><span class="hud-note">🎁 +15　🍊 +10　🧊 −20</span></div><div class="hud-actions"><div class="hud-help"><b>← →</b> или <b>A / D</b> — ходить<br><b>ПРОБЕЛ</b> или <b>↑</b> — прыгать</div><button class="touch-btn game-pause" id="pause-button">Ⅱ Пауза</button></div>';
host.appendChild(hud);
const overlay=document.createElement('div');overlay.className='game-overlay';overlay.innerHTML='<div class="overlay-panel"><div class="overlay-kicker">ЗИМНИЙ ДВОР</div><h1 id="overlay-title">Новогодняя история</h1><p id="overlay-text">Выбери персонажа и отправляйся собирать подарки!</p><div class="character-picker" id="character-picker" hidden><button class="character-choice selected" data-character="nikitka"><span class="character-preview nikitka-preview">Н</span><strong>Никитка</strong><small>Белая рубашка, галстук и чёрные брюки</small></button><button class="character-choice" data-character="milanka"><span class="character-preview milanka-preview">М</span><strong>Миланка</strong><small>Розовый кардиган, очки и светлая юбка</small></button></div><button class="touch-btn secondary-action" id="choose-character">Выбор персонажа</button><button class="touch-btn primary-action" id="overlay-action">Играть</button></div></div>';
host.appendChild(overlay);
const controls=document.createElement('div');controls.id='controls';controls.innerHTML='<div class="control-side"><button class="touch-btn" data-key="left">←</button><button class="touch-btn" data-key="right">→</button></div><button class="touch-btn" data-key="jump">↑</button>';host.appendChild(controls);
const scoreNode=hud.querySelector('#score');
const pauseButton=hud.querySelector('#pause-button');
const overlayTitle=overlay.querySelector('#overlay-title'),overlayText=overlay.querySelector('#overlay-text'),overlayAction=overlay.querySelector('#overlay-action');
const characterPicker=overlay.querySelector('#character-picker');
const chooseCharacterButton=overlay.querySelector('#choose-character');
chooseCharacterButton.addEventListener('click',()=>{
  characterPicker.hidden=!characterPicker.hidden;
  chooseCharacterButton.textContent=characterPicker.hidden?'Выбор персонажа':'Скрыть выбор';
});
characterPicker.querySelectorAll('[data-character]').forEach(button=>{
  button.addEventListener('click',()=>{
    selectCharacter(button.dataset.character);
    characterPicker.querySelectorAll('[data-character]').forEach(item=>item.classList.toggle('selected',item===button));
    overlayText.textContent=button.dataset.character==='nikitka'?'Выбран Никитка. Готов к зимнему приключению!':'Выбрана Миланка. Готова к зимнему приключению!';
    characterPicker.hidden=true;chooseCharacterButton.textContent='Выбор персонажа';
  });
});
let gameState='ready';
function setGameState(next){gameState=next;overlay.classList.toggle('visible',next!=='running');pauseButton.textContent=next==='paused'?'▶ Продолжить':'Ⅱ Пауза';if(next==='ready'){overlayTitle.textContent='Новогодняя история';overlayText.textContent='Собирай подарки и мандарины, избегай сосулек.';overlayAction.textContent='Играть';}if(next==='paused'){overlayTitle.textContent='Пауза';overlayText.textContent='Игра остановлена. Можно продолжить, когда будешь готов.';overlayAction.textContent='Продолжить';}}
overlayAction.addEventListener('click',()=>{characterPicker.hidden=true;chooseCharacterButton.textContent='Выбор персонажа';setGameState('running');});
pauseButton.addEventListener('click',()=>{if(gameState==='running')setGameState('paused');else if(gameState==='paused')setGameState('running');});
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
  makeItem(type,THREE.MathUtils.randFloat(-8.7,8.7),THREE.MathUtils.randFloat(7.5,8.35),4.0);
}
function resize(){
  const w=host.clientWidth,h=host.clientHeight;
  if(!w||!h)return;
  camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);composer.setSize(w,h);
}
window.addEventListener('resize',resize);new ResizeObserver(resize).observe(host);resize();

const clock=new THREE.Clock();
let landingTimer=0,jumpPoseTimer=0,jumpWasDown=false;
function animate(){
  requestAnimationFrame(animate);
  const rawDt=clock.getDelta();
  if(gameState!=='running'){composer.render();return;}
  const dt=Math.min(rawDt,.04);elapsed+=dt;
  const left=keys.ArrowLeft||keys.KeyA||held.left;
  const right=keys.ArrowRight||keys.KeyD||held.right;
  const jumpDown=keys.Space||keys.ArrowUp||keys.KeyW;
  move=(right?1:0)-(left?1:0);
  hero.position.x=THREE.MathUtils.clamp(hero.position.x+move*5.2*dt,-9.0,9.0);
  if(jumpDown&&!jumpWasDown&&heroY<=.01&&jumpVelocity===0){jumpVelocity=7.4;jumpPoseTimer=.22;}
  jumpWasDown=!!jumpDown;
  const wasAirborne=heroY>.02;
  if(jumpVelocity!==0||heroY>0){
    heroY+=jumpVelocity*dt;jumpVelocity-=19*dt;
    if(heroY<0){heroY=0;jumpVelocity=0;}
  }
  if(wasAirborne&&heroY===0)landingTimer=.24;
  landingTimer=Math.max(0,landingTimer-dt);
  jumpPoseTimer=Math.max(0,jumpPoseTimer-dt);
  hero.position.y=heroY;
  const run=Math.abs(move)>.1&&heroY<.03;
  const gait=run?elapsed*10.2:elapsed*1.65;
  const stride=run?Math.sin(gait):0;
  // A soft bouncy walk cycle with counter-swinging arms and relaxed idle breathing.
  legs[0].rotation.x=THREE.MathUtils.lerp(legs[0].rotation.x,run?stride*.48:0,Math.min(1,dt*11));
  legs[1].rotation.x=THREE.MathUtils.lerp(legs[1].rotation.x,run?-stride*.48:0,Math.min(1,dt*11));
  arms[0].rotation.x=THREE.MathUtils.lerp(arms[0].rotation.x,run?-stride*.26:0,Math.min(1,dt*9));
  arms[1].rotation.x=THREE.MathUtils.lerp(arms[1].rotation.x,run?stride*.26:0,Math.min(1,dt*9));
  torso.position.y=1.12+(run?Math.abs(Math.sin(gait*2))*.045:Math.sin(gait)*.012);
  torso.rotation.x=THREE.MathUtils.lerp(torso.rotation.x,run?-.025:0,Math.min(1,dt*6));
  head.rotation.x=THREE.MathUtils.lerp(head.rotation.x,run?-.025:0,Math.min(1,dt*5));
  head.rotation.y=THREE.MathUtils.lerp(head.rotation.y,move*.035,Math.min(1,dt*5));
  // Jump pose: arms rise, knees tuck; on landing the body briefly compresses and rebounds.
  if(heroY>.02||jumpPoseTimer>0){
    const lift=heroY>.02?1:jumpPoseTimer/.22;
    arms[0].rotation.z=THREE.MathUtils.lerp(arms[0].rotation.z,-.46*lift,Math.min(1,dt*12));
    arms[1].rotation.z=THREE.MathUtils.lerp(arms[1].rotation.z,.46*lift,Math.min(1,dt*12));
    legs[0].rotation.x=THREE.MathUtils.lerp(legs[0].rotation.x,-.42*lift,Math.min(1,dt*10));
    legs[1].rotation.x=THREE.MathUtils.lerp(legs[1].rotation.x,-.42*lift,Math.min(1,dt*10));
    torso.rotation.x=THREE.MathUtils.lerp(torso.rotation.x,.08*lift,Math.min(1,dt*10));
  }else if(landingTimer>0){
    const squash=Math.sin((landingTimer/.24)*Math.PI);
    torso.scale.y=1-.12*squash;torso.scale.x=1+.07*squash;torso.scale.z=1+.07*squash;
  }
  // Type-specific pickup choreography and facial expression hold briefly, then return to idle.
  if(reactionTimer>0){
    reactionTimer=Math.max(0,reactionTimer-dt);
    const pulse=Math.sin(((.88-reactionTimer)/.88)*Math.PI);
    if(reactionKind==='gift'){
      arms[0].rotation.z=THREE.MathUtils.lerp(arms[0].rotation.z,-.78-pulse*.12,Math.min(1,dt*10));
      arms[1].rotation.z=THREE.MathUtils.lerp(arms[1].rotation.z,.78+pulse*.12,Math.min(1,dt*10));
      torso.scale.y=1+.08*pulse;head.rotation.z=Math.sin(elapsed*8)*.04;
    }else if(reactionKind==='mandarin'){
      arms[0].rotation.z=THREE.MathUtils.lerp(arms[0].rotation.z,-.38,Math.min(1,dt*9));
      arms[1].rotation.z=THREE.MathUtils.lerp(arms[1].rotation.z,.2,Math.min(1,dt*9));
      head.rotation.z=THREE.MathUtils.lerp(head.rotation.z,-.12,Math.min(1,dt*7));
      torso.scale.y=1+.035*pulse;
    }else{
      arms[0].rotation.z=THREE.MathUtils.lerp(arms[0].rotation.z,.56,Math.min(1,dt*11));
      arms[1].rotation.z=THREE.MathUtils.lerp(arms[1].rotation.z,-.56,Math.min(1,dt*11));
      head.rotation.z=THREE.MathUtils.lerp(head.rotation.z,.16,Math.min(1,dt*9));
      torso.scale.y=1-.07*pulse;
    }
  }else{
    setFaceExpression('neutral');
    torso.scale.lerp(new THREE.Vector3(1,1,1),Math.min(1,dt*7));
    arms[0].rotation.z=THREE.MathUtils.lerp(arms[0].rotation.z,0,Math.min(1,dt*8));
    arms[1].rotation.z=THREE.MathUtils.lerp(arms[1].rotation.z,0,Math.min(1,dt*8));
    head.rotation.z=THREE.MathUtils.lerp(head.rotation.z,0,Math.min(1,dt*7));
  }
  // Natural blinks at irregular intervals and tiny eye tracking toward movement.
  const blinkCycle=(elapsed+(selectedCharacter==='milanka'?.7:0))%4.2;
  const blink=blinkCycle<.16?Math.sin((blinkCycle/.16)*Math.PI):0;
  face.eyes.forEach((eye,i)=>{
    eye.scale.y=(eye.userData.openScale||1)*(1-.9*blink);
    eye.position.x=(i===0?-.15:.15)+move*.012;
  });
  // Skirt layers sway subtly while Milanka walks, jumps or lands.
  if(skirt.length){
    skirt.forEach((layer,i)=>{
      layer.rotation.z=THREE.MathUtils.lerp(layer.rotation.z,run?stride*.035*(i+1):0,Math.min(1,dt*7));
      layer.rotation.x=THREE.MathUtils.lerp(layer.rotation.x,heroY>.02?-.045:0,Math.min(1,dt*6));
    });
  }
  hero.rotation.z=THREE.MathUtils.lerp(hero.rotation.z,-move*.12,Math.min(1,dt*8));
  if(tie)tie.rotation.z=Math.sin(elapsed*8.5)*.018+(run?stride*.025:0);
  // Alternating soft footprints are left on the snow while walking.
  if(run){stepClock+=dt;if(stepClock>.32){stepClock=0;const side=footprints.length%2===0?-.2:.2;
    const mark=new THREE.Mesh(new THREE.CircleGeometry(.105,12),new THREE.MeshBasicMaterial({color:0x7895a8,transparent:true,opacity:.34,depthWrite:false}));
    mark.rotation.x=-Math.PI/2;mark.rotation.z=(Math.random()-.5)*.25;
    mark.position.set(hero.position.x-move*.34+side,.002,4.0+side*.65);mark.scale.set(.72,1.35,1);scene.add(mark);footprints.push({mesh:mark,age:0});
    if(footprints.length>24){const old=footprints.shift();scene.remove(old.mesh);old.mesh.material.dispose();}
  }}
  for(let i=footprints.length-1;i>=0;i--){
    const fp=footprints[i];fp.age+=dt;fp.mesh.material.opacity=Math.max(0,.34-fp.age*.035);
    if(fp.age>6){scene.remove(fp.mesh);fp.mesh.material.dispose();footprints.splice(i,1);}
  }
  shadow.position.x=hero.position.x;shadow.scale.setScalar(1-heroY*.045);
  shadow.material.opacity=.2/(1+heroY*.18);
  spawnClock+=dt;if(spawnClock>1.45){spawnClock=0;spawn();}
  for(let i=items.length-1;i>=0;i--){
    const item=items[i];item.position.y-=(item.userData.type==='icicle'?2.15:2.45)*dt;
    item.rotation.y+=dt*(item.userData.type==='icicle'?.95:1.35);
    item.rotation.z=Math.sin(elapsed*2+item.userData.phase)*.12;
    const dx=Math.abs(item.position.x-hero.position.x);
    const dy=item.position.y-(heroY+1.45);
    const dz=Math.abs(item.position.z-hero.position.z);
    const itemRadius=item.userData.type==='icicle'?.48:.43;
    if(dx<.9+itemRadius&&dz<.72+itemRadius&&dy>-1.45-itemRadius&&dy<1.95+itemRadius){
      const points=item.userData.type==='gift'?15:item.userData.type==='mandarin'?10:-20;
      score+=points;scoreNode.textContent=String(score);scoreNode.classList.toggle('score-negative',points<0);
      burstEffect(item.userData.type,item.position.x,item.position.y,item.position.z);
      reactToPickup(item.userData.type);scene.remove(item);items.splice(i,1);continue;
    }
    if(item.position.y<-.3){scene.remove(item);items.splice(i,1);}
  }
  for(let i=activeEffects.length-1;i>=0;i--){
    const fx=activeEffects[i];fx.age+=dt;const t=fx.age/fx.duration;
    if(fx.simple){fx.group.material.opacity=Math.max(0,.55*(1-t));fx.group.scale.setScalar(1+t*.8);}
    else{fx.group.children.forEach(p=>{
      if(p.userData.velocity){p.position.addScaledVector(p.userData.velocity,dt);p.userData.velocity.y-=3.4*dt;p.material.opacity=Math.max(0,1-t);}
      else{p.scale.setScalar(1+t*1.7);p.material.opacity=Math.max(0,.85*(1-t));}
    });}
    if(fx.age>=fx.duration){
      scene.remove(fx.group);
      if(fx.simple)fx.group.material.dispose();
      else fx.group.traverse(o=>{if(o.material)o.material.dispose();if(o.geometry)o.geometry.dispose();});
      activeEffects.splice(i,1);
    }
  }
  const pos=snowGeo.attributes.position;
  for(let i=0;i<snowCount;i++){
    let y=pos.array[i*3+1]-dt*(1.4+(i%5)*.16);if(y<0)y=14;
    pos.array[i*3+1]=y;pos.array[i*3]+=Math.sin(elapsed+i)*dt*.12;
  }
  pos.needsUpdate=true;
  composer.render();
}
setGameState('ready');
spawn();spawn();animate();

console.info('Winter 3D prototype ready: Three.js scene, player controls, falling collectibles and score.');
