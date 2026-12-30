import * as THREE from 'three';
import './style.css';

const host = document.querySelector('#game');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x829fb9);
scene.fog = new THREE.Fog(0x829fb9, 25, 82);

const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 100);
camera.position.set(0, 7.6, 19.5);
camera.lookAt(0, 3.4, 0);

const renderer = new THREE.WebGLRenderer({ antialias:true, powerPreference:'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
host.appendChild(renderer.domElement);

const hemi = new THREE.HemisphereLight(0xd7e9ff, 0x46566a, 2.0);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffdfb8, 2.8);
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
const woodMat = mat(0x8a5a3b);
const benchGreenMat = mat(0x39734b);
const wallMat = mat(0x34475c);
const windowMat = new THREE.MeshStandardMaterial({color:0xffd18a,emissive:0xffa53d,emissiveIntensity:1.2});
// Continuous lower snow floor: the playable courtyard and all space beyond its former edges.
const ground = new THREE.Mesh(new THREE.PlaneGeometry(240,160),snowMat);
ground.rotation.x=-Math.PI/2; ground.position.set(0,-.12,-24); ground.receiveShadow=true; scene.add(ground);
// Open snowy courtyard: a broad horizontal road is the playable ground, without fences.
box(34,.12,3.1,mat(0xc5d5df),0,-.04,-1.55);
box(34,.22,.22,mat(0x9eb4c3),0,.02,.15);
const road=box(34,.12,5.3,mat(0x536273),0,-.055,3.0);
box(34,.22,.22,mat(0x9eb4c3),0,.02,5.7);
for(let x=-16;x<17;x+=4) box(2.1,.018,.12,mat(0xe8e5d7),x,-.0,3.0);
// Removed the artificial row of chunky snow mounds across the courtyard.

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
// One dominant five-storey apartment block and its entrance courtyard.
const apartment=new THREE.Group(); apartment.position.set(0,0,-9.2); scene.add(apartment);
box(26.9,9.5,1.25,mat(0x687b8c),3.05,4.75,0,apartment);
box(27.25,.35,1.5,mat(0xcbd8df),3.05,9.62,0,apartment);
box(27.0,.28,1.34,mat(0x3e5368),3.05,.18,.04,apartment);
for(let floor=0;floor<5;floor++){const y=1.15+floor*1.72;for(let col=0;col<13;col++){const x=-9.15+col*2.03; // Keep only the ground-floor window bays beside all three entrances clear.
if(floor<2&&[1,4,5,8].includes(col))continue;box(.92,1.12,.075,windowMat,x,y,.67,apartment);box(1.04,.09,.11,mat(0x344a60),x,y-.62,.7,apartment);box(.07,1.17,.09,mat(0x435b70),x,y,.72,apartment);}}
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
  box(width, height, 1.55, mat(wallColor), 0, height / 2, 0, g);
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(width * .78, 1.35, 4),
    mat(roofColor)
  );
  roof.rotation.y = Math.PI / 4;
  roof.scale.z = .72;
  roof.position.set(0, height + .55, 0);
  roof.castShadow = true;
  g.add(roof);
  for (const wx of [-width * .25, width * .25]) {
    box(.42, .55, .06, windowMat, wx, height * .55, .81, g);
  }
  box(.55, 1.05, .07, mat(0x59483f), 0, .52, .83, g);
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
const pathMat=mat(0x8c969b);
// Keep only the short entrance connections; the long central path from WB to the road is removed.
for(const x of [-12.64,-5.29,2.06])box(2.0,.045,4.9,pathMat,x,.012,-8.45);
box(16.0,.045,1.8,pathMat,0,.012,-8.65);
// A separate branch runs from the foot of the right staircase all the way to the road.
box(1.9,.05,7.9,pathMat,10.05,.012,-3.6);
// Cars are parked on the snowy strip to the left of the central path, clear of road and walkway.
function parkedCar(x,z,color){
  const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);
  box(2.65,.62,1.25,mat(color,.55),0,.62,0,g);
  box(1.45,.62,1.08,mat(0x34495d,.45),-.08,1.18,-.02,g);
  box(1.25,.42,.035,mat(0x9fc8dc,.25),-.08,1.2,.54,g);
  box(.13,.22,.08,mat(0xffd58b),1.28,.68,.55,g);
  box(.13,.22,.08,mat(0xfff0d0),-1.28,.68,.55,g);
  for(const wx of [-.88,.9]){
    const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.18,12),mat(0x202a34));
    wheel.rotation.z=Math.PI/2;wheel.position.set(wx,.3,.53);wheel.castShadow=true;g.add(wheel);
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.19,10),mat(0x9aaab5,.35,.55));
    hub.rotation.z=Math.PI/2;hub.position.copy(wheel.position);g.add(hub);
  }
}
parkedCar(-14.2,1.35,0x456b82);
parkedCar(-7.4,-2.15,0x8c514e);
// The generic right-side car is replaced by the silver Chevrolet reference model.
// Slightly staggered parking positions and angles keep the cars close but not in a straight row.
scene.children[scene.children.length-3].rotation.y=-0.10;
scene.children[scene.children.length-2].rotation.y=0.13;
scene.children[scene.children.length-1].rotation.y=-0.08;
// Bench is placed beyond the right-hand path, facing across it toward the parked cars.
const bench=new THREE.Group();bench.position.set(12.25,0,-4.7);bench.rotation.y=-1.43;scene.add(bench);
for(let i=0;i<4;i++)box(1.9,.12,.16,benchGreenMat,0,.55,-.03+i*.14,bench);
for(const x of [-.72,.72]){
  box(.12,.52,.12,mat(0x35495b),x,.28,.05,bench);
  box(.12,.12,.72,mat(0x35495b),x,.08,.05,bench);
}
for(let i=0;i<3;i++)box(1.9,.13,.13,benchGreenMat,0,.82+i*.17,-.48,bench);
// Classic first-generation Daewoo Nexia / Chevrolet-badged Nexia: compact, squared three-box sedan.
function chevroletNexia(x,z){
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=.12;scene.add(g);
  const silver=new THREE.MeshStandardMaterial({color:0x9ca7ad,metalness:.72,roughness:.27});
  const highlight=new THREE.MeshStandardMaterial({color:0xc2c9cd,metalness:.68,roughness:.25});
  const dark=mat(0x171e24,.62,.18), glass=new THREE.MeshStandardMaterial({color:0x1b303a,metalness:.28,roughness:.18});
  const chrome=new THREE.MeshStandardMaterial({color:0xe0e5e7,metalness:.92,roughness:.16});
  const tire=mat(0x11161b,.94), alloy=new THREE.MeshStandardMaterial({color:0xbfc6ca,metalness:.84,roughness:.22});
  const lamp=new THREE.MeshStandardMaterial({color:0xf5edda,emissive:0x4b4432,roughness:.22});
  const red=new THREE.MeshStandardMaterial({color:0xb51e2b,emissive:0x250306,roughness:.3});
  // Front is local -X. Low, straight bonnet and short, squared rear deck.
  const bodyShape=new THREE.Shape();
  bodyShape.moveTo(-2.16,.43);bodyShape.lineTo(-2.16,.79);bodyShape.lineTo(-1.83,.96);
  bodyShape.lineTo(-1.20,1.02);bodyShape.lineTo(.95,1.02);bodyShape.lineTo(1.48,.98);
  bodyShape.lineTo(1.94,.83);bodyShape.lineTo(2.02,.52);bodyShape.lineTo(1.88,.42);bodyShape.lineTo(-1.98,.42);bodyShape.closePath();
  const body=new THREE.Mesh(new THREE.ExtrudeGeometry(bodyShape,{depth:1.72,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.045,bevelThickness:.035}),silver);
  body.position.z=-.86;body.castShadow=true;body.receiveShadow=true;g.add(body);
  // Separate bonnet and compact boot lid, with crisp panel shut lines.
  box(1.08,.055,1.62,highlight,-1.58,.99,0,g);
  box(.74,.055,1.62,highlight,1.62,.94,0,g);
  box(.035,.025,1.55,dark,-1.03,1.035,0,g);
  box(.035,.025,1.5,dark,1.22,1.005,0,g);
  // Upright cabin and clearly defined windshield / rear glass.
  const cabinShape=new THREE.Shape();
  cabinShape.moveTo(-1.18,1.00);cabinShape.lineTo(-.78,1.62);cabinShape.lineTo(-.52,1.72);
  cabinShape.lineTo(.72,1.72);cabinShape.lineTo(1.22,1.38);cabinShape.lineTo(1.34,1.00);cabinShape.closePath();
  const cabin=new THREE.Mesh(new THREE.ExtrudeGeometry(cabinShape,{depth:1.43,bevelEnabled:true,bevelSegments:2,bevelSize:.025,bevelThickness:.025}),silver);
  cabin.position.z=-.715;cabin.castShadow=true;g.add(cabin);
  // Front and rear windscreens are inset dark planes.
  function glassPanel(points,z){const s=new THREE.Shape();s.moveTo(...points[0]);for(let i=1;i<points.length;i++)s.lineTo(...points[i]);s.closePath();const m=new THREE.Mesh(new THREE.ShapeGeometry(s),glass);m.position.z=z;g.add(m);}
  glassPanel([[-1.10,1.08],[-.76,1.56],[-.54,1.63],[-.47,1.08]],-.738);
  glassPanel([[-1.10,1.08],[-.76,1.56],[-.54,1.63],[-.47,1.08]],.738);
  glassPanel([[.76,1.62],[1.16,1.34],[1.23,1.08],[.76,1.08]],-.738);
  glassPanel([[.76,1.62],[1.16,1.34],[1.23,1.08],[.76,1.08]],.738);
  for(const side of [-1,1]){
    const zz=side*.728;
    // Two broad side windows, narrow B-pillar and old-school straight window frames.
    const sideWindow=(p)=>{const s=new THREE.Shape();s.moveTo(...p[0]);for(let i=1;i<p.length;i++)s.lineTo(...p[i]);s.closePath();const m=new THREE.Mesh(new THREE.ShapeGeometry(s),glass);m.position.z=zz+side*.012;g.add(m);};
    sideWindow([[-.69,1.12],[-.39,1.59],[-.18,1.62],[-.12,1.12]]);
    sideWindow([[-.02,1.12],[-.02,1.62],[.68,1.61],[1.12,1.32],[1.17,1.12]]);
    box(.055,.54,.035,chrome,-.08,1.36,side*.746,g);
    box(.055,.58,.035,silver,-.76,1.36,side*.746,g);
    box(.06,.5,.035,silver,1.18,1.32,side*.746,g);
    // Door seams, handles, side protection strip and rectangular mirrors.
    for(const xx of [-.9,.45])box(.018,.58,.02,dark,xx,.78,side*.87,g);
    for(const xx of [-.58,.65])box(.19,.045,.035,chrome,xx,1.02,side*.875,g);
    box(.25,.13,.2,silver,-1.0,1.48,side*.82,g);
    box(.12,.07,.07,mat(0xe4c58a),-1.02,1.48,side*.93,g);
    box(3.35,.055,.045,mat(0x59636a),0,.68,side*.87,g);
    // Four wheels with classic multi-spoke alloy rims.
    for(const xx of [-1.32,1.28]){
      const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.39,.39,.2,32),tire);
      wheel.rotation.x=Math.PI/2;wheel.position.set(xx,.43,side*.82);wheel.castShadow=true;g.add(wheel);
      const rim=new THREE.Mesh(new THREE.CylinderGeometry(.285,.285,.215,24),alloy);
      rim.rotation.x=Math.PI/2;rim.position.copy(wheel.position);g.add(rim);
      const hub=new THREE.Mesh(new THREE.CylinderGeometry(.085,.085,.23,16),chrome);
      hub.rotation.x=Math.PI/2;hub.position.copy(wheel.position);g.add(hub);
      for(let k=0;k<8;k++){const a=k*Math.PI/4;const spoke=new THREE.Mesh(new THREE.BoxGeometry(.055,.25,.025),highlight);spoke.position.set(xx+Math.sin(a)*.13,.43+Math.cos(a)*.13,side*.94);spoke.rotation.z=-a;g.add(spoke);}
      const arch=new THREE.Mesh(new THREE.TorusGeometry(.43,.055,8,24,Math.PI),highlight);arch.rotation.z=Math.PI;arch.position.set(xx,.44,side*.0);arch.scale.z=1.95;g.add(arch);
    }
  }
  // Characteristic rectangular 1990s front: twin lamps, slim chrome grille and bow-tie.
  box(.98,.27,.055,dark,-2.17,.77,0,g);
  box(1.06,.045,.08,chrome,-2.19,.93,0,g);
  box(1.06,.045,.08,chrome,-2.19,.60,0,g);
  for(let k=0;k<6;k++)box(.025,.20,.035,mat(0x647078,.5,.45),-2.205,.765,-.38+k*.152,g);
  // Gold Chevrolet bow-tie badge mounted clearly in the middle of the grille.
  const bow=new THREE.Mesh(new THREE.BoxGeometry(.34,.105,.055),new THREE.MeshStandardMaterial({color:0xd9ad45,metalness:.8,roughness:.2}));
  bow.position.set(-2.235,.765,0);g.add(bow);
  box(.42,.055,.065,chrome,-2.25,.765,0,g);
  for(const side of [-1,1]){
    const h=new THREE.Mesh(new THREE.BoxGeometry(.34,.25,.07),lamp);h.position.set(-2.13,.91,side*.61);g.add(h);
    box(.24,.11,.08,mat(0xe2a14e),-2.16,.65,side*.69,g);
    box(.26,.23,.065,red,1.98,.82,side*.62,g);
    box(.12,.18,.07,mat(0xe5a34d),2.0,.76,side*.77,g);
    box(.36,.055,.08,chrome,2.045,.54,side*.52,g);
  }
  box(1.05,.14,.08,dark,-2.20,.48,0,g);
  box(.52,.12,.045,mat(0xe8ecee),-2.25,.75,0,g);
  box(.52,.12,.045,mat(0xe8ecee),2.08,.70,0,g);
  // Rear bumper and modest squared trunk edge, not a modern rounded hatch.
  box(1.0,.16,.09,mat(0x777f84,.5,.55),2.03,.48,0,g);
  box(.48,.04,.04,dark,-.72,1.73,0,g); // wiper line
  return g;
}
const nexia=chevroletNexia(8.15,-3.85);
// Bin stands beside the bench, farther along toward the road.
const bin=new THREE.Mesh(new THREE.CylinderGeometry(.3,.34,.82,10),benchGreenMat);bin.position.set(12.35,.4,-2.0);scene.add(bin);
const binLid=box(.68,.1,.68,mat(0x285238),12.35,.84,-2.0);
// Matching green bench, bin and compacted path opposite the left entrance.
const leftPathX=-12.64;
box(1.9,.05,7.9,pathMat,leftPathX,.012,-3.6);
const leftBench=new THREE.Group();leftBench.position.set(-15.0,0,-4.2);leftBench.rotation.y=1.43;scene.add(leftBench);
for(let i=0;i<4;i++)box(1.9,.12,.16,benchGreenMat,0,.55,-.03+i*.14,leftBench);
for(const x of [-.72,.72]){box(.12,.52,.12,mat(0x35495b),x,.28,.05,leftBench);box(.12,.12,.72,mat(0x35495b),x,.08,.05,leftBench);}
for(let i=0;i<3;i++)box(1.9,.13,.13,benchGreenMat,0,.82+i*.17,-.48,leftBench);
const leftBin=new THREE.Mesh(new THREE.CylinderGeometry(.3,.34,.82,10),benchGreenMat);leftBin.position.set(-14.0,.4,-2.65);scene.add(leftBin);
const leftBinLid=box(.68,.1,.68,mat(0x285238),-14.0,.84,-2.65);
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
// stairFoundation was already shifted with the staircase in the alignment loop above.
// The right staircase approach follows the shifted stair foot instead of remaining by the old position.
scene.children.find(o=>o.isMesh && Math.abs(o.position.x-9.25)<.02 && Math.abs(o.position.z+3.6)<.02)?.position && (scene.children.find(o=>o.isMesh && Math.abs(o.position.x-9.25)<.02 && Math.abs(o.position.z+3.6)<.02).position.x-=5.29);
 // Removed the stray rectangular block in front of the staircase and the second row of chunky snow mounds.

