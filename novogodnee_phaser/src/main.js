import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import './style.css';

const host = document.querySelector('#game');
if (!host) throw new Error('В index.html не найден контейнер #game.');
host.dataset.bootState = 'module-loaded';
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8299ae);
scene.fog = new THREE.Fog(0x91abc4, 52, 205);

const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 240);
const heroViewPositionScratch = new THREE.Vector3();
const poleWarningAnchorViewScratch = new THREE.Vector3();
const neutralTorsoScale = new THREE.Vector3(1,1,1);
camera.position.set(0, 7.6, 19.5);
camera.lookAt(0, 3.4, 0);

// A soft hand-painted gradient sky replaces the flat blue background with a
// clean horizon haze while keeping the courtyard geometry untouched.
const skyGeometry=new THREE.SphereGeometry(180,40,24);
const skyMaterial=new THREE.ShaderMaterial({
  uniforms:{
    horizonColor:{value:new THREE.Color(0xb9dcf1)}, 
    midColor:{value:new THREE.Color(0x82bce3)}, 
    topColor:{value:new THREE.Color(0x397db9)}, 
    warmHaze:{value:new THREE.Color(0xc9e1f1)}
  },
  vertexShader:`
    varying float vHeight;
    void main(){
      vHeight=normalize(position).y;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }
  `,
  fragmentShader:`
    varying float vHeight;
    uniform vec3 horizonColor;
    uniform vec3 midColor;
    uniform vec3 topColor;
    uniform vec3 warmHaze;
    void main(){
      float h=clamp(vHeight*.5+.5,0.0,1.0);
      vec3 color=mix(horizonColor,midColor,smoothstep(.04,.52,h));
      color=mix(color,topColor,smoothstep(.48,1.0,h));
      float glow=exp(-pow((h-.42)*12.0,2.0));
      color=mix(color,warmHaze,glow*.035);
      gl_FragColor=vec4(color,1.0);
    }
  `,
  side:THREE.BackSide,
  depthWrite:false,
  depthTest:true,
  fog:false
});
const skyDome=new THREE.Mesh(skyGeometry,skyMaterial);
skyDome.name='WinterGradientSky';
skyDome.frustumCulled=false;
skyDome.renderOrder=-1000;
scene.add(skyDome);

// Puffy low-poly clouds are instanced into two layers, so the sky gains depth
// without adding a separate draw call for every cloud lobe.
// Far-away cloud lobes keep the same silhouette and shading with fewer hidden triangles.
const cloudGeometry=new THREE.SphereGeometry(1,22,15);
const cloudWhite=new THREE.MeshStandardMaterial({color:0xd9e4ed,roughness:.98});
const cloudShade=new THREE.MeshStandardMaterial({color:0xaebfce,roughness:.98});
const cloudMainInstances=[],cloudShadeInstances=[];
const cloudLayerMeshes=[];
function addSoftCloud(cx,cy,cz,scale){
  const main=[
    [-1.00,-.05,0,.58],[-.53,.16,0,.78],[-.05,.26,.02,.94],
    [.48,.17,0,.78],[.95,-.035,-.01,.57],[.12,-.10,.22,.68]
  ];
  const shade=[
    [-.56,-.22,.04,.57],[.08,-.24,.13,.68],[.62,-.20,.04,.54]
  ];
  for(const [x,y,z,r] of main)cloudMainInstances.push({
    position:[cx+x*scale,cy+y*scale,cz+z*scale],
    scale:[r*scale,r*.72*scale,r*.52*scale]
  });
  for(const [x,y,z,r] of shade)cloudShadeInstances.push({
    position:[cx+x*scale,cy+y*scale,cz+z*scale],
    scale:[r*scale,r*.38*scale,r*.43*scale]
  });
}
const cloudPresets=[
  [-25,15.2,-37,2.3],[-5,17.1,-43,1.75],
  [17,15.6,-40,2.1],[36,17.0,-34,1.55]
];
// Repeated cloud groups keep the horizon populated through the whole animation loop.
for(const offset of [-130,-65,0,65,130]){
  for(const [x,y,z,scale] of cloudPresets)addSoftCloud(x+offset,y,z,scale);
}
function makeCloudInstances(instances,material,name){
  const mesh=new THREE.InstancedMesh(cloudGeometry,material,instances.length);
  const helper=new THREE.Object3D();
  mesh.name=name;mesh.castShadow=false;mesh.receiveShadow=false;
  instances.forEach((item,index)=>{
    helper.position.set(...item.position);
    helper.rotation.set(0,0,0);
    helper.scale.set(...item.scale);
    helper.updateMatrix();mesh.setMatrixAt(index,helper.matrix);
  });
  mesh.instanceMatrix.needsUpdate=true;
  mesh.frustumCulled=false;
  scene.add(mesh);
  cloudLayerMeshes.push(mesh);
}
makeCloudInstances(cloudMainInstances,cloudWhite,'SoftCartoonClouds');
makeCloudInstances(cloudShadeInstances,cloudShade,'SoftCartoonCloudShadows');
function updateCloudMotion(dt){
  if(isMobileDevice)return;
  for(const layer of cloudLayerMeshes){
    layer.position.x+=dt*.58;
    if(layer.position.x>=65)layer.position.x-=65;
  }
}

// Electron must always use the desktop profile, including touchscreen laptops.
const isElectronDesktop = /Electron\//i.test(navigator.userAgent);
const isMobileDevice = !isElectronDesktop && (
  /Android|iPhone|iPod/i.test(navigator.userAgent) ||
  (/iPad|Macintosh/i.test(navigator.userAgent) && (navigator.maxTouchPoints || 0) > 1)
);
const isBrowserDesktop = !isMobileDevice && !isElectronDesktop;
const deviceCores = navigator.hardwareConcurrency || 4;
const deviceMemory = navigator.deviceMemory || 4;
// The browser build uses a dedicated laptop-friendly profile: avoid expensive
// full-screen post-processing and shadow maps while keeping the scene itself.
const lowPowerDevice = isMobileDevice || isBrowserDesktop || deviceCores <= 4 || deviceMemory <= 4;
const proceduralTextureSize = 512;
const proceduralTextureScale = proceduralTextureSize / 512;
let lastMobileFrameTime = 0;
let lastIdleRenderTime = 0;
let mobilePixelRatio = isMobileDevice ? 1.15 : lowPowerDevice ? 1.0 : 1.5;
const mobilePixelRatioMax = isMobileDevice ? 1.15 : lowPowerDevice ? 1.0 : 1.5;
const mobilePixelRatioMin = isMobileDevice ? 0.8 : lowPowerDevice ? 0.65 : 0.8;
let mobileFrameIntervalAverage = 16.7;
let mobileSlowFrameStreak = 0;
let mobileFastFrameStreak = 0;
let mobilePerfWindowStart = performance.now();
let mobilePerfFrameCount = 0;
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias:!lowPowerDevice, powerPreference:'high-performance', failIfMajorPerformanceCaveat:false });
} catch (primaryError) {
  console.warn('Не удалось создать WebGL-контекст с высокопроизводительными настройками; пробую безопасный режим.', primaryError);
  renderer = new THREE.WebGLRenderer({ antialias:false, powerPreference:'default', failIfMajorPerformanceCaveat:false });
}
// Cap render resolution before it creates unnecessarily large GPU framebuffers.
const renderPixelRatioCap = mobilePixelRatioMax;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, renderPixelRatioCap));
renderer.shadowMap.enabled = !isMobileDevice && !lowPowerDevice;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = .94;
host.appendChild(renderer.domElement);
host.dataset.bootState = 'renderer-created';
// Restrained cinematic finish: a small bloom halo around actual light sources, without a screen vignette.
const composer = lowPowerDevice ? null : new EffectComposer(renderer);
if (composer) composer.addPass(new RenderPass(scene, camera));
const bloomPass = composer ? new UnrealBloomPass(new THREE.Vector2(1, 1), .006, .10, 1.22) : null;
if (composer) composer.addPass(bloomPass);
// Gentle winter grade: muted saturation, controlled midtone contrast and cool shadows.
// Kept before OutputPass so the final ACES/sRGB conversion remains physically consistent.
const winterGradePass=composer ? new ShaderPass({
  uniforms:{
    tDiffuse:{value:null},
    saturation:{value:.88},
    contrast:{value:1.045},
    exposure:{value:.985},
    coolShadows:{value:.16}
  },
  vertexShader:`
    varying vec2 vUv;
    void main(){
      vUv=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }
  `,
  fragmentShader:`
    uniform sampler2D tDiffuse;
    uniform float saturation;
    uniform float contrast;
    uniform float exposure;
    uniform float coolShadows;
    varying vec2 vUv;
    void main(){
      vec3 color=texture2D(tDiffuse,vUv).rgb;
      float luminance=dot(color,vec3(.2126,.7152,.0722));
      color=mix(vec3(luminance),color,saturation);
      color=(color-vec3(.18))*contrast+vec3(.18);
      float shadows=1.0-smoothstep(.035,.46,luminance);
      color*=mix(vec3(1.0),vec3(.94,.985,1.075),shadows*coolShadows);
      float highlights=smoothstep(.58,1.18,luminance);
      color*=mix(vec3(1.0),vec3(1.012,1.006,.99),highlights*.05);
      color=max(color*exposure,vec3(0.0));
      gl_FragColor=vec4(color,1.0);
    }
  `
}) : null;
if (composer) composer.addPass(winterGradePass);
// Final output stage applies the renderer's ACES tone mapping and sRGB conversion.
if (composer) composer.addPass(new OutputPass());
// Two-sample MSAA gives clean edges while keeping full-screen render targets affordable.
if(composer && renderer.capabilities.isWebGL2){
  const samples = 2;
  composer.renderTarget1.samples=samples;
  composer.renderTarget2.samples=samples;
}

const hemi = new THREE.HemisphereLight(0xd0e3f2, 0x687d91, 2.15);
scene.add(hemi);
const ambientLight=new THREE.AmbientLight(0xc9d9e8,.48);
scene.add(ambientLight);
const sun = new THREE.DirectionalLight(0xe0edff, 3.2);
sun.position.set(-5, 12, 7);
sun.castShadow = !isMobileDevice && !lowPowerDevice;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left = -26; sun.shadow.camera.right = 26;
sun.shadow.camera.top = 20; sun.shadow.camera.bottom = -20;
sun.shadow.radius = 1.35;
sun.shadow.bias = -0.0002;
// Most of the courtyard is static. Bake its shadow map once; moving characters use
// a lightweight blob shadow beneath the feet instead of redrawing the full shadow map.
sun.shadow.autoUpdate = false;
sun.shadow.needsUpdate = true;
scene.add(sun);
const fill = new THREE.DirectionalLight(0xa6c8e8, 1.0);
fill.position.set(7,5,-8); scene.add(fill);

const mat = (color, roughness=.8, metalness=0) => new THREE.MeshStandardMaterial({color,roughness,metalness});
const snowMat = mat(0xcbd8e4);
const darkSnowMat = mat(0xc1d4e1);
const woodMat = mat(0x8b6d52);
const benchGreenMat = mat(0x28a45d);
const wallMat = mat(0x31566e);
const windowMat = new THREE.MeshStandardMaterial({color:0xd9c38f,emissive:0x9b682e,emissiveIntensity:.01});
const windowOffMat=mat(0x71899c,.48,.06);
const windowCoolMat=new THREE.MeshStandardMaterial({color:0x9be5ff,emissive:0x267ca8,emissiveIntensity:.01});
const windowPinkMat=new THREE.MeshStandardMaterial({color:0xff9fbd,emissive:0xb83c68,emissiveIntensity:.01});
const windowGreenMat=new THREE.MeshStandardMaterial({color:0xb4ee9a,emissive:0x3d8b47,emissiveIntensity:.01});
const windowAmberMat=new THREE.MeshStandardMaterial({color:0xffd36b,emissive:0xc87518,emissiveIntensity:.01});
const windowChoices=[windowOffMat,windowMat,windowCoolMat,windowPinkMat,windowGreenMat,windowAmberMat];
const facadeTrimMat = mat(0x416b7d,.62,.08);
const curtainCreamMat=mat(0xf2e5cf,.96);
const curtainMintMat=mat(0xc7e4d7,.96);
const curtainRoseMat=mat(0xeac8d0,.96);
const curtainRodMat=mat(0x68828d,.72,.08);
// A subtle procedural snow grain keeps large white planes from looking like blank plastic.
const snowCanvas = document.createElement('canvas');
snowCanvas.width = snowCanvas.height = proceduralTextureSize;
const snowCtx = snowCanvas.getContext('2d');
snowCtx.scale(proceduralTextureScale,proceduralTextureScale);
snowCtx.fillStyle = '#f3f7fa'; snowCtx.fillRect(0,0,512,512);
for(let i=0;i<(lowPowerDevice?2600:9800);i++){
  const v=190+Math.floor(Math.random()*60);
  snowCtx.fillStyle=`rgba(${v},${v+Math.min(5,255-v)},${Math.min(255,v+8)},${.018+Math.random()*.065})`;
  const r=Math.random()*1.15+.2;
  snowCtx.beginPath();snowCtx.arc(Math.random()*512,Math.random()*512,r,0,Math.PI*2);snowCtx.fill();
}
for(let i=0;i<(lowPowerDevice?38:90);i++){
  snowCtx.fillStyle='rgba(170,190,205,.08)';
  snowCtx.beginPath();snowCtx.ellipse(Math.random()*512,Math.random()*512,Math.random()*18+4,Math.random()*8+2,Math.random()*Math.PI,0,Math.PI*2);snowCtx.fill();
}
const snowTexture = new THREE.CanvasTexture(snowCanvas);
snowTexture.wrapS=snowTexture.wrapT=THREE.RepeatWrapping;
snowTexture.repeat.set(24,16);
snowTexture.colorSpace=THREE.SRGBColorSpace;
snowTexture.minFilter=THREE.LinearMipmapLinearFilter;
snowTexture.magFilter=THREE.LinearFilter;
snowTexture.generateMipmaps=true;
snowTexture.anisotropy=Math.min(lowPowerDevice?4:isMobileDevice?8:12,renderer.capabilities.getMaxAnisotropy());
const groundSnowMat=snowMat.clone();

groundSnowMat.map=snowTexture;
groundSnowMat.bumpMap=lowPowerDevice?null:snowTexture;
groundSnowMat.bumpScale=lowPowerDevice?0:.012;
groundSnowMat.needsUpdate=true;

// Fine, material-specific surface detail. These are texture maps on existing meshes,
// not extra scene geometry: timber grain, painted metal, concrete and coated facade.
function makeSurfaceMaps(kind){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=proceduralTextureSize;
  const ctx=canvas.getContext('2d');
  ctx.scale(proceduralTextureScale,proceduralTextureScale);
  ctx.fillStyle='#dedede';ctx.fillRect(0,0,512,512);
  if(kind==='wood'){
    for(let i=0;i<(lowPowerDevice?75:150);i++){
      const y=Math.random()*512;
      ctx.strokeStyle=`rgba(65,42,27,${.035+Math.random()*.10})`;
      ctx.lineWidth=Math.random()*2.2+.35;
      ctx.beginPath();ctx.moveTo(0,y);ctx.bezierCurveTo(120,y-5,330,y+5,512,y+Math.random()*5-2);ctx.stroke();
    }
    for(let i=0;i<(lowPowerDevice?850:2600);i++){
      const v=110+Math.random()*115;
      ctx.fillStyle=`rgba(${v},${v},${v},.10)`;
      ctx.fillRect(Math.random()*512,Math.random()*512,1+Math.random()*3,.5+Math.random()*1.5);
    }
  }else if(kind==='paint'){
    for(let i=0;i<(lowPowerDevice?3200:12500);i++){
      const v=135+Math.random()*105;
      ctx.fillStyle=`rgba(${v},${v},${v},.10)`;
      ctx.fillRect(Math.random()*512,Math.random()*512,1+Math.random()*2,1+Math.random()*2);
    }
    for(let i=0;i<70;i++){
      ctx.strokeStyle='rgba(255,255,255,.045)';ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(Math.random()*512,Math.random()*512);ctx.lineTo(Math.random()*512,Math.random()*512);ctx.stroke();
    }
  }else{
    for(let i=0;i<(lowPowerDevice?3200:10500);i++){
      const v=115+Math.random()*125;
      ctx.fillStyle=`rgba(${v},${v},${v},.12)`;
      const size=Math.random()*2.4+.35;
      ctx.fillRect(Math.random()*512,Math.random()*512,size,size);
    }
    for(let i=0;i<(lowPowerDevice?60:180);i++){
      ctx.fillStyle='rgba(75,90,100,.045)';
      ctx.beginPath();ctx.ellipse(Math.random()*512,Math.random()*512,Math.random()*10+2,Math.random()*3+1,Math.random()*Math.PI,0,Math.PI*2);ctx.fill();
    }
  }
  const map=new THREE.CanvasTexture(canvas);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.repeat.set(kind==='wood'?2.4:3.2,kind==='wood'?1.5:3.2);
  map.colorSpace=THREE.SRGBColorSpace;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.magFilter=THREE.LinearFilter;
  map.generateMipmaps=true;
  map.anisotropy=Math.min(lowPowerDevice?4:isMobileDevice?8:12,renderer.capabilities.getMaxAnisotropy());
  // A second copy of every procedural texture is only used for bump mapping.
  // On mobile the albedo map is retained, while the duplicate GPU texture is omitted.
  let bump=null;
  if(!lowPowerDevice){
    bump=map.clone();
    bump.colorSpace=THREE.NoColorSpace;
    bump.needsUpdate=true;
  }
  return {map,bump};
}
function addSurfaceDetail(material,kind,bumpScale){
  const maps=makeSurfaceMaps(kind);
  material.map=maps.map;
  material.bumpMap=maps.bump;
  material.bumpScale=bumpScale;
  material.roughness=Math.min(.98,material.roughness+.035);
  material.needsUpdate=true;
}
addSurfaceDetail(woodMat,'wood',.035);
addSurfaceDetail(benchGreenMat,'paint',.012);
addSurfaceDetail(wallMat,'concrete',.022);
addSurfaceDetail(facadeTrimMat,'paint',.009);
addSurfaceDetail(darkSnowMat,'concrete',.008);
// Fine asphalt grain for the broad courtyard road.
const asphaltCanvas=document.createElement('canvas');asphaltCanvas.width=asphaltCanvas.height=proceduralTextureSize;
const asphaltCtx=asphaltCanvas.getContext('2d');
asphaltCtx.scale(proceduralTextureScale,proceduralTextureScale);asphaltCtx.fillStyle='#718da3';asphaltCtx.fillRect(0,0,512,512);
for(let i=0;i<(isMobileDevice?3800:14500);i++){
  const shade=104+Math.floor(Math.random()*34);
  asphaltCtx.fillStyle=`rgba(${shade},${shade+9},${shade+15},${.035+Math.random()*.075})`;
  asphaltCtx.fillRect(Math.random()*512,Math.random()*512,Math.random()*2.2+.3,Math.random()*2.2+.3);
}
const asphaltTexture=new THREE.CanvasTexture(asphaltCanvas);
asphaltTexture.wrapS=asphaltTexture.wrapT=THREE.RepeatWrapping;
asphaltTexture.repeat.set(7,2);asphaltTexture.colorSpace=THREE.SRGBColorSpace;
asphaltTexture.minFilter=THREE.LinearMipmapLinearFilter;
asphaltTexture.magFilter=THREE.LinearFilter;
asphaltTexture.generateMipmaps=true;
asphaltTexture.anisotropy=Math.min(lowPowerDevice?4:isMobileDevice?8:12,renderer.capabilities.getMaxAnisotropy());
const roadSurfaceMat=new THREE.MeshStandardMaterial({color:0xffffff,map:asphaltTexture,roughness:.92});
const roundedBoxGeometryCache = new Map();
const sharedGeometrySet = new Set();
function getRoundedBoxGeometry(w,h,d,segments=3){
  const bevel=Math.max(.006,Math.min(.11,w*.16,h*.16,d*.16));
  const key=[w,h,d,segments,bevel].map(v=>Number(v).toFixed(4)).join(':');
  let geometry=roundedBoxGeometryCache.get(key);
  if(!geometry){
    geometry=new RoundedBoxGeometry(w,h,d,segments,bevel);
    roundedBoxGeometryCache.set(key,geometry);
    sharedGeometrySet.add(geometry);
  }
  return geometry;
}
const sphereGeometryCache = new Map();
function getSphereGeometry(radius,widthSegments=28,heightSegments=20){
  if(lowPowerDevice){
    widthSegments=Math.min(widthSegments,18);
    heightSegments=Math.min(heightSegments,12);
  }
  const key=[radius,widthSegments,heightSegments].join(':');
  let geometry=sphereGeometryCache.get(key);
  if(!geometry){
    geometry=new THREE.SphereGeometry(radius,widthSegments,heightSegments);
    sphereGeometryCache.set(key,geometry);
    sharedGeometrySet.add(geometry);
  }
  return geometry;
}
const cactusSpineGeometry=new THREE.ConeGeometry(.012,.085,5);
sharedGeometrySet.add(cactusSpineGeometry);

// Continuous lower snow floor: the playable courtyard and all space beyond its former edges.
const ground = new THREE.Mesh(new THREE.PlaneGeometry(240,160),groundSnowMat);
ground.rotation.x=-Math.PI/2; ground.position.set(0,-.12,-24); ground.receiveShadow=true; scene.add(ground);
// Open snowy courtyard: a broad horizontal road is the playable ground, without fences.
box(34,.12,3.1,mat(0xe5f2f8),0,-.04,-1.55);
box(34,.22,.22,mat(0x416b83),0,.02,.15);
const road=box(34,.12,5.3,roadSurfaceMat,0,-.055,3.0);
box(34,.22,.22,mat(0x416b83),0,.02,5.7);
for(let x=-16;x<17;x+=4) box(2.1,.018,.12,mat(0xffe6a3),x,-.0,3.0);
// Removed the artificial row of chunky snow mounds across the courtyard.

function box(w,h,d,material,x,y,z, parent=scene) {
  const geometry=getRoundedBoxGeometry(w,h,d);
  const mesh=new THREE.Mesh(geometry,material);
  mesh.position.set(x,y,z);
  // Tiny window frames, trim and surface markings do not need to be shadow casters.
  mesh.castShadow=(w*h*d)>.42;
  mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}
const swayingTrees=[];
function tree(x,z,scale=1) {
  const group=new THREE.Group(); group.position.set(x,0,z); group.scale.setScalar(scale); group.userData.swayPhase=Math.random()*Math.PI*2; swayingTrees.push(group); scene.add(group);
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
const edgeFirBatchRoot=new THREE.Group();
scene.add(edgeFirBatchRoot);
function edgeFir(x,z,scale=1){
  const treeGroup=new THREE.Group();treeGroup.position.set(x,0,z);treeGroup.scale.setScalar(scale);treeGroup.userData.swayPhase=Math.random()*Math.PI*2;swayingTrees.push(treeGroup);edgeFirBatchRoot.add(treeGroup);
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
const groundDecorationBatchRoot=new THREE.Group();
scene.add(groundDecorationBatchRoot);
function snowDrift(x,z,rx,rz,h){
  const mound=new THREE.Mesh(new THREE.SphereGeometry(1,14,9),snowMat);
  mound.position.set(x,-.12+h*.42,z);mound.scale.set(rx,h,rz);mound.castShadow=true;mound.receiveShadow=true;groundDecorationBatchRoot.add(mound);
}
for(const [x,z,rx,rz,h] of [
  [-17.2,2.0,1.2,.85,.32],[-18.5,-1.8,1.55,1.0,.38],[-16.9,-5.0,.85,1.2,.25],
  [15.8,1.1,1.25,.9,.3],[17.1,-2.0,1.5,.9,.36],[15.4,-6.2,.95,1.1,.27],
  [-19.0,-16.2,1.5,1.0,.32],[20.5,-16.0,1.4,1.0,.34]
]) snowDrift(x,z,rx,rz,h);
// Detailed public-space furniture: slatted benches, cast-iron feet and lidded street bins.
function detailBench(group){
  const green=new THREE.MeshStandardMaterial({color:0x28a45d,roughness:.58,metalness:.04});
  const edge=new THREE.MeshStandardMaterial({color:0x294b3b,roughness:.55,metalness:.16});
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
const detailedBinBatchRoot=new THREE.Group();
scene.add(detailedBinBatchRoot);
function detailedBin(x,z){
  const group=new THREE.Group();group.position.set(x,0,z);detailedBinBatchRoot.add(group);
  const green=new THREE.MeshStandardMaterial({color:0x239653,metalness:.06,roughness:.52});
  const dark=mat(0x174d37,.65,.12),steel=mat(0x9aaeb4,.4,.32);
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
const wetSnowMat=new THREE.MeshStandardMaterial({color:0xb5c6cb,roughness:.3,metalness:.02,transparent:true,opacity:.72});
const twigMat=mat(0x554538,.95), shrubMat=mat(0x294c3c,.9);
function groundStone(x,z,s=1){
  const stone=new THREE.Mesh(new THREE.DodecahedronGeometry(.22*s,0),stoneMat);
  stone.position.set(x,.04*s,z);stone.scale.set(1.35,.48,.8);stone.rotation.y=(x-z)*.31;stone.castShadow=true;groundDecorationBatchRoot.add(stone);
  const snowDust=new THREE.Mesh(new THREE.SphereGeometry(.16*s,8,6),snowMat);
  snowDust.position.set(x-.04,.13*s,z-.02);snowDust.scale.set(1.3,.24,.8);groundDecorationBatchRoot.add(snowDust);
}
function wetPatch(x,z,sx,sz){
  const patch=new THREE.Mesh(new THREE.CircleGeometry(1,24),wetSnowMat);
  patch.rotation.x=-Math.PI/2;patch.position.set(x,.006,z);patch.scale.set(sx,sz,1);groundDecorationBatchRoot.add(patch);
}
function twig(x,z,angle=0){
  const branch=new THREE.Group();branch.position.set(x,.06,z);branch.rotation.y=angle;groundDecorationBatchRoot.add(branch);
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(.018,.03,.72,6),twigMat);stem.rotation.z=Math.PI/2;stem.position.y=.02;branch.add(stem);
  for(const side of [-1,1]){
    const off=side*.19;
    const fork=new THREE.Mesh(new THREE.CylinderGeometry(.009,.018,.32,5),twigMat);
    fork.position.set(off,.13,0);fork.rotation.z=side*.72;branch.add(fork);
  }
}
const lowShrubBatchRoot=new THREE.Group();
scene.add(lowShrubBatchRoot);
function lowShrub(x,z,s=1){
  const bush=new THREE.Group();bush.position.set(x,.02,z);bush.scale.setScalar(s);lowShrubBatchRoot.add(bush);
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
const clothesRackBatchRoot=new THREE.Group();
scene.add(clothesRackBatchRoot);
function oldClothesRack(x,z,angle=0){
  const rack=new THREE.Group();rack.position.set(x,5.55,z);rack.rotation.y=angle;clothesRackBatchRoot.add(rack);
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
const distantGazeboBatchRoot=new THREE.Group();
scene.add(distantGazeboBatchRoot);
function distantGazebo(x,z){
  const gazebo=new THREE.Group();gazebo.position.set(x,5.55,z);distantGazeboBatchRoot.add(gazebo);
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
box(26.9,9.5,1.25,mat(0xf0c69d,.92),3.05,4.75,0,apartment);
box(27.25,.35,1.5,mat(0xffe5bd),3.05,9.62,0,apartment);
box(27.0,.28,1.34,mat(0x426b80),3.05,.18,.04,apartment);
// Apartment windows keep their colorful variety, but repeated frames, sills,
// mullions and curtain panels are batched into InstancedMeshes.
const windowBatchDefs=new Map();
const windowBulbDefs=new Map();
const animatedWindowBatches=[];
const windowSillMat=mat(0x355d72,.62,.08);
const windowMullionMat=mat(0x426b80,.5,.08);
const windowGarlandCordMat=mat(0x344b44,.9);
function queueWindowBox(key,w,h,d,material,x,y,z){
  let def=windowBatchDefs.get(key);
  if(!def){def={w,h,d,material,positions:[]};windowBatchDefs.set(key,def);}
  def.positions.push([x,y,z]);
}
function queueWindowBulb(material,position){
  let positions=windowBulbDefs.get(material);
  if(!positions){positions=[];windowBulbDefs.set(material,positions);}
  positions.push(position);
}
function flushApartmentWindowBatches(){
  const helper=new THREE.Object3D();
  for(const [key,def] of windowBatchDefs){
    const geometry=getRoundedBoxGeometry(def.w,def.h,def.d);
    const batch=new THREE.InstancedMesh(geometry,def.material,def.positions.length);
    batch.name='ApartmentWindowBatch_'+key;
    batch.castShadow=false;batch.receiveShadow=true;
    def.positions.forEach((position,index)=>{
      helper.position.set(...position);helper.rotation.set(0,0,0);helper.scale.set(1,1,1);
      helper.updateMatrix();batch.setMatrixAt(index,helper.matrix);
    });
    batch.instanceMatrix.needsUpdate=true;apartment.add(batch);
    if(key.startsWith('pane-')){
      for(let index=0;index<def.positions.length;index++)batch.setColorAt(index,new THREE.Color(0xffffff));
      if(batch.instanceColor)batch.instanceColor.needsUpdate=true;
      animatedWindowBatches.push({batch,count:def.positions.length,lit:new Uint8Array(def.positions.length).fill(1)});
    }
  }
  const bulbGeometry=new THREE.SphereGeometry(.035,8,7);
  sharedGeometrySet.add(bulbGeometry);
  for(const [material,positions] of windowBulbDefs){
    const bulbs=new THREE.InstancedMesh(bulbGeometry,material,positions.length);
    bulbs.name='ApartmentWindowHolidayBulbs';
    bulbs.castShadow=false;bulbs.receiveShadow=false;
    positions.forEach((position,index)=>{
      helper.position.set(...position);helper.rotation.set(0,0,0);helper.scale.setScalar(1);
      helper.updateMatrix();bulbs.setMatrixAt(index,helper.matrix);
    });
    bulbs.instanceMatrix.needsUpdate=true;apartment.add(bulbs);
  }
}
for(let floor=0;floor<5;floor++){
  const y=1.15+floor*1.72;
  for(let col=0;col<13;col++){
    const x=-9.15+col*2.03;
    // Keep only the ground-floor window bays beside all three entrances clear.
    if((floor<2&&[1,4,5,8].includes(col)) || (floor===0&&col>=10))continue;
    const pattern=(floor*5+col*7+3)%13;
    const paneMat=pattern<7?windowOffMat:pattern<9?windowCoolMat:pattern===9?windowPinkMat:pattern===10?windowGreenMat:pattern===11?windowAmberMat:windowMat;
    queueWindowBox('pane-'+windowChoices.indexOf(paneMat),.92,1.12,.075,paneMat,x,y,.67);
    // Selected windows show softly colored curtains and a slim rail behind the glazing.
    if((floor*3+col*5)%13===2 || (floor*3+col*5)%13===8){
      const curtain=(floor+col)%3===0?curtainMintMat:(floor+col)%3===1?curtainRoseMat:curtainCreamMat;
      const curtainKey=curtain===curtainMintMat?'mint':curtain===curtainRoseMat?'rose':'cream';
      queueWindowBox('curtain-left-'+curtainKey,.145,.84,.022,curtain,x-.30,y,.714);
      queueWindowBox('curtain-right-'+curtainKey,.145,.84,.022,curtain,x+.30,y,.714);
      queueWindowBox('curtain-rail-'+curtainKey,.66,.035,.028,curtainRodMat,x,y+.465,.728);
    }
    // A few windows carry tiny indoor holiday lights rather than a uniform flat glow.
    if(pattern>=9 && (floor+col)%2===0){
      const cordPoints=[];
      for(let k=0;k<7;k++)cordPoints.push(new THREE.Vector3(x-.38+k*.127,y-.28+Math.sin(k/6*Math.PI)*.11,.785));
      const cordCurve=new THREE.CatmullRomCurve3(cordPoints);
      const cord=new THREE.Mesh(new THREE.TubeGeometry(cordCurve,16,.012,5,false),windowGarlandCordMat);
      apartment.add(cord);
      const bulbMats=[windowPinkMat,windowGreenMat,windowAmberMat,windowCoolMat];
      for(let k=0;k<5;k++){
        const bulbPosition=cordCurve.getPoint(.12+k*.19);
        bulbPosition.z=.81;
        queueWindowBulb(bulbMats[(k+floor+col)%bulbMats.length],[bulbPosition.x,bulbPosition.y,bulbPosition.z]);
      }
    }
    // Deep, individually framed double-pane windows with a proper sill and mullion.
    queueWindowBox('vertical-frame',.045,1.2,.085,facadeTrimMat,x-.49,y,.725);
    queueWindowBox('vertical-frame',.045,1.2,.085,facadeTrimMat,x+.49,y,.725);
    queueWindowBox('top-frame',1.02,.045,.085,facadeTrimMat,x,y+.585,.725);
    queueWindowBox('window-sill',1.08,.085,.13,windowSillMat,x,y-.62,.735);
    queueWindowBox('vertical-mullion',.035,1.04,.045,windowMullionMat,x,y,.765);
    queueWindowBox('horizontal-mullion',1.0,.045,.045,windowMullionMat,x,y-.02,.765);
  }
}
flushApartmentWindowBatches();
// Real warm/cool point lights behind selected illuminated windows. Emissive panes alone
// cannot light nearby snow or the facade, so these restrained local sources do that work.
const windowLightSources=[];
for(const [x,y,color,intensity] of [
  [-7.12,2.87,0xffc77d,7],[-1.02,2.87,0x8acfff,5],[7.10,2.87,0xffc77d,7],
  [-5.08,6.31,0xffc77d,6],[1.02,6.31,0x8acfff,5],[9.13,8.03,0xffc77d,6],
  [-3.05,8.03,0xffc77d,6]
]){
  const light=new THREE.PointLight(color,0,5.6,2);
  light.position.set(x,y,2.05);
  light.userData.nightIntensity=intensity;
  light.castShadow=false;
  apartment.add(light);
  windowLightSources.push(light);
}
// Subtle horizontal floor bands and vertical corner pilasters break up the large flat facade.
for(let floor=1;floor<5;floor++){
  box(27.08,.055,.075,mat(0x8b9fa6,.65,.1),3.05,.34+floor*1.72,.675,apartment);
}
for(const x of [-10.25,-8.13,-4.07,0,4.07,8.13,12.2,16.35]){
  box(.075,9.2,.08,mat(0x879ca4,.72,.1),x,4.78,.675,apartment);
}
// Small roof coping and drain pipes make the building edges read as finished architecture.
box(27.45,.12,.12,mat(0xe0e8ed,.56,.14),3.05,9.82,.74,apartment);
for(const x of [-10.25,16.35]){
  const pipe=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,9.25,10),mat(0x667e87,.45,.25));
  pipe.position.set(x,4.78,.77);pipe.castShadow=true;apartment.add(pipe);
  for(const y of [.65,4.6,8.6])box(.13,.08,.15,mat(0x879da4),x,y,.78,apartment);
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
  mat(0x8ba7b2)
);
mountain.position.set(0, 0, -31.5);
mountain.receiveShadow = true;
scene.add(mountain);
// The road is a continuous horizontal strip across the raised mountain ridge.
box(84, .2, 2.0, mat(0x91a6ae), 0, 5.38, -22.7);
box(84, .12, .16, mat(0xd7e2e4), 0, 5.51, -21.68);
box(84, .12, .16, mat(0xd7e2e4), 0, 5.51, -23.72);
for (let x = -40; x < 41; x += 4.5) {
  box(2.2, .025, .09, mat(0xf4efdf), x, 5.49, -22.7);
}
// Detached houses stand beyond the road, with the forest farther behind them.
const distantHouseBatchRoot=new THREE.Group();
scene.add(distantHouseBatchRoot);
function distantHouse(x, z, width, height, wallColor, roofColor) {
  const g = new THREE.Group();
  g.position.set(x, 5.55, z);
  distantHouseBatchRoot.add(g);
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
// A few restrained local lights let the distant houses glow softly at night too.
const backgroundHouseLights=[];
for(const [x,y,z] of [
  [-32,6.62,-24.35],[-16,6.62,-24.35],[0,6.62,-24.35],
  [16,6.62,-24.35],[32,6.62,-24.35]
]){
  const light=new THREE.PointLight(0xffc98d,0,4.8,2);
  light.position.set(x,y,z);
  light.userData.nightIntensity=2.2;
  light.castShadow=false;
  scene.add(light);
  backgroundHouseLights.push(light);
}
const distantPineBatchRoot=new THREE.Group();
scene.add(distantPineBatchRoot);
for (const [x, z, scale] of [
  [-23, -29.5, 1.5], [-17, -31.0, 1.25], [-10, -30.5, 1.2],
  [-3, -31.8, 1.45], [5, -31.2, 1.35], [12, -31.6, 1.2],
  [18, -30.8, 1.45], [23, -29.2, 1.5]
]) {
  const pine = new THREE.Group();
  pine.position.set(x, 5.48, z);
  distantPineBatchRoot.add(pine);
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
const hillPathMat = mat(0xa7b8bd);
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
// Collect repeated distant fir transforms first, then render the forest with a small
// set of InstancedMeshes instead of hundreds of separate trunk/crown/cap draw calls.
const distantPineSpecs = [];
function addDistantPine(x, z, scale = 1) {
  distantPineSpecs.push({ x, z, scale });
}
function buildDistantPineForest() {
  if (!distantPineSpecs.length) return;
  const count = distantPineSpecs.length;
  const identity = new THREE.Quaternion();
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const scaleVector = new THREE.Vector3();
  const trunkGeometry = new THREE.CylinderGeometry(.09, .14, .82, 7);
  const trunkMesh = new THREE.InstancedMesh(trunkGeometry, woodMat, count);
  trunkMesh.name = 'DistantFirTrunks';
  trunkMesh.castShadow = false;
  trunkMesh.receiveShadow = false;
  const crownMaterials = [
    mat(0x1e493f,.92), mat(0x28594d,.92), mat(0x1e493f,.92)
  ];
  for (let i=0;i<count;i++) {
    const spec=distantPineSpecs[i];
    position.set(spec.x,5.55+.41*spec.scale,spec.z);
    scaleVector.setScalar(spec.scale);
    matrix.compose(position,identity,scaleVector);
    trunkMesh.setMatrixAt(i,matrix);
  }
  trunkMesh.instanceMatrix.needsUpdate=true;
  scene.add(trunkMesh);
  for (let tier=0;tier<3;tier++) {
    const radius=.78-tier*.16;
    const crownGeometry=new THREE.ConeGeometry(radius,1.35,7);
    const capGeometry=new THREE.ConeGeometry(radius*.84,.16,7);
    const crownMesh=new THREE.InstancedMesh(crownGeometry,crownMaterials[tier],count);
    const capMesh=new THREE.InstancedMesh(capGeometry,snowMat,count);
    crownMesh.name='DistantFirCrown'+tier;
    capMesh.name='DistantFirSnowCap'+tier;
    crownMesh.castShadow=false;crownMesh.receiveShadow=false;
    capMesh.castShadow=false;capMesh.receiveShadow=false;
    for(let i=0;i<count;i++){
      const spec=distantPineSpecs[i];
      position.set(spec.x,5.55+(.78+tier*.62)*spec.scale,spec.z);
      scaleVector.setScalar(spec.scale);
      matrix.compose(position,identity,scaleVector);
      crownMesh.setMatrixAt(i,matrix);
      position.set(spec.x,5.55+(1.28+tier*.62)*spec.scale,spec.z);
      matrix.compose(position,identity,scaleVector);
      capMesh.setMatrixAt(i,matrix);
    }
    crownMesh.instanceMatrix.needsUpdate=true;
    capMesh.instanceMatrix.needsUpdate=true;
    scene.add(crownMesh,capMesh);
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
buildDistantPineForest();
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
// Consolidate the complete static apartment shell, facade trim, doors,
// holiday decor and sign into one multi-material mesh. Only independently animated
// window panes and the real point lights remain separate so their effects still work.
function mergeApartmentStaticMeshes(){
  const animatedMeshes=new Set(animatedWindowBatches.map(entry=>entry.batch));
  const geometriesByMaterial=new Map();
  const helperMatrix=new THREE.Matrix4();
  const instanceMatrix=new THREE.Matrix4();
  function addGeometry(sourceGeometry,transform,material){
    const source=sourceGeometry.clone();
    source.applyMatrix4(transform);
    const position=source.getAttribute('position');
    if(!position){source.dispose();return;}
    const clean=new THREE.BufferGeometry();
    clean.setAttribute('position',position.clone());
    if(source.index)clean.setIndex(source.index.clone());
    if(source.getAttribute('normal'))clean.setAttribute('normal',source.getAttribute('normal').clone());
    else clean.computeVertexNormals();
    if(source.getAttribute('uv'))clean.setAttribute('uv',source.getAttribute('uv').clone());
    else clean.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(position.count*2),2));
    source.dispose();
    if(!geometriesByMaterial.has(material))geometriesByMaterial.set(material,[]);
    geometriesByMaterial.get(material).push(clean);
  }
  for(const child of [...apartment.children]){
    if(!child.isMesh||animatedMeshes.has(child))continue;
    child.updateMatrix();
    if(child.isInstancedMesh){
      for(let index=0;index<child.count;index++){
        child.getMatrixAt(index,instanceMatrix);
        helperMatrix.copy(child.matrix).multiply(instanceMatrix);
        addGeometry(child.geometry,helperMatrix,child.material);
      }
    }else if(!Array.isArray(child.material)){
      addGeometry(child.geometry,child.matrix,child.material);
    }
    apartment.remove(child);
  }
  const materialList=[],materialGeometries=[];
  for(const [material,parts] of geometriesByMaterial){
    const merged=parts.length===1?parts[0]:mergeGeometriesWithIndexFallback(parts,false);
    if(parts.length>1)parts.forEach(part=>part.dispose());
    if(!merged)continue;
    materialList.push(material);
    materialGeometries.push(merged);
  }
  if(!materialGeometries.length)return;
  // Indexed and non-indexed material groups cannot share one BufferGeometry.
  // Build at most one mesh for each mode, preserving indices in the common case.
  const indexedGeometries=[],indexedMaterials=[],plainGeometries=[],plainMaterials=[];
  for(let i=0;i<materialGeometries.length;i++){
    if(materialGeometries[i].index){
      indexedGeometries.push(materialGeometries[i]);indexedMaterials.push(materialList[i]);
    }else{
      plainGeometries.push(materialGeometries[i]);plainMaterials.push(materialList[i]);
    }
  }
  const unifiedMeshes=[];
  const addUnifiedBatch=(geometries,materials,name)=>{
    if(!geometries.length)return;
    const unifiedGeometry=geometries.length===1?geometries[0]:mergeGeometries(geometries,true);
    if(geometries.length>1)geometries.forEach(geometry=>geometry.dispose());
    if(!unifiedGeometry)throw new Error('Не удалось объединить геометрию фасада дома.');
    unifiedGeometry.computeBoundingBox();
    unifiedGeometry.computeBoundingSphere();
    const mesh=new THREE.Mesh(unifiedGeometry,materials);
    mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;
    apartment.add(mesh);unifiedMeshes.push(mesh);
  };
  addUnifiedBatch(indexedGeometries,indexedMaterials,'ApartmentUnifiedIndexedMesh');
  addUnifiedBatch(plainGeometries,plainMaterials,'ApartmentUnifiedPlainMesh');
  apartment.userData.unifiedStaticMesh=unifiedMeshes[0]??null;
  apartment.userData.unifiedStaticMeshes=unifiedMeshes;
  apartment.userData.staticMeshCount=unifiedMeshes.length;
}
mergeApartmentStaticMeshes();
// A separate hinged leaf on the right stairwell door stays independent from the
// merged apartment shell, so it can swing open during the player's entrance.
const introDoorPivot=new THREE.Group();
introDoorPivot.name='AnimatedRightEntranceDoor';
introDoorPivot.position.set(8.26,1.10,-8.38);
scene.add(introDoorPivot);
const introDoorPanel=new THREE.Mesh(
  new RoundedBoxGeometry(.88,2.12,.105,5,.035),
  mat(0x314d64,.72,.08)
);
introDoorPanel.position.set(-.44,1.06,0);
introDoorPanel.castShadow=false;introDoorPanel.receiveShadow=true;
introDoorPivot.add(introDoorPanel);
const introDoorTrim=mat(0x20394d,.64,.12);
const introDoorInset=mat(0x496a7d,.74,.04);
const introDoorGlass=new THREE.Mesh(
  new RoundedBoxGeometry(.54,.48,.025,4,.018),
  new THREE.MeshStandardMaterial({color:0x9ecbd8,roughness:.3,metalness:.08,emissive:0x274657,emissiveIntensity:.13})
);
introDoorGlass.position.set(-.44,1.56,.063);introDoorPivot.add(introDoorGlass);
const introDoorLowerPanel=new THREE.Mesh(
  new RoundedBoxGeometry(.59,.66,.025,4,.018),introDoorInset
);
introDoorLowerPanel.position.set(-.44,.67,.063);introDoorPivot.add(introDoorLowerPanel);
for(const y of [.24,1.00,1.87]){
  const hinge=new THREE.Mesh(new RoundedBoxGeometry(.075,.17,.13,3,.018),introDoorTrim);
  hinge.position.set(-.015,y,-.005);introDoorPivot.add(hinge);
}
const introDoorKnob=new THREE.Mesh(
  new THREE.SphereGeometry(.055,14,10),mat(0xd9bd77,.28,.72)
);
introDoorKnob.position.set(-.77,1.01,.105);introDoorPivot.add(introDoorKnob);
// Tall rooftop television antenna, visible above the apartment roofline.
const antennaGroup=new THREE.Group();antennaGroup.position.set(-1.8,9.78,-9.15);scene.add(antennaGroup);
const antennaMetal=mat(0x596b78,.35,.72);
const mast=new THREE.Mesh(new THREE.CylinderGeometry(.035,.045,5.1,8),antennaMetal);mast.position.y=2.55;mast.castShadow=true;antennaGroup.add(mast);
for(const [y,w] of [[.85,1.55],[1.55,1.15],[2.25,.78],[3.0,.48],[3.72,.25]]){
  const bar=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,w,6),antennaMetal);bar.rotation.z=Math.PI/2;bar.position.y=y;antennaGroup.add(bar);
}
const antennaTip=new THREE.Mesh(new THREE.SphereGeometry(.09,10,8),new THREE.MeshStandardMaterial({color:0xff4b42,emissive:0xb51c15,emissiveIntensity:1.5}));antennaTip.position.y=5.12;antennaGroup.add(antennaTip);
// Straight staircase runs parallel to the facade: from right to left, close to the entrance wall.
const stairMat=mat(0xb8c7cb);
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
const stairFoundation=new THREE.Mesh(new THREE.ExtrudeGeometry(stairBaseShape,{depth:1.62,bevelEnabled:false}),mat(0x899ba1));
stairFoundation.position.set(7.28,.02,-8.36);
stairFoundation.castShadow=true;stairFoundation.receiveShadow=true;scene.add(stairFoundation);
// Low concrete return closes the exposed underside at the left end without rising into the treads.
box(.34,.48,1.62,mat(0x899ba1),7.35,.24,-7.55);
// Concrete infill beneath the upper landing, kept below the stair surface.
box(1.35,.62,1.62,mat(0x899ba1),7.78,.31,-7.55);
// Top landing connects the final tread directly to the right entrance.
box(1.45,.22,1.15,stairMat,7.25,1.12,-7.92);
// Both handrails follow the same right-to-left rising line as the steps.
function stairRail(x1,y1,z,x2,y2){
  const start=new THREE.Vector3(x1,y1,z), end=new THREE.Vector3(x2,y2,z);
  const delta=new THREE.Vector3().subVectors(end,start);
  const rail=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,delta.length(),8),mat(0x718991));
  rail.position.copy(start).add(end).multiplyScalar(.5);
  rail.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
  rail.castShadow=true;scene.add(rail);
}
stairRail(10.55,.55,-8.18,7.85,1.55,-8.18);
stairRail(10.55,.55,-6.92,7.85,1.55,-6.92);
// Snow-free compacted paths connect the road, WB, left entrance and staircase foot.
const pathMat=new THREE.MeshStandardMaterial({color:0xe4eff5,roughness:.98});
const pathEdgeMat=mat(0xdce6eb,.98);
const footprintMat=new THREE.MeshBasicMaterial({color:0x6c93aa,transparent:true,opacity:.17,depthWrite:false});
const pathEdgeInstances=[];
const pathFootprintInstances=[];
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
  // Repeated snow shoulders and boot impressions are collected and drawn in two instanced batches.
  for(const side of [-1,1]){
    for(let i=0;i<15;i++){
      const t=(i+.35)/9,along=-half+t*length;
      const wobble=Math.sin(t*Math.PI*5+cx)*.07;
      const px=axis==='z'?side*(width*.49+wobble):along;
      const pz=axis==='z'?along:side*(width*.49+wobble);
      pathEdgeInstances.push({
        group,position:[px,.022,pz],
        scale:[axis==='z'?.62:1.5,.12,axis==='z'?1.5:.62]
      });
    }
  }
  for(let i=0;i<Math.floor(length/.62);i++){
    const along=-half+.34+i*.62;
    for(const side of [-1,1]){
      const x=axis==='z'?side*.22:along+(side===1?.12:0);
      const z=axis==='z'?along+(side===1?.12:0):side*.22;
      pathFootprintInstances.push({
        group,position:[x,.027,z],
        scale:[.72,1.28,1],
        rotation:[-Math.PI/2,0,0]
      });
    }
  }
  return group;
}
function buildPathDetailInstances(){
  const helper=new THREE.Object3D();
  const edgeGeometry=new THREE.SphereGeometry(.15,8,6);
  sharedGeometrySet.add(edgeGeometry);
  const edges=new THREE.InstancedMesh(edgeGeometry,pathEdgeMat,pathEdgeInstances.length);
  edges.name='InstancedPathSnowShoulders';
  edges.castShadow=false;edges.receiveShadow=false;
  pathEdgeInstances.forEach((item,index)=>{
    helper.position.set(...item.position);
    helper.rotation.set(0,0,0);
    helper.scale.set(...item.scale);
    helper.updateMatrix();
    const worldMatrix=item.group.matrixWorld.clone().multiply(helper.matrix);
    edges.setMatrixAt(index,worldMatrix);
  });
  edges.instanceMatrix.needsUpdate=true;
  if(pathEdgeInstances.length)scene.add(edges);
  const printGeometry=new THREE.CircleGeometry(.085,10);
  sharedGeometrySet.add(printGeometry);
  const prints=new THREE.InstancedMesh(printGeometry,footprintMat,pathFootprintInstances.length);
  prints.name='InstancedPathBootprints';
  prints.castShadow=false;prints.receiveShadow=false;
  pathFootprintInstances.forEach((item,index)=>{
    helper.position.set(...item.position);
    helper.rotation.set(...item.rotation);
    helper.scale.set(...item.scale);
    helper.updateMatrix();
    const worldMatrix=item.group.matrixWorld.clone().multiply(helper.matrix);
    prints.setMatrixAt(index,worldMatrix);
  });
  prints.instanceMatrix.needsUpdate=true;
  if(pathFootprintInstances.length)scene.add(prints);
}
for(const x of [-12.64,-5.29,2.06])makePathRibbon(x,-8.45,1.85,4.9,'z');
makePathRibbon(0,-8.65,15.7,1.8,'x');
const rightApproach=makePathRibbon(10.05,-3.6,1.75,7.9,'z');

// Collapse a static model hierarchy into one BufferGeometry-backed Mesh.
// Parts sharing a material are merged together, preserving paint, glass, rubber and chrome.
function staticMaterialKey(material){
  const color=material.color?.getHexString?.()??'';
  const emissive=material.emissive?.getHexString?.()??'';
  return [
    material.type,color,emissive,material.emissiveIntensity??0,
    material.roughness??0,material.metalness??0,material.transparent?1:0,
    material.opacity??1,material.depthWrite?1:0,material.side??0,
    material.clearcoat??0,material.clearcoatRoughness??0,
    material.transmission??0,material.ior??0,
    material.vertexColors?1:0,material.map?.uuid??'',
    material.bumpMap?.uuid??'',material.normalMap?.uuid??'',
    material.roughnessMap?.uuid??'',material.metalnessMap?.uuid??'',
    material.alphaMap?.uuid??'',material.emissiveMap?.uuid??''
  ].join('|');
}
// Keep indexed geometry whenever its attributes are compatible. Only fall back to
// non-indexed geometry for a genuinely mixed/incompatible batch.
function mergeGeometriesWithIndexFallback(geometries,useGroups=false){
  let merged=null;
  try{merged=mergeGeometries(geometries,useGroups);}catch{}
  if(merged)return merged;
  const compatible=geometries.map(geometry=>
    geometry.index?geometry.toNonIndexed():geometry.clone()
  );
  try{return mergeGeometries(compatible,useGroups);}
  finally{compatible.forEach(geometry=>geometry.dispose());}
}
function collapseStaticModel(group,name){
  group.updateMatrixWorld(true);
  const inverseRoot=group.matrixWorld.clone().invert();
  const buckets=new Map(),sourceGeometries=new Set(),temporaryGeometries=new Set(),chunks=[],finalBatches=[];
  try{
    group.traverse(object=>{
      if(!object.isMesh || !object.geometry || !object.material)return;
      if(!sharedGeometrySet.has(object.geometry))sourceGeometries.add(object.geometry);
      const material=Array.isArray(object.material)?object.material[0]:object.material;
      const key=staticMaterialKey(material);
      const source=object.geometry.clone();
      const relativeMatrix=inverseRoot.clone().multiply(object.matrixWorld);
      source.applyMatrix4(relativeMatrix);
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',source.attributes.position.clone());
      if(source.index)geometry.setIndex(source.index.clone());
      if(source.attributes.normal)geometry.setAttribute('normal',source.attributes.normal.clone());
      else geometry.computeVertexNormals();
      const uv=source.getAttribute('uv');
      if(uv)geometry.setAttribute('uv',uv.clone());
      else geometry.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(source.attributes.position.count*2),2));
      source.dispose();
      temporaryGeometries.add(geometry);
      let bucket=buckets.get(key);
      if(!bucket){bucket={material,geometries:[]};buckets.set(key,bucket);}
      bucket.geometries.push(geometry);
    });
    const materials=[];
    for(const bucket of buckets.values()){
      const merged=mergeGeometriesWithIndexFallback(bucket.geometries,false);
      bucket.geometries.forEach(geometry=>{geometry.dispose();temporaryGeometries.delete(geometry);});
      if(!merged)throw new Error('Не удалось объединить части автомобиля.');
      merged.computeBoundingSphere();
      chunks.push(merged);materials.push(bucket.material);
    }
    if(!chunks.length)return group;
    // Keep indexed and non-indexed material groups separate only when necessary.
    // In the usual case all batches remain indexed and still become one mesh.
    const indexedChunks=[],indexedMaterials=[],plainChunks=[],plainMaterials=[];
    for(let i=0;i<chunks.length;i++){
      if(chunks[i].index){indexedChunks.push(chunks[i]);indexedMaterials.push(materials[i]);}
      else{plainChunks.push(chunks[i]);plainMaterials.push(materials[i]);}
    }
    if(indexedChunks.length){
      const combined=mergeGeometries(indexedChunks,true);
      if(!combined)throw new Error('Не удалось собрать индексированный меш автомобиля.');
      combined.computeBoundingSphere();finalBatches.push({geometry:combined,materials:indexedMaterials});
    }
    if(plainChunks.length){
      const combined=mergeGeometries(plainChunks,true);
      if(!combined)throw new Error('Не удалось собрать совместимый меш автомобиля.');
      combined.computeBoundingSphere();finalBatches.push({geometry:combined,materials:plainMaterials});
    }
    chunks.forEach(geometry=>geometry.dispose());chunks.length=0;
    group.clear();
    sourceGeometries.forEach(geometry=>geometry.dispose());
    for(let i=0;i<finalBatches.length;i++){
      const batch=finalBatches[i];
      const mesh=new THREE.Mesh(batch.geometry,batch.materials);
      mesh.name=name+(finalBatches.length>1?'_'+i:'');
      mesh.castShadow=true;mesh.receiveShadow=true;
      group.add(mesh);
    }
    group.name=name;
    return group;
  }catch(error){
    temporaryGeometries.forEach(geometry=>geometry.dispose());
    chunks.forEach(geometry=>geometry.dispose());
    finalBatches.forEach(batch=>batch.geometry.dispose());
    // If a browser/GPU reports an incompatible source attribute, retain the original
    // detailed hierarchy rather than letting a static-car optimization break game startup.
    console.warn('Car mesh consolidation skipped; keeping the original model.',error);
    return group;
  }
}

// Merge only direct, non-animated mesh parts of a moving rig. Pivot groups remain
// separate, so heads, arms, legs and tails keep all their existing animations.
function prepareMergeGeometry(object,inverseRoot){
  const source=object.geometry.clone();
  source.applyMatrix4(inverseRoot.clone().multiply(object.matrixWorld));
  const position=source.getAttribute('position');
  if(!position){source.dispose();return null;}
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',position.clone());
  if(source.index)geometry.setIndex(source.index.clone());
  if(source.attributes.normal)geometry.setAttribute('normal',source.attributes.normal.clone());
  else geometry.computeVertexNormals();
  const uv=source.getAttribute('uv');
  if(uv)geometry.setAttribute('uv',uv.clone());
  else geometry.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(position.count*2),2));
  source.dispose();
  return geometry;
}
function canMergeStaticMesh(object){
  if(!object?.isMesh || object.isInstancedMesh || object.isSkinnedMesh ||
     object.morphTargetInfluences || object.children.length || !object.geometry ||
     !object.material || Array.isArray(object.material) || !object.visible ||
     object.renderOrder!==0 || object.userData?.dynamic) return false;
  const material=object.material;
  return !material.transparent && (material.opacity??1)>=.999 &&
    material.depthWrite!==false && !material.vertexColors &&
    !(material.alphaTest>0) && !(material.transmission>0) &&
    !material.normalMap && !object.geometry.morphAttributes?.position;
}
function collapseDirectStaticMeshes(group,name,excluded=[],log=true,disposeUnusedMaterials=false){
  if(!group?.children?.length)return 0;
  group.updateMatrixWorld(true);
  const inverseRoot=group.matrixWorld.clone().invert();
  const buckets=new Map();
  const candidateMaterials=new Set();
  for(const object of [...group.children]){
    if(excluded.includes(object)||!canMergeStaticMesh(object))continue;
    const geometry=prepareMergeGeometry(object,inverseRoot);
    if(!geometry)continue;
    candidateMaterials.add(object.material);
    const key=staticMaterialKey(object.material);
    let bucket=buckets.get(key);
    if(!bucket){bucket={material:object.material,geometries:[],sources:[]};buckets.set(key,bucket);}
    bucket.geometries.push(geometry);
    bucket.sources.push(object);
  }
  let mergedObjects=0;
  for(const bucket of buckets.values()){
    if(bucket.sources.length<2){
      bucket.geometries.forEach(geometry=>geometry.dispose());
      continue;
    }
    let merged=null;
    try{merged=mergeGeometriesWithIndexFallback(bucket.geometries,false);}
    catch(error){console.warn(name+' merge skipped for one material group.',error);}
    bucket.geometries.forEach(geometry=>geometry.dispose());
    if(!merged)continue;
    merged.computeBoundingSphere();
    const mesh=new THREE.Mesh(merged,bucket.material);
    mesh.name=name+'_MaterialBatch';
    mesh.castShadow=!isMobileDevice;mesh.receiveShadow=!isMobileDevice;
    bucket.sources.forEach(source=>{
      source.parent?.remove(source);
      if(!sharedGeometrySet.has(source.geometry))source.geometry.dispose();
    });
    group.add(mesh);
    mergedObjects+=bucket.sources.length;
  }
  // Dynamic collectibles own most of their materials. Dispose only source materials
  // that are no longer referenced by the rebuilt group; shared item materials survive.
  if(disposeUnusedMaterials&&mergedObjects){
    const retainedMaterials=new Set();
    group.traverse(object=>{
      if(!object.material)return;
      const materials=Array.isArray(object.material)?object.material:[object.material];
      materials.forEach(material=>retainedMaterials.add(material));
    });
    for(const material of candidateMaterials){
      if(!retainedMaterials.has(material)&&!sharedItemMaterials.has(material))material.dispose();
    }
  }
  if(log&&mergedObjects)console.info('[Mobile mesh batching]',name,{mergedSources:mergedObjects});
  return mergedObjects;
}

// Static direct scene meshes are merged in small spatial cells. This reduces
// per-object draw overhead without turning the entire world into one uncullable mesh.
function batchMobileStaticSceneMeshes(){
  scene.updateMatrixWorld(true);
  const inverseScene=scene.matrixWorld.clone().invert();
  const cellSize=28,maxRadius=12;
  const buckets=new Map();
  for(const object of [...scene.children]){
    if(!canMergeStaticMesh(object))continue;
    const sourceBounds=object.geometry;
    if(!sourceBounds.boundingSphere)sourceBounds.computeBoundingSphere();
    if(!sourceBounds.boundingSphere)continue;
    const worldBounds=sourceBounds.boundingSphere.clone().applyMatrix4(object.matrixWorld);
    if(worldBounds.radius>maxRadius)continue;
    const cellX=Math.floor(worldBounds.center.x/cellSize);
    const cellZ=Math.floor(worldBounds.center.z/cellSize);
    const key=cellX+','+cellZ+'|'+staticMaterialKey(object.material);
    const geometry=prepareMergeGeometry(object,inverseScene);
    if(!geometry)continue;
    let bucket=buckets.get(key);
    if(!bucket){bucket={material:object.material,geometries:[],sources:[],cellX,cellZ};buckets.set(key,bucket);}
    bucket.geometries.push(geometry);bucket.sources.push(object);
  }
  let mergedSources=0,createdBatches=0;
  for(const bucket of buckets.values()){
    if(bucket.sources.length<2){
      bucket.geometries.forEach(geometry=>geometry.dispose());
      continue;
    }
    let merged=null;
    try{merged=mergeGeometriesWithIndexFallback(bucket.geometries,false);}
    catch(error){console.warn('Static scene cell merge skipped.',error);}
    bucket.geometries.forEach(geometry=>geometry.dispose());
    if(!merged)continue;
    merged.computeBoundingSphere();
    const mesh=new THREE.Mesh(merged,bucket.material);
    mesh.name='MobileStaticCell_'+bucket.cellX+'_'+bucket.cellZ;
    mesh.castShadow=!isMobileDevice;mesh.receiveShadow=!isMobileDevice;
    bucket.sources.forEach(source=>{
      source.parent?.remove(source);
      if(!sharedGeometrySet.has(source.geometry))source.geometry.dispose();
    });
    scene.add(mesh);
    mergedSources+=bucket.sources.length;createdBatches++;
  }
  console.info('[Mobile static scene batching]',{mergedSources,createdBatches,cellSize});
  return {mergedSources,createdBatches};
}
// Cars are parked on the snowy strip to the left of the central path.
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
  collapseStaticModel(g,'ParkedCarMesh');
  return g;
}
const blueCar=parkedCar(-14.2,1.35,0x456b82);
const redCar=parkedCar(-7.4,-2.15,0x8c514e);
blueCar.rotation.y=-0.10;
redCar.rotation.y=0.13;
// Bench is placed beyond the right-hand path, facing across it toward the parked cars.
const bench=new THREE.Group();bench.position.set(12.25,0,-4.7);bench.rotation.y=-1.43;scene.add(bench);
// Slats and cast-metal frame are added by detailBench below.
// Chevrolet Aveo T300-style sedan rebuilt from the supplied silver-car reference.
// Front faces -X; the whole static vehicle is collapsed into one multi-material mesh.
function chevroletAveoSedan(x,z,bodyColor=0xb6bdc3,scale=1){
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=.12;g.scale.setScalar(scale);scene.add(g);
  const silver=new THREE.MeshStandardMaterial({color:bodyColor,metalness:.52,roughness:.27});
  const highlight=new THREE.MeshStandardMaterial({color:0xe0e4e6,metalness:.58,roughness:.24});
  const midSilver=new THREE.MeshStandardMaterial({color:0x87939b,metalness:.42,roughness:.34});
  const dark=mat(0x111a20,.66,.12),rubber=mat(0x283139,.92);
  const glass=new THREE.MeshStandardMaterial({color:0x1b303a,metalness:.22,roughness:.16,transparent:true,opacity:.93,side:THREE.DoubleSide});
  const chrome=new THREE.MeshStandardMaterial({color:0xe1e6e8,metalness:.82,roughness:.18});
  const tire=mat(0x111519,.96),alloy=new THREE.MeshStandardMaterial({color:0xd3d9dc,metalness:.72,roughness:.25});
  const lamp=new THREE.MeshStandardMaterial({color:0xfff8e9,emissive:0xffdba0,emissiveIntensity:.025,roughness:.12,metalness:.08,side:THREE.DoubleSide});
  const amber=new THREE.MeshStandardMaterial({color:0xffb34d,emissive:0x7a3e0a,emissiveIntensity:.08,roughness:.25,side:THREE.DoubleSide});
  const red=new THREE.MeshStandardMaterial({color:0xc52d36,emissive:0x37080c,roughness:.25,side:THREE.DoubleSide});
  const tailWhite=mat(0xe5e8e8,.3,.16);
  const interior=mat(0x202a31,.92),seatMat=mat(0x3b454d,.92);
  // One continuous, rounded side silhouette: short nose, sculpted hood, arched roof,
  // sloping rear screen and a distinct raised sedan boot.
  const bodyShape=new THREE.Shape();
  bodyShape.moveTo(-2.18,.42);
  bodyShape.lineTo(-2.22,.65);
  bodyShape.quadraticCurveTo(-2.20,.84,-2.02,.91);
  bodyShape.quadraticCurveTo(-1.66,1.04,-1.30,1.08);
  bodyShape.quadraticCurveTo(-1.16,1.15,-1.05,1.34);
  bodyShape.lineTo(-.87,1.65);
  bodyShape.quadraticCurveTo(-.73,1.84,-.47,1.88);
  bodyShape.lineTo(.48,1.86);
  bodyShape.quadraticCurveTo(.75,1.82,.88,1.62);
  bodyShape.lineTo(1.16,1.25);
  bodyShape.quadraticCurveTo(1.37,1.08,1.68,1.02);
  bodyShape.lineTo(2.03,.91);
  bodyShape.quadraticCurveTo(2.16,.82,2.14,.62);
  bodyShape.lineTo(2.08,.43);
  bodyShape.lineTo(-1.96,.40);
  bodyShape.closePath();
  const shell=new THREE.Mesh(new THREE.ExtrudeGeometry(bodyShape,{
    depth:1.82,bevelEnabled:true,bevelSegments:4,steps:1,bevelSize:.045,bevelThickness:.035
  }),silver);
  shell.position.z=-.91;shell.castShadow=true;shell.receiveShadow=true;g.add(shell);

  function tube(points,radius,material,segments=32){
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,segments,radius,7,false),material);
    mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh);return mesh;
  }
  function sideGlass(points,zSide){
    const shape=new THREE.Shape();shape.moveTo(points[0][0],points[0][1]);
    for(let i=1;i<points.length;i++)shape.lineTo(points[i][0],points[i][1]);
    shape.closePath();
    const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape),glass);
    mesh.position.z=zSide;g.add(mesh);return mesh;
  }
  function quadGlass(points){
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));
    geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo,glass);g.add(mesh);return mesh;
  }
  function frontPanel(points,material,x=-2.24){
    const shape=new THREE.Shape();shape.moveTo(points[0][0],points[0][1]);
    for(let i=1;i<points.length;i++)shape.lineTo(points[i][0],points[i][1]);
    shape.closePath();
    const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape),material);
    mesh.rotation.y=-Math.PI/2;mesh.position.x=x;g.add(mesh);return mesh;
  }
  function rearPanel(points,material,x=2.14){
    const shape=new THREE.Shape();shape.moveTo(points[0][0],points[0][1]);
    for(let i=1;i<points.length;i++)shape.lineTo(points[i][0],points[i][1]);
    shape.closePath();
    const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape),material);
    mesh.rotation.y=Math.PI/2;mesh.position.x=x;g.add(mesh);return mesh;
  }
  function smallBox(w,h,d,material,px,py,pz,round=.025){
    const mesh=new THREE.Mesh(new RoundedBoxGeometry(w,h,d,3,Math.min(round,w*.22,h*.22,d*.22)),material);
    mesh.position.set(px,py,pz);mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh);return mesh;
  }

  // Large swept side windows, black B-pillar and a separate rear quarter glass.
  for(const side of [-1,1]){
    const z=side*.916;
    sideGlass([[-.96,1.46],[-.77,1.72],[-.56,1.78],[.06,1.77],[.04,1.18],[-.82,1.18]],z);
    sideGlass([[.18,1.76],[.55,1.72],[.99,1.34],[.99,1.18],[.18,1.18]],z);
    // Silver A/C pillars and a dark, narrow B-pillar divide the glass cleanly.
    tube([[-.99,1.43,z],[-.78,1.72,z]],.035,silver,12);
    tube([[.12,1.18,z],[.12,1.75,z]],.035,dark,12);
    tube([[1.02,1.18,z],[.86,1.57,z]],.036,silver,12);
    // Window surrounds and the chrome waist line.
    tube([[-.99,1.45,z],[ -.77,1.73,z],[-.55,1.80,z],[.55,1.79,z],[1.02,1.36,z]],.018,chrome,36);
    tube([[-1.98,.86,side*.91],[-1.05,.88,side*.92],[.12,.86,side*.92],[1.95,.83,side*.91]],.014,midSilver,44);
    // Pressed door seams, lower sill, handles and the two subtle side moldings.
    tube([[-.20,.67,side*.924],[-.18,.94,side*.927],[-.16,1.13,side*.922]],.009,dark,16);
    tube([[1.08,.66,side*.922],[1.08,.92,side*.92],[1.07,1.13,side*.915]],.009,dark,16);
    tube([[-1.00,.60,side*.91],[0,.57,side*.92],[1.3,.58,side*.91]],.025,rubber,30);
    tube([[-1.03,.77,side*.925],[0,.75,side*.93],[1.22,.75,side*.925]],.012,midSilver,28);
    for(const hx of [-.52,.62]){
      smallBox(.22,.055,.04,chrome,hx,1.045,side*.928,.018);
      smallBox(.105,.022,.018,dark,hx,1.047,side*.953,.008);
    }
    // Side mirrors have a dark mounting neck and a metallic aerodynamic shell.
    const mirrorStem=new THREE.Mesh(new RoundedBoxGeometry(.16,.10,.10,3,.025),rubber);
    mirrorStem.position.set(-1.00,1.44,side*.98);g.add(mirrorStem);
    const mirror=new THREE.Mesh(new RoundedBoxGeometry(.30,.16,.22,5,.045),silver);
    mirror.position.set(-1.08,1.51,side*1.045);mirror.castShadow=true;g.add(mirror);
    smallBox(.21,.105,.018,glass,-1.09,1.51,side*1.16,.03);
    // Front fender side repeaters.
    smallBox(.13,.065,.035,amber,-1.55,.91,side*.934,.018);
  }

  // Front and rear windscreens are separate sloped panes with dark rubber edges.
  quadGlass([[-1.25,1.17,-.76],[-.91,1.66,-.76],[-.91,1.66,.76],[-1.25,1.17,.76]]);
  quadGlass([[.84,1.65,-.70],[1.20,1.27,-.70],[1.20,1.27,.70],[.84,1.65,.70]]);
  tube([[-1.27,1.16,-.77],[-.93,1.66,-.77],[-.93,1.66,.77],[-1.27,1.16,.77]],.026,rubber,32);
  tube([[.82,1.66,-.71],[1.22,1.26,-.71],[1.22,1.26,.71],[.82,1.66,.71]],.024,rubber,32);
  // Wipers, rear-view mirror, dashboard edge and front seats are visible through the glazing.
  tube([[-1.27,1.19,-.52],[-1.25,1.22,-.12],[-1.26,1.19,.18]],.018,dark,18);
  tube([[-1.28,1.18,.08],[-1.25,1.21,.48],[-1.27,1.18,.63]],.016,dark,18);
  smallBox(1.05,.12,1.42,interior,-.36,1.18,0,.045);
  for(const side of [-1,1]){
    smallBox(.48,.50,.34,seatMat,.43,1.28,side*.37,.07);
    smallBox(.46,.22,.28,seatMat,.48,1.60,side*.37,.07);
  }
  smallBox(.07,.22,.12,dark,-.88,1.52,0,.02);

  // Sculpted bonnet highlights and clearly separated front/rear door panels.
  for(const side of [-1,1]){
    tube([[-2.00,1.00,side*.58],[-1.70,1.055,side*.62],[-1.30,1.10,side*.60],[-1.12,1.18,side*.54]],.018,highlight,24);
    tube([[-1.86,.72,side*.91],[-1.72,.88,side*.918],[-1.45,.94,side*.918]],.012,midSilver,16);
    tube([[1.45,.96,side*.90],[1.78,.91,side*.89],[2.04,.81,side*.86]],.012,highlight,16);
  }
  smallBox(1.12,.055,1.60,highlight,-1.62,1.035,0,.025);
  smallBox(.72,.045,1.58,highlight,1.67,1.015,0,.02);

  // Five-spoke alloy wheels reproduce the broad Chevrolet wheel covers in the photo.
  for(const side of [-1,1]){
    for(const wx of [-1.33,1.30]){
      const wz=side*.89;
      const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.425,.425,.25,48),tire);
      wheel.rotation.x=Math.PI/2;wheel.position.set(wx,.445,wz);wheel.castShadow=true;g.add(wheel);
      const sidewall=new THREE.Mesh(new THREE.CylinderGeometry(.355,.355,.258,48),rubber);
      sidewall.rotation.x=Math.PI/2;sidewall.position.copy(wheel.position);g.add(sidewall);
      const rim=new THREE.Mesh(new THREE.CylinderGeometry(.30,.30,.045,40),alloy);
      rim.rotation.x=Math.PI/2;rim.position.set(wx,.445,side*1.045);g.add(rim);
      const rimEdge=new THREE.Mesh(new THREE.TorusGeometry(.278,.018,8,40),chrome);
      rimEdge.position.set(wx,.445,side*1.071);g.add(rimEdge);
      for(let k=0;k<5;k++){
        const a=k*Math.PI*2/5;
        const spoke=smallBox(.105,.30,.045,highlight,wx+Math.sin(a)*.155,.445+Math.cos(a)*.155,side*1.074,.025);
        spoke.rotation.z=-a;
        const lug=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.025,8),dark);
        lug.rotation.x=Math.PI/2;lug.position.set(wx+Math.sin(a)*.105,.445+Math.cos(a)*.105,side*1.105);g.add(lug);
      }
      const hub=new THREE.Mesh(new THREE.CylinderGeometry(.085,.085,.035,24),chrome);
      hub.rotation.x=Math.PI/2;hub.position.set(wx,.445,side*1.092);g.add(hub);
      // Raised arch lip and a dark inner wheel-well shadow.
      const archShadow=new THREE.Mesh(new THREE.TorusGeometry(.475,.055,8,40,Math.PI),rubber);
      archShadow.position.set(wx,.445,side*.916);g.add(archShadow);
      const archTrim=new THREE.Mesh(new THREE.TorusGeometry(.49,.021,8,40,Math.PI),midSilver);
      archTrim.position.set(wx,.445,side*.935);g.add(archTrim);
    }
  }

  // Front bumper and the Aveo's two-level grille: chrome upper frame, black mesh,
  // gold bow-tie emblem and a broad lower air intake.
  const bumperMat=new THREE.MeshStandardMaterial({color:bodyColor,metalness:.48,roughness:.31,side:THREE.DoubleSide});
  frontPanel([[-.98,.47],[-1.00,.69],[-.90,.91],[-.70,1.00],[.70,1.00],[.90,.91],[1.00,.69],[.98,.47],[.70,.40],[-.70,.40]],bumperMat,-2.225);
  const grilleSilver=new THREE.MeshStandardMaterial({color:0xcdd4d8,metalness:.82,roughness:.20,side:THREE.DoubleSide});
  const grilleDark=new THREE.MeshStandardMaterial({color:0x10171c,metalness:.28,roughness:.55,side:THREE.DoubleSide});
  const grilleMeshMat=mat(0x66727a,.44,.28);
  frontPanel([[-.52,.88],[-.48,1.17],[.48,1.17],[.52,.88]],grilleSilver,-2.245);
  frontPanel([[-.465,.91],[-.425,1.135],[.425,1.135],[.465,.91]],grilleDark,-2.256);
  // Small hexagonal apertures give the upper grille visible depth instead of a flat black slab.
  for(let row=0;row<2;row++)for(let col=0;col<7;col++){
    const cz=-.36+col*.12+(row%2)*.045,cy=1.00+row*.085,rx=.043,ry=.031,pts=[];
    for(let k=0;k<6;k++){const a=Math.PI/3*k;pts.push([cz+Math.cos(a)*rx,cy+Math.sin(a)*ry]);}
    frontPanel(pts,grilleMeshMat,-2.263);
  }
  frontPanel([[-.19,.925],[-.16,1.115],[.16,1.115],[.19,.925]],chrome,-2.274);
  frontPanel([[-.16,.947],[-.135,1.092],[.135,1.092],[.16,.947]],new THREE.MeshStandardMaterial({color:0xd8ad48,metalness:.72,roughness:.23,side:THREE.DoubleSide}),-2.282);
  // Recognisable Chevrolet bow-tie, picked out in gold on the centre badge.
  const bowtie=[
    [-.15,1.026],[-.095,.985],[-.035,1.002],[.035,1.002],[.095,.985],[.15,1.026],
    [.095,1.067],[.035,1.050],[-.035,1.050],[-.095,1.067]
  ];
  frontPanel(bowtie,new THREE.MeshStandardMaterial({color:0xf0c45a,metalness:.78,roughness:.19,side:THREE.DoubleSide}),-2.291);

  // Large swept-back headlamps with separate clear lenses, reflector bowls and amber tips.
  for(const side of [-1,1]){
    const headOutline=[[side*.95,.91],[side*.91,1.15],[side*.76,1.285],[side*.49,1.255],[side*.34,1.17],[side*.36,.99],[side*.57,.90]];
    frontPanel(headOutline,chrome,-2.246);
    const lensShape=[[side*.90,.93],[side*.865,1.145],[side*.755,1.245],[side*.505,1.215],[side*.405,1.15],[side*.42,1.005],[side*.58,.925]];
    frontPanel(lensShape,lamp,-2.264);
    frontPanel([[side*.81,.98],[side*.78,1.17],[side*.68,1.20],[side*.57,1.15],[side*.59,1.01]],highlight,-2.273);
    frontPanel([[side*.48,.965],[side*.47,1.075],[side*.55,1.11],[side*.58,1.00]],amber,-2.278);
    // Deep lower fog-light pockets on both bumper corners.
    frontPanel([[side*.88,.46],[side*.84,.70],[side*.64,.73],[side*.54,.66],[side*.56,.49]],dark,-2.252);
    frontPanel([[side*.82,.49],[side*.79,.66],[side*.66,.68],[side*.60,.63],[side*.62,.51]],chrome,-2.265);
    frontPanel([[side*.78,.52],[side*.75,.64],[side*.67,.65],[side*.63,.61],[side*.65,.53]],lamp,-2.277);
  }
  // Lower grille with fine horizontal ribs, lower lip and a discreet number plate.
  frontPanel([[-.60,.53],[-.56,.80],[.56,.80],[.60,.53],[.45,.48],[-.45,.48]],grilleDark,-2.25);
  for(let i=0;i<5;i++){
    const y=.535+i*.046;
    frontPanel([[-.49,y],[-.44,y+.012],[.44,y+.012],[.49,y]],grilleMeshMat,-2.263);
  }
  frontPanel([[-.30,.43],[-.27,.50],[.27,.50],[.30,.43]],chrome,-2.271);
  frontPanel([[-.245,.442],[-.225,.485],[.225,.485],[.245,.442]],mat(0xe6e8e8,.6,.1),-2.279);

  // Rear lamps, trunk seams, bumper insert and a small roof antenna.
  for(const side of [-1,1]){
    const rearZ=-side;
    rearPanel([[rearZ*.93,.66],[rearZ*.88,.98],[rearZ*.70,1.08],[rearZ*.58,1.00],[rearZ*.62,.65]],red,2.15);
    rearPanel([[rearZ*.86,.74],[rearZ*.78,.94],[rearZ*.70,.98],[rearZ*.67,.77]],tailWhite,2.16);
    rearPanel([[rearZ*.80,.68],[rearZ*.75,.82],[rearZ*.67,.85],[rearZ*.66,.69]],amber,2.17);
  }
  tube([[2.04,.91,-.76],[2.10,.91,0],[2.04,.91,.76]],.014,midSilver,24);
  smallBox(1.48,.14,.08,midSilver,2.11,.48,0,.025);
  smallBox(.48,.105,.035,tailWhite,2.17,.69,0,.018);
  smallBox(.24,.065,.035,chrome,2.19,1.01,0,.018);
  smallBox(.045,.22,.05,dark,.36,1.89,0,.015);

  g.userData.headlampMaterial=lamp;
  collapseStaticModel(g,'ChevroletAveoT300Mesh');
  return g;
}
const nexia=chevroletAveoSedan(10.4,-6.4,0xb6bdc3,1);

// Bin stands beside the bench, farther along toward the road.
const bin=new THREE.Mesh(new THREE.CylinderGeometry(.3,.34,.82,10),benchGreenMat);bin.position.set(12.35,.4,-2.0);scene.add(bin);
const binLid=box(.68,.1,.68,mat(0x2e6542),12.35,.84,-2.0);
// Matching green bench, bin and compacted path opposite the left entrance.
const leftPathX=-12.64;
box(1.9,.05,7.9,pathMat,leftPathX,.012,-3.6);
const leftBench=new THREE.Group();leftBench.position.set(-15.0,0,-4.2);leftBench.rotation.y=1.43;scene.add(leftBench);
// Matching frame; clean aligned seat slats are added below.
const leftBin=new THREE.Mesh(new THREE.CylinderGeometry(.3,.34,.82,10),benchGreenMat);leftBin.position.set(-14.0,.4,-2.65);scene.add(leftBin);
const leftBinLid=box(.68,.1,.68,mat(0x2e6542),-14.0,.84,-2.65);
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
for(const root of [distantHouseBatchRoot,distantPineBatchRoot,edgeFirBatchRoot,groundDecorationBatchRoot,lowShrubBatchRoot,clothesRackBatchRoot,distantGazeboBatchRoot,detailedBinBatchRoot]){
  for(const child of root.children){
    if(child.position && child.position.z < -1.0)child.position.x-=.8;
  }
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
// Two real spotlights follow the car's forward (-X) axis. The visible cone meshes
// are intentionally removed: the light pool is rendered by Three.js illumination only.
const carHeadlightSources=[];
function addNexiaHeadlights(car){
  for(const side of [-1,1]){
    const target=new THREE.Object3D();
    target.position.set(-11,.08,side*1.35);
    car.add(target);
    const spot=new THREE.SpotLight(0xffe6bb,0,17,.19,.82,2);
    spot.position.set(-2.20,.91,side*.62);
    spot.target=target;
    car.add(spot);
    const fill=new THREE.PointLight(0xffe4bd,0,5.2,2);
    fill.position.set(-2.22,.92,side*.62);
    car.add(fill);
    carHeadlightSources.push({spot,fill});
  }
}
addNexiaHeadlights(nexia);
// stairFoundation was already shifted with the staircase in the alignment loop above.
// Keep the shaped approach ribbon aligned with the shifted staircase foot.
rightApproach.position.x-=5.29;
// The right staircase approach follows the shifted stair foot instead of remaining by the old position.
scene.children.find(o=>o.isMesh && Math.abs(o.position.x-9.25)<.02 && Math.abs(o.position.z+3.6)<.02)?.position && (scene.children.find(o=>o.isMesh && Math.abs(o.position.x-9.25)<.02 && Math.abs(o.position.z+3.6)<.02).position.x-=5.29);
// Update path-parent world transforms after all courtyard alignment offsets, then bake
// the edge snow and bootprints into instanced meshes at their final positions.
scene.updateMatrixWorld(true);
buildPathDetailInstances();
 // Removed the stray rectangular block in front of the staircase and the second row of chunky snow mounds.

const lampGroup=new THREE.Group(); lampGroup.position.set(-5.4,0,6.15); scene.add(lampGroup);
const pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.1,4.1,8),mat(0x26394b));pole.position.y=2.05;pole.castShadow=true;lampGroup.add(pole);
const lampHead=new THREE.Mesh(new THREE.CylinderGeometry(.34,.42,.42,10),mat(0x293d50,.42,.42));lampHead.position.y=4.1;lampHead.castShadow=true;lampGroup.add(lampHead);
const lampGlassMaterial=new THREE.MeshStandardMaterial({color:0xc9d2d7,emissive:0xffb94d,emissiveIntensity:.02,transparent:true,opacity:.9});
const lampGlass=new THREE.Mesh(new THREE.CylinderGeometry(.255,.285,.31,12),lampGlassMaterial);lampGlass.position.y=4.05;lampGroup.add(lampGlass);
const lampCap=new THREE.Mesh(new THREE.ConeGeometry(.42,.2,10),mat(0x293d50,.4,.42));lampCap.position.y=4.4;lampGroup.add(lampCap);
const lampBulbMaterial=new THREE.MeshStandardMaterial({color:0xffe4a8,emissive:0xffb94d,emissiveIntensity:.02,roughness:.22});
const lampBulb=new THREE.Mesh(new THREE.SphereGeometry(.12,12,10),lampBulbMaterial);lampBulb.position.y=4.03;lampGroup.add(lampBulb);
const lampGlowMaterial=new THREE.MeshBasicMaterial({color:0xffc66f,transparent:true,opacity:0,depthWrite:false,toneMapped:false});
const lampGlow=new THREE.Mesh(new THREE.SphereGeometry(.48,18,12),lampGlowMaterial);
// Keep the soft bulb core inside the lantern glass; no floating halo around the pole.
lampGlow.position.set(0,4.04,.015);lampGlow.scale.set(.18,.18,.18);lampGroup.add(lampGlow);
const lampLight=new THREE.PointLight(0xffd49a,0,10,2);lampLight.position.set(0,3.8,0);lampGroup.add(lampLight);
const lampSpotTarget=new THREE.Object3D();
lampSpotTarget.position.set(-5.4,.03,10.4);
scene.add(lampSpotTarget);
const lampSpotLight=new THREE.SpotLight(0xffd49a,0,13,Math.PI*.25,.82,2);
lampSpotLight.position.set(0,3.8,0);
lampSpotLight.target=lampSpotTarget;
lampGroup.add(lampSpotLight);
// The real point and spot lights illuminate surfaces; no visible beam mesh is used.
// A matching roadside lamp stands near the right-side firs.
const additionalLampSources=[];
function addRoadsideLamp(x,z){
  const group=new THREE.Group();
  group.position.set(x,0,z);group.name='RightRoadsideLamp';scene.add(group);
  const metal=mat(0x26394b,.42,.3),glassMat=new THREE.MeshStandardMaterial({
    color:0xc9d2d7,emissive:0xffc36f,emissiveIntensity:.02,transparent:true,opacity:.9
  });
  const bulbMat=new THREE.MeshStandardMaterial({
    color:0xffe4a8,emissive:0xffb94d,emissiveIntensity:.02,roughness:.22
  });
  const poleMesh=new THREE.Mesh(new THREE.CylinderGeometry(.07,.1,4.1,8),metal);
  poleMesh.position.y=2.05;poleMesh.castShadow=true;group.add(poleMesh);
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(.34,.42,.42,10),metal);
  cap.position.y=4.1;cap.castShadow=true;group.add(cap);
  const glassMesh=new THREE.Mesh(new THREE.CylinderGeometry(.255,.285,.31,12),glassMat);
  glassMesh.position.y=4.05;group.add(glassMesh);
  const roof=new THREE.Mesh(new THREE.ConeGeometry(.42,.2,10),metal);
  roof.position.y=4.4;group.add(roof);
  const bulb=new THREE.Mesh(new THREE.SphereGeometry(.12,12,10),bulbMat);
  bulb.position.y=4.03;group.add(bulb);
  const glowMat=new THREE.MeshBasicMaterial({color:0xffc66f,transparent:true,opacity:0,depthWrite:false,toneMapped:false});
  const innerGlow=new THREE.Mesh(new THREE.SphereGeometry(.48,18,12),glowMat);
  innerGlow.position.set(0,4.04,.015);innerGlow.scale.set(.18,.18,.18);group.add(innerGlow);
  const point=new THREE.PointLight(0xffd49a,0,10,2);
  point.position.set(0,3.8,0);group.add(point);
  const target=new THREE.Object3D();
  target.position.set(0,.03,4.25);group.add(target);
  const spot=new THREE.SpotLight(0xffd49a,0,13,Math.PI*.25,.82,2);
  spot.position.set(0,3.8,0);spot.target=target;group.add(spot);
  additionalLampSources.push({point,spot,glassMat,bulbMat,glowMat});
  return group;
}
const roadsideLampNear=addRoadsideLamp(15.8,6.05);
// Second far-side lantern, beyond the road on the right, illuminating the tree-side pavement.
const roadsideLampFar=addRoadsideLamp(15.8,-.55);

// Brawl-style character art direction: oversized expressive heads, compact bodies,
 // clean layered clothing, rounded silhouettes and deliberately separated parts.
const skinMat=mat(0xd99b78,.72), skinShade=mat(0xb8755b,.78);
const eyeMat=mat(0x263039,.42), shirtWhite=mat(0xf5f2e9,.72);
function sphere(parent,r,material,x,y,z,sx=1,sy=1,sz=1){
  const m=new THREE.Mesh(getSphereGeometry(r,28,20),material);
  m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;parent.add(m);return m;
}
function limb(parent,a,b,r,material){
  const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),dir=new THREE.Vector3().subVectors(B,A);
  const m=new THREE.Mesh(new THREE.CapsuleGeometry(r,Math.max(.04,dir.length()-r*1.5),8,16),material);
  m.position.copy(A).add(B).multiplyScalar(.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());
  m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
function makeLoftY(sections,material,segments=48,closed=true){
  const vertices=[],indices=[];
  for(const section of sections){
    const [y,rx,rz,cx=0,cz=0]=section;
    for(let i=0;i<segments;i++){const a=i/segments*Math.PI*2;vertices.push(cx+Math.cos(a)*rx,y,cz+Math.sin(a)*rz);}
  }
  for(let row=0;row<sections.length-1;row++)for(let i=0;i<segments;i++){
    const a=row*segments+i,b=row*segments+(i+1)%segments,d=(row+1)*segments+i,e=(row+1)*segments+(i+1)%segments;
    indices.push(a,d,b,b,d,e);
  }
  if(closed){const bottom=vertices.length/3;vertices.push(0,sections[0][0],0);const top=vertices.length/3;vertices.push(0,sections.at(-1)[0],0);
    for(let i=0;i<segments;i++){indices.push(bottom,i,(i+1)%segments);const base=(sections.length-1)*segments;indices.push(top,base+(i+1)%segments,base+i);}}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,material);mesh.castShadow=true;mesh.receiveShadow=true;return mesh;
}
function makeSweptTube(points,radius,material,radial=14){
  const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),steps=Math.max(18,points.length*8),vertices=[],indices=[];
  for(let i=0;i<=steps;i++){const t=i/steps,p=curve.getPointAt(t),tan=curve.getTangentAt(t).normalize(),ref=Math.abs(tan.z)<.88?new THREE.Vector3(0,0,1):new THREE.Vector3(0,1,0),u=new THREE.Vector3().crossVectors(tan,ref).normalize(),v=new THREE.Vector3().crossVectors(tan,u).normalize(),taper=.9+.1*Math.sin(Math.PI*t);
    for(let j=0;j<radial;j++){const a=j/radial*Math.PI*2,off=u.clone().multiplyScalar(Math.cos(a)*radius*taper).add(v.clone().multiplyScalar(Math.sin(a)*radius*taper));vertices.push(p.x+off.x,p.y+off.y,p.z+off.z);}}
  for(let i=0;i<steps;i++)for(let j=0;j<radial;j++){const a=i*radial+j,b=i*radial+(j+1)%radial,d=(i+1)*radial+j,e=(i+1)*radial+(j+1)%radial;indices.push(a,b,d,b,e,d);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();const mesh=new THREE.Mesh(geo,material);mesh.castShadow=true;mesh.receiveShadow=true;return mesh;
}
function makeTaperedHairStrand(points,radius,material,radial=9){
  const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  const steps=Math.max(18,points.length*10),frames=curve.computeFrenetFrames(steps,false),vertices=[],indices=[];
  for(let i=0;i<=steps;i++){
    const t=i/steps,p=curve.getPointAt(t);
    const taper=.08+.92*Math.pow(Math.max(0,Math.sin(Math.PI*t)),.48);
    const r=radius*taper*(.96+.04*Math.sin(t*Math.PI*5));
    for(let j=0;j<radial;j++){
      const a=j/radial*Math.PI*2;
      const offset=frames.normals[i].clone().multiplyScalar(Math.cos(a)*r)
        .add(frames.binormals[i].clone().multiplyScalar(Math.sin(a)*r));
      vertices.push(p.x+offset.x,p.y+offset.y,p.z+offset.z);
    }
  }
  for(let i=0;i<steps;i++)for(let j=0;j<radial;j++){
    const a=i*radial+j,b=i*radial+(j+1)%radial,d=(i+1)*radial+j,e=(i+1)*radial+(j+1)%radial;
    indices.push(a,b,d,b,e,d);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,material);mesh.castShadow=true;mesh.receiveShadow=true;return mesh;
}
// A small hand-built snowman adds a friendly landmark to the right snowbank.
function createSnowman(x,z){
  const group=new THREE.Group();group.name='SnowmanDecoration';group.position.set(x,0,z);scene.add(group);
  const snow=MATERIALS_SNOW();
  const coal=mat(0x243b4c,.78),carrot=mat(0xf28a35,.62),scarf=mat(0xe85a70,.72);
  const scarfLight=mat(0xffc7a2,.78),twig=mat(0x75513b,.92),hat=mat(0x24415c,.58);
  const bottom=sphere(group,.52,snow,0,.53,0,1,.95,.9);
  const middle=sphere(group,.37,snow,0,1.24,0,1,.92,.9);
  const head=sphere(group,.255,snow,0,1.82,.015,1,.98,.92);
  // A soft hat with a bright red band and pom-pom.
  const brim=new THREE.Mesh(new THREE.CylinderGeometry(.32,.32,.075,24),hat);
  brim.position.set(0,2.045,.01);group.add(brim);
  const crown=new THREE.Mesh(new THREE.CylinderGeometry(.205,.235,.32,20),hat);
  crown.position.set(0,2.23,.01);group.add(crown);
  sphere(group,.07,scarf,0,2.42,.01,1,1,1);
  const hatBand=new THREE.Mesh(new THREE.CylinderGeometry(.218,.218,.065,20),scarf);
  hatBand.position.set(0,2.12,.01);group.add(hatBand);
  // Scarf ring and one loose end.
  const neckWrap=new THREE.Mesh(new THREE.TorusGeometry(.34,.075,10,32),scarf);
  neckWrap.rotation.x=Math.PI/2;neckWrap.position.set(0,1.50,.01);group.add(neckWrap);
  const scarfTail=new THREE.Mesh(new RoundedBoxGeometry(.16,.42,.09,5,.045),scarf);
  scarfTail.position.set(.22,1.30,.29);scarfTail.rotation.z=-.16;group.add(scarfTail);
  for(let i=0;i<3;i++){
    const stitch=makeSweptTube([[.145,1.39-i*.09,.34],[.24,1.39-i*.09,.34]],.009,scarfLight,6);
    group.add(stitch);
  }
  // Eyes with tiny catchlights, a tapered carrot nose and a dotted smile.
  for(const side of [-1,1]){
    sphere(group,.035,coal,side*.09,1.86,.236,1,1,.5);
    sphere(group,.010,mat(0xffffff,.2),side*.09-.009,1.875,.25,.8,.8,.5);
    sphere(group,.045,mat(0xf2a4a4,.85),side*.17,1.72,.205,1.25,.42,.28);
  }
  const nose=new THREE.Mesh(new THREE.ConeGeometry(.055,.28,8),carrot);
  nose.rotation.x=Math.PI/2;nose.position.set(0,1.79,.31);group.add(nose);
  for(let i=0;i<5;i++){
    const a=Math.PI+(i/4)*Math.PI;
    sphere(group,.012,coal,Math.cos(a)*.10,1.70+Math.sin(a)*.035,.23,1,.85,.7);
  }
  for(const y of [1.32,1.12,.91]){
    sphere(group,.042,coal,0,y,.345,1,1,.55);
  }
  // Twig arms angle upward as if the snowman is waving.
  for(const side of [-1,1]){
    group.add(makeSweptTube([
      [side*.30,1.30,.02],[side*.48,1.40,.01],[side*.64,1.52,.04]
    ],.035,twig,9));
    group.add(makeSweptTube([
      [side*.55,1.47,.035],[side*.58,1.62,.03]
    ],.018,twig,7));
    group.add(makeSweptTube([
      [side*.54,1.48,.035],[side*.70,1.50,.02]
    ],.018,twig,7));
  }
  // A little snow pile blends the decoration into the courtyard.
  const base=new THREE.Mesh(new THREE.SphereGeometry(.72,18,12),snow);
  base.position.set(0,.12,-.01);base.scale.set(1,.22,.78);group.add(base);
  return group;
}
function MATERIALS_SNOW(){return mat(0xf7fbff,.92);}
createSnowman(15.3,-12.1);

function makeHairCap(material){
  const rings=30,segments=72,vertices=[],indices=[];
  for(let row=0;row<=rings;row++){
    const t=row/rings;
    for(let col=0;col<segments;col++){
      const phi=col/segments*Math.PI*2;
      const front=Math.max(0,Math.cos(phi));
      const back=Math.max(0,-Math.cos(phi));
      const thetaMax=1.34+.58*(1-front)+.24*back;
      const theta=.004+t*thetaMax;
      const sn=Math.sin(theta);
      vertices.push(.465*sn*Math.sin(phi),.035+.575*Math.cos(theta),-.018+.345*sn*Math.cos(phi));
    }
  }
  for(let row=0;row<rings;row++)for(let col=0;col<segments;col++){
    const a=row*segments+col,b=row*segments+(col+1)%segments,d=(row+1)*segments+col,e=(row+1)*segments+(col+1)%segments;
    indices.push(a,d,b,b,d,e);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  const cap=new THREE.Mesh(geo,material);cap.castShadow=true;cap.receiveShadow=true;return cap;
}
function addUnifiedCharacterMesh(parent,parts,name,materialOptions={}){
  const geometries=[];
  for(const part of parts){
    const geometry=part.mesh.geometry.clone();
    part.mesh.updateMatrix();
    geometry.applyMatrix4(part.mesh.matrix);
    if(geometry.groups?.length)geometry.clearGroups();
    const positions=geometry.attributes.position;
    const base=new THREE.Color(part.color);
    const highlight=base.clone().lerp(new THREE.Color(0xffffff),.14);
    const colors=new Float32Array(positions.count*3);
    for(let i=0;i<positions.count;i++){
      const y=positions.getY(i);
      const vertical=THREE.MathUtils.clamp((y+.18)*.62,0,1);
      const shine=materialOptions.subtleHighlights===false?0:(.035+vertical*.12);
      const c=base.clone().lerp(highlight,shine);
      colors[i*3]=c.r;colors[i*3+1]=c.g;colors[i*3+2]=c.b;
    }
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
    geometries.push(geometry);
    part.mesh.geometry.dispose();
  }
  const combined=mergeGeometries(geometries,false);
  geometries.forEach(geometry=>geometry.dispose());
  if(!combined)throw new Error('Не удалось объединить геометрию модели: '+name);
  combined.computeVertexNormals();
  combined.computeBoundingSphere();
  const material=new THREE.MeshPhysicalMaterial({
    color:0xffffff,vertexColors:true,roughness:materialOptions.roughness??.5,
    metalness:0,clearcoat:materialOptions.clearcoat??.2,clearcoatRoughness:.4
  });
  const mesh=new THREE.Mesh(combined,material);
  mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}
function createCharacter(kind){
  const girl=kind==='milanka',root=new THREE.Group();
  root.name=girl?'MilankaRoot':'NikitkaRoot';
  root.position.set(0,0,4);root.scale.setScalar(1.13);scene.add(root);
  const M=(color,rough=.72,metal=0,clear=.06)=>new THREE.MeshPhysicalMaterial({
    color,roughness:rough,metalness:metal,clearcoat:clear,clearcoatRoughness:.35
  });
  const materials={
    skin:M(girl?0xe9b99c:0xe0aa89,.82,0,.025),
    skinShade:M(girl?0xc68a72:0xb97861,.86),
    skinLight:M(girl?0xf3cdb3:0xf0c1a0,.8),
    hair:M(girl?0xb98a55:0x98633f,.5,0,.22),
    hairLight:M(girl?0xe0b778:0xc38a59,.43,0,.3),
    hairDark:M(girl?0x805a37:0x63422f,.58),
    shirt:M(0xfaf8f1,.84),
    shirtShade:M(0xdce3e5,.82),
    tie:M(0x171b24,.55,.04,.12),
    pants:M(0x252b35,.82),
    shoe:M(girl?0xfaf8f0:0x202631,.48,.08,.28),
    shoeLight:M(0xffffff,.42,.02,.15),
    sole:M(0xc9cdd0,.75),
    pink:M(0xe7a6bf,.7),
    pinkLight:M(0xf5c9d8,.68),
    pinkDark:M(0xc77d9a,.68),
    ivory:M(0xfff8ec,.82),
    skirt:M(0xf9f4e9,.9),
    skirtShade:M(0xd9d3c8,.9),
    eyeWhite:M(0xffffff,.24,0,.18),
    iris:M(girl?0x78949a:0x66869a,.28,0,.22),
    irisDark:M(0x3c596a,.32),
    pupil:M(0x17202b,.18,0,.25),
    white:M(0xffffff,.16,0,.25),
    brow:M(girl?0x8a6547:0x714b32,.66),
    blush:M(0xe88e91,.9),
    mouth:M(0x793d43,.72),
    lip:M(0xc87e7b,.65),
    glasses:M(0xd58ca8,.28,.12,.48),
    pearl:M(0xfff0d2,.22,.1,.35),
    seam:M(girl?0xc77e9c:0xd3dce0,.86),
    shoeAccent:M(girl?0xd4dce0:0x9299a1,.58,.12)
  };
  const torso=new THREE.Group();torso.name='TorsoPivot';torso.position.y=1.05;root.add(torso);
  const torsoSections=[[-.43,.22,.145],[-.36,.30,.18],[-.12,.345,.195],[.15,.33,.185],[.35,.265,.15]];
  let body;
  if(girl){
    // One continuous cardigan shell. The ivory blouse is a vertex-colour inset on the same surface,
    // not a stack of overlapping rounded boxes and lapel plates.
    const cardiganMaterial=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.78});
    body=makeLoftY(torsoSections,cardiganMaterial,64);
    const position=body.geometry.attributes.position;
    const colors=new Float32Array(position.count*3);
    const pinkColor=materials.pink.color,ivoryColor=materials.ivory.color;
    const ringCount=torsoSections.length,segments=64;
    for(let i=0;i<position.count;i++){
      let color=pinkColor;
      if(i<ringCount*segments){
        const row=Math.floor(i/segments),col=i%segments;
        const angle=col/segments*Math.PI*2;
        const front=Math.sin(angle)>.84 && Math.abs(Math.cos(angle))<.235;
        const y=torsoSections[row][0];
        if(front && y>-.31 && y<.36)color=ivoryColor;
      }
      colors[i*3]=color.r;colors[i*3+1]=color.g;colors[i*3+2]=color.b;
    }
    body.geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  }else{
    // The shirt itself is the full torso mesh; the separate front shell is removed.
    body=makeLoftY(torsoSections,materials.shirt,64);
  }
  body.name=girl?'UnifiedCardiganAndBlouse':'UnifiedShirt';
  body.position.y=-.015;torso.add(body);
  if(girl){
    // Only the small sewn details remain separate from the continuous garment.
    for(let i=0;i<4;i++)sphere(torso,.021,materials.pearl,.012,.16-i*.12,.224,.82,.82,.48);
    for(let i=0;i<11;i++){
      const a=Math.PI+(i/10)*Math.PI;
      sphere(torso,.018,materials.pearl,Math.cos(a)*.205,.365+Math.sin(a)*.055,.16+Math.cos(a)*.015);
    }
  }else{
    const collarShape=new THREE.Shape();
    collarShape.moveTo(0,.12);collarShape.lineTo(.13,.22);collarShape.lineTo(.09,-.03);collarShape.lineTo(.015,-.14);collarShape.closePath();
    const collarGeometry=new THREE.ShapeGeometry(collarShape);
    const collarL=new THREE.Mesh(collarGeometry,materials.shirt);
    collarL.position.set(-.12,.29,.185);collarL.material.side=THREE.DoubleSide;torso.add(collarL);
    const collarR=new THREE.Mesh(collarGeometry.clone(),materials.shirt);
    collarR.position.set(.12,.29,.185);collarR.scale.x=-1;collarR.material.side=THREE.DoubleSide;torso.add(collarR);
    const tieShape=new THREE.Shape();
    tieShape.moveTo(-.055,.29);tieShape.lineTo(.055,.29);tieShape.lineTo(.085,-.25);tieShape.lineTo(0,-.35);tieShape.lineTo(-.085,-.25);tieShape.closePath();
    const tie=new THREE.Mesh(new THREE.ShapeGeometry(tieShape),materials.tie);
    tie.name='BlackTie';tie.position.set(0,.005,.213);tie.material.side=THREE.DoubleSide;torso.add(tie);
    const knot=new THREE.Mesh(new RoundedBoxGeometry(.13,.12,.065,4,.028),materials.tie);
    knot.position.set(0,.30,.205);torso.add(knot);
    for(let y=-.2;y<.23;y+=.17)sphere(torso,.012,materials.shirtShade,0,y,.205,.8,.8,.5);
    const pocketShape=new THREE.Shape();
    pocketShape.moveTo(0,0);pocketShape.lineTo(.13,0);pocketShape.lineTo(.13,-.13);pocketShape.lineTo(0,-.13);pocketShape.closePath();
    const pocket=new THREE.Mesh(new THREE.ShapeGeometry(pocketShape),materials.shirtShade);
    pocket.position.set(.19,.13,.205);pocket.material.side=THREE.DoubleSide;torso.add(pocket);
  }
  const neck=new THREE.Mesh(new THREE.CylinderGeometry(.12,.145,.22,28),materials.skin);
  neck.position.set(0,.405,.005);neck.castShadow=true;torso.add(neck);
  const neckShadow=new THREE.Mesh(new THREE.TorusGeometry(.117,.012,8,28),materials.skinShade);
  neckShadow.rotation.x=Math.PI/2;neckShadow.position.set(0,.315,0);torso.add(neckShadow);
  const arms=[];
  for(const side of [-1,1]){
    const arm=new THREE.Group();arm.name=(side<0?'Left':'Right')+'ArmPivot';
    arm.position.set(side*.34,.24,.005);torso.add(arm);
    const upper=new THREE.Mesh(new THREE.CapsuleGeometry(.12,.30,10,20),girl?materials.pink:materials.shirt);
    upper.position.set(side*.025,-.18,0);upper.rotation.z=side*-.10;upper.castShadow=true;arm.add(upper);
    const elbow=sphere(arm,.105,girl?materials.pink:materials.shirt,side*.035,-.34,.005,.96,1,.95);
    elbow.material=girl?materials.pink:materials.shirt;
    const cuff=new THREE.Mesh(new RoundedBoxGeometry(.18,.09,.17,5,.035),girl?materials.pinkLight:materials.shirtShade);
    cuff.position.set(side*.04,-.425,.012);arm.add(cuff);
    // Smaller palms and short, tapered fingers keep the hands in proportion with the character.
    sphere(arm,.086,materials.skin,side*.048,-.565,.045,.94,1.02,.82);
    arm.add(makeSweptTube([[side*.095,-.55,.105],[side*.125,-.59,.12],[side*.12,-.635,.105]],.024,materials.skin,8));
    for(let f=0;f<4;f++){
      const fx=side*.048+(f-1.5)*.032;
      const finger=new THREE.Mesh(new THREE.CapsuleGeometry(.018,.045,5,8),materials.skin);
      finger.position.set(fx,-.645,.105);finger.rotation.z=(f-1.5)*.055;arm.add(finger);
    }
    collapseStaticModel(arm,arm.name+'Mesh');
    arms.push(arm);
  }
  const head=new THREE.Group();head.name='HeadPivot';head.position.set(0,2.0,0);head.scale.set(1.04,1.045,1.02);root.add(head);
  // Smooth face with a narrower jaw, soft cheek volume and clean silhouette.
  head.add(makeLoftY([[-.49,.18,.16],[-.43,.29,.225],[-.25,.385,.285],[.015,.43,.315],[.25,.40,.29],[.42,.32,.235],[.51,.19,.15]],materials.skin,72));
  for(const side of [-1,1]){
    const ear=sphere(head,.105,materials.skin,side*.426,-.015,0,.7,1.18,.72);
    sphere(head,.052,materials.skinShade,side*.45,-.02,.058,.7,1.08,.32);
    sphere(head,.026,materials.skinLight,side*.445,.005,.074,.65,.8,.28);
  }
  // Nikitka keeps the previous short swept hairstyle. Milanka gets a close-fitting cap,
  // two long side locks and a raised side fringe, all merged into one finished hair mesh.
  if(!girl){
    const hairParts=[{mesh:makeHairCap(materials.hair),color:0x98633f}];
    hairParts.push(
      {mesh:makeTaperedHairStrand([
        [-.34,.43,.09],[-.22,.43,.235],[.00,.38,.30],[.22,.29,.28],[.34,.20,.20]
      ],.105,materials.hair,12),color:0x98633f},
      {mesh:makeTaperedHairStrand([
        [-.37,.22,.025],[-.43,.04,.055],[-.41,-.14,.04],[-.37,-.23,.015]
      ],.064,materials.hair,10),color:0x98633f},
      {mesh:makeTaperedHairStrand([
        [.37,.22,.025],[.43,.04,.055],[.41,-.14,.04],[.37,-.23,.015]
      ],.064,materials.hair,10),color:0x98633f},
      {mesh:makeTaperedHairStrand([
        [-.24,.49,-.02],[-.08,.57,.035],[.12,.55,.13],[.28,.45,.19]
      ],.075,materials.hair,11),color:0x98633f},
      {mesh:makeTaperedHairStrand([
        [-.25,.55,.02],[-.12,.52,.17],[.04,.47,.24]
      ],.014,materials.hairLight,7),color:0xc38a59},
      {mesh:makeTaperedHairStrand([
        [.02,.58,.02],[.17,.52,.15],[.27,.43,.21]
      ],.012,materials.hairLight,7),color:0xc38a59}
    );
    addUnifiedCharacterMesh(head,hairParts,'NikitkaUnifiedHair',{roughness:.49,clearcoat:.28});
  }else{
    const hairParts=[{mesh:makeHairCap(materials.hair),color:0xb98a55}];
    // Long hair follows the temples and cheek line, staying outside the eye sockets.
    hairParts.push(
      {mesh:makeTaperedHairStrand([
        [-.285,.36,-.015],[-.385,.20,.045],[-.435,-.08,.075],
        [-.425,-.39,.075],[-.365,-.70,.045],[-.315,-.86,-.005]
      ],.105,materials.hair,14),color:0xb98a55},
      {mesh:makeTaperedHairStrand([
        [.285,.36,-.015],[.385,.20,.045],[.435,-.08,.075],
        [.425,-.39,.075],[.365,-.70,.045],[.315,-.86,-.005]
      ],.105,materials.hair,14),color:0xb98a55},
      // A low, smooth side-swept lock rests on the crown above the eyebrows.
      {mesh:makeTaperedHairStrand([
        [-.31,.43,.045],[-.23,.405,.21],[-.08,.385,.292],
        [.10,.365,.292],[.25,.325,.235]
      ],.067,materials.hair,12),color:0xb98a55},
      // Fine highlights follow the hair flow without crossing the forehead or eyes.
      {mesh:makeTaperedHairStrand([
        [-.27,.49,.09],[-.16,.47,.245],[.015,.435,.307],[.16,.39,.286]
      ],.012,materials.hairLight,7),color:0xe0b778},
      {mesh:makeTaperedHairStrand([
        [.02,.55,.04],[.17,.50,.17],[.29,.39,.205]
      ],.011,materials.hairLight,7),color:0xe0b778}
    );
    addUnifiedCharacterMesh(head,hairParts,'MilankaUnifiedHair',{roughness:.49,clearcoat:.28});
  }
  const face={eyes:[],brows:[],cheeks:[],mouthLine:null,mouthOpen:null,lowerLip:null};
  // Large glassy eyes have layered irises, limbal rings, clear catchlights and soft lids.
  for(const x of [-.185,.185]){
    const eye=new THREE.Group();eye.position.set(x,.055,.292);head.add(eye);
    const socket=new THREE.Mesh(new THREE.SphereGeometry(.132,32,24),materials.skinShade);
    socket.scale.set(1.18,.92,.34);socket.position.z=-.004;eye.add(socket);
    const white=new THREE.Mesh(new THREE.SphereGeometry(.116,32,24),materials.eyeWhite);
    white.scale.set(1.08,.88,.48);white.position.z=.018;eye.add(white);
    const irisRing=new THREE.Mesh(new THREE.SphereGeometry(.068,28,20),materials.irisDark);
    irisRing.scale.set(1,1,.48);irisRing.position.set(0,-.004,.074);eye.add(irisRing);
    const iris=new THREE.Mesh(new THREE.SphereGeometry(.057,28,20),materials.iris);
    iris.scale.set(1,1,.5);iris.position.set(0,-.004,.083);eye.add(iris);
    const irisCore=new THREE.Mesh(new THREE.SphereGeometry(.038,20,16),M(girl?0x435f68:0x364d61,.25,0,.2));
    irisCore.scale.set(1,1,.48);irisCore.position.set(0,-.004,.097);eye.add(irisCore);
    const pupil=new THREE.Mesh(new THREE.SphereGeometry(.031,24,18),materials.pupil);
    pupil.scale.set(1,1,.5);pupil.position.set(0,-.004,.108);eye.add(pupil);
    eye.userData.gazeParts=[irisRing,iris,irisCore,pupil];
    sphere(eye,.019,materials.white,-.020,.027,.128,.85,.85,.5);
    sphere(eye,.008,materials.white,.025,-.022,.129,.9,.9,.5);
    const upper=makeSweptTube([[-.12,.005,.018],[-.09,.088,.035],[0,.112,.04],[.09,.088,.035],[.12,.005,.018]],.014,materials.skinShade,10);
    eye.add(upper);
    const lower=makeSweptTube([[-.11,-.018,.02],[0,-.094,.035],[.11,-.018,.02]],.009,materials.skinLight,8);
    eye.add(lower);
    face.eyes.push(eye);
    const brow=new THREE.Group();brow.position.set(x,.205,.30);head.add(brow);
    brow.add(makeTaperedHairStrand([[-.105,-.005,0],[-.05,.034,.012],[.02,.043,.012],[.105,.008,0]],.027,materials.brow,9));
    face.brows.push(brow);
    const cheek=sphere(head,.082,materials.blush,x*1.52,-.17,.275,1.4,.48,.18);
    cheek.material=materials.blush;cheek.material.transparent=true;cheek.material.opacity=.16;face.cheeks.push(cheek);
    if(girl){
      for(let k=0;k<3;k++){
        const lash=makeSweptTube([[.085+k*.012,.082-k*.018,.047],[.112+k*.009,.105-k*.018,.045],[.132+k*.008,.12-k*.018,.035]],.008,materials.brow,6);
        eye.add(lash);
      }
    }
  }
  // Nose bridge, rounded tip and tiny nostril shading give the face more dimension.
  head.add(makeSweptTube([[0,.015,.295],[0,-.055,.35],[0,-.105,.378]],.034,materials.skinLight,12));
  sphere(head,.055,materials.skin,0,-.112,.377,1.0,.76,.76);
  for(const side of [-1,1])sphere(head,.012,materials.skinShade,side*.028,-.135,.391,.8,.65,.45);
  const mouthLine=new THREE.Group();mouthLine.position.set(0,-.275,.305);
  mouthLine.add(makeSweptTube([[-.105,0,0],[-.06,-.035,.012],[0,-.042,.016],[.06,-.035,.012],[.105,0,0]],.016,materials.mouth,10));
  head.add(mouthLine);face.mouthLine=mouthLine;
  const mouthOpen=new THREE.Mesh(new THREE.SphereGeometry(.066,24,18),materials.mouth);
  mouthOpen.position.set(0,-.29,.315);mouthOpen.scale.set(1.18,1.08,.28);mouthOpen.visible=false;head.add(mouthOpen);face.mouthOpen=mouthOpen;
  const lowerLip=new THREE.Group();lowerLip.position.set(0,-.355,.315);
  lowerLip.add(makeSweptTube([[-.06,0,0],[0,-.012,.01],[.06,0,0]],.014,materials.lip,8));
  lowerLip.visible=false;head.add(lowerLip);face.lowerLip=lowerLip;
  if(girl){
    // Soft rose-pink rounded glasses with distinct bridge and temples.
    for(const x of [-.185,.185]){
      const framePoints=[[-.125,.065,.0],[-.105,.105,.0],[0,.115,.0],[.105,.105,.0],[.125,.065,.0],[.125,-.055,.0],[.09,-.09,.0],[0,-.10,.0],[-.09,-.09,.0],[-.125,-.055,.0],[-.125,.065,.0]];
      head.add(makeSweptTube(framePoints.map(p=>[p[0]+x,p[1]+.055,.403]),.014,materials.glasses,10));
      const lens=new THREE.Mesh(new THREE.SphereGeometry(.116,28,20),new THREE.MeshPhysicalMaterial({
        color:0xdff4ff,transparent:true,opacity:.10,roughness:.08,metalness:.05,clearcoat:1,depthWrite:false
      }));
      lens.position.set(x,.055,.365);lens.scale.set(1.07,.9,.08);head.add(lens);
      head.add(makeSweptTube([[x-.12,.055,.403],[x-.17,.04,.405],[x-.205,.015,.37]],.012,materials.glasses,8));
    }
    head.add(makeSweptTube([[-.06,.105,.405],[0,.125,.425],[.06,.105,.405]],.016,materials.glasses,10));
    for(let i=0;i<5;i++){
      const freckle=sphere(head,.008,materials.skinShade,-.25+i*.025,-.20+(i%2)*.018,.294,.9,.8,.35);
      freckle.material.transparent=true;freckle.material.opacity=.28;
    }
  }else{
    // A few very subtle freckles keep the face lively without changing its identity.
    for(let i=0;i<5;i++){
      const x=-.075+i*.037;
      const freckle=sphere(head,.0065,materials.skinShade,x,-.16+(i%2)*.018,.303,.9,.8,.35);
      freckle.material.transparent=true;freckle.material.opacity=.2;
    }
  }
  const legs=[];
  for(const side of [-1,1]){
    const leg=new THREE.Group();leg.name=(side<0?'Left':'Right')+'LegPivot';
    leg.position.set(side*.185,.72,0);root.add(leg);
    const thigh=new THREE.Mesh(new THREE.CapsuleGeometry(girl?.105:.135,.34,10,18),girl?materials.skin:materials.pants);
    thigh.position.y=-.205;thigh.castShadow=true;thigh.receiveShadow=true;leg.add(thigh);
    if(girl){
      const knee=sphere(leg,.088,materials.skin,0,-.34,.005,1,.92,.88);knee.material=materials.skin;
      const sock=new THREE.Mesh(new THREE.CylinderGeometry(.085,.09,.16,24),materials.ivory);sock.position.y=-.455;leg.add(sock);
      for(let k=0;k<2;k++){
        const rib=new THREE.Mesh(new THREE.TorusGeometry(.085,.006,6,24),materials.seam);
        rib.rotation.x=Math.PI/2;rib.position.set(0,-.405-k*.025,0);leg.add(rib);
      }
    }else{
      const crease=makeSweptTube([[-.055,-.08,.11],[-.035,-.25,.125],[-.05,-.38,.105]],.008,materials.shirtShade,7);
      leg.add(crease);
    }
    const shoeBody=new THREE.Mesh(new RoundedBoxGeometry(girl?.30:.33,.18,girl?.43:.47,6,.075),materials.shoe);
    shoeBody.position.set(0,-.54,.115);shoeBody.castShadow=true;shoeBody.receiveShadow=true;leg.add(shoeBody);
    const sole=new THREE.Mesh(new RoundedBoxGeometry(girl?.315:.345,.055,girl?.45:.49,5,.02),materials.sole);
    sole.position.set(0,-.635,.12);leg.add(sole);
    if(girl){
      const toeCap=new THREE.Mesh(new RoundedBoxGeometry(.23,.075,.16,5,.045),materials.shoeLight);
      toeCap.position.set(0,-.52,.265);leg.add(toeCap);
      for(let k=0;k<3;k++){
        const lace=makeSweptTube([[-.065,-.49+k*.035,.12+k*.045],[0,-.475+k*.035,.14+k*.045],[.065,-.49+k*.035,.12+k*.045]],.008,materials.shoeAccent,6);
        leg.add(lace);
      }
      const stripe=makeSweptTube([[side*.145,-.52,.02],[side*.15,-.54,.14],[side*.12,-.55,.23]],.012,materials.shoeAccent,7);
      leg.add(stripe);
    }else{
      for(let k=0;k<3;k++){
        const lace=makeSweptTube([[-.07,-.50+k*.025,.11+k*.045],[0,-.485+k*.025,.13+k*.045],[.07,-.50+k*.025,.11+k*.045]],.007,materials.shoeAccent,6);
        leg.add(lace);
      }
    }
    collapseStaticModel(leg,leg.name+'Mesh');
    legs.push(leg);
  }
  const skirt=[];
  if(girl){
    const pivot=new THREE.Group();pivot.name='SkirtPivot';pivot.position.set(0,.82,0);root.add(pivot);
    const skirtMaterial=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.88});
    const skirtSections=[[-.405,.485,.37],[-.34,.47,.355],[-.10,.33,.26],[.12,.235,.195]];
    const outer=makeLoftY(skirtSections,skirtMaterial,72);
    const positions=outer.geometry.attributes.position;
    const colors=new Float32Array(positions.count*3);
    const base=materials.skirt.color,shadowTone=materials.skirtShade.color,segments=72;
    for(let i=0;i<positions.count;i++){
      let shade=0;
      if(i<skirtSections.length*segments){
        const col=i%segments,angle=col/segments*Math.PI*2;
        shade=Math.pow(Math.max(0,Math.cos(angle*9)),12)*.16;
      }
      const c=base.clone().lerp(shadowTone,shade);
      colors[i*3]=c.r;colors[i*3+1]=c.g;colors[i*3+2]=c.b;
    }
    outer.geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
    outer.name='UnifiedPleatedSkirt';outer.position.z=.01;pivot.add(outer);
    const hem=new THREE.Mesh(new THREE.TorusGeometry(.47,.018,8,56),materials.skirtShade);
    hem.rotation.x=Math.PI/2;hem.position.y=-.405;pivot.add(hem);
    const waistband=new THREE.Mesh(new THREE.CylinderGeometry(.245,.255,.065,40),materials.ivory);
    waistband.position.y=.095;pivot.add(waistband);
    collapseStaticModel(pivot,'MilankaUnifiedSkirt');
    skirt.push(pivot);
  }
  const tie=girl?null:torso.getObjectByName('BlackTie');
  if(isMobileDevice){
    collapseDirectStaticMeshes(torso,girl?'MilankaTorsoStatic':'NikitkaTorsoStatic',tie?[tie]:[]);
    collapseDirectStaticMeshes(head,girl?'MilankaHeadStatic':'NikitkaHeadStatic');
  }
  return {root,torso,head,arms,legs,face,skirt,tie};
}
const characters={nikitka:createCharacter('nikitka'),milanka:createCharacter('milanka')};
// Player shadows are represented by a soft moving ground blob; avoid baking their old pose into the static shadow map.
Object.values(characters).forEach(character=>character.root.traverse(object=>{if(object.isMesh)object.castShadow=false;}));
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
const animalCharacters=[];
let petrykEvent=null,petrykEventClock=12,petrykEventInterval=THREE.MathUtils.randFloat(18,28);
const petrykProjectiles=[];
let petrykOriginalAudio=null;
let petrykAudioPrimed=false;
let petrykAudioWantsToPlay=false;
let petrykFallbackSpoken=false;
const animalMilestonesTriggered=new Set();
let windClock=5.5;
const itemMaterials={gift:mat(0xc83e50,.42,.06),mandarin:mat(0xff8a20,.62),icicle:new THREE.MeshPhysicalMaterial({color:0x9fe5f5,roughness:.12,metalness:.08,transparent:true,opacity:.9,transmission:.22,clearcoat:1}),cactus:mat(0x278b58,.78),alarm:mat(0xd5a93f,.34,.28)};
const activeEffects=[];let reactionTimer=0,reactionKind='';
const sharedItemMaterials = new Set(Object.values(itemMaterials));
function disposeTransientObject(root){
  const geometries=new Set(),materialsToDispose=new Set();
  root.traverse(object=>{
    if(object.geometry && !sharedGeometrySet.has(object.geometry))geometries.add(object.geometry);
    if(object.material){
      const list=Array.isArray(object.material)?object.material:[object.material];
      for(const material of list)if(!sharedItemMaterials.has(material))materialsToDispose.add(material);
    }
  });
  geometries.forEach(geometry=>geometry.dispose());
  materialsToDispose.forEach(material=>material.dispose());
}
function makeItem(type,x,y,z){
 const g=new THREE.Group();g.position.set(x,y,z);g.userData={type,phase:Math.random()*6,trailClock:0,windVelocity:0,windDuration:0,fallTime:0,fallSpeed:type==='icicle'?THREE.MathUtils.randFloat(2.05,2.25):THREE.MathUtils.randFloat(2.35,2.65),fallDrift:THREE.MathUtils.randFloat(.08,.20),fallTilt:THREE.MathUtils.randFloat(.10,.22),fallSpin:THREE.MathUtils.randFloat(.82,1.42)};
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
  for(let i=0;i<8;i++){const a=i*Math.PI/4;const pore=new THREE.Mesh(getSphereGeometry(.012,6,5),mat(0xffbd68));pore.position.set(Math.cos(a)*.29,Math.sin(a)*.25,.25);g.add(pore);}
 }else if(type==='alarm'){
  const casing=itemMaterials.alarm,chrome=mat(0x8498a7,.28,.7),darkMetal=mat(0x536879,.36,.62);
  const dialMat=new THREE.MeshStandardMaterial({color:0xfff4d5,roughness:.68});
  const body=new THREE.Mesh(new THREE.CylinderGeometry(.37,.37,.19,32),casing);
  body.rotation.x=Math.PI/2;body.position.y=.10;body.castShadow=true;g.add(body);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(.345,.035,10,40),chrome);
  rim.position.set(0,.10,.105);g.add(rim);
  const dial=new THREE.Mesh(new THREE.CircleGeometry(.315,40),dialMat);
  dial.position.set(0,.10,.106);g.add(dial);
  for(let i=0;i<12;i++){
    const a=i/12*Math.PI*2;
    const mark=new THREE.Mesh(getSphereGeometry(i%3===0?.025:.014,8,6),darkMetal);
    mark.position.set(Math.sin(a)*.265,.10+Math.cos(a)*.265,.117);
    g.add(mark);
  }
  const hub=new THREE.Mesh(new THREE.SphereGeometry(.045,12,8),chrome);
  hub.position.set(0,.10,.132);g.add(hub);
  const hourHand=new THREE.Mesh(new THREE.BoxGeometry(.035,.16,.012),darkMetal);
  hourHand.position.set(-.045,.145,.128);hourHand.rotation.z=-.66;g.add(hourHand);
  const minuteHand=new THREE.Mesh(new THREE.BoxGeometry(.022,.23,.012),darkMetal);
  minuteHand.position.set(.035,.205,.135);minuteHand.rotation.z=.34;g.add(minuteHand);
  for(const side of [-1,1]){
    const bell=new THREE.Mesh(new THREE.SphereGeometry(.19,18,12),chrome);
    bell.position.set(side*.235,.48,0);bell.scale.set(1,.62,.86);bell.rotation.z=side*-.24;g.add(bell);
    const bellCap=new THREE.Mesh(new THREE.SphereGeometry(.035,10,8),darkMetal);
    bellCap.position.set(side*.235,.585,0);g.add(bellCap);
    const leg=new THREE.Mesh(new THREE.CylinderGeometry(.035,.055,.18,10),darkMetal);
    leg.position.set(side*.22,-.16,.015);leg.rotation.z=side*.28;g.add(leg);
  }
  const hammer=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.22,10),darkMetal);
  hammer.position.set(0,.47,-.02);hammer.rotation.z=Math.PI/2;g.add(hammer);
  const topButton=new THREE.Mesh(new THREE.CylinderGeometry(.035,.045,.12,10),chrome);
  topButton.position.set(0,.60,-.015);g.add(topButton);
 }else if(type==='soda'){
  const bottleGlass=new THREE.MeshPhysicalMaterial({color:0xe9f7ff,transparent:true,opacity:.38,roughness:.16,metalness:0,clearcoat:1,side:THREE.DoubleSide});
  const lemonade=mat(0xffd44f,.24),cap=mat(0x49b8dc,.34,.08),label=mat(0xfff3c1,.6);
  const body=new THREE.Mesh(new THREE.CylinderGeometry(.205,.245,.72,24,2),lemonade);body.position.y=.05;body.castShadow=true;g.add(body);
  const neck=new THREE.Mesh(new THREE.CylinderGeometry(.105,.13,.20,20),lemonade);neck.position.y=.50;g.add(neck);
  const shell=new THREE.Mesh(new THREE.CylinderGeometry(.222,.26,.75,24,1,true),bottleGlass);shell.position.y=.05;g.add(shell);
  const collar=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.065,20),cap);collar.position.y=.635;g.add(collar);
  const lid=new THREE.Mesh(new THREE.CylinderGeometry(.105,.11,.105,20),cap);lid.position.y=.715;g.add(lid);
  const paperLabel=new THREE.Mesh(new THREE.CylinderGeometry(.211,.211,.25,24,1,true),label);paperLabel.position.y=.02;g.add(paperLabel);
  const lemonSlice=new THREE.Mesh(new THREE.CircleGeometry(.105,20),mat(0xffe36e,.45));lemonSlice.position.set(0,.02,.218);g.add(lemonSlice);
  for(let i=0;i<4;i++){const bubble=new THREE.Mesh(getSphereGeometry(.025+i%2*.012,8,6),mat(0xffffff,.25));bubble.position.set(Math.sin(i*2.1)*.09,-.18+i*.105,.18);g.add(bubble);}
 }else if(type==='sushi'){
  const plateMat=mat(0xf4f5f2,.42),rice=mat(0xf7f1df,.96),salmon=mat(0xf18a69,.58),salmonLight=mat(0xffb18a,.62),seaweed=mat(0x253b30,.9),avocado=mat(0x65a66a,.72);
  const plate=new THREE.Mesh(new THREE.CylinderGeometry(.72,.76,.10,40),plateMat);plate.position.y=-.12;plate.scale.z=.72;g.add(plate);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(.68,.025,8,40),mat(0xd6dedc,.4));rim.rotation.x=Math.PI/2;rim.position.y=-.055;rim.scale.z=.72;g.add(rim);
  for(let i=0;i<3;i++){
    const piece=new THREE.Group();piece.position.set((i-1)*.39,.015,(i%2)*.10-.04);piece.rotation.y=(i-1)*-.10;g.add(piece);
    const riceBase=new THREE.Mesh(new THREE.SphereGeometry(.22,20,14),rice);riceBase.scale.set(1,.58,.76);riceBase.position.y=.08;piece.add(riceBase);
    const fishTop=new THREE.Mesh(new THREE.SphereGeometry(.205,20,14),salmon);fishTop.scale.set(1,.34,.78);fishTop.position.set(0,.205,0);piece.add(fishTop);
    for(let stripe=0;stripe<3;stripe++){
      const line=new THREE.Mesh(new THREE.BoxGeometry(.025,.012,.27),salmonLight);line.position.set((stripe-1)*.075,.292,.0);line.rotation.z=-.12;piece.add(line);
    }
    const seaweedBand=new THREE.Mesh(new THREE.BoxGeometry(.075,.19,.32),seaweed);seaweedBand.position.set(.13,.10,0);piece.add(seaweedBand);
    const greenFilling=new THREE.Mesh(new THREE.SphereGeometry(.055,10,8),avocado);greenFilling.position.set(-.04,.245,.02);greenFilling.scale.set(1,.45,1);piece.add(greenFilling);
  }
  const wasabi=new THREE.Mesh(new THREE.SphereGeometry(.10,12,8),avocado);wasabi.position.set(.54,.015,-.30);wasabi.scale.set(1,.55,1);g.add(wasabi);
 }else if(type==='nuggets'){
  // Four soft, uneven chicken pieces with a golden breaded crust.
  const crusts=[mat(0xd99a3f,.93),mat(0xe8ad55,.94),mat(0xc98532,.94),mat(0xe2a34a,.94)];
  const crumbMats=[mat(0xf2c875,.96),mat(0xc47a2c,.96),mat(0xe8b45e,.96)];
  const trayMat=mat(0xf1e8d8,.92),sauceCupMat=mat(0xe8dfce,.78),sauceMat=mat(0xc94f32,.58);
  const tray=new THREE.Mesh(getRoundedBoxGeometry(1.48,.105,.94,5),trayMat);
  tray.position.y=-.115;g.add(tray);
  const liner=new THREE.Mesh(getRoundedBoxGeometry(1.34,.018,.80,4),mat(0xfff8e9,.98));
  liner.position.y=-.052;g.add(liner);
  const pieces=[
    {x:-.34,z:-.18,sx:.34,sy:.19,sz:.245,rz:-.18},
    {x:.13,z:-.20,sx:.32,sy:.18,sz:.235,rz:.24},
    {x:-.18,z:.16,sx:.365,sy:.20,sz:.25,rz:.12},
    {x:.34,z:.15,sx:.30,sy:.175,sz:.225,rz:-.30}
  ];
  pieces.forEach((shape,index)=>{
    const geometry=new THREE.SphereGeometry(1,28,20);
    const positions=geometry.attributes.position;
    for(let v=0;v<positions.count;v++){
      const x=positions.getX(v),y=positions.getY(v),z=positions.getZ(v);
      const rough=1+.045*Math.sin(x*10.5+index*1.7)*Math.cos(z*11.2-y*4.0)+.025*Math.sin(y*17+z*8+index);
      positions.setXYZ(v,x*rough,y*(.96+.025*Math.cos(x*7+index)),z*rough);
    }
    geometry.computeVertexNormals();
    const nugget=new THREE.Mesh(geometry,crusts[index]);
    nugget.scale.set(shape.sx,shape.sy,shape.sz);
    nugget.position.set(shape.x,.105+(index%2)*.018,shape.z);
    nugget.rotation.set(.08*index,.23*index,shape.rz);
    nugget.castShadow=true;g.add(nugget);
    for(let crumb=0;crumb<23;crumb++){
      const y=THREE.MathUtils.randFloat(-.42,.90),angle=Math.random()*Math.PI*2;
      const ring=Math.sqrt(1-y*y),nx=Math.cos(angle)*ring,nz=Math.sin(angle)*ring;
      const dot=new THREE.Mesh(getSphereGeometry(1,7,5),crumbMats[(crumb+index)%crumbMats.length]);
      dot.position.set(shape.x+nx*shape.sx*1.015,nugget.position.y+y*shape.sy*1.035,shape.z+nz*shape.sz*1.015);
      dot.scale.set(.012+Math.random()*.012,.008+Math.random()*.008,.012+Math.random()*.012);
      dot.rotation.set(Math.random(),Math.random(),Math.random());g.add(dot);
    }
    for(let spot=0;spot<5;spot++){
      const angle=Math.random()*Math.PI*2,x=Math.cos(angle)*shape.sx*.60,z=Math.sin(angle)*shape.sz*.60;
      const patch=new THREE.Mesh(getSphereGeometry(1,8,6),crumbMats[spot%2]);
      patch.position.set(shape.x+x,nugget.position.y+shape.sy*.72,shape.z+z);
      patch.scale.set(.035+Math.random()*.018,.009,.025+Math.random()*.018);
      patch.rotation.y=angle;g.add(patch);
    }
  });
  const sauceCup=new THREE.Mesh(new THREE.CylinderGeometry(.14,.12,.15,20),sauceCupMat);
  sauceCup.position.set(.54,.015,-.30);g.add(sauceCup);
  const sauce=new THREE.Mesh(new THREE.CircleGeometry(.115,20),sauceMat);
  sauce.position.set(.54,.094,-.30);g.add(sauce);
 }else if(type==='cactus'){
  const green=itemMaterials.cactus,light=mat(0x58b879,.72),pot=mat(0xb85d3e,.72),rimMat=mat(0xe4a36a,.68);
  const body=new THREE.Mesh(new THREE.CylinderGeometry(.19,.23,.92,20,5),green);body.position.y=.48;body.castShadow=true;g.add(body);
  const crown=new THREE.Mesh(new THREE.SphereGeometry(.19,18,12),green);crown.position.y=.94;g.add(crown);
  for(const side of [-1,1]){const arm=new THREE.Mesh(new THREE.CylinderGeometry(.075,.105,.42,14,3),green);arm.position.set(side*.24,.57,0);arm.rotation.z=side*.95;g.add(arm);const tip=new THREE.Mesh(new THREE.SphereGeometry(.085,12,8),green);tip.position.set(side*.39,.73,0);g.add(tip);}
  for(let row=0;row<5;row++)for(let col=0;col<8;col++){const a=col/8*Math.PI*2+(row%2)*.2,y=.18+row*.16;const spine=new THREE.Mesh(cactusSpineGeometry,light);spine.position.set(Math.cos(a)*.205,y,Math.sin(a)*.205);spine.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(Math.cos(a),.25,Math.sin(a)).normalize());g.add(spine);}
  const flower=new THREE.Mesh(new THREE.SphereGeometry(.07,12,8),mat(0xd83e50,.4));flower.position.y=1.12;g.add(flower);
  for(let j=0;j<5;j++){const a=j*Math.PI*2/5,p=new THREE.Mesh(getSphereGeometry(.045,10,7),mat(0xffd66b,.55));p.position.set(Math.cos(a)*.09,1.12+Math.sin(a)*.06,Math.sin(a)*.09);g.add(p);}
  const potBody=new THREE.Mesh(new THREE.CylinderGeometry(.25,.19,.3,18),pot);potBody.position.y=-.12;g.add(potBody);const rim=new THREE.Mesh(new THREE.CylinderGeometry(.27,.27,.07,18),rimMat);rim.position.y=.055;g.add(rim);
 }else{
  const ice=new THREE.Mesh(new THREE.ConeGeometry(.25,1,9,3),itemMaterials.icicle);ice.rotation.x=Math.PI;ice.position.y=-.08;ice.castShadow=true;g.add(ice);
  const core=new THREE.Mesh(new THREE.ConeGeometry(.075,.78,7),new THREE.MeshBasicMaterial({color:0xe9fbff,transparent:true,opacity:.72}));core.rotation.x=Math.PI;core.position.set(-.075,-.08,.12);g.add(core);
  const cap=new THREE.Mesh(new THREE.SphereGeometry(.16,12,8),itemMaterials.icicle);cap.position.y=.39;cap.scale.set(1,.5,1);g.add(cap);
  for(let i=0;i<3;i++){const shard=new THREE.Mesh(new THREE.ConeGeometry(.055,.34,5),itemMaterials.icicle);shard.rotation.x=Math.PI;shard.position.set((i-1)*.14,.12,.12);g.add(shard);}
 }
 const trailColor=type==='gift'?0xffd98a:type==='mandarin'?0xffb05c:type==='cactus'?0x71e49a:type==='alarm'?0xffd36b:type==='soda'?0xffe36e:type==='sushi'?0x9bd5b2:type==='nuggets'?0xffc46a:0xbceeff;
 const trailMat=new THREE.MeshBasicMaterial({color:trailColor,transparent:true,opacity:.3,depthWrite:false});
 for(let i=0;i<3;i++){const streak=new THREE.Mesh(new THREE.ConeGeometry(.045,.48+i*.13,6),trailMat);streak.position.set((i-1)*.12,.62+i*.12,-.04);streak.rotation.x=Math.PI;g.add(streak);}
 g.traverse(object=>{if(object.isMesh)object.castShadow=false;});
 // Collectibles move as one root; merge only their opaque, non-animated parts.
 // This is especially important for nugget crumbs, which were previously >100 meshes.
 if(isMobileDevice)collapseDirectStaticMeshes(g,'MobileItem_'+type,[],false,true);
 scene.add(g);items.push(g);return g;
}
function burstEffect(type,x,y,z){
 const colors=type==='gift'?[0xffe2a0,0xff6d7d,0xffffff]:type==='mandarin'?[0xffa13d,0xffd16c,0x6da85b]:type==='cactus'?[0x70e69a,0xffd66b,0xff6b78]:type==='alarm'?[0xffd36b,0xff9d42,0xffffff]:type==='soda'?[0xffe36e,0x9ce8ff,0xffffff]:type==='sushi'?[0xf28b70,0xf5f0e2,0x7db487]:type==='nuggets'?[0xffd179,0xe89b3a,0xffffff]:[0xa9eaff,0xffffff,0x78bddd];
 const group=new THREE.Group();group.position.set(x,y,z);scene.add(group);
 for(let i=0;i<(type==='icicle'?14:18);i++){const p=new THREE.Mesh(getSphereGeometry(.05,7,6),new THREE.MeshBasicMaterial({color:colors[i%colors.length],transparent:true}));const a=Math.random()*Math.PI*2;p.userData.velocity=new THREE.Vector3(Math.cos(a)*(1+Math.random()),.8+Math.random()*2,Math.sin(a)*(1+Math.random()));group.add(p);}
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.35,.035,7,24),new THREE.MeshBasicMaterial({color:colors[0],transparent:true,opacity:.85}));ring.rotation.x=Math.PI/2;group.add(ring);
 activeEffects.push({group,age:0,duration:.55});
}
function breakEffect(type,x,y,z){
  const group=new THREE.Group();group.position.set(x,y,z);scene.add(group);
  const pieces=type==='gift'?[
    [new THREE.BoxGeometry(.30,.20,.12),0xc83e50], [new THREE.BoxGeometry(.22,.12,.12),0xffd77e],
    [new THREE.BoxGeometry(.12,.25,.10),0xffe6a8], [new THREE.BoxGeometry(.20,.10,.12),0xd64b5b]
  ]:type==='mandarin'?
    Array.from({length:6},(_,i)=>[new THREE.SphereGeometry(.16,9,7),i%2?0xffa02e:0xffc15d]):type==='soda'?
    [[new THREE.CylinderGeometry(.10,.12,.25,8),0xffd44f],[new THREE.CylinderGeometry(.08,.08,.08,8),0x49b8dc],[new THREE.SphereGeometry(.11,8,6),0xffe36e]]:
    type==='sushi'?Array.from({length:6},(_,i)=>[new THREE.CylinderGeometry(.09,.09,.08,9),i%2?0x263c32:0xf5f0e2]):
    type==='nuggets'?Array.from({length:5},(_,i)=>[new THREE.BoxGeometry(.16,.10,.12),i%2?0xd9983e:0xe5ad55]):type==='cactus'?
    [[new THREE.CylinderGeometry(.10,.12,.28,8),0x278b58],[new THREE.SphereGeometry(.14,9,7),0x58b879],[new THREE.CylinderGeometry(.13,.10,.18,7),0xb85d3e],[new THREE.ConeGeometry(.045,.18,5),0x278b58],[new THREE.ConeGeometry(.045,.18,5),0x278b58]]:
    Array.from({length:7},(_,i)=>[new THREE.ConeGeometry(.075,.34,5),i%2?0xb8edff:0xf0fbff]);
  if(type==='alarm')pieces.push(
    [new THREE.SphereGeometry(.12,9,7),0xd5a93f],
    [new THREE.CylinderGeometry(.07,.07,.08,9),0x8498a7],
    [new THREE.TorusGeometry(.12,.025,6,12),0xffd36b]
  );
  pieces.forEach(([geometry,color],i)=>{
    const material=new THREE.MeshStandardMaterial({color,roughness:.48,transparent:true});
    const piece=new THREE.Mesh(geometry,material);
    const angle=(i/pieces.length)*Math.PI*2+Math.random()*.35;
    piece.position.set((Math.random()-.5)*.16,(Math.random()-.5)*.12,(Math.random()-.5)*.12);
    piece.rotation.set(Math.random(),Math.random(),Math.random());
    piece.userData.velocity=new THREE.Vector3(Math.cos(angle)*(1.2+Math.random()*2.2),1.0+Math.random()*2.1,Math.sin(angle)*(0.7+Math.random()*1.5));
    group.add(piece);
  });
  activeEffects.push({group,age:0,duration:.95});
}
function showWindGust(x,y,z,direction){
  playWindGustSound();
  const group=new THREE.Group();
  group.position.set(x,y,z);
  group.renderOrder=12;
  const pale=new THREE.MeshBasicMaterial({color:0xeafaff,transparent:true,opacity:.78,depthWrite:false,depthTest:false});
  const blue=new THREE.MeshBasicMaterial({color:0x91d9f3,transparent:true,opacity:.58,depthWrite:false,depthTest:false});
  // Three curved, tapered-looking air ribbons and a clear arrowhead reveal the gust direction.
  for(let strand=0;strand<4;strand++){
    const points=[];
    for(let i=0;i<=8;i++){
      const t=i/8;
      const along=direction*(t*6.2-4.45);
      const wave=Math.sin(t*Math.PI*2.6+strand*.9)*(.13+strand*.045);
      points.push(new THREE.Vector3(along,wave+(strand-1)*.22,(strand-1)*.075));
    }
    const curve=new THREE.CatmullRomCurve3(points);
    const ribbon=new THREE.Mesh(new THREE.TubeGeometry(curve,28,strand===1?.072:strand===3?.045:.035,6,false),strand===1?pale:blue);
    ribbon.userData.baseOpacity=strand===1?.78:.58;
    group.add(ribbon);
  }
  const arrow=new THREE.Mesh(new THREE.ConeGeometry(.19,.48,10),pale);
  arrow.rotation.z=direction>0?-Math.PI/2:Math.PI/2;
  arrow.position.set(direction*1.43,0,0);
  arrow.userData.baseOpacity=.78;
  group.add(arrow);
  for(let i=0;i<15;i++){
    const flake=new THREE.Mesh(new THREE.SphereGeometry(THREE.MathUtils.randFloat(.035,.075),7,6),new THREE.MeshBasicMaterial({color:0xf4fcff,transparent:true,opacity:.88,depthWrite:false,depthTest:false}));
    flake.position.set(direction*THREE.MathUtils.randFloat(-2.2,1.1),THREE.MathUtils.randFloat(-.48,.48),THREE.MathUtils.randFloat(-.18,.18));
    flake.userData.velocity=new THREE.Vector3(direction*THREE.MathUtils.randFloat(2.4,5.2),THREE.MathUtils.randFloat(-.05,.55),THREE.MathUtils.randFloat(-.12,.12));
    flake.userData.baseOpacity=.88;
    group.add(flake);
  }
  scene.add(group);
  activeEffects.push({group,age:0,duration:1.35,wind:true,direction});
}
function showScorePopup(points,x,y,z,type='gift'){
  const canvas=document.createElement('canvas');
  canvas.width=960;canvas.height=288;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.textAlign='center';ctx.textBaseline='middle';
  const label=(points>0?'+':'−')+Math.abs(points);
  const palette=type==='animalPenalty'
    ?{top:'#fff1f1',middle:'#ff7777',bottom:'#d60018',glow:'rgba(255,24,48,.98)'}
    :type==='sushi'
    ?{top:'#555b62',middle:'#24282d',bottom:'#050607',glow:'rgba(30,35,40,.72)'}
    :type==='mandarin'
    ?{top:'#fff1d8',middle:'#ffc16e',bottom:'#ff7b20',glow:'rgba(255,132,34,.86)'}
    :type==='icicle'
      ?{top:'#f1fdff',middle:'#b9efff',bottom:'#48bde9',glow:'rgba(83,203,246,.9)'}
      :type==='alarm'
        ?{top:'#fffde0',middle:'#ffe45c',bottom:'#f4b900',glow:'rgba(255,218,40,.92)'}
        :{top:'#fffde2',middle:'#ffe77a',bottom:'#ffbd19',glow:'rgba(255,210,48,.9)'};
  ctx.font=type==='animalPenalty'?'1000 174px Inter, system-ui, sans-serif':'1000 132px Inter, system-ui, sans-serif';
  ctx.lineJoin='round';
  ctx.lineWidth=type==='animalPenalty'?22:type==='sushi'?19:15;
  ctx.strokeStyle=type==='animalPenalty'?'rgba(65,0,10,.98)':type==='sushi'?'rgba(255,255,255,.98)':'rgba(4,24,39,.96)';
  ctx.shadowColor=palette.glow;
  ctx.shadowBlur=28;
  ctx.shadowOffsetY=7;
  ctx.strokeText(label,480,118);
  const fill=ctx.createLinearGradient(0,22,0,205);
  fill.addColorStop(0,palette.top);
  fill.addColorStop(.42,palette.middle);
  fill.addColorStop(1,palette.bottom);
  ctx.fillStyle=fill;
  ctx.fillText(label,480,112);
  ctx.shadowColor='transparent';ctx.shadowBlur=0;ctx.shadowOffsetY=0;
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.magFilter=THREE.LinearFilter;
  texture.generateMipmaps=true;
  const material=new THREE.SpriteMaterial({
    map:texture,transparent:true,depthTest:false,depthWrite:false,
    toneMapped:false
  });
  const sprite=new THREE.Sprite(material);
  sprite.position.set(x,y,z);
  sprite.scale.set(type==='animalPenalty'?2.34:1.72,type==='animalPenalty'?.72:.52,1);
  sprite.userData.baseScale=sprite.scale.clone();
  sprite.renderOrder=20;
  scene.add(sprite);
  activeEffects.push({group:sprite,age:0,duration:1.05,simple:true,floatText:true});
}
function showStatusPopup(title,subtitle,x,y,z){
  const canvas=document.createElement('canvas');
  canvas.width=1200;canvas.height=320;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.save();
  ctx.shadowColor='rgba(67,255,145,.78)';ctx.shadowBlur=34;
  ctx.beginPath();ctx.roundRect(90,26,1020,268,82);
  ctx.fillStyle='rgba(35,25,34,.88)';ctx.fill();
  ctx.lineWidth=12;ctx.strokeStyle='rgba(112,255,164,.98)';ctx.stroke();
  ctx.shadowBlur=0;ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='1000 112px Inter, system-ui, sans-serif';
  ctx.lineJoin='round';ctx.lineWidth=18;ctx.strokeStyle='rgba(15,21,32,.98)';
  ctx.strokeText(title,600,116);
  const titleFill=ctx.createLinearGradient(0,48,0,184);
  titleFill.addColorStop(0,'#f1fff5');titleFill.addColorStop(.5,'#a8ffbf');titleFill.addColorStop(1,'#36d878');
  ctx.fillStyle=titleFill;ctx.fillText(title,600,116);
  ctx.font='900 42px Inter, system-ui, sans-serif';
  ctx.fillStyle='#ffffff';ctx.fillText(subtitle,600,230);
  ctx.restore();
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;
  const material=new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
  const sprite=new THREE.Sprite(material);
  sprite.position.set(x,y,z);sprite.scale.set(3.25,.87,1);
  sprite.userData.baseScale=sprite.scale.clone();sprite.renderOrder=22;scene.add(sprite);
  activeEffects.push({group:sprite,age:0,duration:1.55,simple:true,floatText:true});
}
let slowTimerVisual=null;
let cactusSlowActive=false,boarSlowActive=false,heroTintTimer=0,heroTintDuration=1,heroTintStrength=.23,heroTintColor=new THREE.Color(0xffffff),stuckCactus=null;
function setHeroTint(color,duration=1,strength=.23){
  heroTintColor.setHex(color);heroTintDuration=duration;heroTintTimer=duration;heroTintStrength=strength;
  hero.traverse(o=>{
    if(!o.isMesh||!o.material)return;
    if(!o.userData.tintOriginal){
      const original=o.material,source=Array.isArray(original)?original:[original];
      const clones=source.map(m=>m.clone());
      o.userData.tintOriginal=original;o.userData.tintBaseColors=source.map(m=>m.color?m.color.clone():null);
      o.userData.tintClones=clones;o.material=Array.isArray(original)?clones:clones[0];
    }
  });
}
function clearHeroTint(){
  heroTintTimer=0;heroTintStrength=.23;
  hero.traverse(o=>{
    if(o.userData.tintOriginal){
      o.material=o.userData.tintOriginal;o.userData.tintClones.forEach(m=>m.dispose());
      delete o.userData.tintOriginal;delete o.userData.tintBaseColors;delete o.userData.tintClones;
    }
  });
}
function updateHeroTint(dt){
  if(heroTintTimer<=0)return;
  heroTintTimer=Math.max(0,heroTintTimer-dt);
  const progress=1-heroTintTimer/heroTintDuration;
  const strength=heroTintStrength*Math.min(1,progress/.16,heroTintTimer/.20);
  hero.traverse(o=>{
    if(!o.userData.tintClones)return;
    o.userData.tintClones.forEach((m,i)=>{
      const base=o.userData.tintBaseColors[i];
      if(m.color&&base)m.color.copy(base).lerp(heroTintColor,strength);
    });
  });
  if(heroTintTimer===0)clearHeroTint();
}
function removeStuckCactus(){if(stuckCactus){stuckCactus.parent?.remove(stuckCactus);disposeTransientObject(stuckCactus);stuckCactus=null;}}
function attachStuckCactus(){
  removeStuckCactus();
  stuckCactus=makeItem('cactus',0,0,0);
  const fallingIndex=items.indexOf(stuckCactus);
  if(fallingIndex>=0)items.splice(fallingIndex,1);
  stuckCactus.position.set(.43,.88,-.10);
  stuckCactus.rotation.set(.18,0,-.48);
  stuckCactus.scale.setScalar(.52);
  hero.add(stuckCactus);
}
function drawSlowTimerVisual(remaining){
  if(!slowTimerVisual){
    const canvas=document.createElement('canvas');canvas.width=640;canvas.height=190;
    const ctx=canvas.getContext('2d');if(!ctx)return;
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    const material=new THREE.SpriteMaterial({map:texture,transparent:true,opacity:0,depthTest:false,depthWrite:false,toneMapped:false});
    const sprite=new THREE.Sprite(material);sprite.scale.set(1.95,.58,1);sprite.renderOrder=23;scene.add(sprite);
    slowTimerVisual={canvas,ctx,texture,material,sprite,refresh:0,intro:0,baseScale:new THREE.Vector3(1.95,.58,1)};
  }
  const v=slowTimerVisual,ctx=v.ctx;ctx.clearRect(0,0,640,190);
  const arrow=(x,color)=>{
    ctx.save();ctx.shadowColor=color;ctx.shadowBlur=26;ctx.fillStyle=color;
    ctx.beginPath();ctx.moveTo(x-23,18);ctx.lineTo(x+23,18);ctx.lineTo(x+23,92);
    ctx.lineTo(x+58,92);ctx.lineTo(x,166);ctx.lineTo(x-58,92);ctx.lineTo(x-23,92);ctx.closePath();
    ctx.fill();ctx.lineWidth=7;ctx.strokeStyle='rgba(255,255,255,.98)';ctx.stroke();ctx.restore();
  };
  if(cactusSlowActive&&boarSlowActive){
    arrow(238,'#36ff68');arrow(368,'#c27a43');
  }else if(cactusSlowActive)arrow(335,'#36ff68');
  else if(boarSlowActive)arrow(335,'#c27a43');
  ctx.save();
  ctx.shadowColor='rgba(10,25,38,.96)';ctx.shadowBlur=16;
  ctx.lineJoin='round';ctx.lineWidth=17;ctx.strokeStyle='rgba(10,25,38,.88)';
  ctx.font='900 142px Arial,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  const timeText=String(Math.ceil(remaining));
  ctx.strokeText(timeText,515,96);
  ctx.fillStyle='#fff';ctx.fillText(timeText,515,96);
  ctx.restore();v.texture.needsUpdate=true;v.refresh=.06;
}
function updateSlowTimerVisual(dt){
  if(slowTimer<=0){
    cactusSlowActive=false;boarSlowActive=false;removeStuckCactus();
    if(slowTimerVisual){scene.remove(slowTimerVisual.sprite);slowTimerVisual.texture.dispose();slowTimerVisual.material.dispose();slowTimerVisual=null;}
    return;
  }
  if(!slowTimerVisual||slowTimerVisual.refresh<=0)drawSlowTimerVisual(slowTimer);
  if(slowTimerVisual){
    const v=slowTimerVisual;v.intro=Math.min(1,v.intro+dt/.38);
    const eased=1-Math.pow(1-v.intro,3);
    v.material.opacity=eased;
    v.sprite.scale.copy(v.baseScale).multiplyScalar(.72+.28*eased);
    v.sprite.position.set(hero.position.x,heroY+2.82+.18*eased,hero.position.z);
    v.refresh-=dt;
  }
}
function disposeSlowTimerVisual(){
  if(!slowTimerVisual)return;
  scene.remove(slowTimerVisual.sprite);
  slowTimerVisual.texture.dispose();slowTimerVisual.material.dispose();
  slowTimerVisual=null;
}
function updateFizzyEffectVisual(dt){
  if(fizzyEffectTimer<=0){disposeFizzyEffectVisual();return;}
  fizzyEffectTimer=Math.max(0,fizzyEffectTimer-dt);
  if(!fizzyEffectVisual){
    const canvas=document.createElement('canvas');canvas.width=360;canvas.height=170;
    const ctx=canvas.getContext('2d');if(!ctx)return;
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    const material=new THREE.SpriteMaterial({map:texture,transparent:true,opacity:1,depthTest:false,depthWrite:false,toneMapped:false});
    const sprite=new THREE.Sprite(material);sprite.scale.set(.92,.98,1);sprite.renderOrder=26;scene.add(sprite);
    fizzyEffectVisual={canvas,ctx,texture,material,sprite,phase:0,refresh:0};
  }
  const v=fizzyEffectVisual;v.phase+=dt*4.4;v.refresh-=dt;
  if(v.refresh<=0){
    const {ctx,texture}=v;ctx.clearRect(0,0,360,170);
    // Rising bubbles sit beside the body. The previous orbiting halo above the head is removed.
    for(let i=0;i<12;i++){
      const lane=i%4,cycle=(v.phase*.72+i*.91)%(Math.PI*2);
      const x=45+lane*88+Math.sin(cycle*1.45)*9;
      const y=156-((v.phase*31+i*37)%140);
      const radius=5+(i%3)*3;
      ctx.save();ctx.lineWidth=2.5;ctx.strokeStyle='rgba(255,255,255,.92)';
      ctx.shadowColor='#ffe36a';ctx.shadowBlur=8;
      ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);
      ctx.fillStyle=i%2?'rgba(130,224,255,.18)':'rgba(255,224,91,.20)';
      ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.arc(x-radius*.28,y-radius*.30,Math.max(1.5,radius*.22),0,Math.PI*2);
      ctx.fillStyle='rgba(255,255,255,.92)';ctx.fill();ctx.restore();
    }
    texture.needsUpdate=true;v.refresh=.055;
  }
  v.sprite.position.set(hero.position.x+.72+Math.sin(v.phase*.55)*.06,heroY+1.25,hero.position.z+.38);
  v.sprite.material.opacity=Math.min(1,fizzyEffectTimer/.35);
  v.sprite.material.rotation=Math.sin(v.phase*.55)*.08;
}
function disposeFizzyEffectVisual(){
  if(!fizzyEffectVisual)return;
  scene.remove(fizzyEffectVisual.sprite);fizzyEffectVisual.texture.dispose();fizzyEffectVisual.material.dispose();fizzyEffectVisual=null;
}
function activateSodaEffect(){
  controlsReversedTimer=5;fizzyEffectTimer=5;
  setHeroTint(0xffdf55,1,.72);playSodaSipSound();
}
let currentFaceExpression=null;
function setFaceExpression(kind='neutral'){
  currentFaceExpression=kind;
  const happy=kind==='happy',surprised=kind==='surprised',pleased=kind==='pleased',annoyed=kind==='annoyed';
  face.mouthLine.visible=!surprised;face.mouthOpen.visible=surprised;face.lowerLip.visible=surprised;
  face.mouthLine.scale.set(happy?1.38:pleased?1.18:annoyed?.92:1,happy?1.35:annoyed?1.5:1,1);
  face.mouthOpen.scale.set(surprised?1.0:.82,surprised?1.25:1,.24);
  face.lowerLip.position.y=surprised?-.255:-.235;
  face.brows.forEach((b,i)=>{
    b.position.y=surprised?.19:happy?.17:annoyed?.17:.15;
    b.rotation.z=(i===0?-1:1)*(surprised?.3:happy?.02:annoyed?-.48:.12);
  });
  face.eyes.forEach(e=>{e.userData.openScale=surprised?1.25:happy?1.08:annoyed?.78:1;e.scale.y=e.userData.openScale;});
  face.cheeks.forEach(c=>c.material.opacity=happy||pleased?.28:.12);
}
function reactToPickup(type){
  reactionTimer=type==='alarm'?1.35:type==='soda'?1.0:1.05;reactionKind=type;
  if(type==='gift'){setFaceExpression('happy');torso.scale.set(1.08,1.12,1.08);}
  else if(type==='mandarin'){setFaceExpression('pleased');torso.scale.set(1.045,1.06,1.045);}
  else if(type==='sushi'||type==='nuggets'){
    setFaceExpression('happy');face.mouthLine.scale.set(1.9,1.5,1);torso.scale.set(1.07,1.10,1.07);
  }else if(type==='alarm'){setFaceExpression('annoyed');torso.scale.set(.97,.95,.97);}
  else if(type==='soda'){setFaceExpression('surprised');torso.scale.set(.96,.92,.96);}
  else{setFaceExpression('surprised');torso.scale.set(.94,.91,.94);}
}
// Stars sit in a camera-facing band high in the sky. This keeps them reliably
// inside the visible sky area instead of scattering them behind the horizon.
camera.updateMatrixWorld(true);
const starDistance=145;
const starForward=new THREE.Vector3();
camera.getWorldDirection(starForward);
const starRight=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion).normalize();
const starUp=new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion).normalize();
const starCenter=camera.position.clone().addScaledVector(starForward,starDistance);
const starHalfHeight=starDistance*Math.tan(THREE.MathUtils.degToRad(camera.fov*.5));
const starHalfWidth=starHalfHeight*camera.aspect;
const starCount=280;
const starPositions=new Float32Array(starCount*3);
const starSizes=new Float32Array(starCount);
const starPhases=new Float32Array(starCount);
const starBrightness=new Float32Array(starCount);
const starOffset=new THREE.Vector3();
for(let i=0;i<starCount;i++){
  const x=(Math.random()*1.86-.93)*starHalfWidth;
  const y=(.22+Math.random()*.74)*starHalfHeight;
  starOffset.copy(starRight).multiplyScalar(x).addScaledVector(starUp,y);
  const position=starCenter.clone().add(starOffset);
  starPositions.set([position.x,position.y,position.z],i*3);
  starSizes[i]=1.7+Math.random()*2.2;
  starPhases[i]=Math.random()*Math.PI*2;
  starBrightness[i]=.55+Math.random()*.45;
}
const starGeometry=new THREE.BufferGeometry();
starGeometry.setAttribute('position',new THREE.BufferAttribute(starPositions,3));
starGeometry.setAttribute('aSize',new THREE.BufferAttribute(starSizes,1));
starGeometry.setAttribute('aPhase',new THREE.BufferAttribute(starPhases,1));
starGeometry.setAttribute('aBrightness',new THREE.BufferAttribute(starBrightness,1));
const starMaterial=new THREE.ShaderMaterial({
  uniforms:{uTime:{value:0},uOpacity:{value:0}},
  vertexShader:`
    attribute float aSize;
    attribute float aPhase;
    attribute float aBrightness;
    uniform float uTime;
    uniform float uOpacity;
    varying float vAlpha;
    void main(){
      vec4 viewPosition=modelViewMatrix*vec4(position,1.0);
      gl_Position=projectionMatrix*viewPosition;
      float twinkle=.82+.18*sin(uTime*1.7+aPhase);
      gl_PointSize=aSize*twinkle;
      vAlpha=aBrightness*uOpacity*twinkle;
    }
  `,
  fragmentShader:`
    varying float vAlpha;
    void main(){
      vec2 p=gl_PointCoord-vec2(.5);
      float radius=length(p);
      float core=1.0-smoothstep(.04,.18,radius);
      float halo=1.0-smoothstep(.12,.48,radius);
      float rays=max(
        exp(-abs(p.x)*48.0)*exp(-abs(p.y)*9.0),
        exp(-abs(p.y)*48.0)*exp(-abs(p.x)*9.0)
      );
      float alpha=max(core,halo*.22+rays*.18)*vAlpha;
      if(alpha<.012)discard;
      gl_FragColor=vec4(vec3(.78,.89,1.0),alpha);
    }
  `,
  transparent:true,depthTest:true,depthWrite:false,
  blending:THREE.AdditiveBlending,fog:false,toneMapped:false
});
const starField=new THREE.Points(starGeometry,starMaterial);
starField.name='NightSkyStars';
starField.frustumCulled=false;
starField.renderOrder=-900;
scene.add(starField);

const snowCount=isMobileDevice?72:lowPowerDevice?180:360, snowPositions=new Float32Array(snowCount*3);
for(let i=0;i<snowCount;i++){snowPositions[i*3]=(Math.random()-.5)*27;snowPositions[i*3+1]=Math.random()*15;snowPositions[i*3+2]=(Math.random()-.5)*25;}
const snowGeo=new THREE.BufferGeometry();snowGeo.setAttribute('position',new THREE.BufferAttribute(snowPositions,3));
const snowPoints=new THREE.Points(snowGeo,new THREE.PointsMaterial({color:0xffffff,size:.075,transparent:true,opacity:.56,depthWrite:false}));scene.add(snowPoints);


// Fine packed-snow tire impressions and boot tracks add scale to the courtyard.
const trackMat=new THREE.MeshBasicMaterial({color:0x9aaeba,transparent:true,opacity:.2,depthWrite:false});
const tireTrackGeometry=new THREE.CircleGeometry(.075,9);
sharedGeometrySet.add(tireTrackGeometry);
const tireTracks=new THREE.InstancedMesh(tireTrackGeometry,trackMat,50);
tireTracks.name='InstancedSnowTireTracks';
tireTracks.castShadow=false;tireTracks.receiveShadow=false;
const trackTransform=new THREE.Object3D();
let trackIndex=0;
for(let row=0;row<5;row++){
  for(let i=0;i<10;i++){
    const x=-17+i*3.65+(row%2)*.7;
    const z=-10.8-row*.72;
    trackTransform.position.set(x,.004,z);
    trackTransform.rotation.set(-Math.PI/2,0,0);
    trackTransform.scale.set(.72,1.6,1);
    trackTransform.updateMatrix();
    tireTracks.setMatrixAt(trackIndex++,trackTransform.matrix);
  }
}
tireTracks.instanceMatrix.needsUpdate=true;
scene.add(tireTracks);

const hud=document.createElement('div');hud.className='hud';hud.innerHTML='<div class="hud-cards"><div class="hud-card"><span class="hud-label">ТВОИ ОЧКИ</span><strong class="hud-value" id="score">0</strong><span class="hud-note">ЦЕЛЬ: 670 ОЧКОВ</span><span class="hud-note" id="score-remaining">ОСТАЛОСЬ: 670</span><span class="time-of-day" id="time-of-day">☀ ДЕНЬ</span></div><div class="hud-card hud-life-card"><span class="hud-label">ЖИЗНИ</span><strong class="hud-value hud-life-value" id="lives">♥ ♥ ♥</strong></div></div><div class="hud-actions"><div class="hud-help"><b>← →</b> или <b>A / D</b> — ходить<br><b>ПРОБЕЛ</b> или <b>↑</b> — прыгать</div><button class="touch-btn game-pause" id="pause-button">Ⅱ Пауза</button></div>';
host.appendChild(hud);
const overlay=document.createElement('div');overlay.className='game-overlay';overlay.innerHTML='<div class="overlay-panel"><div class="overlay-kicker">ЗИМНИЙ ДВОР</div><h1 id="overlay-title">Новогодняя история</h1><p id="overlay-text">Выбери персонажа и отправляйся собирать подарки!</p><div class="character-picker" id="character-picker" hidden><button class="character-choice selected" data-character="nikitka"><span class="character-preview nikitka-preview">Н</span><strong>Никитка</strong><small>Белая рубашка, галстук и чёрные брюки</small></button><button class="character-choice" data-character="milanka"><span class="character-preview milanka-preview">М</span><strong>Миланка</strong><small>Розовый кардиган, очки и светлая юбка</small></button></div><button class="touch-btn secondary-action" id="choose-character">Выбор персонажа</button><section class="audio-settings" id="audio-settings" hidden><label class="music-toggle"><input id="music-enabled" type="checkbox" checked><span>Фоновая музыка</span></label><label class="music-volume-label" for="music-volume"><span>Громкость музыки</span><strong id="music-volume-value">63%</strong></label><input id="music-volume" class="music-volume" type="range" min="0" max="100" step="1" value="63"></section><button class="touch-btn secondary-action settings-button" id="settings-button">⚙ Настройки</button><button class="touch-btn primary-action" id="overlay-action">Играть</button><button class="touch-btn menu-action" id="exit-menu" hidden>Выйти в меню</button></div></div>';
host.appendChild(overlay);
const controls=document.createElement('div');controls.id='controls';controls.innerHTML='<div class="control-pad"><button class="touch-btn control-btn" data-key="left" aria-label="Влево">‹</button><button class="touch-btn control-btn" data-key="right" aria-label="Вправо">›</button></div><div class="action-pad"><button class="touch-btn control-btn crouch-btn" data-key="crouch" aria-label="Присесть">↓</button><button class="touch-btn control-btn jump-btn" data-key="jump" aria-label="Прыжок">↑</button></div>';host.appendChild(controls);
const scoreNode=hud.querySelector('#score');
const scoreRemainingNode=hud.querySelector('#score-remaining');
const livesNode=hud.querySelector('#lives');
const timeOfDayNode=hud.querySelector('#time-of-day');
const pauseButton=hud.querySelector('#pause-button');
const overlayTitle=overlay.querySelector('#overlay-title'),overlayText=overlay.querySelector('#overlay-text'),overlayAction=overlay.querySelector('#overlay-action');
const characterPicker=overlay.querySelector('#character-picker');
const chooseCharacterButton=overlay.querySelector('#choose-character');
const exitMenuButton=overlay.querySelector('#exit-menu');
const settingsButton=overlay.querySelector('#settings-button');
const settingsPanel=overlay.querySelector('#audio-settings');
const musicEnabledInput=overlay.querySelector('#music-enabled');
const musicVolumeInput=overlay.querySelector('#music-volume');
const musicVolumeValue=overlay.querySelector('#music-volume-value');
const musicSettings=(()=>{
  try{
    const saved=JSON.parse(localStorage.getItem('novogodnee_audio_settings')||'{}');
    return {enabled:saved.enabled!==false,volume:Number.isFinite(saved.volume)?THREE.MathUtils.clamp(saved.volume,0,100):62.5};
  }catch{return {enabled:true,volume:62.5};}
})();
function saveMusicSettings(){
  try{localStorage.setItem('novogodnee_audio_settings',JSON.stringify(musicSettings));}catch{}
}
function syncMusicSettingsUI(){
  if(musicEnabledInput)musicEnabledInput.checked=musicSettings.enabled;
  if(musicVolumeInput)musicVolumeInput.value=String(musicSettings.volume);
  if(musicVolumeValue)musicVolumeValue.textContent=Math.round(musicSettings.volume)+'%';
  if(musicVolumeInput)musicVolumeInput.disabled=!musicSettings.enabled;
}
function applyMusicSettings(){
  if(backgroundMusic){
    backgroundMusic.volume=.12*(musicSettings.volume/100);
    if(!musicSettings.enabled||musicSettings.volume===0){
      backgroundMusic.pause();
    }else if(gameState==='running'||gameState==='intro'){
      backgroundMusic.play().catch(error=>console.warn('Не удалось запустить фоновую музыку:',error));
    }
  }
  saveMusicSettings();
  syncMusicSettingsUI();
}
syncMusicSettingsUI();
settingsButton.addEventListener('click',()=>{
  settingsPanel.hidden=!settingsPanel.hidden;
  settingsButton.textContent=settingsPanel.hidden?'⚙ Настройки':'Закрыть настройки';
});
musicEnabledInput.addEventListener('change',()=>{
  musicSettings.enabled=musicEnabledInput.checked;
  applyMusicSettings();
});
musicVolumeInput.addEventListener('input',()=>{
  musicSettings.volume=Number(musicVolumeInput.value);
  applyMusicSettings();
});
chooseCharacterButton.addEventListener('click',()=>{
  if(gameState!=='ready')return;
  characterPicker.hidden=!characterPicker.hidden;
  chooseCharacterButton.textContent=characterPicker.hidden?'Выбор персонажа':'Скрыть выбор';
});
characterPicker.querySelectorAll('[data-character]').forEach(button=>{
  button.addEventListener('click',()=>{
    if(gameState!=='ready')return;
    selectCharacter(button.dataset.character);
    characterPicker.querySelectorAll('[data-character]').forEach(item=>item.classList.toggle('selected',item===button));
    overlayText.textContent=button.dataset.character==='nikitka'?'Выбран Никитка. Готов к зимнему приключению!':'Выбрана Миланка. Готова к зимнему приключению!';
    characterPicker.hidden=true;chooseCharacterButton.textContent='Выбор персонажа';
  });
});
let gameState='ready',staticFrameRendered=false,gameIntro=null;

// A complete day/night loop: midday -> dusk -> night -> dawn -> midday.
// A full cycle lasts four minutes, giving daylight and night a little more time.
const DAY_NIGHT_CYCLE_SECONDS=240;
const dayNightEpoch=performance.now()/1000;
let lastNightFactor=-1;
let lastTimeOfDayLabel='';
const dayColors={
  horizon:new THREE.Color(0xb9dcf1),
  mid:new THREE.Color(0x82bce3),
  top:new THREE.Color(0x397db9),
  haze:new THREE.Color(0xc9e1f1),
  fog:new THREE.Color(0x91abc4),
  sun:new THREE.Color(0xc3d7ee),
  hemi:new THREE.Color(0xd0e3f2),
  ground:new THREE.Color(0x526779),
  ambient:new THREE.Color(0xc9d9e8),
  fill:new THREE.Color(0xa6c8e8),
  snow:new THREE.Color(0xcbd8e4),
  darkSnow:new THREE.Color(0xc1d4e1),
  road:new THREE.Color(0xffffff),
  path:new THREE.Color(0xe4eff5),
  pathEdge:new THREE.Color(0xdce6eb),
  cloud:new THREE.Color(0xd9e4ed),
  cloudShade:new THREE.Color(0xaebfce),
  offWindow:new THREE.Color(0x71899c),
  lampGlass:new THREE.Color(0xc9d2d7),
  snowParticles:new THREE.Color(0xffffff)
};
const nightColors={
  horizon:new THREE.Color(0x2d4058),
  mid:new THREE.Color(0x17263d),
  top:new THREE.Color(0x080f20),
  haze:new THREE.Color(0x45536a),
  fog:new THREE.Color(0x33465f),
  sun:new THREE.Color(0x66799e),
  hemi:new THREE.Color(0x7187a4),
  ground:new THREE.Color(0x293d55),
  ambient:new THREE.Color(0x91a7c2),
  fill:new THREE.Color(0x879fc8),
  snow:new THREE.Color(0xa8b9cf),
  darkSnow:new THREE.Color(0x71859e),
  road:new THREE.Color(0x879bb2),
  path:new THREE.Color(0x8194ab),
  pathEdge:new THREE.Color(0x6b8098),
  cloud:new THREE.Color(0x8290a4),
  cloudShade:new THREE.Color(0x4d5d74),
  offWindow:new THREE.Color(0x192a3d),
  lampGlass:new THREE.Color(0xffd99b),
  snowParticles:new THREE.Color(0xb8d3f0)
};
const duskColors={
  sun:new THREE.Color(0xe4b18f),
  horizon:new THREE.Color(0xb18a80),
  mid:new THREE.Color(0x6c5965),
  haze:new THREE.Color(0xc49b87),
  fog:new THREE.Color(0x8e7c7d)
};
function updateDayNight(nowSeconds){
  const phase=((nowSeconds-dayNightEpoch)%DAY_NIGHT_CYCLE_SECONDS)/DAY_NIGHT_CYCLE_SECONDS;
  const nightFactor=(1-Math.cos(phase*Math.PI*2))*.5;
  starMaterial.uniforms.uTime.value=nowSeconds;
  if(Math.abs(nightFactor-lastNightFactor)<.00068)return false;
  lastNightFactor=nightFactor;
  const duskFactor=Math.pow(Math.abs(Math.sin(phase*Math.PI*2)),8);
  const lampFactor=THREE.MathUtils.smoothstep(nightFactor,.24,.78);
  const mix=(target,day,night)=>target.copy(day).lerp(night,nightFactor);
  mix(skyMaterial.uniforms.horizonColor.value,dayColors.horizon,nightColors.horizon)
    .lerp(duskColors.horizon,duskFactor*.34);
  mix(skyMaterial.uniforms.midColor.value,dayColors.mid,nightColors.mid)
    .lerp(duskColors.mid,duskFactor*.22);
  mix(skyMaterial.uniforms.topColor.value,dayColors.top,nightColors.top);
  mix(skyMaterial.uniforms.warmHaze.value,dayColors.haze,nightColors.haze)
    .lerp(duskColors.haze,duskFactor*.38);
  scene.background.copy(skyMaterial.uniforms.horizonColor.value);
  scene.fog.color.copy(dayColors.fog).lerp(nightColors.fog,nightFactor)
    .lerp(duskColors.fog,duskFactor*.16);
  // Keep the horizon readable; the old short fog range created a pale veil over the whole view.
  scene.fog.near=THREE.MathUtils.lerp(58,52,nightFactor);
  scene.fog.far=THREE.MathUtils.lerp(220,190,nightFactor);

  // The key light keeps its direction, preserving the baked static shadow map.
  sun.color.copy(dayColors.sun).lerp(nightColors.sun,nightFactor).lerp(duskColors.sun,duskFactor*.46);
  sun.intensity=THREE.MathUtils.lerp(3.2,.13,nightFactor)*(1-duskFactor*.16);
  hemi.color.copy(dayColors.hemi).lerp(nightColors.hemi,nightFactor);
  hemi.groundColor.copy(dayColors.ground).lerp(nightColors.ground,nightFactor);
  hemi.intensity=THREE.MathUtils.lerp(2.15,.82,nightFactor);
  ambientLight.color.copy(dayColors.ambient).lerp(nightColors.ambient,nightFactor);
  ambientLight.intensity=THREE.MathUtils.lerp(.48,.34,nightFactor);
  fill.color.copy(dayColors.fill).lerp(nightColors.fill,nightFactor);
  fill.intensity=THREE.MathUtils.lerp(1.0,.96,nightFactor);

  // Snow, road and cloud materials darken gradually instead of switching abruptly.
  snowMat.color.copy(dayColors.snow).lerp(nightColors.snow,nightFactor);
  groundSnowMat.color.copy(dayColors.snow).lerp(nightColors.snow,nightFactor);
  darkSnowMat.color.copy(dayColors.darkSnow).lerp(nightColors.darkSnow,nightFactor);
  roadSurfaceMat.color.copy(dayColors.road).lerp(nightColors.road,nightFactor);
  pathMat.color.copy(dayColors.path).lerp(nightColors.path,nightFactor);
  pathEdgeMat.color.copy(dayColors.pathEdge).lerp(nightColors.pathEdge,nightFactor);
  cloudWhite.color.copy(dayColors.cloud).lerp(nightColors.cloud,nightFactor);
  cloudShade.color.copy(dayColors.cloudShade).lerp(nightColors.cloudShade,nightFactor);
  windowOffMat.color.copy(dayColors.offWindow).lerp(nightColors.offWindow,nightFactor);
  snowPoints.material.color.copy(dayColors.snowParticles).lerp(nightColors.snowParticles,nightFactor);
  snowPoints.material.opacity=THREE.MathUtils.lerp(.42,.52,nightFactor);
  starMaterial.uniforms.uOpacity.value=THREE.MathUtils.smoothstep(nightFactor,.10,.62)*.96;

  // Coloured panes stay visible by day but do not glow. A subset comes alive at dusk.
  windowMat.emissiveIntensity=.015+.52*lampFactor;
  windowCoolMat.emissiveIntensity=.01+.30*lampFactor;
  windowPinkMat.emissiveIntensity=.01+.27*lampFactor;
  windowGreenMat.emissiveIntensity=.01+.28*lampFactor;
  windowAmberMat.emissiveIntensity=.01+.34*lampFactor;
  lampGlass.material.color.copy(dayColors.lampGlass).lerp(nightColors.lampGlass,lampFactor);
  lampGlassMaterial.emissiveIntensity=.015+2.7*lampFactor;
  lampBulbMaterial.emissiveIntensity=.015+2.9*lampFactor;
  lampGlowMaterial.opacity=.22*lampFactor;
    if(!isMobileDevice){
    lampLight.intensity=27*lampFactor;
    lampSpotLight.intensity=56*lampFactor;
  }
  additionalLampSources.forEach(source=>{
    if(!isMobileDevice){
      source.point.intensity=23*lampFactor;
      source.spot.intensity=49*lampFactor;
    }
    source.glassMat.emissiveIntensity=.02+2.1*lampFactor;
    source.bulbMat.emissiveIntensity=.02+2.3*lampFactor;
    source.glowMat.opacity=.2*lampFactor;
  });
  windowLightSources.forEach(light=>{light.intensity=light.userData.nightIntensity*lampFactor;});
  backgroundHouseLights.forEach(light=>{light.intensity=light.userData.nightIntensity*lampFactor;});
  // By day the headlamp glass only catches a faint sun reflection. At night the
  // real spotlights illuminate the road; no artificial cone texture is drawn.
  if(nexia.userData.headlampMaterial)nexia.userData.headlampMaterial.emissiveIntensity=.035+2.35*lampFactor;
  if(!isMobileDevice){
    carHeadlightSources.forEach(source=>{
      source.spot.intensity=42*lampFactor;
      source.fill.intensity=7*lampFactor;
    });
  }
  if(bloomPass)bloomPass.strength=.022+.045*lampFactor;

  if(winterGradePass){
    winterGradePass.uniforms.saturation.value=THREE.MathUtils.lerp(.88,.82,nightFactor)+duskFactor*.025;
    winterGradePass.uniforms.exposure.value=THREE.MathUtils.lerp(1.08,.91,nightFactor);
  }
  if(timeOfDayNode){
    const label=nightFactor>.67?'☾ НОЧЬ':nightFactor>.27?'◒ СУМЕРКИ':'☀ ДЕНЬ';
    const phaseName=nightFactor>.67?'night':nightFactor>.27?'dusk':'day';
    if(label!==lastTimeOfDayLabel){
      timeOfDayNode.textContent=label;
      timeOfDayNode.dataset.phase=phaseName;
      lastTimeOfDayLabel=label;
    }
  }
  return true;
}
function setGameState(next){
  const wasRunning=gameState==='running';
  gameState=next;staticFrameRendered=false;
  pauseButton.hidden=next==='dead'||next==='won'||next==='intro';
  if(next==='intro'){
    // Start the soundtrack on the Play click and keep it running through the entrance animation.
    startBackgroundMusic();
  }else if(next!=='running'){
    if(backgroundMusic&&!backgroundMusic.paused)backgroundMusic.pause();
    if(boar?.runSound){stopQuietMovementLoop(boar.runSound);boar.runSound=null;}
    if(poleActor?.rollSound){stopQuietMovementLoop(poleActor.rollSound);poleActor.rollSound=null;}
  }else if(!wasRunning){
    startBackgroundMusic();
    if(boar&&!boar.runSound)boar.runSound=createQuietMovementLoop('boar');
    if(poleActor&&!poleActor.arrived&&!poleActor.rollSound)poleActor.rollSound=createQuietMovementLoop('pole');
    if(poleActor&&poleActor.returning&&!poleActor.rollSound)poleActor.rollSound=createQuietMovementLoop('pole');
  }
  overlay.classList.toggle('visible',next!=='running'&&next!=='intro');
  pauseButton.textContent=next==='paused'?'▶ Продолжить':'Ⅱ Пауза';
  chooseCharacterButton.hidden=next!=='ready';
  chooseCharacterButton.style.display=next==='ready'?'':'none';
  if(next!=='ready'){
    characterPicker.hidden=true;
    chooseCharacterButton.textContent='Выбор персонажа';
  }
  exitMenuButton.hidden=next!=='paused';
  if(next==='ready'){
    overlayText.style.display='none';
    overlayTitle.textContent='Новогодняя история';
    overlayText.textContent='Собирай подарки и мандарины, избегай сосулек и перепрыгивай кабанчиков.';
    overlayAction.textContent='Играть';
  }
  if(next==='paused'){
    overlayText.style.display='';
    overlayTitle.textContent='Пауза';
    overlayText.textContent='Игра остановлена. Можно продолжить или выйти в меню.';
    overlayAction.textContent='Продолжить';
  }
  if(next==='won'){
    overlayText.style.display='';
    overlayTitle.textContent='670 очков!';
    overlayText.textContent='Ты поймал напарника! Новогоднее приключение завершено.';
    overlayAction.textContent='Играть ещё раз';
  }
  if(next==='dead'){
    overlayText.style.display='';
    overlayTitle.textContent='Игра окончена';
    overlayText.textContent='Жизни закончились. Набрано очков: '+score+'. Попробуй ещё раз!';
    overlayAction.textContent='Начать заново';
  }
  if(next!=='running')clearInputState();
}
let gameAudioContext=null;
let gameSfxMasterGain=null;
function getGameSfxOutput(){
  if(!gameAudioContext)return null;
  if(!gameSfxMasterGain){
    gameSfxMasterGain=gameAudioContext.createGain();
    gameSfxMasterGain.gain.value=1.18;
    gameSfxMasterGain.connect(gameAudioContext.destination);
  }
  return gameSfxMasterGain;
}
const gameVoiceFiles=[
  'cactus-male.mp3','cactus-female.mp3',
  'boar-1.mp3','boar-2.mp3',
  'pole-1.mp3','pole-2.mp3'
];
const gameVoiceBufferCache=new Map();
const gameVoiceLoadPromises=new Map();
function loadGameVoiceClip(file){
  if(!gameAudioContext)return Promise.reject(new Error('Web Audio недоступен'));
  if(gameVoiceBufferCache.has(file))return Promise.resolve(gameVoiceBufferCache.get(file));
  if(!gameVoiceLoadPromises.has(file)){
    const request=fetch('/art/voices/'+file)
      .then(response=>{
        if(!response.ok)throw new Error('Не удалось загрузить голос '+file+': '+response.status);
        return response.arrayBuffer();
      })
      .then(data=>gameAudioContext.decodeAudioData(data.slice(0)))
      .then(buffer=>{
        gameVoiceBufferCache.set(file,buffer);
        gameVoiceLoadPromises.delete(file);
        return buffer;
      })
      .catch(error=>{
        gameVoiceLoadPromises.delete(file);
        throw error;
      });
    gameVoiceLoadPromises.set(file,request);
  }
  return gameVoiceLoadPromises.get(file);
}
function primeGameVoiceClips(){
  if(!gameAudioContext)return;
  for(const file of gameVoiceFiles)loadGameVoiceClip(file).catch(error=>console.warn('Не удалось подготовить голос:',error));
}
function playGameVoiceClip(file,fallbackText,pitch=1,rate=.95,volume=.9){
  if(!gameAudioContext){
    sayGameLine(fallbackText,pitch,rate,volume);
    return;
  }
  loadGameVoiceClip(file).then(buffer=>{
    const source=gameAudioContext.createBufferSource();
    const gain=gameAudioContext.createGain();
    source.buffer=buffer;
    source.playbackRate.value=rate;
    gain.gain.value=volume;
    source.connect(gain);
    gain.connect(getGameSfxOutput());
    source.start();
  }).catch(error=>{
    console.warn('Не удалось воспроизвести встроенную реплику:',error);
    sayGameLine(fallbackText,pitch,rate,volume);
  });
}
function unlockGameAudio(){
  startBackgroundMusic();
  primePetrykAudio();
  const AudioContextClass=window.AudioContext||window.webkitAudioContext;
  if(!AudioContextClass)return;
  if(!gameAudioContext)gameAudioContext=new AudioContextClass();
  if(gameAudioContext.state==='suspended')gameAudioContext.resume().catch(()=>{});
  primeGameVoiceClips();
}
let backgroundMusic=null;
const backgroundTracks=[
  '/art/SQWOZ%20BAB%20-%20%D0%9A%D0%A3%D0%9F%D0%95%D0%A0%20(hitmos.fm).mp3',
  '/art/SQWOZ%20BAB,%20Satyr%20-%20%D0%A1%D0%9A%D0%98%D0%9D%D0%AC%20%D0%9D%D0%9E%D0%96%D0%9A%D0%98%20(hitmos.fm).mp3',
  '/art/Ivanzolo2004%20-%20%D0%91%D0%B0%D0%BE%D0%B1%D0%B0%D0%B1%20(hitmos.fm).mp3',
  '/art/Ivanzolo2004%20-%20%D0%9C%D0%B0%D1%80%D0%B0%D0%B1%D1%83%20(hitmos.fm).mp3',
  '/art/Gazan%20-%2067%20(hitmos.fm).mp3'
];
let backgroundTrackOrder=[],backgroundTrackIndex=0;
function shuffleBackgroundTracks(){
  const previousTrack=(()=>{try{return localStorage.getItem('novogodnee_last_background_track')||'';}catch{return '';}})();
  backgroundTrackOrder=backgroundTracks.slice();
  for(let i=backgroundTrackOrder.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [backgroundTrackOrder[i],backgroundTrackOrder[j]]=[backgroundTrackOrder[j],backgroundTrackOrder[i]];
  }
  // Avoid starting with the same song that played last time, even after a reload.
  if(backgroundTrackOrder.length>1&&backgroundTrackOrder[0]===previousTrack){
    const swapIndex=1+Math.floor(Math.random()*(backgroundTrackOrder.length-1));
    [backgroundTrackOrder[0],backgroundTrackOrder[swapIndex]]=[backgroundTrackOrder[swapIndex],backgroundTrackOrder[0]];
  }
  backgroundTrackIndex=0;
}
function startBackgroundMusic(){
  if(!backgroundMusic){
    backgroundMusic=new Audio();
    backgroundMusic.volume=.12*(musicSettings.volume/100);
    backgroundMusic.addEventListener('ended',playNextBackgroundTrack);
  }
  backgroundMusic.volume=.12*(musicSettings.volume/100);
  if(!musicSettings.enabled||musicSettings.volume===0){
    backgroundMusic.pause();
    return;
  }
  if(backgroundMusic.paused&&!backgroundMusic.src)playNextBackgroundTrack();
  else if(backgroundMusic.paused)backgroundMusic.play().catch(()=>{});
}
function playNextBackgroundTrack(){
  if(!backgroundMusic)return;
  if(backgroundTrackIndex>=backgroundTrackOrder.length)shuffleBackgroundTracks();
  const nextTrack=backgroundTrackOrder[backgroundTrackIndex++];
  try{localStorage.setItem('novogodnee_last_background_track',nextTrack);}catch{}
  backgroundMusic.src=nextTrack;
  backgroundMusic.volume=.12*(musicSettings.volume/100);
  if(musicSettings.enabled&&musicSettings.volume>0){
    backgroundMusic.play().catch(error=>console.warn('Не удалось запустить фоновую музыку:',error));
  }
}
function createQuietMovementLoop(kind){
  if(!gameAudioContext||gameAudioContext.state!=='running')return null;
  const sampleRate=gameAudioContext.sampleRate,duration=kind==='boar' ? .56 : 1.1;
  const buffer=gameAudioContext.createBuffer(1,Math.floor(sampleRate*duration),sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++){
    const t=i/sampleRate;
    if(kind==='boar'){
      const phase=(t%.14)/.14,tap=phase<.24?Math.exp(-phase*17):0;
      data[i]=(Math.random()*2-1)*tap*.92;
    }else data[i]=(Math.random()*2-1)*(.18+Math.random()*.16);
  }
  const source=gameAudioContext.createBufferSource(),filter=gameAudioContext.createBiquadFilter(),gain=gameAudioContext.createGain();
  source.buffer=buffer;source.loop=true;filter.type='lowpass';filter.frequency.value=kind==='boar'?430:760;
  gain.gain.value=kind==='boar' ? .16 : .078;
  source.connect(filter);filter.connect(gain);gain.connect(getGameSfxOutput());source.start();
  let wheelTone=null,wheelGain=null;
  if(kind==='pole'){
    wheelTone=gameAudioContext.createOscillator();wheelGain=gameAudioContext.createGain();
    wheelTone.type='sine';wheelTone.frequency.value=92;wheelGain.gain.value=.024;
    wheelTone.connect(wheelGain);wheelGain.connect(getGameSfxOutput());wheelTone.start();
  }
  return {source,filter,gain,wheelTone,wheelGain};
}
function stopQuietMovementLoop(loop){
  if(!loop||!gameAudioContext)return;
  const now=gameAudioContext.currentTime;
  try{
    loop.gain.gain.cancelScheduledValues(now);loop.gain.gain.setTargetAtTime(.0001,now,.035);loop.source.stop(now+.16);
    if(loop.wheelTone){loop.wheelGain.gain.setTargetAtTime(.0001,now,.035);loop.wheelTone.stop(now+.16);}
  }catch{}
}
function createParachuteFor(character){
  const rig=new THREE.Group();rig.name='VictoryParachute';
  const canopyColors=[0xf05a89,0xffcf55,0x55c6e8,0x8a78df,0x63c98b,0xff8a55];
  for(let i=0;i<canopyColors.length;i++){
    const geometry=new THREE.SphereGeometry(1,14,12,i*Math.PI/3,Math.PI/3,0,Math.PI/2);
    const panel=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:canopyColors[i],roughness:.72,side:THREE.DoubleSide}));
    panel.scale.set(1.55,.76,1.02);panel.position.y=3.48;panel.castShadow=true;rig.add(panel);
  }
  const rim=new THREE.Mesh(new THREE.TorusGeometry(1.48,.035,8,48),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.4}));
  rim.rotation.x=Math.PI/2;rim.scale.set(1,.72,.68);rim.position.y=3.50;rig.add(rim);
  const ropeMaterial=new THREE.MeshStandardMaterial({color:0xf8f5e8,roughness:.82});
  for(const side of [-1,1])for(const front of [-1,1]){
    const points=[
      new THREE.Vector3(side*1.25,3.38,front*.62),
      new THREE.Vector3(side*.85,2.72,front*.38),
      new THREE.Vector3(side*.28,1.76,front*.13)
    ];
    const curve=new THREE.CatmullRomCurve3(points);
    rig.add(new THREE.Mesh(new THREE.TubeGeometry(curve,12,.014,6,false),ropeMaterial));
  }
  const harness=new THREE.Mesh(new THREE.TorusGeometry(.31,.035,8,24),ropeMaterial);
  harness.position.set(0,1.72,.05);harness.scale.set(1,.85,1);rig.add(harness);
  character.root.add(rig);
  return rig;
}
const animalBallGeometry=new THREE.SphereGeometry(1,28,20);
sharedGeometrySet.add(animalBallGeometry);
function addAnimalBall(parent,material,x,y,z,sx,sy,sz){
  const mesh=new THREE.Mesh(animalBallGeometry,material);
  mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);
  mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function addAnimalTube(parent,points,radius,material,segments=22){
  const curve=new THREE.CatmullRomCurve3(points.map(point=>new THREE.Vector3(point[0],point[1],point[2])));
  const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,segments,radius,8,false),material);
  mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function createCooperModel(){
  const root=new THREE.Group();root.name='CooperFrenchBulldog';
  const coat=new THREE.MeshStandardMaterial({color:0xc9935e,roughness:.88});
  const coatLight=new THREE.MeshStandardMaterial({color:0xe0b27e,roughness:.9});
  const brindle=new THREE.MeshStandardMaterial({color:0x80563c,roughness:.94});
  const muzzle=new THREE.MeshStandardMaterial({color:0x302a2a,roughness:.86});
  const noseMat=new THREE.MeshStandardMaterial({color:0x171719,roughness:.42});
  const innerEar=new THREE.MeshStandardMaterial({color:0x744c4a,roughness:.9});
  const pawMat=new THREE.MeshStandardMaterial({color:0x9a6d4e,roughness:.92});
  const eyeMat=new THREE.MeshStandardMaterial({color:0x17191b,roughness:.18});
  const shineMat=new THREE.MeshBasicMaterial({color:0xffffff});
  const collarMat=new THREE.MeshStandardMaterial({color:0x9b344b,roughness:.48,metalness:.08});
  const tagMat=new THREE.MeshStandardMaterial({color:0xf4cb69,metalness:.42,roughness:.3});
  addAnimalBall(root,coat,0,.61,-.04,.48,.39,.68);
  addAnimalBall(root,coatLight,0,.54,.39,.36,.34,.36);
  addAnimalBall(root,coat,0,.84,.31,.34,.30,.34);
  // Subtle brindle markings across the back give Cooper a natural fawn coat.
  for(let i=0;i<6;i++){
    const z=-.43+i*.15;
    addAnimalTube(root,[[-.29,.91,z],[0,1.005,z+.035],[.29,.91,z]],.014,brindle,14);
  }
  const neckBand=new THREE.Mesh(new THREE.TorusGeometry(.285,.045,9,32),collarMat);
  neckBand.position.set(0,.82,.39);neckBand.rotation.x=Math.PI/2;root.add(neckBand);
  const tag=new THREE.Mesh(new THREE.SphereGeometry(.075,12,10),tagMat);
  tag.scale.set(.78,1.1,.34);tag.position.set(0,.73,.68);root.add(tag);
  const head=new THREE.Group();head.position.set(0,1.12,.39);root.add(head);
  addAnimalBall(head,coat,0,0,0,.39,.37,.35);
  addAnimalBall(head,muzzle,0,-.055,.245,.31,.245,.17);
  addAnimalBall(head,coatLight,0,-.20,.31,.235,.13,.16);
  addAnimalBall(head,noseMat,0,-.065,.405,.105,.075,.075);
  for(const side of [-1,1]){
    // Broad upright bat ears, a defining French bulldog feature.
    const ear=new THREE.Mesh(new THREE.ConeGeometry(.19,.46,4),coat);
    ear.position.set(side*.265,.345,-.035);ear.rotation.z=-side*.16;ear.rotation.x=-.09;ear.scale.set(1,1,.62);ear.castShadow=true;head.add(ear);
    const inner=new THREE.Mesh(new THREE.ConeGeometry(.105,.30,4),innerEar);
    inner.position.set(side*.265,.355,.043);inner.rotation.z=-side*.16;inner.rotation.x=-.09;inner.scale.set(1,1,.60);head.add(inner);
    addAnimalBall(head,eyeMat,side*.205,.075,.275,.052,.065,.035);
    addAnimalBall(head,shineMat,side*.19,.095,.306,.018,.021,.012);
    addAnimalBall(head,coatLight,side*.14,-.205,.405,.115,.10,.10);
    addAnimalBall(head,noseMat,side*.045,-.065,.468,.018,.014,.012);
  }
  const legs=[];
  for(const [side,z] of [[-1,.38],[1,.38],[-1,-.43],[1,-.43]]){
    const leg=new THREE.Group();leg.position.set(side*.285,.34,z);root.add(leg);
    const upper=new THREE.Mesh(new THREE.CylinderGeometry(.105,.115,.28,12),coat);
    upper.position.y=-.12;upper.castShadow=true;leg.add(upper);
    addAnimalBall(leg,pawMat,0,-.285,.035,.135,.085,.155);
    legs.push(leg);
  }
  const tail=new THREE.Group();tail.position.set(0,.76,-.67);root.add(tail);
  addAnimalBall(tail,coat,0,.015,-.07,.105,.11,.13);
  addAnimalBall(tail,brindle,0,.025,-.13,.055,.065,.065);
  if(isMobileDevice){
    collapseDirectStaticMeshes(root,'CooperBody');
    collapseDirectStaticMeshes(head,'CooperHead');
    legs.forEach((leg,index)=>collapseDirectStaticMeshes(leg,'CooperLeg'+index));
    collapseDirectStaticMeshes(tail,'CooperTail');
  }
  return {root,legs,head,tail,kind:'cooper',time:0};
}
function createKuzyaModel(){
  const root=new THREE.Group();root.name='KuzyaStripedCat';
  const coat=new THREE.MeshStandardMaterial({color:0xb88658,roughness:.91});
  const coatLight=new THREE.MeshStandardMaterial({color:0xd8b486,roughness:.93});
  const stripe=new THREE.MeshStandardMaterial({color:0x69452f,roughness:.96});
  const cream=new THREE.MeshStandardMaterial({color:0xf0dfc8,roughness:.95});
  const earInner=new THREE.MeshStandardMaterial({color:0xb87570,roughness:.9});
  const eyeRim=new THREE.MeshStandardMaterial({color:0x5b4530,roughness:.62});
  const iris=new THREE.MeshStandardMaterial({color:0x8eae63,roughness:.32});
  const pupil=new THREE.MeshStandardMaterial({color:0x171817,roughness:.22});
  const noseMat=new THREE.MeshStandardMaterial({color:0xc98282,roughness:.55});
  const whiskerMat=new THREE.MeshStandardMaterial({color:0xeee7db,roughness:.95});
  addAnimalBall(root,coat,0,.57,-.045,.34,.36,.62);
  addAnimalBall(root,cream,0,.51,.34,.265,.29,.28);
  // Tiger-like dark stripes follow the curved back and sides.
  for(let i=0;i<7;i++){
    const z=-.43+i*.135;
    addAnimalTube(root,[[-.25,.78,z-.035],[-.17,.91,z],[0,.955,z+.025],[.17,.91,z]],.018,stripe,16);
    addAnimalTube(root,[[-.30,.72,z-.045],[-.35,.76,z],[ -.33,.82,z+.06]],.013,stripe,12);
    addAnimalTube(root,[[.30,.72,z-.045],[.35,.76,z],[.33,.82,z+.06]],.013,stripe,12);
  }
  const head=new THREE.Group();head.position.set(0,1.06,.39);root.add(head);
  addAnimalBall(head,coatLight,0,0,0,.345,.33,.31);
  for(const side of [-1,1]){
    const ear=new THREE.Mesh(new THREE.ConeGeometry(.16,.39,3),coat);
    ear.position.set(side*.225,.295,-.055);ear.rotation.z=-side*.18;ear.rotation.x=-.08;ear.castShadow=true;head.add(ear);
    const inner=new THREE.Mesh(new THREE.ConeGeometry(.09,.25,3),earInner);
    inner.position.set(side*.225,.31,.018);inner.rotation.z=-side*.18;inner.rotation.x=-.08;head.add(inner);
    addAnimalBall(head,eyeRim,side*.145,.045,.244,.09,.105,.045);
    addAnimalBall(head,iris,side*.145,.045,.278,.061,.077,.025);
    addAnimalBall(head,pupil,side*.145,.045,.299,.022,.065,.014);
    addAnimalBall(head,cream,side*.12,-.145,.245,.145,.105,.11);
    addAnimalBall(head,whiskerMat,side*.225,-.13,.31,.014,.014,.014);
    addAnimalTube(head,[[side*.20,-.14,.31],[side*.34,-.13,.36],[side*.49,-.10,.39]],.007,whiskerMat,12);
    addAnimalTube(head,[[side*.20,-.18,.30],[side*.35,-.21,.34],[side*.47,-.24,.35]],.006,whiskerMat,12);
  }
  addAnimalBall(head,noseMat,0,-.125,.36,.055,.04,.045);
  addAnimalTube(head,[[0,-.16,.365],[0,-.205,.36],[-.055,-.225,.345]],.012,stripe,9);
  addAnimalTube(head,[[0,-.205,.36],[.055,-.225,.345]],.012,stripe,9);
  // Three characteristic forehead marks.
  for(let i=-1;i<=1;i++)addAnimalTube(head,[[i*.07,.27,.12],[i*.055,.19,.245],[i*.04,.12,.28]],.014,stripe,12);
  const legs=[];
  for(const [side,z] of [[-1,.34],[1,.34],[-1,-.36],[1,-.36]]){
    const leg=new THREE.Group();leg.position.set(side*.225,.31,z);root.add(leg);
    const lower=new THREE.Mesh(new THREE.CylinderGeometry(.065,.073,.27,11),coat);
    lower.position.y=-.12;lower.castShadow=true;leg.add(lower);
    addAnimalBall(leg,cream,0,-.275,.035,.095,.065,.12);
    legs.push(leg);
  }
  const tail=new THREE.Group();tail.position.set(0,.68,-.55);root.add(tail);
  addAnimalTube(tail,[[0,0,0],[.08,.12,-.18],[.19,.34,-.31],[.22,.56,-.39],[.12,.72,-.43]],.075,coat,28);
  addAnimalTube(tail,[[.15,.34,-.31],[.22,.38,-.33],[.25,.44,-.36]],.018,stripe,12);
  addAnimalTube(tail,[[.20,.55,-.39],[.19,.60,-.41],[.17,.65,-.43]],.018,stripe,12);
  if(isMobileDevice){
    collapseDirectStaticMeshes(root,'KuzyaBody');
    collapseDirectStaticMeshes(head,'KuzyaHead');
    legs.forEach((leg,index)=>collapseDirectStaticMeshes(leg,'KuzyaLeg'+index));
    collapseDirectStaticMeshes(tail,'KuzyaTail');
  }
  return {root,legs,head,tail,kind:'kuzya',time:0};
}
function playAnimalVoice(kind){
  if(!gameAudioContext)return;
  if(gameAudioContext.state!=='running'){
    gameAudioContext.resume().then(()=>playAnimalVoice(kind)).catch(()=>{});
    return;
  }
  const now=gameAudioContext.currentTime;
  if(kind==='cooper'){
    // Two short, low cartoon barks.
    for(const offset of [0,.19]){
      const start=now+offset,osc=gameAudioContext.createOscillator(),filter=gameAudioContext.createBiquadFilter(),gain=gameAudioContext.createGain();
      osc.type='triangle';osc.frequency.setValueAtTime(178,start);osc.frequency.exponentialRampToValueAtTime(92,start+.12);
      filter.type='lowpass';filter.frequency.value=620;
      gain.gain.setValueAtTime(.0001,start);gain.gain.linearRampToValueAtTime(.17,start+.018);gain.gain.exponentialRampToValueAtTime(.0001,start+.16);
      osc.connect(filter);filter.connect(gain);gain.connect(getGameSfxOutput());osc.start(start);osc.stop(start+.17);
    }
  }else{
    // A rising and falling tonal glide gives Kuzya a short, recognizable meow.
    const osc=gameAudioContext.createOscillator(),harmonic=gameAudioContext.createOscillator(),filter=gameAudioContext.createBiquadFilter(),gain=gameAudioContext.createGain();
    osc.type='sawtooth';harmonic.type='sine';
    osc.frequency.setValueAtTime(560,now);osc.frequency.exponentialRampToValueAtTime(850,now+.16);osc.frequency.exponentialRampToValueAtTime(590,now+.48);
    harmonic.frequency.setValueAtTime(1120,now);harmonic.frequency.exponentialRampToValueAtTime(1700,now+.16);harmonic.frequency.exponentialRampToValueAtTime(1180,now+.48);
    filter.type='lowpass';filter.frequency.value=1450;
    gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(.105,now+.045);gain.gain.setValueAtTime(.095,now+.27);gain.gain.exponentialRampToValueAtTime(.0001,now+.52);
    osc.connect(filter);harmonic.connect(filter);filter.connect(gain);gain.connect(getGameSfxOutput());
    osc.start(now);harmonic.start(now);osc.stop(now+.54);harmonic.stop(now+.54);
  }
}
function spawnAnimalDrop(kind){
  const animal=kind==='cooper'?createCooperModel():createKuzyaModel();
  const startX=THREE.MathUtils.clamp(hero.position.x+THREE.MathUtils.randFloat(-2.1,2.1),-8.5,8.5);
  animal.root.position.set(startX,9.3,hero.position.z);
  scene.add(animal.root);
  const parachute=createParachuteFor(animal);
  parachute.name=kind==='cooper'?'CooperParachute':'KuzyaParachute';
  parachute.scale.setScalar(kind==='cooper'?.72:.69);
  animalCatchPoseTimer=3.45;
  animalCharacters.push({
    ...animal,parachute,phase:'falling',age:0,startX,targetX:kind==='cooper'?-4.1:3.05,
    targetZ:-1.12,speed:kind==='cooper'?4.1:4.45,biteTimer:0,damageApplied:false
  });
}
function checkAnimalMilestones(previousScore,nextScore){
  for(const [milestone,kind] of [[200,'cooper'],[400,'kuzya']]){
    if(previousScore<milestone&&nextScore>=milestone&&!animalMilestonesTriggered.has(milestone)){
      animalMilestonesTriggered.add(milestone);
      spawnAnimalDrop(kind);
    }
  }
}
function catchAnimal(animal){
  if(animal.phase!=='falling')return;
  if(animal.parachute?.parent){
    animal.root.remove(animal.parachute);disposeTransientObject(animal.parachute);animal.parachute=null;
  }
  animal.phase='running';animal.time=0;animal.root.position.y=0;
  animalCatchPoseTimer=.85;
  const previousScore=score;score+=50;updateScoreHud();
  showScorePopup(50,animal.root.position.x,animal.root.position.y+1.55,animal.root.position.z,animal.kind==='cooper'?'mandarin':'gift');
  if(score>previousScore)checkAnimalMilestones(previousScore,score);
  playAnimalVoice(animal.kind);
  if(score>=TARGET_SCORE&&!scoreCelebrationTriggered)beginScoreCelebration();
}
function animateAnimalModel(animal,dt,moving){
  animal.time+=dt;
  const stride=animal.time*(animal.kind==='cooper'?12.8:13.6);
  animal.legs.forEach((leg,index)=>{
    const phase=(index===0||index===3)?0:Math.PI;
    const target=moving?Math.sin(stride+phase)*(animal.kind==='cooper'?.62:.72):0;
    leg.rotation.x=THREE.MathUtils.lerp(leg.rotation.x,target,Math.min(1,dt*(moving?12:7)));
  });
  if(animal.kind==='cooper'){
    animal.tail.rotation.z=THREE.MathUtils.lerp(animal.tail.rotation.z,Math.sin(animal.time*13)*.24,Math.min(1,dt*10));
    animal.head.rotation.x=THREE.MathUtils.lerp(animal.head.rotation.x,moving?Math.sin(stride)*.035:0,Math.min(1,dt*6));
  }else{
    animal.tail.rotation.x=THREE.MathUtils.lerp(animal.tail.rotation.x,Math.sin(animal.time*3.1)*.12,Math.min(1,dt*5));
    animal.tail.rotation.z=THREE.MathUtils.lerp(animal.tail.rotation.z,Math.sin(animal.time*2.2)*.10,Math.min(1,dt*5));
    animal.head.rotation.x=THREE.MathUtils.lerp(animal.head.rotation.x,moving?Math.sin(stride)*.025:Math.sin(animal.time*1.5)*.012,Math.min(1,dt*6));
  }
}
function createPetrykCabbage(scale=1){
  const group=new THREE.Group();group.name='PetrykCabbage';
  const coreMat=mat(0xa6c96a,.9),leafMats=[mat(0x82b84e,.92),mat(0x9acb59,.9),mat(0xb4d878,.94)];
  const core=new THREE.Mesh(new THREE.SphereGeometry(.37,22,18),coreMat);
  core.scale.set(1,.96,.93);core.castShadow=true;core.receiveShadow=true;group.add(core);
  for(let i=0;i<8;i++){
    const angle=i*Math.PI/4;
    const leaf=new THREE.Mesh(new THREE.SphereGeometry(.31,18,14),leafMats[i%leafMats.length]);
    leaf.scale.set(.72,.24,.92);
    leaf.position.set(Math.cos(angle)*.245,Math.sin(i*1.7)*.035,Math.sin(angle)*.245);
    leaf.rotation.y=-angle;leaf.rotation.z=Math.cos(angle)*.12;
    leaf.castShadow=true;leaf.receiveShadow=true;group.add(leaf);
  }
  const topLeaf=new THREE.Mesh(new THREE.SphereGeometry(.22,16,12),leafMats[2]);
  topLeaf.scale.set(.9,.22,.9);topLeaf.position.set(0,.29,0);topLeaf.rotation.x=-.18;group.add(topLeaf);
  group.scale.setScalar(scale);
  return group;
}
function createPetrykRabbit(direction){
  const root=new THREE.Group();root.name='PetrykRabbit';
  const fur=mat(0xe7e2d6,.94),furLight=mat(0xf6f0e5,.96);
  const pink=mat(0xd98d91,.88),dark=mat(0x302b2a,.45),eyeShine=mat(0xffffff,.25);
  addAnimalBall(root,fur,0,.72,-.03,.43,.48,.52);
  addAnimalBall(root,furLight,0,.71,.36,.30,.31,.25);
  const head=new THREE.Group();head.position.set(0,1.28,.25);root.add(head);
  addAnimalBall(head,furLight,0,0,0,.38,.36,.34);
  for(const side of [-1,1]){
    const ear=new THREE.Mesh(new THREE.SphereGeometry(1,18,14),fur);
    ear.position.set(side*.19,.40,-.025);ear.scale.set(.13,.46,.115);ear.rotation.z=-side*.12;ear.castShadow=true;head.add(ear);
    const inner=new THREE.Mesh(new THREE.SphereGeometry(1,16,12),pink);
    inner.position.set(side*.19,.41,.071);inner.scale.set(.072,.32,.035);inner.rotation.z=-side*.12;head.add(inner);
    addAnimalBall(head,dark,side*.145,.045,.30,.043,.052,.025);
    addAnimalBall(head,eyeShine,side*.132,.065,.322,.014,.016,.009);
    addAnimalBall(head,fur,side*.115,-.13,.30,.105,.09,.08);
    addAnimalBall(root,furLight,side*.22,.20,.16,.17,.13,.23);
  }
  addAnimalBall(head,pink,0,-.105,.34,.055,.043,.035);
  addAnimalBall(head,dark,0,-.19,.326,.025,.014,.012);
  const legs=[];
  for(const [side,z] of [[-1,.25],[1,.25],[-1,-.28],[1,-.28]]){
    const leg=new THREE.Group();leg.position.set(side*.22,.32,z);root.add(leg);
    addAnimalBall(leg,fur,0,-.10,0,.13,.19,.14);
    addAnimalBall(leg,furLight,0,-.22,.07,.14,.075,.16);
    legs.push(leg);
  }
  addAnimalBall(root,furLight,0,.67,-.52,.16,.16,.16);
  const cabbage=createPetrykCabbage(.92);
  cabbage.position.set(0,1.02,.58);root.add(cabbage);
  root.rotation.y=direction>0?Math.PI/2:-Math.PI/2;
  if(isMobileDevice){
    collapseDirectStaticMeshes(root,'PetrykRabbitBody');
    collapseDirectStaticMeshes(head,'PetrykRabbitHead');
    legs.forEach((leg,index)=>collapseDirectStaticMeshes(leg,'PetrykRabbitLeg'+index));
    collapseDirectStaticMeshes(cabbage,'PetrykCabbage');
  }
  return {root,cabbage,legs,head};
}
function getPetrykAudio(){
  if(!petrykOriginalAudio){
    // MP3 version of the short "Петрик, капусточка!" meme sound.
    petrykOriginalAudio=new Audio('/art/patrik-kapustochka.mp3');
    petrykOriginalAudio.preload='auto';
    petrykOriginalAudio.volume=.42;
    petrykOriginalAudio.muted=false;
    petrykOriginalAudio.playsInline=true;
    petrykOriginalAudio.addEventListener('ended',()=>{petrykAudioWantsToPlay=false;});
    petrykOriginalAudio.addEventListener('error',()=>{
      console.warn('Не удалось загрузить локальный звук Петрика:',petrykOriginalAudio.error);
    });
  }
  return petrykOriginalAudio;
}
function primePetrykAudio(){
  const audio=getPetrykAudio();
  if(petrykAudioPrimed)return;
  // A muted play during the start-button tap prepares the clip for mobile autoplay rules.
  audio.muted=true;
  const priming=audio.play();
  if(priming&&typeof priming.then==='function'){
    priming.then(()=>{
      petrykAudioPrimed=true;
      if(!petrykAudioWantsToPlay){
        audio.pause();
        try{audio.currentTime=0;}catch{}
        audio.muted=false;
      }
    }).catch(error=>{
      audio.muted=false;
      console.warn('Не удалось заранее подготовить звук Петрика:',error);
    });
  }else{
    audio.pause();
    audio.muted=false;
    petrykAudioPrimed=true;
  }
}
function playPetrykFallbackVoice(){
  if(petrykFallbackSpoken)return;
  petrykFallbackSpoken=true;
  if(!('speechSynthesis' in window)||typeof SpeechSynthesisUtterance==='undefined')return;
  try{
    const synth=window.speechSynthesis;
    const voices=synth.getVoices();
    const voice=voices.find(item=>item.lang&&item.lang.toLowerCase().startsWith('uk'))||
      voices.find(item=>item.lang&&item.lang.toLowerCase().startsWith('ru'));
    const line=new SpeechSynthesisUtterance('Пеетрик, капусточкаааа!');
    line.lang=voice?.lang||'uk-UA';
    line.pitch=.94;
    line.rate=.86;
    line.volume=1;
    if(voice)line.voice=voice;
    synth.speak(line);
  }catch(error){console.warn('Не удалось озвучить реплику Петрика:',error);}
}
function playPetrykCall(){
  const audio=getPetrykAudio();
  petrykAudioWantsToPlay=true;
  audio.pause();
  audio.volume=.42;
  audio.muted=false;
  try{audio.currentTime=0;}catch{}
  try{
    const playback=audio.play();
    if(playback&&typeof playback.catch==='function'){
      playback.catch(error=>console.warn('Не удалось воспроизвести локальный звук Петрика:',error));
    }
  }catch(error){
    console.warn('Не удалось запустить локальный звук Петрика:',error);
  }
}
function stopPetrykCall(){
  petrykAudioWantsToPlay=false;
  if(!petrykOriginalAudio)return;
  petrykOriginalAudio.pause();
  try{petrykOriginalAudio.currentTime=0;}catch{}
}
function playCabbageThrowSound(){
  if(!gameAudioContext)return;
  if(gameAudioContext.state!=='running'){
    gameAudioContext.resume().then(()=>playCabbageThrowSound()).catch(()=>{});
    return;
  }
  const now=gameAudioContext.currentTime,duration=.38,sampleRate=gameAudioContext.sampleRate;
  const buffer=gameAudioContext.createBuffer(1,Math.floor(sampleRate*duration),sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++){
    const t=i/sampleRate;
    data[i]=(Math.random()*2-1)*Math.sin(Math.PI*t/duration)*(.7+.3*Math.sin(t*82));
  }
  const noise=gameAudioContext.createBufferSource(),filter=gameAudioContext.createBiquadFilter(),gain=gameAudioContext.createGain();
  noise.buffer=buffer;filter.type='bandpass';filter.frequency.value=920;filter.Q.value=.55;
  gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(.13,now+.045);
  gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
  noise.connect(filter);filter.connect(gain);gain.connect(getGameSfxOutput());noise.start(now);
}
function startPetrykEvent(roadScreenLimit){
  // Every visit gets a fresh random entry point around the visible play area:
  // anywhere along the upper edge, or either ground-level side of the road.
  const isTop=Math.random()<.52;
  const spawnZ=THREE.MathUtils.randFloat(3.45,4.85);
  let direction,startX,targetX,startY=0,targetY=0;
  if(isTop){
    const edgeNdcX=THREE.MathUtils.randFloat(-.92,.92);
    direction=Math.abs(edgeNdcX)<.12?(Math.random()<.5?1:-1):(edgeNdcX<0?1:-1);
    const targetNdcX=THREE.MathUtils.clamp(
      edgeNdcX+direction*THREE.MathUtils.randFloat(.16,.30),-.82,.82
    );
    const edge=pointOnSpawnPlane(edgeNdcX,.99,spawnZ);
    const inside=pointOnSpawnPlane(targetNdcX,THREE.MathUtils.randFloat(.48,.62),spawnZ);
    startX=edge.x;targetX=inside.x;
    startY=edge.y;targetY=inside.y;
  }else{
    const fromLeft=Math.random()<.5;
    direction=fromLeft?1:-1;
    const groundNdcY=new THREE.Vector3(0,0,spawnZ).project(camera).y;
    const edge=pointOnSpawnPlane(fromLeft?-1.12:1.12,groundNdcY,spawnZ);
    const inside=pointOnSpawnPlane(fromLeft?-.78:.78,groundNdcY,spawnZ);
    startX=edge.x;targetX=inside.x;
  }
  const rabbit=createPetrykRabbit(direction);
  rabbit.root.position.set(startX,startY,spawnZ);
  scene.add(rabbit.root);
  petrykEvent={...rabbit,direction,startX,targetX,startY,targetY,isTop,phase:'enter',age:0,voicePlayed:false};
}
function updatePetrykEvent(dt,roadScreenLimit){
  if(!petrykEvent&&!petrykProjectiles.length){
    petrykEventClock+=dt;
    if(petrykEventClock>=petrykEventInterval&&!boar&&!poleActor&&poleWarningTimer<=0){
      petrykEventClock=0;petrykEventInterval=THREE.MathUtils.randFloat(18,28);
      startPetrykEvent(roadScreenLimit);
    }
  }
  if(!petrykEvent)return;
  const event=petrykEvent;event.age+=dt;
  if(event.phase==='enter'){
    const distance=event.targetX-event.root.position.x;
    const step=Math.sign(distance)*Math.min(Math.abs(distance),event.isTop?4.1*dt:5.0*dt);
    event.root.position.x+=step;
    event.root.position.y=THREE.MathUtils.lerp(event.root.position.y,event.targetY,Math.min(1,dt*5))+
      Math.sin(event.age*13)*(event.isTop?.035:.055);
    event.legs.forEach((leg,index)=>{leg.rotation.x=Math.sin(event.age*15+(index%2)*Math.PI)*.52;});
    // Start the line exactly when the rabbit crosses into the visible play area.
    if(!event.voicePlayed&&Math.abs(event.root.position.x)<=roadScreenLimit){
      event.voicePlayed=true;
      playPetrykCall();
    }
    if(Math.abs(distance)<.04){
      event.root.position.x=event.targetX;event.root.position.y=event.targetY;
      event.phase='call';event.age=0;
    }
  }else if(event.phase==='call'){
    event.root.position.y=event.targetY+Math.sin(event.age*4)*.025;
    if(event.age>=(event.isTop?.88:1.02)){
      const worldPosition=new THREE.Vector3(),worldQuaternion=new THREE.Quaternion();
      event.cabbage.getWorldPosition(worldPosition);event.cabbage.getWorldQuaternion(worldQuaternion);
      event.root.remove(event.cabbage);scene.add(event.cabbage);
      event.cabbage.position.copy(worldPosition);event.cabbage.quaternion.copy(worldQuaternion);

      // Choose a real 3D arc aimed toward the player, with occasional high fly-past throws.
      const throwDirection=Math.sign(hero.position.x-worldPosition.x)||event.direction;
      const flyPast=Math.random()<.34;
      const flightTime=THREE.MathUtils.randFloat(event.isTop?.92:.62,event.isTop?1.48:1.12);
      const target=new THREE.Vector3(
        hero.position.x+THREE.MathUtils.randFloat(-.12,.12),
        heroY+1.32,
        hero.position.z+THREE.MathUtils.randFloat(-.10,.10)
      );
      const gravity=9.8;
      const velocity=target.sub(worldPosition).multiplyScalar(1/flightTime);
      velocity.y+=.5*gravity*flightTime;
      petrykProjectiles.push({mesh:event.cabbage,velocity,gravity,age:0,hit:false,flyPast,crouchDodgable:!event.isTop});
      event.cabbage=null;playCabbageThrowSound();
      event.phase='exit';event.age=0;
    }
  }else if(event.phase==='exit'){
    event.root.position.x-=event.direction*6.2*dt;
    event.root.position.y=event.targetY+Math.abs(Math.sin(event.age*15))*.045;
    event.legs.forEach((leg,index)=>{leg.rotation.x=Math.sin(event.age*15+(index%2)*Math.PI)*.48;});
    if((event.direction>0&&event.root.position.x<=event.startX)||(event.direction<0&&event.root.position.x>=event.startX)){
      stopPetrykCall();
      scene.remove(event.root);disposeTransientObject(event.root);petrykEvent=null;
    }
  }
}
function breakPetrykCabbage(projectile){
  const burst=new THREE.Group();
  burst.position.copy(projectile.mesh.position);burst.position.y=.12;
  const colors=[0x82b84e,0x9acb59,0xb4d878,0x6f9e3c];
  for(let i=0;i<9;i++){
    const leaf=new THREE.Mesh(
      new THREE.SphereGeometry(.15,10,8),
      mat(colors[i%colors.length],.92)
    );
    leaf.scale.set(.9,.22,.82);
    leaf.position.set((Math.random()-.5)*.24,.05, (Math.random()-.5)*.24);
    leaf.userData.velocity=new THREE.Vector3(
      THREE.MathUtils.randFloatSpread(4.4),
      THREE.MathUtils.randFloat(1.3,3.8),
      THREE.MathUtils.randFloatSpread(3.4)
    );
    burst.add(leaf);
  }
  scene.add(burst);activeEffects.push({group:burst,age:0,duration:.78});
  playCartoonImpactSound();
}
function updatePetrykProjectiles(dt,roadScreenLimit){
  for(let i=petrykProjectiles.length-1;i>=0;i--){
    const projectile=petrykProjectiles[i];
    projectile.age+=dt;
    projectile.velocity.y-=projectile.gravity*dt;
    projectile.mesh.position.addScaledVector(projectile.velocity,dt);
    projectile.mesh.rotation.x+=dt*2.5;
    projectile.mesh.rotation.y+=dt*2.1;
    projectile.mesh.rotation.z+=dt*1.7;

    const dx=Math.abs(projectile.mesh.position.x-hero.position.x);
    const dy=projectile.mesh.position.y-(heroY+1.32);
    const dz=Math.abs(projectile.mesh.position.z-hero.position.z);
    if(!projectile.hit&&(!isCrouching||!projectile.crouchDodgable)&&dx<.92&&dz<.88&&dy>-.82&&dy<.92){
      projectile.hit=true;
      loseLife();
      playCartoonImpactSound();
      reactionTimer=.52;reactionKind='animal';setFaceExpression('surprised');
      scene.remove(projectile.mesh);disposeTransientObject(projectile.mesh);
      petrykProjectiles.splice(i,1);
      continue;
    }
    if(projectile.mesh.position.y<=.24&&projectile.velocity.y<0){
      breakPetrykCabbage(projectile);
      scene.remove(projectile.mesh);disposeTransientObject(projectile.mesh);
      petrykProjectiles.splice(i,1);
      continue;
    }
    if(Math.abs(projectile.mesh.position.x)>roadScreenLimit+3.0||
       Math.abs(projectile.mesh.position.z)>11.5||projectile.age>5.5){
      scene.remove(projectile.mesh);disposeTransientObject(projectile.mesh);
      petrykProjectiles.splice(i,1);
    }
  }
}
function clearPetrykEvent(){
  if(!petrykEvent)return;
  stopPetrykCall();
  scene.remove(petrykEvent.root);disposeTransientObject(petrykEvent.root);petrykEvent=null;
}
function clearPetrykProjectiles(){
  for(const projectile of petrykProjectiles){
    scene.remove(projectile.mesh);disposeTransientObject(projectile.mesh);
  }
  petrykProjectiles.length=0;
}
function updateAnimalCharacters(dt){
  for(let i=animalCharacters.length-1;i>=0;i--){
    const animal=animalCharacters[i];
    if(animal.phase==='falling'){
      animal.age+=dt;
      const progress=Math.min(1,animal.age/3.25),ease=progress*progress*(3-2*progress);
      animal.root.position.y=THREE.MathUtils.lerp(9.3,0,ease);
      animal.root.position.x=animal.startX+Math.sin(animal.age*1.35)*.12;
      animal.root.rotation.z=Math.sin(animal.age*1.7)*.035;
      if(animal.parachute)animal.parachute.rotation.y=Math.sin(animal.age*1.1)*.08;
      animateAnimalModel(animal,dt,false);
      // The player can catch the companion during the final part of its descent.
      const dx=Math.abs(animal.root.position.x-hero.position.x);
      const dz=Math.abs(animal.root.position.z-hero.position.z);
      if(animal.root.position.y<1.12&&dx<.82&&dz<.74&&heroY<.62){
        catchAnimal(animal);
      }else if(progress>=1){
        animal.root.position.y=0;
        if(animal.parachute?.parent){
          animal.root.remove(animal.parachute);disposeTransientObject(animal.parachute);animal.parachute=null;
        }
        animal.phase='angry';animal.time=0;
        playAnimalAngrySound(animal.kind);
      }
    }else if(animal.phase==='angry'){
      const dx=hero.position.x-animal.root.position.x,dz=hero.position.z-animal.root.position.z;
      const distance=Math.hypot(dx,dz);
      if(distance>.72){
        const step=Math.min(distance,Math.max(7.4,animal.speed*1.8)*dt);
        animal.root.position.x+=dx/distance*step;
        animal.root.position.z+=dz/distance*step;
        animal.root.rotation.y=Math.atan2(dx,dz);
        animal.root.position.y=Math.abs(Math.sin(animal.time*17))*.045;
        animateAnimalModel(animal,dt,true);
      }else if(heroY<1.15&&!animal.damageApplied){
        animal.damageApplied=true;animal.phase='bite';animal.biteTimer=.42;
        animal.root.position.y=0;
        const previousScore=score;score-=50;updateScoreHud();
        showScorePopup(-50,hero.position.x,heroY+2.45,hero.position.z,'animalPenalty');
        playAnimalBiteSound();playCartoonImpactSound();
        reactionTimer=.55;reactionKind='animal';setFaceExpression('surprised');
        torso.scale.set(.96,.91,.96);
      }
    }else if(animal.phase==='bite'){
      animal.biteTimer-=dt;
      animal.root.position.y=Math.sin(elapsed*28)*.035;
      if(animal.biteTimer<=0){
        animal.phase='escaping';animal.time=0;
        animal.escapeDirection=animal.root.position.x>=hero.position.x?1:-1;
        animal.targetX=animal.root.position.x+animal.escapeDirection*19;
        animal.targetZ=animal.root.position.z-.15;
      }
    }else if(animal.phase==='escaping'){
      const dx=animal.targetX-animal.root.position.x,dz=animal.targetZ-animal.root.position.z;
      const distance=Math.hypot(dx,dz);
      if(distance>.1){
        const step=Math.min(distance,animal.speed*1.65*dt);
        animal.root.position.x+=dx/distance*step;
        animal.root.position.z+=dz/distance*step;
        animal.root.rotation.y=Math.atan2(dx,dz);
        animal.root.position.y=Math.abs(Math.sin(animal.time*18))*.045;
        animateAnimalModel(animal,dt,true);
      }
      if(distance<=.1||Math.abs(animal.root.position.x)>22){
        scene.remove(animal.root);disposeTransientObject(animal.root);
        animalCharacters.splice(i,1);
      }
    }else if(animal.phase==='running'){
      const dx=animal.targetX-animal.root.position.x,dz=animal.targetZ-animal.root.position.z;
      const distance=Math.hypot(dx,dz);
      if(distance>.075){
        const step=Math.min(distance,animal.speed*dt);
        animal.root.position.x+=dx/distance*step;
        animal.root.position.z+=dz/distance*step;
        animal.root.rotation.y=Math.atan2(dx,dz);
        animal.root.position.y=.018+Math.abs(Math.sin(animal.time*14))*.035;
        animateAnimalModel(animal,dt,true);
      }else{
        animal.root.position.set(animal.targetX,0,animal.targetZ);
        animal.phase='standing';animal.time=0;
      }
    }else if(animal.phase==='standing'){
      const dx=hero.position.x-animal.root.position.x,dz=hero.position.z-animal.root.position.z;
      animal.root.rotation.y=Math.atan2(dx,dz);
      animal.root.position.y=Math.sin(elapsed*1.8+(animal.kind==='cooper'?0:1.2))*.012;
      animateAnimalModel(animal,dt,false);
    }
  }
}function clearAnimalCharacters(){
  for(const animal of animalCharacters){
    if(animal.parachute?.parent){
      animal.root.remove(animal.parachute);disposeTransientObject(animal.parachute);
    }
    scene.remove(animal.root);disposeTransientObject(animal.root);
  }
  animalCharacters.length=0;
  animalMilestonesTriggered.clear();
}

function makeVictoryFirework(x,y,z,color){
  const group=new THREE.Group();group.position.set(x,y,z);scene.add(group);
  const sparks=[];
  for(let i=0;i<24;i++){
    const angle=Math.PI*2*i/24+Math.random()*.15;
    const elevation=THREE.MathUtils.randFloat(-.4,.95);
    const speed=THREE.MathUtils.randFloat(1.2,3.6);
    const geometry=i%4===0?new THREE.ConeGeometry(.045,.15,5):new THREE.SphereGeometry(.045,8,6);
    const material=new THREE.MeshBasicMaterial({color:i%3===0?0xffffff:color,transparent:true,opacity:1,depthWrite:false});
    const spark=new THREE.Mesh(geometry,material);
    spark.userData.velocity=new THREE.Vector3(Math.cos(angle)*speed,elevation*speed,Math.sin(angle)*speed*.55);
    group.add(spark);sparks.push(spark);
  }
  return {group,sparks,age:0,duration:1.0};
}
function beginScoreCelebration(){
  if(scoreCelebrationTriggered)return;
  scoreCelebrationTriggered=true;
  clearPetrykEvent();clearPetrykProjectiles();
  clearInputState();
  removeBoar();removePoleActor();disposePoleWarning();poleWarningTimer=0;
  for(const item of items){scene.remove(item);disposeTransientObject(item);}
  items.length=0;
  for(const fx of activeEffects){
    scene.remove(fx.group);
    if(fx.simple){fx.group.material.map?.dispose();fx.group.material.dispose();}
    else disposeTransientObject(fx.group);
  }
  activeEffects.length=0;
  const partnerKey=selectedCharacter==='nikitka'?'milanka':'nikitka';
  const partner=characters[partnerKey];
  partner.root.visible=true;
  partner.root.position.set(hero.position.x+.35,7.4,hero.position.z+.42);
  partner.root.rotation.set(0,0,0);partner.torso.rotation.set(0,0,0);partner.head.position.set(0,2,0);partner.head.rotation.set(0,0,0);
  partner.arms.forEach(part=>part.rotation.set(0,0,0));
  partner.legs.forEach(part=>part.rotation.set(0,0,0));
  const parachute=createParachuteFor(partner);
  scoreCelebration={age:0,partner,parachute,bursts:[],nextBurst:0,finished:false};
  setFaceExpression('happy');
  playFireworksSound();
}
function updateScoreCelebration(dt){
  if(!scoreCelebration)return;
  const state=scoreCelebration;
  state.age+=dt;
  const age=state.age;
  const descent=Math.min(1,age/3.1),ease=descent*descent*(3-2*descent);
  const landingY=age<2.35?THREE.MathUtils.lerp(7.4,1.0,ease):THREE.MathUtils.lerp(1.0,.62,Math.min(1,(age-2.35)/.75));
  state.partner.root.position.set(hero.position.x+.38+Math.sin(age*1.8)*.10,landingY,hero.position.z+.46);
  state.partner.root.rotation.z=Math.sin(age*2.2)*.035;
  state.partner.torso.rotation.x=age>2.25?-.20:Math.sin(age*2)*.035;
  state.partner.legs[0].rotation.x=age>2.25?-.30:0;
  state.partner.legs[1].rotation.x=age>2.25?-.30:0;
  if(age<2.8)state.parachute.scale.setScalar(Math.max(.01,1-Math.max(0,age-2.25)/.55));
  const catchBlend=Math.min(1,Math.max(0,(age-1.95)/.85));
  hero.position.y=0;
  arms[0].rotation.z=THREE.MathUtils.lerp(arms[0].rotation.z,-1.16,Math.min(1,dt*4+catchBlend*.12));
  arms[1].rotation.z=THREE.MathUtils.lerp(arms[1].rotation.z,1.16,Math.min(1,dt*4+catchBlend*.12));
  arms[0].rotation.x=THREE.MathUtils.lerp(arms[0].rotation.x,-.12,Math.min(1,dt*3));
  arms[1].rotation.x=THREE.MathUtils.lerp(arms[1].rotation.x,.12,Math.min(1,dt*3));
  torso.rotation.x=THREE.MathUtils.lerp(torso.rotation.x,-.08,Math.min(1,dt*2));
  if(age>=1.15&&state.nextBurst<3){
    const schedule=[1.15,1.95,2.62];
    if(age>=schedule[state.nextBurst]){
      const colors=[0xffd45e,0xff79ad,0x76dcff];
      state.bursts.push(makeVictoryFirework(hero.position.x+THREE.MathUtils.randFloat(-2,2),3.7+Math.random()*1.3,hero.position.z-.2,colors[state.nextBurst]));
      state.nextBurst++;playFireworksSound();
    }
  }
  for(let i=state.bursts.length-1;i>=0;i--){
    const burst=state.bursts[i];burst.age+=dt;
    for(const spark of burst.sparks){
      spark.position.addScaledVector(spark.userData.velocity,dt);
      spark.userData.velocity.y-=2.2*dt;
      spark.material.opacity=Math.max(0,1-burst.age/burst.duration);
    }
    if(burst.age>=burst.duration){
      scene.remove(burst.group);disposeTransientObject(burst.group);state.bursts.splice(i,1);
    }
  }
  if(age>=3.55&&!state.finished){
    state.finished=true;
    state.partner.root.remove(state.parachute);disposeTransientObject(state.parachute);
    state.partner.root.position.set(hero.position.x+.55,0,hero.position.z+.42);
    state.partner.root.rotation.set(0,0,0);state.partner.torso.rotation.set(0,0,0);
    state.partner.legs.forEach(part=>part.rotation.set(0,0,0));
    setFaceExpression('happy');
    state.bursts.forEach(burst=>{scene.remove(burst.group);disposeTransientObject(burst.group);});
    scoreCelebration=null;
    setGameState('won');
  }
}
function resetScoreCelebration(){
  if(scoreCelebration){
    const state=scoreCelebration;
    if(state.parachute?.parent){state.partner.root.remove(state.parachute);disposeTransientObject(state.parachute);}
    for(const burst of state.bursts||[]){scene.remove(burst.group);disposeTransientObject(burst.group);}
  }
  scoreCelebration=null;scoreCelebrationTriggered=false;
  const partnerKey=selectedCharacter==='nikitka'?'milanka':'nikitka';
  const partner=characters[partnerKey];
  if(partner){partner.root.visible=false;partner.root.position.set(0,0,4);partner.root.rotation.set(0,0,0);}
}
function playAlarmClockSound(){
  if(!gameAudioContext||gameAudioContext.state!=='running')return;
  const now=gameAudioContext.currentTime;
  for(const frequency of [880,1175]){
    const oscillator=gameAudioContext.createOscillator();
    const gain=gameAudioContext.createGain();
    oscillator.type='square';oscillator.frequency.setValueAtTime(frequency,now);
    gain.gain.setValueAtTime(0,now);
    for(let pulse=0;pulse<5;pulse++){
      const start=now+pulse*.235;
      gain.gain.setValueAtTime(.0001,start);
      gain.gain.linearRampToValueAtTime(.027,start+.018);
      gain.gain.setValueAtTime(.027,start+.12);
      gain.gain.exponentialRampToValueAtTime(.0001,start+.16);
    }
    oscillator.connect(gain);gain.connect(getGameSfxOutput());
    oscillator.start(now);oscillator.stop(now+1.22);
  }
}
function playMagicPickupSound(type){
  if(!gameAudioContext||gameAudioContext.state!=='running')return;
  const now=gameAudioContext.currentTime;
  const notes=type==='gift'?[784,988,1175,1568]:[659,784,1047,1318];
  notes.forEach((frequency,index)=>{
    const start=now+index*.065,osc=gameAudioContext.createOscillator(),gain=gameAudioContext.createGain();
    osc.type=index===3?'sine':'triangle';
    osc.frequency.setValueAtTime(frequency,start);
    osc.frequency.exponentialRampToValueAtTime(frequency*1.025,start+.19);
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.exponentialRampToValueAtTime(index===3?.025:.045,start+.018);
    gain.gain.exponentialRampToValueAtTime(.0001,start+.30);
    osc.connect(gain);gain.connect(getGameSfxOutput());osc.start(start);osc.stop(start+.32);
  });
}
function playCartoonImpactSound(){
  if(!gameAudioContext||gameAudioContext.state!=='running')return;
  const now=gameAudioContext.currentTime;
  const thump=gameAudioContext.createOscillator(),thumpGain=gameAudioContext.createGain();
  thump.type='triangle';thump.frequency.setValueAtTime(175,now);thump.frequency.exponentialRampToValueAtTime(48,now+.22);
  thumpGain.gain.setValueAtTime(.0001,now);thumpGain.gain.exponentialRampToValueAtTime(.18,now+.012);thumpGain.gain.exponentialRampToValueAtTime(.0001,now+.24);
  thump.connect(thumpGain);thumpGain.connect(getGameSfxOutput());thump.start(now);thump.stop(now+.25);
  const buffer=gameAudioContext.createBuffer(1,Math.floor(gameAudioContext.sampleRate*.12),gameAudioContext.sampleRate);
  const data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length);
  const noise=gameAudioContext.createBufferSource(),noiseGain=gameAudioContext.createGain();
  noise.buffer=buffer;noiseGain.gain.setValueAtTime(.10,now);noiseGain.gain.exponentialRampToValueAtTime(.0001,now+.12);
  noise.connect(noiseGain);noiseGain.connect(getGameSfxOutput());noise.start(now);
}
function playIceCrackSound(){
  if(!gameAudioContext||gameAudioContext.state!=='running')return;
  const now=gameAudioContext.currentTime;
  const buffer=gameAudioContext.createBuffer(1,Math.floor(gameAudioContext.sampleRate*.16),gameAudioContext.sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/data.length,2);
  const noise=gameAudioContext.createBufferSource(),filter=gameAudioContext.createBiquadFilter(),noiseGain=gameAudioContext.createGain();
  noise.buffer=buffer;filter.type='highpass';filter.frequency.value=1450;
  noiseGain.gain.setValueAtTime(.085,now);noiseGain.gain.exponentialRampToValueAtTime(.0001,now+.16);
  noise.connect(filter);filter.connect(noiseGain);noiseGain.connect(getGameSfxOutput());noise.start(now);
  [1180,1620,2140].forEach((frequency,index)=>{
    const osc=gameAudioContext.createOscillator(),gain=gameAudioContext.createGain();
    osc.type='sine';osc.frequency.setValueAtTime(frequency,now+index*.018);
    gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.045-index*.008,now+.012+index*.018);
    gain.gain.exponentialRampToValueAtTime(.0001,now+.22+index*.025);
    osc.connect(gain);gain.connect(getGameSfxOutput());osc.start(now);osc.stop(now+.27+index*.025);
  });
}
function playEatingSound(type){
  if(!gameAudioContext||gameAudioContext.state!=='running')return;
  const now=gameAudioContext.currentTime;
  const buffer=gameAudioContext.createBuffer(1,Math.floor(gameAudioContext.sampleRate*.32),gameAudioContext.sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++){
    const t=i/gameAudioContext.sampleRate,pulse=Math.max(0,Math.sin(t*2*Math.PI*13))**5;
    data[i]=(Math.random()*2-1)*pulse*(1-i/data.length);
  }
  const noise=gameAudioContext.createBufferSource(),filter=gameAudioContext.createBiquadFilter(),gain=gameAudioContext.createGain();
  noise.buffer=buffer;filter.type='lowpass';filter.frequency.value=type==='sushi'?1250:1750;
  gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(.105,now+.025);gain.gain.exponentialRampToValueAtTime(.0001,now+.34);
  noise.connect(filter);filter.connect(gain);gain.connect(getGameSfxOutput());noise.start(now);
  const crunch=gameAudioContext.createOscillator(),crunchGain=gameAudioContext.createGain();
  crunch.type='triangle';crunch.frequency.setValueAtTime(type==='sushi'?410:560,now+.04);
  crunch.frequency.exponentialRampToValueAtTime(190,now+.19);
  crunchGain.gain.setValueAtTime(.0001,now);crunchGain.gain.linearRampToValueAtTime(.035,now+.04);crunchGain.gain.exponentialRampToValueAtTime(.0001,now+.23);
  crunch.connect(crunchGain);crunchGain.connect(getGameSfxOutput());crunch.start(now);crunch.stop(now+.24);
}
function playSodaSipSound(){
  if(!gameAudioContext||gameAudioContext.state!=='running')return;
  const now=gameAudioContext.currentTime;
  for(let i=0;i<3;i++){
    const osc=gameAudioContext.createOscillator(),gain=gameAudioContext.createGain(),start=now+i*.105;
    osc.type='sine';osc.frequency.setValueAtTime(480-i*55,start);osc.frequency.exponentialRampToValueAtTime(220-i*24,start+.13);
    gain.gain.setValueAtTime(.0001,start);gain.gain.linearRampToValueAtTime(.055,start+.02);gain.gain.exponentialRampToValueAtTime(.0001,start+.17);
    osc.connect(gain);gain.connect(getGameSfxOutput());osc.start(start);osc.stop(start+.18);
  }
  const fizz=gameAudioContext.createOscillator(),fizzGain=gameAudioContext.createGain();
  fizz.type='triangle';fizz.frequency.setValueAtTime(920,now);fizz.frequency.exponentialRampToValueAtTime(430,now+.32);
  fizzGain.gain.setValueAtTime(.0001,now);fizzGain.gain.linearRampToValueAtTime(.018,now+.025);fizzGain.gain.exponentialRampToValueAtTime(.0001,now+.34);
  fizz.connect(fizzGain);fizzGain.connect(getGameSfxOutput());fizz.start(now);fizz.stop(now+.35);
}
function playDizzySound(){
  if(!gameAudioContext||gameAudioContext.state!=='running')return;
  const now=gameAudioContext.currentTime;
  for(let i=0;i<2;i++){
    const osc=gameAudioContext.createOscillator(),gain=gameAudioContext.createGain();
    osc.type='sine';
    osc.frequency.setValueAtTime(i?520:390,now);
    osc.frequency.linearRampToValueAtTime(i?260:195,now+.24);
    osc.frequency.linearRampToValueAtTime(i?450:330,now+.52);
    gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(.045,now+.04);gain.gain.exponentialRampToValueAtTime(.0001,now+.56);
    osc.connect(gain);gain.connect(getGameSfxOutput());osc.start(now);osc.stop(now+.58);
  }
}
function playFireworksSound(){
  if(!gameAudioContext||gameAudioContext.state!=='running')return;
  const now=gameAudioContext.currentTime;
  const duration=.72,buffer=gameAudioContext.createBuffer(1,Math.floor(gameAudioContext.sampleRate*duration),gameAudioContext.sampleRate);
  const data=buffer.getChannelData(0);for(let i=0;i<data.length;i++){const t=i/data.length;data[i]=(Math.random()*2-1)*Math.pow(1-t,1.6);}
  const noise=gameAudioContext.createBufferSource(),filter=gameAudioContext.createBiquadFilter(),gain=gameAudioContext.createGain();
  noise.buffer=buffer;filter.type='highpass';filter.frequency.value=680;
  gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.13,now+.045);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
  noise.connect(filter);filter.connect(gain);gain.connect(getGameSfxOutput());noise.start(now);
}
function playWindGustSound(){
  if(!gameAudioContext)return;
  if(gameAudioContext.state!=='running'){
    gameAudioContext.resume().then(()=>playWindGustSound()).catch(()=>{});
    return;
  }
  const now=gameAudioContext.currentTime,sampleRate=gameAudioContext.sampleRate,duration=.82;
  const buffer=gameAudioContext.createBuffer(1,Math.floor(sampleRate*duration),sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++){
    const t=i/sampleRate;
    const swell=Math.sin(Math.PI*t/duration)**.7;
    data[i]=(Math.random()*2-1)*swell*(.75+.25*Math.sin(t*37));
  }
  const noise=gameAudioContext.createBufferSource(),filter=gameAudioContext.createBiquadFilter(),gain=gameAudioContext.createGain();
  noise.buffer=buffer;filter.type='bandpass';filter.Q.value=.55;
  filter.frequency.setValueAtTime(360,now);
  filter.frequency.exponentialRampToValueAtTime(1250,now+.28);
  filter.frequency.exponentialRampToValueAtTime(470,now+duration);
  gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(.095,now+.12);
  gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
  noise.connect(filter);filter.connect(gain);gain.connect(getGameSfxOutput());noise.start(now);
}
function playAnimalAngrySound(kind){
  if(!gameAudioContext)return;
  if(gameAudioContext.state!=='running'){
    gameAudioContext.resume().then(()=>playAnimalAngrySound(kind)).catch(()=>{});
    return;
  }
  const now=gameAudioContext.currentTime;
  if(kind==='cooper'){
    const growl=gameAudioContext.createOscillator(),vibrato=gameAudioContext.createOscillator();
    const vibratoGain=gameAudioContext.createGain(),filter=gameAudioContext.createBiquadFilter(),gain=gameAudioContext.createGain();
    growl.type='sawtooth';growl.frequency.setValueAtTime(118,now);growl.frequency.exponentialRampToValueAtTime(78,now+.48);
    vibrato.type='sine';vibrato.frequency.value=18;vibratoGain.gain.value=10;vibrato.connect(vibratoGain);vibratoGain.connect(growl.frequency);
    filter.type='lowpass';filter.frequency.value=430;
    gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(.20,now+.055);
    gain.gain.exponentialRampToValueAtTime(.0001,now+.62);
    growl.connect(filter);filter.connect(gain);gain.connect(getGameSfxOutput());
    vibrato.start(now);growl.start(now);vibrato.stop(now+.58);growl.stop(now+.58);
  }else{
    // Kuzya answers the failed catch with a nasal, descending irritated meow
    // and a short hiss, rather than a generic burst of noise.
    const meow=gameAudioContext.createOscillator(),harmonic=gameAudioContext.createOscillator();
    const vibrato=gameAudioContext.createOscillator(),vibratoGain=gameAudioContext.createGain();
    const filter=gameAudioContext.createBiquadFilter(),gain=gameAudioContext.createGain();
    meow.type='sawtooth';meow.frequency.setValueAtTime(520,now);
    meow.frequency.exponentialRampToValueAtTime(285,now+.48);
    harmonic.type='triangle';harmonic.frequency.setValueAtTime(790,now);
    harmonic.frequency.exponentialRampToValueAtTime(430,now+.48);
    vibrato.type='sine';vibrato.frequency.value=8.5;vibratoGain.gain.value=18;
    vibrato.connect(vibratoGain);vibratoGain.connect(meow.frequency);
    filter.type='lowpass';filter.frequency.value=1550;filter.Q.value=.8;
    gain.gain.setValueAtTime(.0001,now);
    gain.gain.linearRampToValueAtTime(.17,now+.07);
    gain.gain.setValueAtTime(.135,now+.24);
    gain.gain.exponentialRampToValueAtTime(.0001,now+.58);
    meow.connect(filter);harmonic.connect(filter);filter.connect(gain);gain.connect(getGameSfxOutput());
    vibrato.start(now);meow.start(now);harmonic.start(now);
    vibrato.stop(now+.58);meow.stop(now+.58);harmonic.stop(now+.58);
    const sampleRate=gameAudioContext.sampleRate,duration=.34;
    const buffer=gameAudioContext.createBuffer(1,Math.floor(sampleRate*duration),sampleRate),data=buffer.getChannelData(0);
    for(let i=0;i<data.length;i++){const t=i/sampleRate;data[i]=(Math.random()*2-1)*Math.min(1,t/.045)*(1-t/duration);}
    const hiss=gameAudioContext.createBufferSource(),hissFilter=gameAudioContext.createBiquadFilter(),hissGain=gameAudioContext.createGain();
    hiss.buffer=buffer;hissFilter.type='bandpass';hissFilter.frequency.value=1850;hissFilter.Q.value=.8;
    hissGain.gain.setValueAtTime(.0001,now);hissGain.gain.linearRampToValueAtTime(.075,now+.045);
    hissGain.gain.exponentialRampToValueAtTime(.0001,now+duration);
    hiss.connect(hissFilter);hissFilter.connect(hissGain);hissGain.connect(getGameSfxOutput());hiss.start(now);
  }
}
function playAnimalBiteSound(){
  if(!gameAudioContext)return;
  if(gameAudioContext.state!=='running'){
    gameAudioContext.resume().then(()=>playAnimalBiteSound()).catch(()=>{});
    return;
  }
  const now=gameAudioContext.currentTime,sampleRate=gameAudioContext.sampleRate,duration=.2;
  const buffer=gameAudioContext.createBuffer(1,Math.floor(sampleRate*duration),sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++){
    const t=i/sampleRate;
    data[i]=(Math.random()*2-1)*Math.exp(-t*24);
  }
  const noise=gameAudioContext.createBufferSource(),filter=gameAudioContext.createBiquadFilter(),gain=gameAudioContext.createGain();
  noise.buffer=buffer;filter.type='lowpass';filter.frequency.value=1250;
  gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(.23,now+.012);
  gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
  noise.connect(filter);filter.connect(gain);gain.connect(getGameSfxOutput());noise.start(now);
  const thump=gameAudioContext.createOscillator(),thumpGain=gameAudioContext.createGain();
  thump.type='triangle';thump.frequency.setValueAtTime(145,now);thump.frequency.exponentialRampToValueAtTime(68,now+.11);
  thumpGain.gain.setValueAtTime(.0001,now);thumpGain.gain.linearRampToValueAtTime(.14,now+.01);
  thumpGain.gain.exponentialRampToValueAtTime(.0001,now+.13);
  thump.connect(thumpGain);thumpGain.connect(getGameSfxOutput());thump.start(now);thump.stop(now+.14);
}

function playBoarEntranceSound(){
  if(!gameAudioContext)return;
  if(gameAudioContext.state!=='running'){gameAudioContext.resume().then(()=>playBoarEntranceSound()).catch(()=>{});return;}
  const now=gameAudioContext.currentTime,duration=.52;
  const buffer=gameAudioContext.createBuffer(1,Math.floor(gameAudioContext.sampleRate*duration),gameAudioContext.sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++){
    const t=i/gameAudioContext.sampleRate,steps=Math.max(0,Math.sin((t/.17)*Math.PI*2))**9;
    data[i]=(Math.random()*2-1)*steps*(1-t/duration);
  }
  const noise=gameAudioContext.createBufferSource(),filter=gameAudioContext.createBiquadFilter(),gain=gameAudioContext.createGain();
  noise.buffer=buffer;filter.type='lowpass';filter.frequency.value=520;
  gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(.105,now+.045);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
  noise.connect(filter);filter.connect(gain);gain.connect(getGameSfxOutput());noise.start(now);
  [0,.16,.32].forEach((offset,index)=>{
    const hoof=gameAudioContext.createOscillator(),hoofGain=gameAudioContext.createGain(),start=now+offset;
    hoof.type='triangle';hoof.frequency.setValueAtTime(index===1?92:112,start);hoof.frequency.exponentialRampToValueAtTime(58,start+.095);
    hoofGain.gain.setValueAtTime(.0001,start);hoofGain.gain.linearRampToValueAtTime(.055,start+.012);hoofGain.gain.exponentialRampToValueAtTime(.0001,start+.12);
    hoof.connect(hoofGain);hoofGain.connect(getGameSfxOutput());hoof.start(start);hoof.stop(start+.13);
  });
}
function playPoleEntranceSound(){
  if(!gameAudioContext)return;
  if(gameAudioContext.state!=='running'){gameAudioContext.resume().then(()=>playPoleEntranceSound()).catch(()=>{});return;}
  const now=gameAudioContext.currentTime,duration=.72;
  const buffer=gameAudioContext.createBuffer(1,Math.floor(gameAudioContext.sampleRate*duration),gameAudioContext.sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<data.length;i++){
    const t=i/gameAudioContext.sampleRate;
    data[i]=(Math.random()*2-1)*(.35+.65*Math.sin(Math.PI*t/duration))*(1-t/duration);
  }
  const noise=gameAudioContext.createBufferSource(),filter=gameAudioContext.createBiquadFilter(),gain=gameAudioContext.createGain();
  noise.buffer=buffer;filter.type='bandpass';filter.frequency.value=760;filter.Q.value=.7;
  gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(.075,now+.10);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
  noise.connect(filter);filter.connect(gain);gain.connect(getGameSfxOutput());noise.start(now);
  const wheel=gameAudioContext.createOscillator(),wheelGain=gameAudioContext.createGain();
  wheel.type='sine';wheel.frequency.setValueAtTime(185,now);wheel.frequency.exponentialRampToValueAtTime(112,now+.62);
  wheelGain.gain.setValueAtTime(.0001,now);wheelGain.gain.linearRampToValueAtTime(.038,now+.10);wheelGain.gain.exponentialRampToValueAtTime(.0001,now+.66);
  wheel.connect(wheelGain);wheelGain.connect(getGameSfxOutput());wheel.start(now);wheel.stop(now+.68);
}
function sayGameLine(text,pitch=1,rate=1,volume=.9,queue=false){
  if(!('speechSynthesis' in window)||typeof SpeechSynthesisUtterance==='undefined')return;
  try{
    const synth=window.speechSynthesis,voices=synth.getVoices();
    const maleName=/\bmale\b|муж|dmit|dmitry|pavel|павел|александр|alexandr|aleksandr|alexander|юрий|yuri|ivan|иван|михаил|mikhail|андрей|andrey|sergey|сергей|николай|nikolay|борис|boris|олег|oleg|максим|maxim|руслан|ruslan|евгений|evgeny/i;
    const preferred=voices.find(voice=>voice.lang&&voice.lang.toLowerCase().startsWith('ru')&&(voice.gender==='male'||maleName.test((voice.name||'')+' '+(voice.voiceURI||''))));
    const fallback=voices.find(voice=>voice.lang&&voice.lang.toLowerCase().startsWith('ru'));
    // If the preferred voice list is still loading on the first event, let the
    // browser use its default voice rather than dropping the spoken line.
    const line=new SpeechSynthesisUtterance(text);
    line.lang='ru-RU';line.pitch=pitch;line.rate=Math.min(.94,rate);line.volume=volume;
    if(preferred||fallback)line.voice=preferred||fallback;
    synth.speak(line);
  }catch(error){console.warn('Не удалось воспроизвести игровую реплику:',error);}
}
function playBoarEntranceVoice(){
  const lines=[
    {file:'boar-1.mp3',text:'Котик-наркотик!'},
    {file:'boar-2.mp3',text:'Скинь ножки!'}
  ];
  const line=lines[Math.floor(Math.random()*lines.length)];
  playGameVoiceClip(line.file,line.text,.9,.94,.98);
}
function playPoleAcrobatVoice(){
  const lines=[
    {file:'pole-1.mp3',text:'Мне пересадили сердца!'},
    {file:'pole-2.mp3',text:'Ох, Полиночка, давненько не виделись!'}
  ];
  const line=lines[Math.floor(Math.random()*lines.length)];
  playGameVoiceClip(line.file,line.text,.96,.95,.94);
}
function playCactusVoice(){
  const isFemale=selectedCharacter==='milanka';
  playGameVoiceClip(
    isFemale?'cactus-female.mp3':'cactus-male.mp3',
    isFemale?'Ой, я села на кактус!':'Ой, я сел на кактус!',
    isFemale?1.08:.92,.95,.98
  );
}
let scoreCelebration=null,scoreCelebrationTriggered=false;
overlayAction.addEventListener('click',()=>{
  unlockGameAudio();
  if(gameState==='ready')beginGameIntro();
  else if(gameState==='paused')setGameState('running');
  else if(gameState==='won'||gameState==='dead')beginGameIntro();
});
pauseButton.addEventListener('click',()=>{
  if(gameState==='running')setGameState('paused');
  else if(gameState==='paused')setGameState('running');
});
exitMenuButton.addEventListener('click',()=>{
  if(gameState==='paused')returnToMenu();
});
const TARGET_SCORE=670;
let score=0,lives=3,animalCatchPoseTimer=0,spawnClock=0,elapsed=0,jumpVelocity=0,heroY=0,move=0,stepClock=0,slowTimer=0,slowSource='',boarHitTimer=0,boarKnockbackVelocity=0,boar=null,boarSpawnClock=0,boarSpawnInterval=8.5;
function updateScoreHud(){
  scoreNode.textContent=String(score);
  scoreNode.classList.toggle('score-negative',score<0);
  scoreRemainingNode.textContent='ОСТАЛОСЬ: '+Math.max(0,TARGET_SCORE-score);
  livesNode.textContent=lives>0?'♥ '.repeat(lives).trim():'0';
}
function setHeroDeadFace(dead){
  face.eyes.forEach(eye=>{
    let cross=eye.getObjectByName('GameOverCross');
    if(!cross){
      cross=new THREE.Group();cross.name='GameOverCross';
      const outline=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false});
      const ink=new THREE.MeshBasicMaterial({color:0x172b3b,toneMapped:false});
      for(const angle of [-Math.PI/4,Math.PI/4]){
        const back=new THREE.Mesh(new THREE.BoxGeometry(.205,.064,.035),outline);
        back.rotation.z=angle;back.position.z=.155;cross.add(back);
        const mark=new THREE.Mesh(new THREE.BoxGeometry(.17,.032,.042),ink);
        mark.rotation.z=angle;mark.position.z=.18;cross.add(mark);
      }
      eye.add(cross);
    }
    cross.visible=dead;
  });
}
function loseLife(){
  if(gameState!=='running')return;
  lives=Math.max(0,lives-1);
  updateScoreHud();
  if(lives===0){
    setHeroDeadFace(true);
    setGameState('dead');
  }
}
let poleActor=null,poleWarning=null,poleWarningTimer=0,poleWarningDirection=1,poleEventClock=0,poleEventInterval=THREE.MathUtils.randFloat(19,27),poleSitTimer=0,poleKnockbackVelocity=0,poleDizzyVisual=null;
let controlsReversedTimer=0,fizzyEffectTimer=0,fizzyEffectVisual=null,spawnInterval=1.55;
const footprints=[];
const movingFootprintGeometry=new THREE.CircleGeometry(.105,12);
sharedGeometrySet.add(movingFootprintGeometry);
const mobileFootprintCapacity=24;
let mobileFootprintMesh=null,mobileFootprintFadeAttribute=null,mobileFootprintNextSlot=0;
const mobileFootprintFadeValues=isMobileDevice?new Float32Array(mobileFootprintCapacity):null;
const mobileFootprintTransform=new THREE.Object3D();
if(isMobileDevice){
  movingFootprintGeometry.setAttribute(
    'instanceFade',
    new THREE.InstancedBufferAttribute(mobileFootprintFadeValues,1)
  );
  const footprintMaterial=new THREE.MeshBasicMaterial({
    color:0x7895a8,transparent:true,opacity:.34,depthWrite:false
  });
  footprintMaterial.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace(
      '#include <common>',
      '#include <common>\nattribute float instanceFade;\nvarying float vInstanceFade;'
    );
    shader.vertexShader=shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvInstanceFade = instanceFade;'
    );
    shader.fragmentShader=shader.fragmentShader.replace(
      '#include <common>',
      '#include <common>\nvarying float vInstanceFade;'
    );
    shader.fragmentShader=shader.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.a *= vInstanceFade;'
    );
  };
  footprintMaterial.customProgramCacheKey=()=> 'mobile-footprint-instance-fade-v1';
  mobileFootprintMesh=new THREE.InstancedMesh(
    movingFootprintGeometry,footprintMaterial,mobileFootprintCapacity
  );
  mobileFootprintMesh.name='MobileInstancedFootprints';
  mobileFootprintMesh.count=0;
  mobileFootprintMesh.frustumCulled=false;
  mobileFootprintFadeAttribute=movingFootprintGeometry.getAttribute('instanceFade');
  scene.add(mobileFootprintMesh);
}
function resetMobileFootprints(){
  if(!mobileFootprintMesh)return;
  footprints.length=0;
  mobileFootprintNextSlot=0;
  mobileFootprintFadeValues.fill(0);
  mobileFootprintFadeAttribute.needsUpdate=true;
  mobileFootprintMesh.count=0;
}
const held={left:false,right:false,crouch:false};
const keys={};
let isCrouching=false;
function clearInputState(){
  held.left=false;held.right=false;held.crouch=false;isCrouching=false;jumpWasDown=false;
  for(const key of Object.keys(keys))keys[key]=false;
}
window.addEventListener('keydown',e=>{
  if(gameState!=='running')return;
  keys[e.code]=true;
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','KeyS'].includes(e.code))e.preventDefault();
});
window.addEventListener('keyup',e=>{keys[e.code]=false;});
window.addEventListener('blur',clearInputState);
controls.querySelectorAll('button').forEach(btn=>{
  const k=btn.dataset.key;
  const down=e=>{
    e.preventDefault();
    if(gameState!=='running')return;
    try{btn.setPointerCapture(e.pointerId);}catch{}
    if(k==='jump'){if(boarHitTimer<=0&&poleSitTimer<=0&&heroY<=.01&&!isCrouching)jumpVelocity=7.4;}else held[k]=true;
    btn.classList.add('pressed');
  };
  const up=e=>{
    e.preventDefault();
    if(k!=='jump')held[k]=false;
    btn.classList.remove('pressed');
  };
  btn.addEventListener('pointerdown',down);
  btn.addEventListener('pointerup',up);
  btn.addEventListener('pointercancel',up);
  btn.addEventListener('lostpointercapture',up);
});
function pointOnSpawnPlane(ndcX,ndcY,spawnZ){
  const rayPoint=new THREE.Vector3(ndcX,ndcY,.5).unproject(camera);
  const rayDirection=rayPoint.sub(camera.position).normalize();
  const distance=(spawnZ-camera.position.z)/rayDirection.z;
  return camera.position.clone().addScaledVector(rayDirection,distance);
}
function spawn(){
  const weightedTypes=[['gift',22],['mandarin',20],['icicle',17],['cactus',10],['alarm',8],['soda',5],['sushi',9],['nuggets',9]];
  let roll=Math.random()*100,type='gift';
  for(const [candidate,weight] of weightedTypes){roll-=weight;if(roll<0){type=candidate;break;}}
  const spawnZ=4.0;
  const left=pointOnSpawnPlane(-.96,0,spawnZ);
  const right=pointOnSpawnPlane(.96,0,spawnZ);
  const top=pointOnSpawnPlane(0,.98,spawnZ);
  const minX=Math.min(left.x,right.x),maxX=Math.max(left.x,right.x);
  makeItem(type,THREE.MathUtils.randFloat(minX,maxX),top.y+THREE.MathUtils.randFloat(1.25,2.7),spawnZ);
}
function resize(){
  const w=host.clientWidth,h=host.clientHeight;
  if(!w||!h)return;
  camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);if(composer)composer.setSize(w,h);
}
window.addEventListener('resize',resize);new ResizeObserver(resize).observe(host);resize();

const clock=new THREE.Clock();
let landingTimer=0,jumpPoseTimer=0,jumpWasDown=false;
function resetGameRun(){
  gameIntro=null;
  for(const item of items){scene.remove(item);disposeTransientObject(item);}
  items.length=0;
  clearAnimalCharacters();
  clearPetrykEvent();clearPetrykProjectiles();
  petrykEventClock=10;petrykEventInterval=THREE.MathUtils.randFloat(18,28);
  resetScoreCelebration();
  for(const fx of activeEffects){
    scene.remove(fx.group);
    if(fx.simple){
      fx.group.material.map?.dispose();
      fx.group.material.dispose();
    }else{
      fx.group.traverse(object=>{
        object.geometry?.dispose();
        if(object.material){
          const materials=Array.isArray(object.material)?object.material:[object.material];
          materials.forEach(material=>material.dispose());
        }
      });
    }
  }
  activeEffects.length=0;
  disposeSlowTimerVisual();
  if(mobileFootprintMesh){
    resetMobileFootprints();
  }else{
    for(const footprint of footprints){
      scene.remove(footprint.mesh);
      footprint.mesh.material.dispose();
    }
    footprints.length=0;
  }
  score=0;lives=3;animalCatchPoseTimer=0;updateScoreHud();setHeroDeadFace(false);
  removeBoar();removePoleActor();disposePoleWarning();disposePoleDizzyVisual();poleWarningTimer=0;boarSpawnClock=0;boarSpawnInterval=THREE.MathUtils.randFloat(8.5,13.5);boarHitTimer=0;boarKnockbackVelocity=0;poleSitTimer=0;poleKnockbackVelocity=0;poleEventClock=0;poleEventInterval=THREE.MathUtils.randFloat(19,27);slowSource='';cactusSlowActive=false;boarSlowActive=false;clearHeroTint();removeStuckCactus();
  spawnClock=0;spawnInterval=THREE.MathUtils.randFloat(1.4,1.75);elapsed=0;jumpVelocity=0;heroY=0;move=0;stepClock=0;slowTimer=0;cactusSlowActive=false;boarSlowActive=false;clearHeroTint();removeStuckCactus();
  controlsReversedTimer=0;fizzyEffectTimer=0;disposeFizzyEffectVisual();
  landingTimer=0;jumpPoseTimer=0;jumpWasDown=false;
  reactionTimer=0;reactionKind='';
  clearInputState();
  hero.position.set(0,0,4);hero.rotation.set(0,0,0);
  torso.position.y=1.12;torso.rotation.set(0,0,0);torso.scale.set(1,1,1);
  head.position.set(0,2.0,0);head.rotation.set(0,0,0);
  arms.forEach(part=>part.rotation.set(0,0,0));
  legs.forEach(part=>part.rotation.set(0,0,0));
  skirt.forEach(part=>part.rotation.set(0,0,0));
  if(tie)tie.rotation.set(0,0,0);
  setFaceExpression('neutral');
  shadow.position.set(0,.015,4);shadow.scale.setScalar(1);shadow.material.opacity=.2;
  spawn();spawn();
}
function beginGameIntro(){
  resetGameRun();
  clearInputState();
  // Keep the player hidden until the entrance door has fully opened.
  hero.visible=false;
  hero.position.set(1.95,1.19,-8.95);
  hero.rotation.set(0,0,0);
  heroY=0;move=0;isCrouching=false;
  introDoorPivot.rotation.set(0,0,0);
  shadow.position.set(hero.position.x,.015,hero.position.z);
  shadow.material.opacity=.16;
  const stairPoints=[];
  for(let stairIndex=10;stairIndex>=0;stairIndex--){
    stairPoints.push(new THREE.Vector3(
      4.65-stairIndex*.245,
      .13+stairIndex*.095+.11,
      -7.55
    ));
  }
  const roadCurve=new THREE.CatmullRomCurve3([
    new THREE.Vector3(4.65,.24,-7.55),
    new THREE.Vector3(4.10,.02,-5.55),
    new THREE.Vector3(2.85,0,-2.85),
    new THREE.Vector3(1.55,0,-.15),
    new THREE.Vector3(.55,0,2.25),
    new THREE.Vector3(0,0,4)
  ],false,'centripetal',.5);
  gameIntro={phase:'doorOpen',time:0,stairPoints,roadCurve,doorOpenAngle:-1.36};
  setGameState('intro');
}
function updateIntroRunPose(dt,phaseTime){
  const gait=phaseTime*14.5;
  legs[0].rotation.x=THREE.MathUtils.lerp(legs[0].rotation.x,Math.sin(gait)*.52,Math.min(1,dt*15));
  legs[1].rotation.x=THREE.MathUtils.lerp(legs[1].rotation.x,-Math.sin(gait)*.52,Math.min(1,dt*15));
  arms[0].rotation.x=THREE.MathUtils.lerp(arms[0].rotation.x,-Math.sin(gait)*.28,Math.min(1,dt*12));
  arms[1].rotation.x=THREE.MathUtils.lerp(arms[1].rotation.x,Math.sin(gait)*.28,Math.min(1,dt*12));
  arms[0].rotation.z=THREE.MathUtils.lerp(arms[0].rotation.z,-.08,Math.min(1,dt*9));
  arms[1].rotation.z=THREE.MathUtils.lerp(arms[1].rotation.z,.08,Math.min(1,dt*9));
  torso.position.y=1.12+Math.abs(Math.sin(gait*2))*.045;
  torso.rotation.x=THREE.MathUtils.lerp(torso.rotation.x,-.045,Math.min(1,dt*8));
  head.rotation.x=THREE.MathUtils.lerp(head.rotation.x,-.035,Math.min(1,dt*8));
}
function updateGameIntro(dt){
  if(!gameIntro)return;
  const intro=gameIntro;
  intro.time+=dt;
  const smooth=t=>{const p=THREE.MathUtils.clamp(t,0,1);return p*p*(3-2*p);};
  if(intro.phase==='doorOpen'){
    const p=smooth(intro.time/.72);
    introDoorPivot.rotation.y=intro.doorOpenAngle*p;
    if(p>=1){hero.visible=true;intro.phase='doorExit';intro.time=0;}
  }else if(intro.phase==='doorExit'){
    const p=smooth(intro.time/.62);
    hero.position.set(
      THREE.MathUtils.lerp(1.95,2.20,p),
      1.19,
      THREE.MathUtils.lerp(-8.95,-7.55,p)
    );
    hero.rotation.y=THREE.MathUtils.lerp(hero.rotation.y,0,Math.min(1,dt*10));
    updateIntroRunPose(dt,intro.time);
    if(p>=1){intro.phase='stairs';intro.time=0;}
  }else if(intro.phase==='stairs'){
    const progress=THREE.MathUtils.clamp(intro.time/1.72,0,1);
    const segmentPosition=progress*(intro.stairPoints.length-1);
    const index=Math.min(intro.stairPoints.length-2,Math.floor(segmentPosition));
    const localT=progress>=1?1:segmentPosition-index;
    hero.position.lerpVectors(intro.stairPoints[index],intro.stairPoints[index+1],localT);
    hero.rotation.y=THREE.MathUtils.lerp(hero.rotation.y,Math.PI/2,Math.min(1,dt*10));
    updateIntroRunPose(dt,intro.time);
    if(progress>=1){intro.phase='roadRun';intro.time=0;}
  }else if(intro.phase==='roadRun'){
    const progress=THREE.MathUtils.clamp(intro.time/2.62,0,1);
    hero.position.copy(intro.roadCurve.getPoint(smooth(progress)));
    hero.position.y=Math.max(0,hero.position.y);
    const tangent=intro.roadCurve.getTangent(smooth(progress));
    const facing=Math.atan2(tangent.x,tangent.z);
    hero.rotation.y=THREE.MathUtils.lerp(hero.rotation.y,facing,Math.min(1,dt*9));
    const closeProgress=smooth((intro.time-.18)/.62);
    introDoorPivot.rotation.y=THREE.MathUtils.lerp(intro.doorOpenAngle,0,closeProgress);
    updateIntroRunPose(dt,intro.time);
    if(progress>=1){
      introDoorPivot.rotation.y=0;
      hero.position.set(0,0,4);
      hero.rotation.set(0,0,0);
      torso.position.y=1.12;torso.rotation.set(0,0,0);
      head.rotation.set(0,0,0);
      legs.forEach(part=>part.rotation.set(0,0,0));
      arms.forEach(part=>part.rotation.set(0,0,0));
      shadow.position.set(0,.015,4);shadow.material.opacity=.2;
      gameIntro=null;
      setGameState('running');
      return;
    }
  }
  shadow.position.x=hero.position.x;
  shadow.position.z=hero.position.z;
  shadow.material.opacity=.16;
}
let returningToMenu=false;
const boarOvalGeometry=new THREE.SphereGeometry(1,32,24);
sharedGeometrySet.add(boarOvalGeometry);
function createBoar(direction,roadLimit){
  const group=new THREE.Group();group.name='DetailedWinterBoar';
  // Natural warm-brown coat and a low, elongated silhouette built from smooth ellipsoids.
  const coat=mat(0x98603a,.94),coatLight=mat(0xb77a4b,.92),coatWarm=mat(0xa66b40,.94);
  const coatDark=mat(0x67432e,.98),bristleMat=mat(0x493326,.98);
  const underside=mat(0xd0a47b,.98),muzzle=mat(0x76504a,.88),noseMat=mat(0x8c5a59,.7);
  const nostrilMat=mat(0x3f2928,.86),earInner=mat(0x9d6459,.94);
  const hoofMat=mat(0x49372f,.92),ivory=mat(0xf0dfc1,.42),eyeMat=mat(0x211c19,.2),eyeShine=mat(0xffffff,.16);
  const oval=(parent,material,x,y,z,sx,sy,sz)=>{
    const mesh=new THREE.Mesh(boarOvalGeometry,material);
    mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);
    mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  };
  const tube=(parent,points,radius,material,segments=18)=>{
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,segments,radius,8,false),material);
    mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  };
  // Long barrel, sloped back and pronounced shoulder hump.
  oval(group,coat,-.10,.88,0,1.12,.54,.48);
  oval(group,coatWarm,-.68,.91,0,.52,.49,.44);
  oval(group,coatLight,.36,1.00,0,.62,.60,.49);
  oval(group,coatDark,-.05,.53,0,.72,.13,.36);
  oval(group,underside,-.03,.61,.015,.73,.25,.35);
  // Thick neck flows naturally into a wedge-shaped head.
  oval(group,coat,.67,.99,0,.48,.47,.40);
  const head=new THREE.Group();head.position.set(.82,1.10,0);group.add(head);
  oval(head,coat,0,0,0,.49,.39,.35);
  oval(head,coatLight,-.15,-.17,.02,.30,.23,.33);
  oval(head,coatWarm,.14,-.12,0,.31,.26,.31);
  // Tapered snout, fleshy nose and visible nostrils.
  oval(head,muzzle,.43,-.15,0,.43,.20,.245);
  oval(head,noseMat,.77,-.115,0,.105,.115,.20);
  for(const side of [-1,1]){
    oval(head,nostrilMat,.835,-.095,side*.105,.025,.048,.045);
    // Small glossy eyes under a natural brow ridge.
    oval(head,coatDark,-.12,.12,side*.305,.12,.13,.045);
    oval(head,eyeMat,-.105,.13,side*.342,.057,.068,.025);
    oval(head,eyeShine,-.12,.155,side*.362,.018,.021,.009);
    oval(head,coatDark,-.14,.235,side*.30,.16,.055,.06);
    // Pointed ears, with a warm inner surface.
    const ear=oval(head,coat,-.23,.39,side*.235,.145,.25,.11);
    ear.rotation.z=-.42;ear.rotation.x=side*.16;
    const earTip=new THREE.Mesh(new THREE.ConeGeometry(.115,.26,12),coat);
    earTip.position.set(-.27,.55,side*.245);earTip.rotation.z=-.22;
    earTip.rotation.x=side*.15;earTip.castShadow=true;head.add(earTip);
    const inner=oval(head,earInner,-.235,.40,side*.315,.075,.16,.027);
    inner.rotation.z=-.42;inner.rotation.x=side*.16;
    // Curved ivory tusks rise beside the lower jaw.
    tube(head,[[.25,-.27,side*.225],[.31,-.34,side*.245],[.34,-.25,side*.255],[.33,-.15,side*.26]],.038,ivory,16);
  }
  // Coarse bristles follow the spine and shoulder line.
  for(let i=0;i<18;i++){
    const x=-.72+i*.075,y=1.34+Math.sin((i/17)*Math.PI)*.11;
    const bristle=new THREE.Mesh(new THREE.ConeGeometry(.025,.16+(i%3)*.025,6),i%3===0?coatDark:bristleMat);
    bristle.position.set(x,y,0);bristle.rotation.z=-.18;bristle.castShadow=true;group.add(bristle);
  }
  // Four tapered legs, rounded joints and small cloven hooves.
  const legs=[];
  for(const x of [-.67,.52])for(const z of [-.29,.29]){
    const pivot=new THREE.Group();pivot.position.set(x,.59,z);group.add(pivot);
    oval(pivot,coatWarm,0,-.12,0,.145,.26,.135);
    oval(pivot,coat,-.005,-.29,0,.105,.15,.105);
    const lower=new THREE.Mesh(new THREE.CylinderGeometry(.075,.095,.23,16,2),coatDark);
    lower.position.set(.005,-.42,0);lower.castShadow=true;pivot.add(lower);
    oval(pivot,coatDark,.015,-.52,0,.105,.09,.105);
    const hoof=new THREE.Mesh(new THREE.CylinderGeometry(.095,.12,.12,16),hoofMat);
    hoof.position.set(.045,-.59,.015);hoof.castShadow=true;hoof.receiveShadow=true;pivot.add(hoof);
    tube(pivot,[[.145,-.65,.018],[.15,-.60,.018],[.145,-.55,.018]],.009,coatDark,8);
    legs.push(pivot);
  }
  // Thin, slightly curled tail with a small tuft.
  const tail=tube(group,[[-1.13,1.00,0],[-1.28,1.08,0],[-1.31,1.23,0],[-1.22,1.29,0]],.035,coatDark,20);
  oval(group,coatLight,-1.22,1.29,0,.065,.065,.065);
  if(isMobileDevice){
    collapseDirectStaticMeshes(group,'BoarBody',[tail]);
    collapseDirectStaticMeshes(head,'BoarHead');
    legs.forEach((leg,index)=>collapseDirectStaticMeshes(leg,'BoarLeg'+index));
  }
  group.rotation.y=direction>0?0:Math.PI;
  group.position.set(direction>0?-roadLimit-2.7:roadLimit+2.7,0,hero.position.z);
  scene.add(group);
  const runner={group,direction,speed:THREE.MathUtils.randFloat(9.2,10.8),time:0,dustClock:0,legs,head,tail,phase:Math.random()*Math.PI*2,hit:false,runSound:createQuietMovementLoop('boar')};
  return runner;
}
function removeBoar(){
  if(!boar)return;
  stopQuietMovementLoop(boar.runSound);
  scene.remove(boar.group);disposeTransientObject(boar.group);boar=null;
}
function makeBoarDust(x,z,direction){
  const group=new THREE.Group();group.position.set(x,.06,z);scene.add(group);
  for(let i=0;i<4;i++){
    const material=new THREE.MeshBasicMaterial({color:i%2?0xd9f0ff:0xffffff,transparent:true,opacity:.38,depthWrite:false});
    const puff=new THREE.Mesh(new THREE.SphereGeometry(THREE.MathUtils.randFloat(.10,.18),9,7),material);
    puff.position.set(-direction*THREE.MathUtils.randFloat(0,.35),THREE.MathUtils.randFloat(0,.18),THREE.MathUtils.randFloat(-.28,.28));
    puff.userData.velocity=new THREE.Vector3(-direction*THREE.MathUtils.randFloat(.3,1.2),THREE.MathUtils.randFloat(.15,.55),THREE.MathUtils.randFloat(-.22,.22));
    group.add(puff);
  }
  activeEffects.push({group,age:0,duration:.48});
}
function boarImpactEffect(x,y,z,direction){
  const group=new THREE.Group();group.position.set(x,y,z);scene.add(group);
  const ringMat=new THREE.MeshBasicMaterial({color:0xffd17c,transparent:true,opacity:.9,depthWrite:false});
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.48,.055,9,32),ringMat);
  ring.rotation.x=Math.PI/2;group.add(ring);
  const secondRing=new THREE.Mesh(new THREE.TorusGeometry(.30,.035,8,28),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.85,depthWrite:false}));
  secondRing.rotation.x=Math.PI/2;group.add(secondRing);
  const colors=[0xffe19a,0xffffff,0xff9b78,0xb9edff];
  for(let i=0;i<16;i++){
    const a=i/16*Math.PI*2;
    const spark=new THREE.Mesh(i%3===0?new THREE.ConeGeometry(.07,.22,6):new THREE.SphereGeometry(.065,8,6),
      new THREE.MeshBasicMaterial({color:colors[i%colors.length],transparent:true,opacity:1,depthWrite:false}));
    spark.position.set(Math.cos(a)*.16,.22+Math.random()*.32,Math.sin(a)*.16);
    spark.userData.velocity=new THREE.Vector3(Math.cos(a)*(1.5+Math.random()*2),1.2+Math.random()*2.2,Math.sin(a)*(1+Math.random()*1.5));
    group.add(spark);
  }
  for(let i=0;i<7;i++){
    const puff=new THREE.Mesh(new THREE.SphereGeometry(.12+Math.random()*.08,8,6),new THREE.MeshBasicMaterial({color:0xeaf7ff,transparent:true,opacity:.65,depthWrite:false}));
    puff.position.set((Math.random()-.5)*.7,.08+Math.random()*.24,(Math.random()-.5)*.5);
    puff.userData.velocity=new THREE.Vector3(direction*(Math.random()-.5)*1.5,.4+Math.random(),(Math.random()-.5)*1.2);
    group.add(puff);
  }
  activeEffects.push({group,age:0,duration:.72});
}
function animateBoar(boarState,dt){
  boarState.time+=dt;
  const t=boarState.time,beat=t*17+boarState.phase;
  boarState.group.position.y=Math.abs(Math.sin(beat*2))*.055;
  boarState.legs.forEach((leg,i)=>{
    const phase=(i===0||i===3)?0:Math.PI;
    leg.rotation.z=Math.sin(beat+phase)*.48;
    leg.rotation.x=Math.cos(beat+phase)*.06;
  });
  boarState.head.rotation.z=Math.sin(beat*2)*.045;
  boarState.tail.rotation.x=Math.sin(beat*1.4)*.22;
  boarState.group.rotation.z=Math.sin(beat)*.018;
}

function createPumaDecalTexture(){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,512,160);
  ctx.fillStyle='#ffffff';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='900 112px Arial, sans-serif';ctx.fillText('PUMA',256,86);
  ctx.beginPath();ctx.moveTo(185,30);ctx.quadraticCurveTo(228,4,270,24);
  ctx.lineTo(316,8);ctx.lineTo(282,43);ctx.lineTo(238,40);ctx.closePath();ctx.fill();
  return new THREE.CanvasTexture(canvas);
}
function createPoleWarning(direction){
  disposePoleWarning();
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=180;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;
  const material=new THREE.SpriteMaterial({map:texture,transparent:true,opacity:1,depthTest:false,depthWrite:false,toneMapped:false});
  const sprite=new THREE.Sprite(material);sprite.scale.set(2.15,.76,1);sprite.renderOrder=24;scene.add(sprite);
  poleWarning={canvas,ctx,texture,material,sprite,direction,blinkTime:0,baseScale:new THREE.Vector3(2.15,.76,1)};
  drawPoleWarning();
}
function drawPoleWarning(){
  if(!poleWarning)return;
  const {ctx,texture,direction}=poleWarning;ctx.clearRect(0,0,512,180);ctx.save();
  ctx.shadowColor='#ff001e';ctx.shadowBlur=36;ctx.fillStyle='rgba(54,0,8,.94)';
  ctx.beginPath();ctx.roundRect(10,9,492,162,25);ctx.fill();
  ctx.shadowBlur=0;ctx.strokeStyle='#ff1737';ctx.lineWidth=15;ctx.beginPath();ctx.roundRect(15,14,482,152,21);ctx.stroke();
  const points=[[38,57],[310,57],[310,20],[475,90],[310,160],[310,123],[38,123]];
  const mapped=direction>0?points:points.map(([x,y])=>[512-x,y]);
  ctx.beginPath();ctx.moveTo(mapped[0][0],mapped[0][1]);for(let i=1;i<mapped.length;i++)ctx.lineTo(mapped[i][0],mapped[i][1]);ctx.closePath();
  ctx.shadowColor='#ff001e';ctx.shadowBlur=38;ctx.fillStyle='#ff1234';ctx.fill();
  ctx.shadowBlur=0;ctx.lineWidth=7;ctx.strokeStyle='#ff7185';ctx.stroke();
  ctx.restore();texture.needsUpdate=true;
}
function updatePoleWarning(dt){
  if(!poleWarning)return;
  poleWarning.blinkTime+=dt;
  const warningZ=4;
  const anchorView=poleWarningAnchorViewScratch.set(0,1,warningZ).applyMatrix4(camera.matrixWorldInverse);
  const half=(-anchorView.z)*Math.tan(THREE.MathUtils.degToRad(camera.fov*.5))*camera.aspect;
  const flash=Math.sin(poleWarning.blinkTime*15);
  poleWarning.sprite.material.opacity=flash>0?.98:.26;
  const pulse=flash>0?1.06:.96;
  poleWarning.sprite.scale.copy(poleWarning.baseScale).multiplyScalar(pulse);
  poleWarning.sprite.position.set(poleWarning.direction>0?-half*.74:half*.74,3.65,warningZ);
}
function disposePoleWarning(){
  if(!poleWarning)return;
  scene.remove(poleWarning.sprite);poleWarning.texture.dispose();poleWarning.material.dispose();poleWarning=null;
}
function disposePoleDizzyVisual(){
  if(!poleDizzyVisual)return;
  scene.remove(poleDizzyVisual.sprite);
  poleDizzyVisual.texture.dispose();
  poleDizzyVisual.material.dispose();
  poleDizzyVisual=null;
}
function updatePoleDizzyVisual(dt){
  if(poleSitTimer<=0){disposePoleDizzyVisual();return;}
  if(!poleDizzyVisual){
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=230;
    const ctx=canvas.getContext('2d');if(!ctx)return;
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    const material=new THREE.SpriteMaterial({map:texture,transparent:true,opacity:1,depthTest:false,depthWrite:false,toneMapped:false});
    const sprite=new THREE.Sprite(material);
    sprite.scale.set(1.72,.78,1);sprite.renderOrder=25;scene.add(sprite);
    poleDizzyVisual={canvas,ctx,texture,material,sprite,phase:0,refresh:0};
  }
  const v=poleDizzyVisual;
  v.phase+=dt*3.4;v.refresh-=dt;
  if(v.refresh<=0){
    const {ctx,texture}=v;
    ctx.clearRect(0,0,512,230);
    ctx.save();
    ctx.strokeStyle='rgba(255,255,255,.82)';ctx.lineWidth=7;
    ctx.shadowColor='#ffe65c';ctx.shadowBlur=23;
    ctx.beginPath();ctx.ellipse(256,76,145,38,-.04,0,Math.PI*2);ctx.stroke();
    const drawStar=(x,y,r,rotation)=>{
      ctx.save();ctx.translate(x,y);ctx.rotate(rotation);
      ctx.beginPath();
      for(let i=0;i<10;i++){
        const a=-Math.PI/2+i*Math.PI/5,rad=i%2===0?r:r*.44;
        const px=Math.cos(a)*rad,py=Math.sin(a)*rad;
        if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
      }
      ctx.closePath();ctx.fillStyle='#ffe45c';ctx.strokeStyle='#fff';ctx.lineWidth=5;
      ctx.fill();ctx.stroke();ctx.restore();
    };
    for(let i=0;i<3;i++){
      const a=v.phase+i*Math.PI*2/3;
      drawStar(256+Math.cos(a)*145,76+Math.sin(a)*38,30+(i===0?5:0),-a*.7);
    }
    ctx.shadowColor='#152c40';ctx.shadowBlur=12;
    ctx.font='900 62px Arial,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.lineJoin='round';ctx.lineWidth=13;ctx.strokeStyle='rgba(15,38,55,.88)';
    const countdown=`${Math.ceil(poleSitTimer)}с`;
    ctx.strokeText(countdown,256,186);
    ctx.fillStyle='#fff7c5';ctx.fillText(countdown,256,186);
    ctx.restore();
    texture.needsUpdate=true;v.refresh=.055;
  }
  v.sprite.position.set(hero.position.x+Math.sin(v.phase*.45)*.035,2.72+Math.sin(v.phase*1.8)*.045,hero.position.z+.18);
  v.material.opacity=.96;
}
function createPoleAthlete(direction,roadLimit){
  const group=new THREE.Group();group.name='PumaPoleAcrobat';
  const chrome=new THREE.MeshPhysicalMaterial({color:0xb8c5d3,metalness:.88,roughness:.2,clearcoat:1});
  const chromeDark=new THREE.MeshStandardMaterial({color:0x536273,metalness:.72,roughness:.28});
  const platformMat=new THREE.MeshStandardMaterial({color:0x222a37,roughness:.42,metalness:.35});
  const blue=new THREE.MeshPhysicalMaterial({color:0x1261c9,roughness:.55,clearcoat:.4});
  const blueLight=new THREE.MeshStandardMaterial({color:0x72b5ff,roughness:.42,metalness:.04});
  const redTrim=new THREE.MeshStandardMaterial({color:0xe31b23,roughness:.48});
  const dark=new THREE.MeshStandardMaterial({color:0x202633,roughness:.78});
  const pantsMat=new THREE.MeshStandardMaterial({color:0x20232b,roughness:.84});
  const skin=new THREE.MeshStandardMaterial({color:0xd9a17f,roughness:.82});
  const hair=new THREE.MeshStandardMaterial({color:0x3b241d,roughness:.95});
  const hairLight=new THREE.MeshStandardMaterial({color:0x65402e,roughness:.92});
  const white=new THREE.MeshStandardMaterial({color:0xf7f7f2,roughness:.46});
  const accent=new THREE.MeshStandardMaterial({color:0xffd64b,roughness:.4,metalness:.08});
  const oval=(parent,material,x,y,z,sx,sy,sz)=>{
    const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,20,16),material);
    mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  };
  const tube=(parent,points,radius,material)=>{
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,16,radius,8,false),material);
    mesh.castShadow=true;parent.add(mesh);return mesh;
  };
  // Compact rolling stage and metal pole.
  const deck=new THREE.Mesh(new THREE.CylinderGeometry(.68,.75,.19,32),platformMat);
  deck.position.y=.16;deck.castShadow=true;group.add(deck);
  const poleOutlineMat=new THREE.MeshStandardMaterial({color:0xf8fbff,roughness:.28,metalness:.18});
  const deckRing=new THREE.Mesh(new THREE.TorusGeometry(.61,.035,8,36),poleOutlineMat);
  deckRing.rotation.x=Math.PI/2;deckRing.position.y=.26;group.add(deckRing);
  for(const side of [-1,1]){
    const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.14,.14,.12,18),chromeDark);
    wheel.rotation.z=Math.PI/2;wheel.position.set(side*.68,.13,0);group.add(wheel);
  }
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.055,.07,4.85,24,1),chrome);
  pole.position.y=2.58;pole.castShadow=true;group.add(pole);
  const poleBase=new THREE.Mesh(new THREE.CylinderGeometry(.19,.24,.18,24),chromeDark);
  poleBase.position.y=.31;group.add(poleBase);
  const poleTop=new THREE.Mesh(new THREE.SphereGeometry(.11,16,12),poleOutlineMat);
  poleTop.position.y=5.02;group.add(poleTop);
  const spinPivot=new THREE.Group();spinPivot.position.y=2.5;group.add(spinPivot);
  const performer=new THREE.Group();performer.position.set(1.04,-2.08,0);performer.scale.setScalar(1.65);spinPivot.add(performer);
  // Fully clothed athlete in a logo-marked sports jacket and tapered skinny track pants.
  oval(performer,dark,0,.79,0,.34,.43,.23);
  oval(performer,blue,0,.83,.005,.325,.425,.225);
  const jacketHem=new THREE.Mesh(new THREE.CylinderGeometry(.255,.285,.10,20),dark);
  jacketHem.position.y=.47;performer.add(jacketHem);
  // Tailored jacket panels, zipper and piping add definition to the blue PUMA top.
  tube(performer,[[0,1.22,.225],[0,1.02,.246],[0,.76,.245],[0,.55,.225]],.018,white);
  tube(performer,[[-.12,1.20,.215],[-.15,1.05,.235],[-.14,.78,.235]],.012,white);
  tube(performer,[[.12,1.20,.215],[.15,1.05,.235],[.14,.78,.235]],.012,white);
  oval(performer,white,0,1.20,.235,.055,.035,.018);
  for(let i=0;i<5;i++)oval(performer,dark,0,.68+i*.105,.252,.018,.018,.012);
  for(const side of [-1,1]){
    tube(performer,[[side*.19,1.20,.19],[side*.22,.98,.225],[side*.20,.72,.22]],.018,blueLight);
    tube(performer,[[side*.205,1.17,.205],[side*.235,.96,.235],[side*.215,.73,.225]],.009,redTrim);
    oval(performer,accent,side*.285,.98,.04,.025,.035,.025);
  }
  tube(performer,[[0,1.18,.215],[0,.92,.235],[0,.54,.24]],.012,white);
  for(const side of [-1,1]){
    tube(performer,[[side*.27,1.13,.02],[side*.31,.91,.06],[side*.27,.59,.08]],.035,blueLight);
    tube(performer,[[side*.18,.55,.18],[side*.28,.51,.15]],.018,accent);
  }
  const logoTexture=createPumaDecalTexture();
  const logoMaterial=new THREE.MeshBasicMaterial({map:logoTexture,transparent:true,side:THREE.DoubleSide,depthWrite:false,toneMapped:false});
  const chestLogo=new THREE.Mesh(new THREE.PlaneGeometry(.72,.23),logoMaterial);
  chestLogo.position.set(.015,.98,.245);performer.add(chestLogo);
  const backLogo=new THREE.Mesh(new THREE.PlaneGeometry(.58,.18),logoMaterial);
  backLogo.position.set(.015,.98,-.245);backLogo.rotation.y=Math.PI;performer.add(backLogo);
  const neck=new THREE.Mesh(new THREE.CylinderGeometry(.105,.12,.17,16),skin);neck.position.y=1.28;performer.add(neck);
  const head=new THREE.Group();head.position.set(0,1.49,0);performer.add(head);
  oval(head,skin,0,0,0,.205,.26,.19);
  oval(head,skin,0,-.10,.14,.15,.13,.09);
  oval(head,hair,0,.17,-.015,.225,.16,.205);
  // Defined face details remain readable while the athlete spins.
  oval(head,skin,-.205,-.015,.005,.045,.075,.055);
  oval(head,skin,.205,-.015,.005,.045,.075,.055);
  oval(head,hair,-.075,.075,.176,.052,.025,.018);
  oval(head,hair,.075,.075,.176,.052,.025,.018);
  oval(head,skin,0,-.015,.194,.026,.034,.028);
  tube(head,[[-.055,-.125,.17],[0,-.145,.185],[.055,-.125,.17]],.009,dark);
  // Dense, clearly readable curly hairstyle: layered curls cover the crown and temples.
  for(let i=0;i<38;i++){
    const angle=i/38*Math.PI*2;
    const ring=i<24?.185:.145;
    const y=i<24?.22:.29+Math.sin(angle*3)*.045;
    const curl=oval(head,i%5===0?hairLight:hair,Math.cos(angle)*ring,y,Math.sin(angle)*ring*.88,.071,.073,.068);
    curl.rotation.z=Math.sin(angle)*.48;
  }
  for(let i=0;i<9;i++){
    const angle=(i/9)*Math.PI*2+.22;
    oval(head,i%3===0?hairLight:hair,Math.cos(angle)*.105,.365,Math.sin(angle)*.10,.068,.064,.066);
  }
  // Extra front curls create a distinct, dense silhouette even during fast spins.
  for(let i=0;i<7;i++){
    const x=(i-3)*.052;
    const curl=oval(head,i%3===0?hairLight:hair,x,.285,.174+Math.cos(i*.7)*.018,.061,.071,.058);
    curl.rotation.z=(i-3)*.12;
  }
  for(const side of [-1,1]){
    oval(head,dark,side*.075,.04,.163,.025,.038,.018);
    oval(head,white,side*.068,.055,.178,.012,.014,.008);
  }
  oval(head,dark,0,-.06,.22,.07,.018,.012);
  // One arm grips the pole; the other is extended for balance.
  const armIn=new THREE.Group();armIn.position.set(-.25,1.12,0);performer.add(armIn);
  const innerSleeve=new THREE.Mesh(new THREE.CapsuleGeometry(.075,.43,6,12),blue);
  innerSleeve.rotation.z=-Math.PI/2;innerSleeve.position.x=-.30;innerSleeve.position.y=.12;armIn.add(innerSleeve);
  oval(armIn,skin,-.61,.12,.015,.075,.075,.07);
  tube(armIn,[[-.56,.12,.02],[-.65,.18,.015],[-.75,.28,0]],.018,skin);
  const armOut=new THREE.Group();armOut.position.set(.25,1.12,0);performer.add(armOut);
  const outerSleeve=new THREE.Mesh(new THREE.CapsuleGeometry(.075,.48,6,12),blue);
  outerSleeve.rotation.z=-1.05;outerSleeve.position.set(.28,.18,0);armOut.add(outerSleeve);
  oval(armOut,skin,.51,.42,.015,.075,.075,.07);
  const legPivots=[];
  for(const side of [-1,1]){
    const leg=new THREE.Group();leg.position.set(side*.14,.49,0);performer.add(leg);
    const thigh=new THREE.Mesh(new THREE.CapsuleGeometry(.075,.34,8,12),pantsMat);
    thigh.position.set(0,-.22,0);leg.add(thigh);
    const shin=new THREE.Mesh(new THREE.CapsuleGeometry(.065,.34,8,12),pantsMat);
    shin.position.set(side*.025,-.58,.015);shin.rotation.z=side*.035;leg.add(shin);
    tube(leg,[[side*.04,-.10,.068],[side*.04,-.35,.067],[side*.04,-.59,.065]],.007,blueLight);
    const shoe=new THREE.Group();shoe.position.set(side*.035,-.82,.09);leg.add(shoe);
    const sole=new THREE.Mesh(new THREE.CapsuleGeometry(.09,.20,6,10),white);
    sole.rotation.x=Math.PI/2;sole.scale.set(1,.62,1);sole.position.z=.035;shoe.add(sole);
    oval(shoe,dark,0,.015,.025,.105,.09,.19);
    tube(shoe,[[-.06,.035,.16],[0,.08,.19],[.06,.035,.16]],.014,accent);
    const shoeLogo=new THREE.Mesh(new THREE.PlaneGeometry(.15,.055),logoMaterial);
    shoeLogo.position.set(0,.075,.225);shoe.add(shoeLogo);
    legPivots.push(leg);
  }
  group.userData.ownedTextures=[logoTexture];
  const startX=direction>0?-roadLimit-2.4:roadLimit+2.4;
  group.position.set(startX,0,hero.position.z);
  const targetX=direction>0?roadLimit*.40:-roadLimit*.40;
  scene.add(group);
  const actor={group,direction,speed:THREE.MathUtils.randFloat(10.2,11.3),startX,targetX,spinPivot,performer,head,legs:legPivots,time:0,dustClock:0,hit:false,phase:Math.random()*Math.PI*2,holdTimer:0,arrived:false,returning:false,rollSound:createQuietMovementLoop('pole')};
  return actor;
}
function animatePoleAthlete(actor,dt){
  actor.time+=dt;
  actor.spinPivot.rotation.y=actor.time*9.5*actor.direction+actor.phase;
  actor.performer.rotation.z=.10*Math.sin(actor.time*4.4);
  actor.performer.rotation.x=.08*Math.sin(actor.time*3.1);
  actor.head.rotation.z=.055*Math.sin(actor.time*6.2);
  actor.legs[0].rotation.x=.75*Math.sin(actor.time*8.5);
  actor.legs[1].rotation.x=-.75*Math.sin(actor.time*8.5+.7);
  actor.legs[0].rotation.z=.15;actor.legs[1].rotation.z=-.12;
}
function removePoleActor(){
  if(!poleActor)return;
  stopQuietMovementLoop(poleActor.rollSound);
  scene.remove(poleActor.group);
  disposeTransientObject(poleActor.group);
  poleActor.group.userData.ownedTextures?.forEach(texture=>texture.dispose());
  poleActor=null;boarSpawnClock=0;
}

function returnToMenu(){
  if(gameState!=='paused'||returningToMenu)return;
  returningToMenu=true;
  host.classList.add('is-transitioning');
  setGameState('transitioning');
  window.setTimeout(()=>{
    resetGameRun();
    setGameState('ready');
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      host.classList.remove('is-transitioning');
      returningToMenu=false;
    }));
  },480);
}
let firstFrameReady = false;
function completeBootScreen(){
  if(firstFrameReady)return;
  firstFrameReady=true;
  const bootScreen=document.getElementById('boot-screen');
  if(bootScreen){
    bootScreen.classList.add('is-hidden');
    window.setTimeout(()=>bootScreen.remove(),420);
  }
}
function renderFrame(){
  // On Android, render directly: extra full-screen post-processing targets can
  // exceed the memory budget of mobile WebViews and make the scene disappear.
  if(composer)composer.render();
  else renderer.render(scene,camera);
  if(isMobileDevice){
    mobilePerfFrameCount++;
    const now=performance.now();
    if(now-mobilePerfWindowStart>=5000){
      const seconds=(now-mobilePerfWindowStart)/1000;
      console.info('[Mobile graphics performance]',{
        fps:Math.round(mobilePerfFrameCount/seconds),
        averageFrameMs:Math.round(mobileFrameIntervalAverage*10)/10,
        drawCalls:renderer.info.render.calls,
        triangles:renderer.info.render.triangles,
        geometries:renderer.info.memory.geometries,
        textures:renderer.info.memory.textures,
        pixelRatio:renderer.getPixelRatio()
      });
      mobilePerfWindowStart=now;
      mobilePerfFrameCount=0;
    }
  }
  if(!firstFrameReady)completeBootScreen();
}
function applyAdaptiveRenderScale(){
  const ratio=Math.min(window.devicePixelRatio||1,mobilePixelRatio);
  renderer.setPixelRatio(ratio);
  renderer.setSize(host.clientWidth,host.clientHeight,false);
  if(composer)composer.setSize(host.clientWidth,host.clientHeight);
}
function updateMobileResolution(frameTime){
  // React quickly to sustained slow frames instead of leaving a weak laptop
  // at full resolution for several seconds while the game visibly stutters.
  if(gameState!=='running'&&gameState!=='intro'){
    lastMobileFrameTime=0;
    mobileSlowFrameStreak=0;
    mobileFastFrameStreak=0;
    return;
  }
  if(lastMobileFrameTime>0){
    const interval=frameTime-lastMobileFrameTime;
    if(interval>1000){
      mobileFrameIntervalAverage=16.7;
      mobileSlowFrameStreak=0;
      mobileFastFrameStreak=0;
    }else{
      mobileFrameIntervalAverage=mobileFrameIntervalAverage*.8+interval*.2;
      if(interval>21){mobileSlowFrameStreak++;mobileFastFrameStreak=0;}
      else if(interval<18.5){mobileFastFrameStreak++;mobileSlowFrameStreak=Math.max(0,mobileSlowFrameStreak-1);}
      else{mobileSlowFrameStreak=Math.max(0,mobileSlowFrameStreak-1);mobileFastFrameStreak=0;}
      if(mobileSlowFrameStreak>=10 && mobilePixelRatio>mobilePixelRatioMin){
        mobilePixelRatio=Math.max(mobilePixelRatioMin,mobilePixelRatio-.10);
        applyAdaptiveRenderScale();
        mobileSlowFrameStreak=0;mobileFastFrameStreak=0;
        console.info('[Adaptive graphics] render scale reduced:',renderer.getPixelRatio());
      }else if(mobileFastFrameStreak>=180 && mobilePixelRatio<mobilePixelRatioMax){
        mobilePixelRatio=Math.min(mobilePixelRatioMax,mobilePixelRatio+.05);
        applyAdaptiveRenderScale();
        mobileFastFrameStreak=0;
        console.info('[Adaptive graphics] render scale restored:',renderer.getPixelRatio());
      }
    }
  }
  lastMobileFrameTime=frameTime;
}
function animate(){
  const frameTime=performance.now();
  // Menus and pause screens are comfortably animated at 30 FPS on every device.
  // Active gameplay and the entrance animation continue at the display's full rate.
  if(gameState!=='running'&&gameState!=='intro'&&frameTime-lastIdleRenderTime<33)return;
  if(gameState!=='running'&&gameState!=='intro')lastIdleRenderTime=frameTime;
  updateMobileResolution(frameTime);
  const rawDt=clock.getDelta();
  // Sky details keep moving on the menu and during pause as well as in active play.
  updateDayNight(performance.now()/1000);
  updateCloudMotion(Math.min(rawDt,.5));
  if(gameState==='intro'){
    updateGameIntro(Math.min(rawDt,.5));
    renderFrame();
    host.dataset.renderReady='1';
    host.dataset.bootState='first-frame-rendered';
    return;
  }
  if(gameState!=='running'){
    renderFrame();
    host.dataset.renderReady = '1';
    host.dataset.bootState = 'first-frame-rendered';
    staticFrameRendered=true;
    return;
  }
  staticFrameRendered=false;
  // The old 40 ms clamp made the whole game run in slow motion below 25 FPS.
  // Allow ordinary laptop frame times through; only cap extreme stalls for stability.
  const dt=Math.min(rawDt,.5);elapsed+=dt;
  if(scoreCelebration){
    updateAnimalCharacters(dt);
    updateScoreCelebration(dt);
    renderFrame();host.dataset.renderReady='1';host.dataset.bootState='first-frame-rendered';
    return;
  }
  const physicalLeft=keys.ArrowLeft||keys.KeyA||held.left;
  const physicalRight=keys.ArrowRight||keys.KeyD||held.right;
  const inverted=controlsReversedTimer>0;
  const left=inverted?physicalRight:physicalLeft;
  const right=inverted?physicalLeft:physicalRight;
  const jumpDown=keys.Space||keys.ArrowUp||keys.KeyW;
  isCrouching=!!(held.crouch||keys.ArrowDown||keys.KeyS)&&heroY<=.03;
  move=(right?1:0)-(left?1:0);
  controlsReversedTimer=Math.max(0,controlsReversedTimer-dt);
  updateFizzyEffectVisual(dt);
   if(boarHitTimer>0){boarHitTimer=Math.max(0,boarHitTimer-dt);if(boarHitTimer===0){slowTimer+=6.7;slowSource='boar';boarSlowActive=true;}}
   else if(slowTimer>0)slowTimer=Math.max(0,slowTimer-dt);
   updateHeroTint(dt);
   if(poleSitTimer>0)poleSitTimer=Math.max(0,poleSitTimer-dt);
  const heroViewPosition=heroViewPositionScratch.set(hero.position.x,1.0,hero.position.z).applyMatrix4(camera.matrixWorldInverse);
  const visibleHalfWidth=(-heroViewPosition.z)*Math.tan(THREE.MathUtils.degToRad(camera.fov*.5))*camera.aspect;
  const roadScreenLimit=Math.min(16.15,Math.max(9.2,visibleHalfWidth*.985));
  const heroScreenLimit=Math.max(0,roadScreenLimit-(poleSitTimer>0?1.45:0));
  hero.position.x=THREE.MathUtils.clamp(hero.position.x+move*(boarHitTimer>0||poleSitTimer>0?0:slowTimer>0?2.65:5.2)*dt+boarKnockbackVelocity*dt+poleKnockbackVelocity*dt,-heroScreenLimit,heroScreenLimit);
   if(boarHitTimer>0)boarKnockbackVelocity*=Math.exp(-dt*3.5);else boarKnockbackVelocity=0;
   if(poleSitTimer>0)poleKnockbackVelocity*=Math.exp(-dt*2.35);else poleKnockbackVelocity=0;
  if(boarHitTimer<=0&&poleSitTimer<=0&&jumpDown&&!jumpWasDown&&heroY<=.01&&jumpVelocity===0){jumpVelocity=7.4;jumpPoseTimer=.22;}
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
  hero.scale.y=1.13*(isCrouching?.58:1);
  updateSlowTimerVisual(dt);
  const run=boarHitTimer<=0&&poleSitTimer<=0&&Math.abs(move)>.1&&heroY<.03;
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
    const reactionDuration=reactionKind==='boar'?1:reactionKind==='alarm'?1.35:reactionKind==='soda'?1:reactionKind==='sushi'||reactionKind==='nuggets'?1.05:.88;
    const pulse=Math.sin(((reactionDuration-reactionTimer)/reactionDuration)*Math.PI);
    if(reactionKind==='gift'||reactionKind==='sushi'||reactionKind==='nuggets'){
      arms[0].rotation.z=THREE.MathUtils.lerp(arms[0].rotation.z,-.78-pulse*.12,Math.min(1,dt*10));
      arms[1].rotation.z=THREE.MathUtils.lerp(arms[1].rotation.z,.78+pulse*.12,Math.min(1,dt*10));
      if(reactionKind==='sushi'||reactionKind==='nuggets')face.mouthLine.scale.set(1.9,1.5,1);
      torso.scale.y=1+.08*pulse;head.rotation.z=Math.sin(elapsed*8)*.04;
    }else if(reactionKind==='soda'){
      const wobble=Math.sin(elapsed*11);
      arms[0].rotation.z=THREE.MathUtils.lerp(arms[0].rotation.z,-.52+wobble*.20,Math.min(1,dt*9));
      arms[1].rotation.z=THREE.MathUtils.lerp(arms[1].rotation.z,.52-wobble*.20,Math.min(1,dt*9));
      head.rotation.z=THREE.MathUtils.lerp(head.rotation.z,wobble*.14,Math.min(1,dt*9));
      torso.rotation.z=THREE.MathUtils.lerp(torso.rotation.z,wobble*.035,Math.min(1,dt*8));
    }else if(reactionKind==='mandarin'){
      arms[0].rotation.z=THREE.MathUtils.lerp(arms[0].rotation.z,-.38,Math.min(1,dt*9));
      arms[1].rotation.z=THREE.MathUtils.lerp(arms[1].rotation.z,.2,Math.min(1,dt*9));
      head.rotation.z=THREE.MathUtils.lerp(head.rotation.z,-.12,Math.min(1,dt*7));
      torso.scale.y=1+.035*pulse;
    }else if(reactionKind==='boar'){
      arms[0].rotation.z=THREE.MathUtils.lerp(arms[0].rotation.z,-1.12,Math.min(1,dt*15));
      arms[1].rotation.z=THREE.MathUtils.lerp(arms[1].rotation.z,1.12,Math.min(1,dt*15));
      head.rotation.z=THREE.MathUtils.lerp(head.rotation.z,-.28+Math.sin(elapsed*22)*.08,Math.min(1,dt*12));
      torso.rotation.z=THREE.MathUtils.lerp(torso.rotation.z,.14*Math.sin(elapsed*20),Math.min(1,dt*12));
      torso.scale.y=1-.10*pulse;
    }else if(reactionKind==='alarm'){
      const shake=Math.sin(elapsed*24);
      arms[0].rotation.z=THREE.MathUtils.lerp(arms[0].rotation.z,-.92,Math.min(1,dt*14));
      arms[1].rotation.z=THREE.MathUtils.lerp(arms[1].rotation.z,.92,Math.min(1,dt*14));
      arms[0].rotation.x=THREE.MathUtils.lerp(arms[0].rotation.x,-.20,Math.min(1,dt*11));
      arms[1].rotation.x=THREE.MathUtils.lerp(arms[1].rotation.x,.20,Math.min(1,dt*11));
      head.rotation.z=THREE.MathUtils.lerp(head.rotation.z,shake*.16,Math.min(1,dt*18));
      head.rotation.y=THREE.MathUtils.lerp(head.rotation.y,shake*.10,Math.min(1,dt*12));
      torso.scale.y=1-.045*pulse;
    }else{
      arms[0].rotation.z=THREE.MathUtils.lerp(arms[0].rotation.z,.56,Math.min(1,dt*11));
      arms[1].rotation.z=THREE.MathUtils.lerp(arms[1].rotation.z,-.56,Math.min(1,dt*11));
      head.rotation.z=THREE.MathUtils.lerp(head.rotation.z,.16,Math.min(1,dt*9));
      torso.scale.y=1-.07*pulse;
    }
  }else{
    if(currentFaceExpression!=='neutral')setFaceExpression('neutral');
    torso.scale.lerp(neutralTorsoScale,Math.min(1,dt*7));
    arms[0].rotation.z=THREE.MathUtils.lerp(arms[0].rotation.z,0,Math.min(1,dt*8));
    arms[1].rotation.z=THREE.MathUtils.lerp(arms[1].rotation.z,0,Math.min(1,dt*8));
    head.rotation.z=THREE.MathUtils.lerp(head.rotation.z,0,Math.min(1,dt*7));
    torso.rotation.z=THREE.MathUtils.lerp(torso.rotation.z,0,Math.min(1,dt*8));
  }
  if(poleSitTimer>0){
    const sitBlend=Math.min(1,dt*10.5);
    const dizzySway=Math.sin(elapsed*5.2);
    const dizzyTilt=Math.sin(elapsed*3.7);
    torso.position.y=THREE.MathUtils.lerp(torso.position.y,.49,sitBlend);
    torso.rotation.x=THREE.MathUtils.lerp(torso.rotation.x,-.38+Math.sin(elapsed*4.4)*.025,sitBlend);
    torso.rotation.z=THREE.MathUtils.lerp(torso.rotation.z,.025+dizzyTilt*.055,sitBlend);
    head.position.y=THREE.MathUtils.lerp(head.position.y,1.39,sitBlend);
    head.rotation.x=THREE.MathUtils.lerp(head.rotation.x,Math.sin(elapsed*4.8)*.075,sitBlend);
    head.rotation.y=THREE.MathUtils.lerp(head.rotation.y,Math.sin(elapsed*3.1)*.28,sitBlend);
    head.rotation.z=THREE.MathUtils.lerp(head.rotation.z,dizzySway*.22,sitBlend);
    legs[0].rotation.x=THREE.MathUtils.lerp(legs[0].rotation.x,-.94,sitBlend);
    legs[1].rotation.x=THREE.MathUtils.lerp(legs[1].rotation.x,-1.00,sitBlend);
    legs[0].rotation.z=THREE.MathUtils.lerp(legs[0].rotation.z,-.24,sitBlend);
    legs[1].rotation.z=THREE.MathUtils.lerp(legs[1].rotation.z,.24,sitBlend);
    arms[0].rotation.z=THREE.MathUtils.lerp(arms[0].rotation.z,-1.16,sitBlend);
    arms[1].rotation.z=THREE.MathUtils.lerp(arms[1].rotation.z,1.16,sitBlend);
    arms[0].rotation.x=THREE.MathUtils.lerp(arms[0].rotation.x,-.10+dizzySway*.08,sitBlend);
    arms[1].rotation.x=THREE.MathUtils.lerp(arms[1].rotation.x,.10-dizzySway*.08,sitBlend);
    hero.rotation.z=THREE.MathUtils.lerp(hero.rotation.z,dizzyTilt*.035,sitBlend);
    setFaceExpression('surprised');
  }else{
    head.position.y=THREE.MathUtils.lerp(head.position.y,2.0,Math.min(1,dt*8));
    hero.rotation.z=THREE.MathUtils.lerp(hero.rotation.z,0,Math.min(1,dt*7));
  }
  updatePoleDizzyVisual(dt);
  if(animalCatchPoseTimer>0){
    animalCatchPoseTimer=Math.max(0,animalCatchPoseTimer-dt);
    const lift=THREE.MathUtils.clamp(animalCatchPoseTimer/.32,0,1);
    arms[0].rotation.z=THREE.MathUtils.lerp(arms[0].rotation.z,-1.12,Math.min(1,dt*13));
    arms[1].rotation.z=THREE.MathUtils.lerp(arms[1].rotation.z,1.12,Math.min(1,dt*13));
    arms[0].rotation.x=THREE.MathUtils.lerp(arms[0].rotation.x,-.12*lift,Math.min(1,dt*10));
    arms[1].rotation.x=THREE.MathUtils.lerp(arms[1].rotation.x,.12*lift,Math.min(1,dt*10));
  }
  // Natural blinks at irregular intervals and tiny eye tracking toward movement.
  const blinkCycle=(elapsed+(selectedCharacter==='milanka'?.7:0))%4.2;
  const blink=blinkCycle<.16?Math.sin((blinkCycle/.16)*Math.PI):0;
  face.eyes.forEach((eye,i)=>{
    eye.scale.y=(eye.userData.openScale||1)*(1-.9*blink);
    eye.position.x=(i===0?-.185:.185)+move*.012;
    const gaze=fizzyEffectTimer>0?Math.sin(elapsed*13+i*1.35)*.072:0;
    eye.userData.gazeParts?.forEach(part=>{part.position.x=gaze;});
  });
  // Skirt layers sway subtly while Milanka walks, jumps or lands.
  if(skirt.length){
    skirt.forEach((layer,i)=>{
      layer.rotation.z=THREE.MathUtils.lerp(layer.rotation.z,run?stride*.035*(i+1):0,Math.min(1,dt*7));
      layer.rotation.x=THREE.MathUtils.lerp(layer.rotation.x,heroY>.02?-.045:0,Math.min(1,dt*6));
    });
  }
  hero.rotation.z=THREE.MathUtils.lerp(hero.rotation.z,poleSitTimer>0?.06:boarHitTimer>0?-.22:-move*.12,Math.min(1,dt*8));
  if(tie)tie.rotation.z=Math.sin(elapsed*8.5)*.018+(run?stride*.025:0);
  // Soft footprints: one instanced draw on mobile, original meshes on desktop.
  if(run){
    stepClock+=dt;
    if(stepClock>.32){
      stepClock=0;
      const side=footprints.length%2===0?-.2:.2;
      if(mobileFootprintMesh){
        const slot=mobileFootprintNextSlot;
        mobileFootprintNextSlot=(mobileFootprintNextSlot+1)%mobileFootprintCapacity;
        const oldIndex=footprints.findIndex(entry=>entry.slot===slot);
        if(oldIndex>=0)footprints.splice(oldIndex,1);
        mobileFootprintTransform.position.set(hero.position.x-move*.34+side,.002,4.0+side*.65);
        mobileFootprintTransform.rotation.set(-Math.PI/2,0,(Math.random()-.5)*.25);
        mobileFootprintTransform.scale.set(.72,1.35,1);
        mobileFootprintTransform.updateMatrix();
        mobileFootprintMesh.setMatrixAt(slot,mobileFootprintTransform.matrix);
        mobileFootprintFadeValues[slot]=1;
        mobileFootprintMesh.count=Math.max(mobileFootprintMesh.count,slot+1);
        mobileFootprintMesh.instanceMatrix.needsUpdate=true;
        mobileFootprintFadeAttribute.needsUpdate=true;
        footprints.push({slot,age:0});
      }else{
        const mark=new THREE.Mesh(movingFootprintGeometry,new THREE.MeshBasicMaterial({color:0x7895a8,transparent:true,opacity:.34,depthWrite:false}));
        mark.rotation.x=-Math.PI/2;mark.rotation.z=(Math.random()-.5)*.25;
        mark.position.set(hero.position.x-move*.34+side,.002,4.0+side*.65);mark.scale.set(.72,1.35,1);scene.add(mark);footprints.push({mesh:mark,age:0});
        if(footprints.length>24){const old=footprints.shift();scene.remove(old.mesh);old.mesh.material.dispose();}
      }
    }
  }
  let mobileFootprintFadeDirty=false;
  for(let i=footprints.length-1;i>=0;i--){
    const fp=footprints[i];fp.age+=dt;
    if(mobileFootprintMesh){
      mobileFootprintFadeValues[fp.slot]=Math.max(0,(.34-fp.age*.035)/.34);
      mobileFootprintFadeDirty=true;
    }else{
      fp.mesh.material.opacity=Math.max(0,.34-fp.age*.035);
    }
    if(fp.age>6){
      if(mobileFootprintMesh)mobileFootprintFadeValues[fp.slot]=0;
      else{scene.remove(fp.mesh);fp.mesh.material.dispose();}
      footprints.splice(i,1);
      mobileFootprintFadeDirty=!!mobileFootprintMesh||mobileFootprintFadeDirty;
    }
  }
  if(mobileFootprintMesh&&mobileFootprintFadeDirty){
    mobileFootprintFadeAttribute.needsUpdate=true;
    if(footprints.length===0){
      mobileFootprintMesh.count=0;
      mobileFootprintNextSlot=0;
    }
  }
  shadow.position.x=hero.position.x;shadow.scale.setScalar(1-heroY*.045);
  shadow.material.opacity=.2/(1+heroY*.18);
  // Rare, short gusts catch one falling object and push it sideways unpredictably.
  windClock-=dt;
  if(windClock<=0){
    windClock=THREE.MathUtils.randFloat(4.5,7.5);
    const candidates=items.filter(item=>item.userData.windDuration<=0&&item.position.y>3.25);
    if(candidates.length){
      const target=candidates[Math.floor(Math.random()*candidates.length)];
      const gustDirection=Math.random()<.5?-1:1;
      target.userData.windVelocity=gustDirection*THREE.MathUtils.randFloat(4.3,5.9);
      target.userData.windDuration=THREE.MathUtils.randFloat(1.0,1.45);
      showWindGust(target.position.x,target.position.y,target.position.z,Math.sign(target.userData.windVelocity)||1);
    }
  }
  // Trees and their hanging decorations sway very gently, each with its own phase.
  for(const treeGroup of swayingTrees){
    const phase=elapsed*.72+(treeGroup.userData.swayPhase||0);
    treeGroup.rotation.z=Math.sin(phase)*.012;
    treeGroup.rotation.x=Math.cos(phase*.83)*.008;
  }
  // Only a few apartment windows change state over time; the rest stay steady.
  if(Math.random()<dt*.018&&animatedWindowBatches.length){
    const entry=animatedWindowBatches[Math.floor(Math.random()*animatedWindowBatches.length)];
    const index=Math.floor(Math.random()*entry.count);
    entry.lit[index]=entry.lit[index]?0:1;
    entry.batch.setColorAt(index,new THREE.Color(entry.lit[index]?0xffffff:0x303b49));
    if(entry.batch.instanceColor)entry.batch.instanceColor.needsUpdate=true;
  }
  // The acrobat and the boar share one hazard slot and never enter together.
  if(!boar&&!poleActor&&poleWarningTimer<=0){
    poleEventClock+=dt;
    if(poleEventClock>=poleEventInterval){
      poleEventClock=0;poleEventInterval=THREE.MathUtils.randFloat(19,27);
      poleWarningDirection=Math.random()<.5?1:-1;
      poleWarningTimer=3;boarSpawnClock=0;
      createPoleWarning(poleWarningDirection);
    }
  }
  if(poleWarningTimer>0){
    poleWarningTimer=Math.max(0,poleWarningTimer-dt);
    updatePoleWarning(dt);
    if(poleWarningTimer<=0){
      disposePoleWarning();
      poleActor=createPoleAthlete(poleWarningDirection,roadScreenLimit);
      playPoleEntranceSound();
      playPoleAcrobatVoice();
      boarSpawnClock=0;
    }
  }
  if(!boar&&!poleActor&&poleWarningTimer<=0){
    boarSpawnClock+=dt;
    if(boarSpawnClock>=boarSpawnInterval){
      boarSpawnClock=0;boarSpawnInterval=THREE.MathUtils.randFloat(8.5,13.5);
      const direction=Math.random()<.5?1:-1;
      boar=createBoar(direction,roadScreenLimit);
      playBoarEntranceSound();
      playBoarEntranceVoice();
    }
  }
  if(boar&&!boar.runSound&&gameAudioContext?.state==='running')boar.runSound=createQuietMovementLoop('boar');
  if(poleActor&&!poleActor.arrived&&!poleActor.rollSound&&gameAudioContext?.state==='running')poleActor.rollSound=createQuietMovementLoop('pole');
  if(boar){
    const runner=boar;
    runner.group.position.x+=runner.direction*runner.speed*dt;
    animateBoar(runner,dt);
    runner.dustClock-=dt;
    if(runner.dustClock<=0){
      runner.dustClock=.105;
      makeBoarDust(runner.group.position.x-runner.direction*.68,runner.group.position.z,runner.direction);
    }
    const boarDx=Math.abs(runner.group.position.x-hero.position.x);
    const boarDz=Math.abs(runner.group.position.z-hero.position.z);
    if(!runner.hit&&boarDx<1.18&&boarDz<.84&&heroY<.72&&boarHitTimer<=0){
      runner.hit=true;boarHitTimer=1;reactionTimer=1;reactionKind='boar';
      setFaceExpression('surprised');torso.scale.set(.94,.88,.94);loseLife();
      boarKnockbackVelocity=runner.direction*3.4;
      boarImpactEffect(hero.position.x,heroY+.85,hero.position.z,runner.direction);
      playCartoonImpactSound();
    }else if(Math.abs(runner.group.position.x)>roadScreenLimit+4.0){
      removeBoar();
    }
  }
  if(poleActor){
    const runner=poleActor;
    if(!runner.arrived){
      runner.group.position.x+=runner.direction*runner.speed*dt;
      const reached=runner.direction>0?runner.group.position.x>=runner.targetX:runner.group.position.x<=runner.targetX;
      if(reached){runner.group.position.x=runner.targetX;runner.arrived=true;runner.holdTimer=3;stopQuietMovementLoop(runner.rollSound);runner.rollSound=null;}
    }else if(!runner.returning){
      runner.holdTimer=Math.max(0,runner.holdTimer-dt);
      if(runner.holdTimer<=0){runner.returning=true;runner.rollSound=createQuietMovementLoop('pole');}
    }else{
      runner.group.position.x-=runner.direction*runner.speed*dt;
      const returned=runner.direction>0?runner.group.position.x<=runner.startX:runner.group.position.x>=runner.startX;
      if(returned){runner.group.position.x=runner.startX;removePoleActor();}
    }
    animatePoleAthlete(runner,dt);
    const dx=Math.abs(runner.group.position.x-hero.position.x);
    const dz=Math.abs(runner.group.position.z-hero.position.z);
    if(!runner.hit&&dx<1.55&&dz<1.48&&poleSitTimer<=0){
      runner.hit=true;poleSitTimer=5;heroY=0;jumpVelocity=0;jumpPoseTimer=0;
      reactionTimer=.65;reactionKind='pole';setFaceExpression('surprised');
      poleKnockbackVelocity=runner.direction*9.5;loseLife();
      boarImpactEffect(hero.position.x,.95,hero.position.z,runner.direction);
      playCartoonImpactSound();playDizzySound();
    }
    
  }
  updateAnimalCharacters(dt);
  updatePetrykEvent(dt,roadScreenLimit);
  updatePetrykProjectiles(dt,roadScreenLimit);
  spawnClock+=dt;if(spawnClock>spawnInterval){spawnClock=0;spawnInterval=THREE.MathUtils.randFloat(1.4,1.75);spawn();}
  for(let i=items.length-1;i>=0;i--){
    const item=items[i];
    if(!item||!item.userData){items.splice(i,1);continue;}
    if(item.userData.windDuration>0){
      item.userData.windDuration-=dt;
      item.position.x+=item.userData.windVelocity*dt;
      item.rotation.z+=item.userData.windVelocity*dt*.045;
      item.userData.windVelocity*=Math.exp(-dt*.32);
    }else{
      item.position.x+=item.userData.windVelocity*dt;
      item.rotation.z+=item.userData.windVelocity*dt*.022;
      item.userData.windVelocity*=Math.exp(-dt*2.2);
    }
    item.position.x=THREE.MathUtils.clamp(item.position.x,-roadScreenLimit-1.5,roadScreenLimit+1.5);
    if(item.userData.type==='cactus'){
      item.userData.fallTime+=dt;
      item.position.y-=item.userData.fallSpeed*dt;
      item.position.x+=Math.sin(item.userData.fallTime*1.8+item.userData.phase)*item.userData.fallDrift*dt;
      item.rotation.y+=dt*(1.45+Math.sin(item.userData.fallTime*2.2)*.38);
      item.rotation.x=Math.sin(item.userData.fallTime*2.35+item.userData.phase)*.2;
      item.rotation.z=Math.sin(item.userData.fallTime*3.1+item.userData.phase)*.25+(item.userData.windVelocity||0)*.035;
    }else{
      item.userData.fallTime+=dt;
      item.position.y-=item.userData.fallSpeed*dt;
      item.position.x+=Math.sin(item.userData.fallTime*1.55+item.userData.phase)*item.userData.fallDrift*dt;
      item.rotation.y+=dt*(item.userData.type==='icicle'?.95:item.userData.type==='alarm'?.72:item.userData.fallSpin);
      item.rotation.x=Math.sin(item.userData.fallTime*2.35+item.userData.phase)*item.userData.fallTilt;
      item.rotation.z=Math.sin(item.userData.fallTime*2.0+item.userData.phase)*.16+(item.userData.windVelocity||0)*.035;
    }
    if(!item||!item.userData){items.splice(i,1);continue;}
    const dx=Math.abs(item.position.x-hero.position.x);
    const dy=item.position.y-(heroY+1.72);
    const dz=Math.abs(item.position.z-hero.position.z);
    const itemRadius=item.userData.type==='icicle'?.48:item.userData.type==='cactus'?.52:item.userData.type==='alarm'?.55:item.userData.type==='soda'?.50:item.userData.type==='sushi'?.50:item.userData.type==='nuggets'?.50:.43;
    if(dx<.62+itemRadius*.62&&dz<.48+itemRadius*.62&&dy>-.92-itemRadius*.58&&dy<.92+itemRadius*.58){
      const type=item.userData.type;
      if(type==='cactus'){slowTimer+=3.5;slowSource='cactus';cactusSlowActive=true;attachStuckCactus();setHeroTint(0x43c96b,1);burstEffect(type,item.position.x,item.position.y,item.position.z);reactToPickup(type);playCactusVoice();}
      else{
        if(type==='icicle'){setHeroTint(0x75d9f4,1);playIceCrackSound();}
        const points=type==='gift'||type==='sushi'||type==='nuggets'?15:type==='mandarin'?10:type==='soda'?-5:type==='alarm'?-10:-20;
        const previousScore=score;score+=points;updateScoreHud();
        if(points>0)checkAnimalMilestones(previousScore,score);
        if(type==='gift'||type==='mandarin')playMagicPickupSound(type);
        if(type==='sushi'||type==='nuggets')playEatingSound(type);
        if(type==='soda')activateSodaEffect();
        burstEffect(type,item.position.x,item.position.y,item.position.z);
        showScorePopup(points,item.position.x,item.position.y+1.05,item.position.z,type);
        reactToPickup(type);
        if(type==='alarm')playAlarmClockSound();
        if(score>=670&&!scoreCelebrationTriggered)beginScoreCelebration();
      }
      scene.remove(item);disposeTransientObject(item);items.splice(i,1);continue;
    }
    if(item.position.y<-.3){
      breakEffect(item.userData.type,item.position.x,0,item.position.z);
      scene.remove(item);disposeTransientObject(item);items.splice(i,1);
    }
  }
  for(let i=activeEffects.length-1;i>=0;i--){
    const fx=activeEffects[i];
    if(!fx||!fx.group){activeEffects.splice(i,1);continue;}
    fx.age+=dt;const t=fx.age/fx.duration;
    if(fx.wind){
      fx.group.position.x+=dt*fx.direction*2.15;
      fx.group.position.y+=dt*.10;
      fx.group.children.forEach(part=>{
        if(part.userData.velocity)part.position.addScaledVector(part.userData.velocity,dt);
        if(part.material?.transparent)part.material.opacity=Math.max(0,(part.userData.baseOpacity||.7)*(1-t));
      });
    }
    else if(fx.simple){
      if(fx.floatText){
        fx.group.position.y+=dt*.62;
        fx.group.material.opacity=Math.max(0,1-t);
        const base=fx.group.userData.baseScale||new THREE.Vector3(2.2,.66,1);
        const pulse=1+Math.sin(t*Math.PI)*.07;
        fx.group.scale.set(base.x*pulse,base.y*pulse,base.z);
      }else{
        fx.group.material.opacity=Math.max(0,.55*(1-t));
        fx.group.scale.setScalar(1+t*.8);
      }
    }
    else{fx.group.children.forEach(p=>{
      if(!p||!p.userData)return;
      if(p.userData.velocity){p.position.addScaledVector(p.userData.velocity,dt);p.userData.velocity.y-=3.4*dt;if(p.material?.opacity!==undefined)p.material.opacity=Math.max(0,1-t);}
      else{p.scale.setScalar(1+t*1.7);if(p.material?.opacity!==undefined)p.material.opacity=Math.max(0,.85*(1-t));}
    });}
    if(fx.age>=fx.duration){
      scene.remove(fx.group);
      if(fx.simple){fx.group.material.map?.dispose();fx.group.material.dispose();}
      else disposeTransientObject(fx.group);
      activeEffects.splice(i,1);
    }
  }
  if(!isMobileDevice){
    const pos=snowGeo.attributes.position;
    for(let i=0;i<snowCount;i++){
      let y=pos.array[i*3+1]-dt*(1.4+(i%5)*.16);if(y<0)y=14;
      pos.array[i*3+1]=y;pos.array[i*3]+=Math.sin(elapsed+i)*dt*.12;
    }
    pos.needsUpdate=true;
  }
  renderFrame();
  host.dataset.renderReady = '1';
  host.dataset.bootState = 'first-frame-rendered';
}
// Shared static-scene batching: desktop now gets the same proven draw-call
// reductions as Android. Preserve PC static shadows while mobile keeps them off.
const optimizedStaticBatches=[
  ['DistantHousesBatch',distantHouseBatchRoot],
  ['DistantPinesBatch',distantPineBatchRoot],
  ['EdgeFirsBatch',edgeFirBatchRoot],
  ['GroundDecorBatch',groundDecorationBatchRoot],
  ['LowShrubsBatch',lowShrubBatchRoot],
  ['ClothesRacksBatch',clothesRackBatchRoot],
  ['DistantGazeboBatch',distantGazeboBatchRoot],
  ['DetailedBinsBatch',detailedBinBatchRoot],
  ['RightBenchBatch',bench],
  ['LeftBenchBatch',leftBench]
];
for(const [name,root] of optimizedStaticBatches)collapseStaticModel(root,name);
collapseDirectStaticMeshes(apartment,'ApartmentFacadeStatic');
collapseDirectStaticMeshes(lampGroup,'MainLanternStatic');
collapseDirectStaticMeshes(roadsideLampNear,'NearRoadsideLanternStatic');
collapseDirectStaticMeshes(roadsideLampFar,'FarRoadsideLanternStatic');
collapseDirectStaticMeshes(antennaGroup,'AntennaStatic');
for(let i=swayingTrees.length-1;i>=0;i--){
  if(!swayingTrees[i].parent)swayingTrees.splice(i,1);
}
batchMobileStaticSceneMeshes();

let removedDecorativeLights=0;
if(lowPowerDevice){
  // Decorative point/spot lights are expensive on constrained GPUs. Their
  // emissive lamp/window materials stay visible, so night scenes still read well.
  const decorativeLightsToRemove=[];
  scene.traverse(object=>{
    if(object.isPointLight||object.isSpotLight||object.isRectAreaLight)decorativeLightsToRemove.push(object);
    if(isMobileDevice&&object.isMesh){object.castShadow=false;object.receiveShadow=false;}
  });
  for(const light of decorativeLightsToRemove)light.parent?.remove(light);
  removedDecorativeLights=decorativeLightsToRemove.length;
  additionalLampSources.forEach(source=>{source.point=null;source.spot=null;});
  carHeadlightSources.length=0;
  windowLightSources.length=0;
  backgroundHouseLights.length=0;
}

// Freeze only objects whose transforms never change. Keeping the animated roots
// live avoids per-frame matrix work across the detailed courtyard on both PC and phone.
if(isMobileDevice||isElectronDesktop||isBrowserDesktop){
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  const animatedRoots=new Set([
    introDoorPivot,hero,shadow,
    characters.nikitka.root,characters.milanka.root,
    ...cloudLayerMeshes,
    ...swayingTrees
  ]);
  let frozenStaticTransforms=0;
  const freezeStaticTree=(object,dynamicAncestor=false)=>{
    const dynamic=dynamicAncestor||animatedRoots.has(object);
    if(!dynamic&&object!==scene){
      object.updateMatrix();
      object.matrixAutoUpdate=false;
      object.matrixWorldAutoUpdate=false;
      frozenStaticTransforms++;
    }
    for(const child of object.children)freezeStaticTree(child,dynamic);
  };
  for(const child of scene.children)freezeStaticTree(child,false);
  camera.matrixAutoUpdate=false;
  camera.matrixWorldAutoUpdate=false;
  console.info(isMobileDevice?'[Mobile static transforms frozen]':'[Desktop static transforms frozen]',{
    objects:frozenStaticTransforms
  });
}
if(lowPowerDevice){
  console.info('Low-power graphics mode enabled',{
    pixelRatio:renderer.getPixelRatio(),
    removedDecorativeLights
  });
}else{
  console.info(isBrowserDesktop?'Browser laptop performance mode enabled':'Desktop graphics mode enabled',{
    pixelRatio:renderer.getPixelRatio(),
    staticBatching:true
  });
}

host.dataset.bootState = 'scene-built';
setGameState('ready');
spawn();spawn();

let renderPausedForVisibility=false;
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    renderPausedForVisibility=true;
    clearInputState();
    renderer.setAnimationLoop(null);
  }else if(renderPausedForVisibility){
    renderPausedForVisibility=false;
    clock.start();
    lastMobileFrameTime=0;
    lastIdleRenderTime=0;
    renderer.setAnimationLoop(animate);
  }
});
renderer.setAnimationLoop(animate);

console.info('Winter 3D prototype ready: Three.js scene, player controls, falling collectibles and score.');
