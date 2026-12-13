import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { extractSpatial, demoSpatial, renderSpatial } from './spatial.js?v=0.2.0';

import { createInspector, renderInspector } from './inspector.js?v=0.3.0';
import { createAnalysis } from './analysis-tools.js?v=0.4.0';
const $ = id => document.getElementById(id);
const host = $('canvas'), viewport = $('viewport');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe9eef4);
const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 10000);
const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
host.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.12;
camera.position.set(10, 8, 12);
controls.target.set(0, 1, 0);
controls.update();
scene.add(new THREE.HemisphereLight(0xffffff, 0x718096, 2.3));
const sun = new THREE.DirectionalLight(0xffffff, 2.4);
sun.position.set(8, 15, 10);
scene.add(sun);
const fill = new THREE.DirectionalLight(0xffffff, 0.8);
fill.position.set(-8, 4, -8);
scene.add(fill);
const grid = new THREE.GridHelper(20, 20, 0x8192a5, 0xc6d0dc);
const axes = new THREE.AxesHelper(3);
scene.add(grid, axes);
let model = null, bounds = null, fullBounds = null, busy = false, apiPromise = null, resetTreeSelection = null;
let activeIfc=null, inspector=null, selectedId=null;
const highlighted=new Map();
const analysis=createAnalysis({scene,renderer,getModel:()=>model,getBounds:()=>fullBounds,getSelected:()=>selectedId,isBusy:()=>busy,onVisibility:()=>{
 if(!model)return;
 const box=new THREE.Box3();model.updateMatrixWorld(true);
 model.traverse(o=>{if(o.isMesh&&o.visible){if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));}});
 bounds=box.isEmpty()?fullBounds:box;visibleStats();
},status});
const highlightMaterial=new THREE.MeshStandardMaterial({color:0xf59e0b,emissive:0x784400,emissiveIntensity:.35,side:THREE.DoubleSide});
function deselect(){
  for(const [mesh,material] of highlighted){mesh.material=material;delete mesh.userData.originalMaterial;}
  highlighted.clear();selectedId=null;
  renderInspector($('inspector-content'),null);
  $('clear-selection').disabled=true;
  $('copy-guid').disabled=true;
  $('copy-guid').dataset.guid='';
}
function closeIfc(){
  deselect();
  inspector=null;
  if(activeIfc){try{activeIfc.api.CloseModel(activeIfc.id);}catch(e){console.warn(e);}activeIfc=null;}
}
function inspectObject(id,highlight=true){
  deselect();selectedId=id;
  if(highlight)model?.traverse(o=>{if(o.isMesh&&o.visible&&o.userData.expressID===id){highlighted.set(o,o.material);o.userData.originalMaterial=o.material;o.material=highlightMaterial;}});
  highlightMaterial.wireframe=$('wire').checked;analysis.appearance();
  let data;
  try{
    if(inspector&&Number.isInteger(id)&&id>0)data=inspector.read(id);
    else if(!activeIfc)data={id,name:'Objet synthétique '+id,kind:'Démonstration (non IFC)',guid:'—',attributes:[],typeInfo:[],definitions:[],errors:[]};
    else throw new Error('Inspecteur IFC indisponible.');
    renderInspector($('inspector-content'),data);
    $('clear-selection').disabled=false;
    if(data.guid&&data.guid!=='—'){$('copy-guid').disabled=false;$('copy-guid').dataset.guid=data.guid;}
  }catch(e){$('inspector-content').textContent='Lecture impossible : '+e.message;$('clear-selection').disabled=false;}
}
const raycaster=new THREE.Raycaster(), pointer=new THREE.Vector2(), down=new Map();
let multiGesture=false;
renderer.domElement.addEventListener('pointerdown',e=>{if(down.size)multiGesture=true;else multiGesture=false;down.set(e.pointerId,{x:e.clientX,y:e.clientY,button:e.button,moved:false});});
renderer.domElement.addEventListener('pointermove',e=>{const p=down.get(e.pointerId);if(p&&Math.hypot(e.clientX-p.x,e.clientY-p.y)>5)p.moved=true;});
renderer.domElement.addEventListener('pointercancel',e=>down.delete(e.pointerId));
renderer.domElement.addEventListener('pointerleave',e=>down.delete(e.pointerId));
renderer.domElement.addEventListener('pointerup',e=>{
  const p=down.get(e.pointerId);down.delete(e.pointerId);
  if(!p||multiGesture||p.moved||p.button!==0||busy||!model||Math.hypot(e.clientX-p.x,e.clientY-p.y)>5)return;
  const rect=renderer.domElement.getBoundingClientRect();
  pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);
  model.updateMatrixWorld(true);camera.updateMatrixWorld(true);raycaster.setFromCamera(pointer,camera);
  const hit=raycaster.intersectObjects(model.children,true).find(h=>h.object.isMesh&&h.object.visible&&analysis.acceptHit(h));
  if(analysis.pick(hit))return;
  if(hit)inspectObject(hit.object.userData.expressID);else deselect();
});
$('clear-selection').addEventListener('click',deselect);
$('copy-guid').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('copy-guid').dataset.guid);status('GUID copié.');}catch(e){status('Copie indisponible : '+e.message,true);}});
document.addEventListener('keydown',e=>{if(e.key==='Escape')deselect();});
const number = n => new Intl.NumberFormat('fr-CA').format(n);
function status(message, error=false){
  $('status').textContent = message;
  $('status').classList.toggle('error', error);
}
function resize(){
  const w = host.clientWidth, h = host.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w,h,false);
  camera.aspect = w/h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(host);
