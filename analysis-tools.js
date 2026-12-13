import * as THREE from 'three';
export function createAnalysis({scene,renderer,getModel,getBounds,getSelected,isBusy,onVisibility,status}){
 const $=id=>document.getElementById(id);
 let scope=null, isolated=null, plane=null, points=[], measuring=false;
 const marks=new THREE.Group();scene.add(marks);
 renderer.localClippingEnabled=true;
 const meshes=()=>getModel()?.children.filter(o=>o.isMesh)||[];
 function clearMeasure(){for(const o of [...marks.children]){marks.remove(o);o.geometry.dispose();o.material.dispose();}points=[];$('measure-result').textContent='Sélectionnez deux points.';}
 function setMeasure(v){measuring=v;$('measure-mode').checked=v;clearMeasure();}
 function applyVisibility(){
   const cls=$('class-filter').value;
   for(const m of meshes())m.visible=(!scope||scope.has(m.userData.expressID))&& (isolated===null||m.userData.expressID===isolated)&&(!cls||m.userData.ifcClass===cls);
   onVisibility();
 }
 function materials(){
   const unique=new Set();
   for(const m of meshes()){unique.add(m.material);if(m.userData.originalMaterial)unique.add(m.userData.originalMaterial);}
   return unique;
 }
 function appearance(){
   const factor=Number($('opacity').value)/100;
   for(const m of materials()){
     if(m.userData.baseOpacity===undefined)m.userData.baseOpacity=m.opacity;
     m.opacity=m.userData.baseOpacity*factor;m.transparent=m.opacity<.999;m.depthWrite=!m.transparent;
     m.clippingPlanes=plane?[plane]:[];m.needsUpdate=true;
   }
   $('opacity-value').textContent=$('opacity').value+' %';
 }
 function section(){
   const b=getBounds();
   if(!$('section-enabled').checked||!b){plane=null;}
   else{
     const axis=$('section-axis').value, sign=$('section-flip').checked?-1:1;
     const n=new THREE.Vector3();n[axis]=sign;
     const p=b.min[axis]+(b.max[axis]-b.min[axis])*Number($('section-position').value)/100;
     plane=new THREE.Plane(n,-sign*p);
   }
   appearance();clearMeasure();
 }
 function reset(){
   scope=null;isolated=null;plane=null;setMeasure(false);
   $('class-filter').value='';$('opacity').value='100';$('section-enabled').checked=false;
   $('section-position').value='50';$('section-axis').value='y';$('section-flip').checked=false;
   $('opacity-value').textContent='100 %';appearance();
 }
 function install(){
   reset();
   const select=$('class-filter');select.replaceChildren(new Option('Toutes les classes',''));
   const counts=new Map(), seen=new Set();
   for(const m of meshes()){const id=m.userData.expressID;if(seen.has(id))continue;seen.add(id);const c=m.userData.ifcClass||'Inconnue';counts.set(c,(counts.get(c)||0)+1);}
   for(const [c,n] of [...counts].sort((a,b)=>a[0].localeCompare(b[0])))select.add(new Option(c+' ('+n+')',c));
   applyVisibility();
 }
 $('class-filter').addEventListener('change',()=>{if(!isBusy()){isolated=null;clearMeasure();applyVisibility();}});
 $('isolate-object').addEventListener('click',()=>{if(isBusy())return;const id=getSelected();if(!meshes().some(m=>m.visible&&m.userData.expressID===id)){status('Sélectionnez un objet visible.',true);return;}isolated=id;clearMeasure();applyVisibility();});
 $('reset-analysis').addEventListener('click',()=>{if(!isBusy()){reset();applyVisibility();}});
 $('opacity').addEventListener('input',appearance);
 for(const id of ['section-enabled','section-axis','section-position','section-flip'])$(id).addEventListener('input',section);
 $('measure-mode').addEventListener('change',e=>setMeasure(e.target.checked));
 $('clear-measure').addEventListener('click',clearMeasure);
 function pick(hit){
   if(!measuring)return false;
   if(!hit)return true;
   if(points.length===2)clearMeasure();
   points.push(hit.point.clone());
   const b=getBounds(), radius=Math.max((b?.getSize(new THREE.Vector3()).length()||1)*.003,.001);
   const marker=new THREE.Mesh(new THREE.SphereGeometry(radius,12,8),new THREE.MeshBasicMaterial({color:0xdc2626,depthTest:false}));marker.position.copy(hit.point);marker.renderOrder=100;marks.add(marker);
   if(points.length===2){
     const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0xdc2626,depthTest:false}));line.renderOrder=100;marks.add(line);
     $('measure-result').textContent=points[0].distanceTo(points[1]).toFixed(3)+' m (distance géométrique 3D)';
   }else $('measure-result').textContent='Sélectionnez le deuxième point.';
   return true;
 }
 return {install,reset,appearance,pick,acceptHit:h=>!plane||plane.distanceToPoint(h.point)>=-1e-7,setScope(ids){scope=ids;isolated=null;clearMeasure();applyVisibility();},showAll(){reset();applyVisibility();}};
}
