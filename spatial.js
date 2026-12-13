// Spatial graph: explicit IFC relationships, never inferred from elevation.
export function buildSpatial(nodes, edges, meshIds) {
  const children=new Map(), parent=new Map(), warnings=[];
  const all=new Map(nodes.map(n=>[n.id,n]));
  for(const [p,c] of edges){
    if(p===c) continue;
    if(!children.has(p)) children.set(p,new Set());
    children.get(p).add(c);
    if(all.has(c)&&all.has(p)&&!parent.has(c)) parent.set(c,p);
  }
  const meshSet=new Set(meshIds);
  function collect(id){
    const visited=new Set(), found=new Set(), stack=[id];
    while(stack.length){
      const n=stack.pop(); if(visited.has(n))continue;
      visited.add(n); if(meshSet.has(n))found.add(n);
      for(const c of children.get(n)||[])stack.push(c);
    }
    return found;
  }
  const roots=nodes.filter(n=>!parent.has(n.id));
  const covered=new Set(), rendered=new Set();
  function branch(n, ancestors=new Set()){
    if(ancestors.has(n.id)||rendered.has(n.id))return null;
    rendered.add(n.id);
    const next=new Set(ancestors);next.add(n.id);
    const ids=collect(n.id);ids.forEach(i=>covered.add(i));
    return {...n,ids,children:[...(children.get(n.id)||[])].filter(id=>parent.get(id)===n.id).map(id=>branch(all.get(id),next)).filter(Boolean)};
  }
  const tree=roots.map(n=>branch(n)).filter(Boolean);
  for(const n of nodes)if(!rendered.has(n.id)){warnings.push('Relation spatiale cyclique ou orpheline');const b=branch(n);if(b)tree.push(b);}
  const unassigned=new Set([...meshSet].filter(id=>!covered.has(id)));
  if(unassigned.size)tree.push({id:'unassigned',name:'Objets hors structure',type:'Non rattachés',ids:unassigned,children:[]});
  return {tree,warnings};
}
export async function extractSpatial(api,modelId,meshIds){
  const IFC=await import('web-ifc');
  const types=[['IFCPROJECT','Projet'],['IFCSITE','Site'],['IFCBUILDING','Bâtiment'],['IFCBUILDINGSTOREY','Étage'],['IFCSPACE','Espace'],['IFCSPATIALZONE','Zone'],['IFCFACILITY','Équipement territorial'],['IFCFACILITYPART','Partie'],['IFCEXTERNALSPATIALELEMENT','Espace extérieur'],['IFCBRIDGE','Pont'],['IFCROAD','Route'],['IFCRAILWAY','Rail'],['IFCMARINEFACILITY','Infrastructure maritime']];
  const nodes=[], edges=[], warnings=[], seen=new Set();
  function eachType(type,fn){
    if(typeof IFC[type]!=='number')return;
    let ids;
    try{ids=api.GetLineIDsWithType(modelId,IFC[type]);for(let i=0;i<ids.size();i++){const id=ids.get(i);try{fn(api.GetLine(modelId,id,false),id);}catch(e){warnings.push(type+' #'+id+' : '+e.message);}}}
    catch(e){warnings.push(type+' : '+e.message);}
    finally{ids?.delete?.();}
  }
  const value=v=>v?.value??v;
  const ref=v=>Number(value(v));
  for(const [type,label] of types)eachType(type,(line,id)=>{
    if(seen.has(id))return;seen.add(id);
    const name=String(value(line.Name)||value(line.LongName)||label+' #'+id);
    nodes.push({id,name,type:label,ifcType:type,longName:String(value(line.LongName)||''),elevation:value(line.Elevation)??null});
  });
  for(const [type,p,c] of [['IFCRELAGGREGATES','RelatingObject','RelatedObjects'],['IFCRELNESTS','RelatingObject','RelatedObjects'],['IFCRELCONTAINEDINSPATIALSTRUCTURE','RelatingStructure','RelatedElements']]){
    eachType(type,line=>{const parent=ref(line[p]);for(const child of line[c]||[]){const id=ref(child);if(Number.isFinite(parent)&&Number.isFinite(id))edges.push([parent,id]);}});
  }
  const result=buildSpatial(nodes,edges,meshIds);
  result.warnings.push(...warnings);return result;
}
export function demoSpatial(meshIds, floors){
  const nodes=[{id:-1,name:'Projet de démonstration',type:'Projet'},{id:-2,name:'Site de démonstration',type:'Site'},{id:-3,name:'Bâtiment A',type:'Bâtiment'}];
  const edges=[[-1,-2],[-2,-3]];
  floors.forEach((ids,i)=>{const id=-10-i;nodes.push({id,name:i===0?'Rez-de-chaussée':'Étage '+i,type:'Étage'});edges.push([-3,id]);ids.forEach(m=>edges.push([id,m]));});
  return buildSpatial(nodes,edges,meshIds);
}
export function renderSpatial(container,data,onSelect){
  container.replaceChildren();
  const buttons=[];
  function render(node,depth){
    const wrapper=document.createElement('div');wrapper.className='tree-node';
    const row=document.createElement('div');row.className='tree-row';row.style.paddingLeft=Math.min(depth,8)*10+'px';
    const toggle=document.createElement('button');toggle.type='button';toggle.className='tree-toggle';
    const expandable=node.children.length>0;toggle.textContent=expandable?'▾':'·';toggle.disabled=!expandable;toggle.setAttribute('aria-label','Déplier ou replier '+node.name);toggle.setAttribute('aria-expanded',String(expandable));
    const b=document.createElement('button');b.type='button';b.className='tree-select';b.setAttribute('aria-pressed','false');
    const label=document.createElement('span');label.textContent=node.name;
    const detail=document.createElement('small');detail.textContent=node.type+' · '+node.ids.size+' objets';
    b.append(label,detail);row.append(toggle,b);wrapper.append(row);buttons.push(b);
    b.addEventListener('click',()=>{if(onSelect(node)===false)return;buttons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));});
    const kids=document.createElement('div');kids.className='tree-children';
    node.children.forEach(c=>kids.append(render(c,depth+1)));wrapper.append(kids);
    toggle.addEventListener('click',()=>{kids.hidden=!kids.hidden;toggle.textContent=kids.hidden?'▸':'▾';toggle.setAttribute('aria-expanded',String(!kids.hidden));});
    return wrapper;
  }
  data.tree.forEach(n=>container.append(render(n,0)));
  if(!data.tree.length)container.textContent='Aucune structure spatiale disponible.';
  return ()=>buttons.forEach(b=>b.setAttribute('aria-pressed','false'));
}