resize();
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene,camera); });

function dispose(group){
  if (!group) return;
  const geometries = new Set(), materials = new Set();
  group.traverse(o => {
    if(o.geometry) geometries.add(o.geometry);
    if(o.material) (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>materials.add(m));
  });
  geometries.forEach(g=>g.dispose());
  materials.forEach(m=>m.dispose());
  group.removeFromParent();
}
function showInfo({name='—', schema='—', size='—', objects='—', triangles='—'}={}){
  for(const [id,value] of Object.entries({filename:name,schema,size,objects,triangles})) $(id).textContent=value;
}
function setBusy(value, message='Chargement…'){
  busy = value;
  $('loading').hidden = !value;
  $('loadtext').textContent = message;
  $('file').disabled = value;
  $('open').setAttribute('aria-disabled',String(value));
  $('demo').disabled = value;
  $('clear').disabled = value || !model;
}
function resetSpatial(){
  $('spatial-tree').replaceChildren();
  $('spatial-summary').textContent='Ouvrez une maquette.';
  $('spatial-selection').textContent='Aucune sélection';
  $('show-all').disabled=true;
  resetTreeSelection=null;
}
function visibleStats(){
  const ids=new Set();let triangles=0;
  model?.traverse(o=>{if(o.isMesh&&o.visible){ids.add(o.userData.expressID);triangles+=o.geometry.index.count/3;}});
  $('objects').textContent=number(ids.size);$('triangles').textContent=number(triangles);
}
function selectSpatial(node){
  if(!model||busy)return false;
  deselect();
  if(!node.ids.size){
    if(Number.isInteger(node.id))inspectObject(node.id,false);
    $('spatial-selection').textContent=node.name+' : aucune géométrie rattachée.';
    return false;
  }
  analysis.setScope(node.ids);fit();
  $('spatial-selection').textContent=node.type+' : '+node.name+' · '+number(node.ids.size)+' objets';
  if(Number.isInteger(node.id))inspectObject(node.id,false);
  return true;
}
function showAll(){
  if(!model||busy)return;
  deselect();
  analysis.showAll();
  bounds=fullBounds;visibleStats();resetTreeSelection?.();
  $('spatial-selection').textContent='Maquette complète';fit();
}
function installSpatial(data){
  resetSpatial();
  resetTreeSelection=renderSpatial($('spatial-tree'),data,selectSpatial);
  let count=0;const visit=n=>{if(n.id!=='unassigned')count++;n.children.forEach(visit);};data.tree.forEach(visit);
  $('spatial-summary').textContent=number(count)+' nœuds spatiaux'+(data.warnings.length?' · '+number(data.warnings.length)+' avertissements':'');
  $('spatial-summary').title=data.warnings.join('\n');
  $('spatial-selection').textContent='Maquette complète';
  $('show-all').disabled=false;
}
$('show-all').addEventListener('click',showAll);
function clear(){
  closeIfc();
  analysis.reset();
  dispose(model);
  model=null; bounds=null; fullBounds=null; resetSpatial();analysis.install();
  showInfo();
  $('welcome').hidden=false;
  $('clear').disabled=true;
  grid.scale.setScalar(1); grid.position.set(0,0,0);
  axes.scale.setScalar(1); axes.position.set(0,0,0);
  camera.near=0.01; camera.far=10000;
  camera.position.set(10,8,12); controls.target.set(0,1,0);
  controls.minDistance=0.01; controls.maxDistance=Infinity;
  camera.updateProjectionMatrix(); controls.update();
  status('Prêt à ouvrir un fichier IFC.');
}
const views={
  iso:new THREE.Vector3(1,0.75,1),
  top:new THREE.Vector3(0,1,0.0001),
  front:new THREE.Vector3(0,0,1),
  right:new THREE.Vector3(1,0,0)
};
function fit(view){
  if(!bounds) return;
  const sphere=bounds.getBoundingSphere(new THREE.Sphere());
  const radius=Math.max(sphere.radius,0.001);
  const vHalf=THREE.MathUtils.degToRad(camera.fov/2);
  const hHalf=Math.atan(Math.tan(vHalf)*camera.aspect);
  const distance=radius/Math.sin(Math.min(vHalf,hHalf))*1.15;
  const direction=(views[view]?.clone() || camera.position.clone().sub(controls.target));
  if(direction.lengthSq()<1e-12) direction.copy(views.iso);
  direction.normalize();
  controls.target.copy(sphere.center);
  camera.position.copy(sphere.center).addScaledVector(direction,distance);
  camera.near=Math.max(radius/10000,0.00001);
  camera.far=Math.max(distance+radius*30,camera.near*1000);
  controls.minDistance=radius/1000;
  controls.maxDistance=radius*25+distance;
  camera.updateProjectionMatrix();
  controls.update();
}
function wire(){
  if(!model) return;
  model.traverse(o=>{if(o.isMesh) o.material.wireframe=$('wire').checked;});
  for(const m of highlighted.values())m.wireframe=$('wire').checked;
}
function install(group,info){
  const box=new THREE.Box3().setFromObject(group);
  if(box.isEmpty() || ![...box.min.toArray(),...box.max.toArray()].every(Number.isFinite)) throw new Error('Aucune géométrie 3D valide.');
  closeIfc();
  dispose(model);
  model=group;
  bounds=box; fullBounds=box;
  scene.add(group);
  const size=box.getSize(new THREE.Vector3());
  const span=Math.max(size.x,size.z,size.y,0.01);
  const center=box.getCenter(new THREE.Vector3());
  grid.scale.setScalar(span/12);
  grid.position.set(center.x,box.min.y-span*0.001,center.z);
  axes.scale.setScalar(span/15);
  axes.position.copy(box.min);
  showInfo(info);
  $('welcome').hidden=true;
  $('clear').disabled=false;
  wire();
  analysis.install();
  fit('iso');
}
async function getApi(){
  if(!apiPromise) apiPromise=(async()=>{
    const {IfcAPI}=await import('web-ifc');
    const api=new IfcAPI();
    api.SetWasmPath('https://cdn.jsdelivr.net/npm/web-ifc@0.0.68/',true);
    await api.Init();
    return api;
  })().catch(error=>{apiPromise=null;throw error;});
  return apiPromise;
}
const nextPaint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
async function loadFile(file){
  if(busy || !file) return;
  if(!/\.ifc$/i.test(file.name)){status('Sélectionnez un fichier .ifc non compressé.',true);return;}
  if(file.size===0){status('Le fichier est vide.',true);return;}
  setBusy(true,'Initialisation du moteur IFC…');
  status('Lecture de '+file.name+'…');
  let api, id=-1, group=new THREE.Group();
  const geometries=new Map(), materials=new Map(), ids=new Set();
  let triangles=0;
  try{
    await nextPaint();
    api=await getApi();
    const data=new Uint8Array(await file.arrayBuffer());
    $('loadtext').textContent='Analyse de la maquette…';
    await nextPaint();
    id=api.OpenModel(data,{COORDINATE_TO_ORIGIN:true});
    if(id<0 || !api.IsModelOpen(id)) throw new Error('Le moteur ne peut pas ouvrir ce fichier IFC.');
    const schema=api.GetModelSchema(id);
    $('loadtext').textContent='Construction de la géométrie 3D…';
    await nextPaint();
    const classCache=new Map();
    api.StreamAllMeshes(id,flat=>{
      if(!classCache.has(flat.expressID)){try{classCache.set(flat.expressID,api.GetNameFromTypeCode(api.GetLineType(id,flat.expressID))||'Inconnue');}catch{classCache.set(flat.expressID,'Inconnue');}}
      for(let i=0;i<flat.geometries.size();i++){
        const placed=flat.geometries.get(i);
        let geometry=geometries.get(placed.geometryExpressID);
        if(!geometry){
          const raw=api.GetGeometry(id,placed.geometryExpressID);
          try{
            const vertex=api.GetVertexArray(raw.GetVertexData(),raw.GetVertexDataSize());
            const index=api.GetIndexArray(raw.GetIndexData(),raw.GetIndexDataSize());
            if(vertex.length<6 || index.length<3) continue;
            const packed=new Float32Array(vertex);
            const interleaved=new THREE.InterleavedBuffer(packed,6);
            geometry=new THREE.BufferGeometry();
            geometry.setAttribute('position',new THREE.InterleavedBufferAttribute(interleaved,3,0));
            geometry.setAttribute('normal',new THREE.InterleavedBufferAttribute(interleaved,3,3));
            geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(index),1));
            geometries.set(placed.geometryExpressID,geometry);
          }finally{raw.delete?.();}
        }
        const c=placed.color;
        const opacity=THREE.MathUtils.clamp(c.w,0,1);
        const key=[c.x,c.y,c.z,opacity].join('/');
        let material=materials.get(key);
        if(!material){
          material=new THREE.MeshStandardMaterial({
            color:new THREE.Color(c.x,c.y,c.z),
            opacity,transparent:opacity<0.999,depthWrite:opacity>=0.999,
            side:THREE.DoubleSide,roughness:0.85
          });
          materials.set(key,material);
        }
        const mesh=new THREE.Mesh(geometry,material);
        mesh.matrix.fromArray(placed.flatTransformation);
        mesh.matrixAutoUpdate=false;
        mesh.userData.expressID=flat.expressID;mesh.userData.ifcClass=classCache.get(flat.expressID);
        group.add(mesh);
        ids.add(flat.expressID);
        triangles+=geometry.index.count/3;
      }
    });
    if(!group.children.length) throw new Error('Aucun objet 3D pris en charge dans ce fichier.');
    $('loadtext').textContent='Extraction de la structure spatiale…';
    await nextPaint();
    let spatial;
    try{spatial=await extractSpatial(api,id,ids);}
    catch(e){console.warn(e);spatial={tree:[{id:'unassigned',name:'Maquette complète',type:'Structure indisponible',ids:new Set(ids),children:[]}],warnings:[String(e)]};}
    $('loadtext').textContent='Indexation des propriétés IFC…';
    await nextPaint();
    let nextInspector=null;
    try{nextInspector=await createInspector(api,id);}catch(e){console.warn(e);}
    install(group,{name:file.name,schema,size:number(Math.round(file.size/1024))+' Kio',objects:number(ids.size),triangles:number(triangles)});
    group=null;
    activeIfc={api,id};inspector=nextInspector;id=-1;
    installSpatial(spatial);
    status('Maquette chargée : '+number(ids.size)+' objets. Les données restent locales.');
  }catch(error){
    dispose(group);
    status('Erreur IFC : '+(error?.message || String(error)),true);
    console.error(error);
  }finally{
    if(api && id>=0){try{api.CloseModel(id);}catch(error){console.warn(error);}}
    setBusy(false);
  }
}
function demo(){
  if(busy) return;
  const g=new THREE.Group();
  let triangles=0, nextId=1, floor=0;
  const floors=[[],[],[]];
  function box(w,h,d,x,y,z,color){
    const geo=new THREE.BoxGeometry(w,h,d);
    const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.85}));
    mesh.position.set(x,y,z);mesh.userData.expressID=nextId++;mesh.userData.ifcClass=h<=.3?'IFCSLAB':w<=.35&&d<=.35?'IFCCOLUMN':'IFCWALL';floors[floor].push(mesh.userData.expressID);g.add(mesh);
    triangles+=geo.index.count/3;
  }
  box(12,.3,8,0,.15,0,0xa6b2be);
  for(let i=0;i<3;i++){
    floor=i;
    const y=.3+i*3;
    box(12,.2,8,0,y+3,0,0x9baaba);
    for(const x of [-5.7,0,5.7]) for(const z of [-3.7,3.7])
      box(.35,3,.35,x,y+1.5,z,0x45677e);
    box(.2,2.8,7.4,-5.8,y+1.5,0,0xd8d9d4);
    box(11.4,2.8,.2,0,y+1.5,-3.8,0xe1e5e9);
  }
  install(g,{name:'Bâtiment synthétique (non IFC)',schema:'Démonstration 3D',objects:number(g.children.length),triangles:number(triangles)});
  installSpatial(demoSpatial(g.children.map(m=>m.userData.expressID),floors));
  status('Scène synthétique : teste la navigation, l’arbre et la sélection, pas les propriétés IFC.');
}
$('file').addEventListener('change',e=>{const file=e.target.files[0];e.target.value='';loadFile(file);});
$('open').tabIndex=0;
$('open').addEventListener('keydown',e=>{if(!busy && (e.key==='Enter'||e.key===' ')){e.preventDefault();$('file').click();}});
$('clear').addEventListener('click',()=>{if(!busy)clear();});
$('demo').addEventListener('click',demo);
$('fit').addEventListener('click',()=>fit());
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>fit(b.dataset.view)));
$('grid').addEventListener('change',e=>grid.visible=e.target.checked);
$('axes').addEventListener('change',e=>axes.visible=e.target.checked);
$('wire').addEventListener('change',wire);
$('fullscreen').addEventListener('click',async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await viewport.requestFullscreen();}
  catch(error){status('Plein écran indisponible : '+error.message,true);}
});
document.addEventListener('fullscreenchange',()=>{$('fullscreen').textContent=document.fullscreenElement?'Quitter plein écran':'Plein écran';resize();});
let dragDepth=0;
viewport.addEventListener('dragenter',e=>{e.preventDefault();dragDepth++;if(!busy)$('drop').hidden=false;});
viewport.addEventListener('dragover',e=>{e.preventDefault();e.dataTransfer.dropEffect=busy?'none':'copy';});
viewport.addEventListener('dragleave',e=>{e.preventDefault();dragDepth=Math.max(0,dragDepth-1);if(!dragDepth)$('drop').hidden=true;});
viewport.addEventListener('drop',e=>{e.preventDefault();dragDepth=0;$('drop').hidden=true;if(!busy)loadFile(e.dataTransfer.files[0]);});
status('Prêt à ouvrir un fichier IFC.');

renderInspector($('inspector-content'),null);