const lampGroup=new THREE.Group(); lampGroup.position.set(-5.4,0,6.15); scene.add(lampGroup);
const pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.1,4.1,8),mat(0x26394b));pole.position.y=2.05;pole.castShadow=true;lampGroup.add(pole);
const lampHead=new THREE.Mesh(new THREE.BoxGeometry(.8,.48,.65),mat(0x293d50));lampHead.position.y=4.1;lampGroup.add(lampHead);
const lampGlass=new THREE.Mesh(new THREE.BoxGeometry(.54,.28,.42),new THREE.MeshStandardMaterial({color:0xffd98e,emissive:0xffb94d,emissiveIntensity:2}));lampGlass.position.y=4.05;lampGroup.add(lampGlass);
const lampLight=new THREE.PointLight(0xffc979,16,8,2);lampLight.position.set(0,3.8,0);lampGroup.add(lampLight);

// Character: deliberately simple low-poly 3D winter adventurer, not a flat sprite.
const hero=new THREE.Group(); hero.position.set(0,0,4.0); scene.add(hero);
const coat=mat(0x315f89), coatLight=mat(0x477da8), skin=mat(0xc88f70), hair=mat(0x302a2b), scarf=mat(0xb84250), boots=mat(0x202a38), mitten=mat(0x743c45);
function sphere(parent,r,material,x,y,z,sx=1,sy=1,sz=1){const m=new THREE.Mesh(new THREE.SphereGeometry(r,14,10),material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;parent.add(m);return m;}
function limb(parent,a,b,r,material){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),dir=new THREE.Vector3().subVectors(B,A);const m=new THREE.Mesh(new THREE.CylinderGeometry(r*.78,r,dir.length(),9),material);m.position.copy(A).add(B).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());m.castShadow=true;parent.add(m);return m;}
const torso=new THREE.Group();torso.position.y=1.12;hero.add(torso);
sphere(torso,.58,coat,0,0,0,.82,1.15,.62);
sphere(torso,.46,coatLight,0,.08,.17,.82,1.05,.48);
box(.17,.8,.08,scarf,-.1,.05,.57,torso);
sphere(torso,.13,scarf,.1,.48,.53,1.6,.65,.55);
const head=new THREE.Group();head.position.set(0,2.18,0);hero.add(head);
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
const shadow=new THREE.Mesh(new THREE.CircleGeometry(.72,24),new THREE.MeshBasicMaterial({color:0x23374a,transparent:true,opacity:.22}));shadow.rotation.x=-Math.PI/2;shadow.position.set(0,.015,4.0);scene.add(shadow);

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

const hud=document.createElement('div');hud.className='hud';hud.innerHTML='<div class="hud-card"><span class="hud-label">ТВОИ ОЧКИ</span><strong class="hud-value" id="score">0</strong><span class="hud-note">🎁 +15　🍊 +10　🧊 −20</span></div><div class="hud-actions"><div class="hud-help"><b>← →</b> или <b>A / D</b> — ходить<br><b>ПРОБЕЛ</b> или <b>↑</b> — прыгать</div><button class="touch-btn game-pause" id="pause-button">Ⅱ Пауза</button></div>';
host.appendChild(hud);
const overlay=document.createElement('div');overlay.className='game-overlay';overlay.innerHTML='<div class="overlay-panel"><div class="overlay-kicker">ЗИМНИЙ ДВОР</div><h1 id="overlay-title">Новогодняя история</h1><p id="overlay-text">Собирай подарки и мандарины, избегай сосулек.</p><button class="touch-btn primary-action" id="overlay-action">Играть</button></div></div>';
host.appendChild(overlay);
const controls=document.createElement('div');controls.id='controls';controls.innerHTML='<div class="control-side"><button class="touch-btn" data-key="left">←</button><button class="touch-btn" data-key="right">→</button></div><button class="touch-btn" data-key="jump">↑</button>';host.appendChild(controls);
const scoreNode=hud.querySelector('#score');
const pauseButton=hud.querySelector('#pause-button');
const overlayTitle=overlay.querySelector('#overlay-title'),overlayText=overlay.querySelector('#overlay-text'),overlayAction=overlay.querySelector('#overlay-action');
let gameState='ready';
function setGameState(next){gameState=next;overlay.classList.toggle('visible',next!=='running');pauseButton.textContent=next==='paused'?'▶ Продолжить':'Ⅱ Пауза';if(next==='ready'){overlayTitle.textContent='Новогодняя история';overlayText.textContent='Собирай подарки и мандарины, избегай сосулек.';overlayAction.textContent='Играть';}if(next==='paused'){overlayTitle.textContent='Пауза';overlayText.textContent='Игра остановлена. Можно продолжить, когда будешь готов.';overlayAction.textContent='Продолжить';}}
overlayAction.addEventListener('click',()=>setGameState('running'));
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
  camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
}
window.addEventListener('resize',resize);new ResizeObserver(resize).observe(host);resize();

const clock=new THREE.Clock();
function animate(){
  requestAnimationFrame(animate);
  const rawDt=clock.getDelta();
  if(gameState!=='running'){renderer.render(scene,camera);return;}
  const dt=Math.min(rawDt,.04);elapsed+=dt;
  const left=keys.ArrowLeft||keys.KeyA||held.left,right=keys.ArrowRight||keys.KeyD||held.right;
  move=(right?1:0)-(left?1:0);
  hero.position.x=THREE.MathUtils.clamp(hero.position.x+move*5.2*dt,-9.0,9.0);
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
    mark.position.set(hero.position.x-move*.34+side,.002,4.0+side*.65);mark.scale.set(.72,1.35,1);scene.add(mark);footprints.push({mesh:mark,age:0});
    if(footprints.length>42){const old=footprints.shift();scene.remove(old.mesh);old.mesh.material.dispose();}
  }}
  for(let i=footprints.length-1;i>=0;i--){const fp=footprints[i];fp.age+=dt;fp.mesh.material.opacity=Math.max(0,.34-fp.age*.035);if(fp.age>8){scene.remove(fp.mesh);fp.mesh.material.dispose();footprints.splice(i,1);}}
  hero.rotation.z=THREE.MathUtils.lerp(hero.rotation.z,-move*.12,.12);
  shadow.position.x=hero.position.x;shadow.scale.setScalar(1-heroY*.045);
  spawnClock+=dt;if(spawnClock>1.45){spawnClock=0;spawn();}
  for(let i=items.length-1;i>=0;i--){
    const item=items[i];item.position.y-=(item.userData.type==='icicle'?2.15:2.45)*dt;item.rotation.y+=dt*.72;item.rotation.z=Math.sin(elapsed*2+item.userData.phase)*.12;
    // Whole-character pickup volume: includes boots, coat, arms and hat, not just the torso centre.
    const dx=Math.abs(item.position.x-hero.position.x);
    const dy=item.position.y-(heroY+1.45);
    const dz=Math.abs(item.position.z-hero.position.z);
    const itemRadius=item.userData.type==='icicle'?.48:.43;
    if(dx<.9+itemRadius && dz<.72+itemRadius && dy>-1.45-itemRadius && dy<1.95+itemRadius){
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
setGameState('ready');
spawn();spawn();animate();

console.info('Winter 3D prototype ready: Three.js scene, player controls, falling collectibles and score.');
