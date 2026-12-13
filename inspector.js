// Read IFC attributes and property definitions without recursive model expansion.
const val=v=>v?.value??v;
const ref=v=>Number(val(v));
const refs=v=>Array.isArray(v)?v.flatMap(refs):v==null?[]:[ref(v)].filter(n=>Number.isInteger(n)&&n>0);
export function formatValue(v){
  if(v==null)return '—';
  if(Array.isArray(v))return v.map(formatValue).join(', ');
  if(typeof v==='object'){
    if(v.type===5 && Number.isInteger(v.value))return '#'+v.value;
    if('value' in v)return formatValue(v.value);
    if('expressID' in v)return '#'+v.expressID;
    return JSON.stringify(v);
  }
  return String(v);
}
export async function createInspector(api,modelId){
  const IFC=await import('web-ifc');
  const direct=new Map(), types=new Map(), warnings=[];
  const line=id=>api.GetLine(modelId,id,false);
  const classOf=l=>api.GetNameFromTypeCode(l.type)||'IFC';
  function index(type,key,target,map){
    if(typeof IFC[type]!=='number')return;
    let ids;
    try{
      ids=api.GetLineIDsWithType(modelId,IFC[type]);
      for(let i=0;i<ids.size();i++){
        try{
          const r=line(ids.get(i));
          for(const id of refs(r[key])){
            if(!map.has(id))map.set(id,new Set());
            refs(r[target]).forEach(x=>map.get(id).add(x));
          }
        }catch(e){warnings.push(type+' : '+e.message);}
      }
    }catch(e){warnings.push(type+' : '+e.message);}
    finally{ids?.delete?.();}
  }
  index('IFCRELDEFINESBYPROPERTIES','RelatedObjects','RelatingPropertyDefinition',direct);
  index('IFCRELDEFINESBYTYPE','RelatedObjects','RelatingType',types);
  function unit(v){
    if(!v)return '';
    try{const u=line(ref(v));return [val(u.Prefix),val(u.Name)].filter(Boolean).join(' ')||formatValue(v);}catch{return formatValue(v);}
  }
  function property(id,seen=new Set()){
    if(seen.has(id))return [];
    const next=new Set(seen);next.add(id);
    const p=line(id), cls=classOf(p), name=formatValue(p.Name);
    if(p.HasProperties||p.HasQuantities){
      return refs(p.HasProperties||p.HasQuantities).flatMap(c=>property(c,next).map(r=>({...r,name:name+' / '+r.name})));
    }
    const fields=['NominalValue','EnumerationValues','ListValues','UpperBoundValue','LowerBoundValue','SetPointValue','DefiningValues','DefinedValues','PropertyReference','LengthValue','AreaValue','VolumeValue','CountValue','WeightValue','TimeValue','NumberValue'];
    const present=fields.filter(k=>p[k]!=null);
    const value=present.length===1?formatValue(p[present[0]]):present.length?present.map(k=>k+': '+formatValue(p[k])).join(' ; '):'—';
    return [{name,value,unit:unit(p.Unit),kind:cls}];
  }
  function definition(id,source){
    const p=line(id), kind=classOf(p);
    return {id,name:formatValue(p.Name),kind,source,rows:refs(p.HasProperties||p.Quantities||p.HasQuantities).flatMap(x=>{try{return property(x);}catch(e){return [{name:'#'+x,value:'Lecture impossible : '+e.message,unit:'',kind:'Erreur'}];}})};
  }
  return {warnings,read(id){
    const p=line(id), attributes=Object.entries(p).filter(([k])=>!['expressID','type'].includes(k)).map(([name,v])=>({name,value:formatValue(v)}));
    const definitions=[], errors=[...warnings], typeInfo=[];
    const add=(setId,source)=>{try{definitions.push(definition(setId,source));}catch(e){errors.push('#'+setId+' : '+e.message);}};
    for(const setId of direct.get(id)||[])add(setId,'Occurrence');
    for(const typeId of types.get(id)||[]){
      try{
        const t=line(typeId);typeInfo.push({id:typeId,name:formatValue(t.Name),kind:classOf(t),guid:formatValue(t.GlobalId)});
        for(const setId of new Set([...refs(t.HasPropertySets),...(direct.get(typeId)||[])]))add(setId,'Type #'+typeId);
      }catch(e){errors.push('Type #'+typeId+' : '+e.message);}
    }
    return {id,kind:classOf(p),name:formatValue(p.Name),guid:formatValue(p.GlobalId),attributes,typeInfo,definitions,errors};
  }};
}
export function renderInspector(host,data){
  host.replaceChildren();
  const element=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
  if(!data){host.append(element('p','Cliquez sur un objet dans la vue 3D ou sélectionnez un nœud spatial.'));return;}
  host.append(element('strong',data.name==='—'?data.kind:data.name),element('p',data.kind+' · #'+data.id));
  function section(title,rows,open=true){
    const details=element('details');details.open=open;details.append(element('summary',title+' ('+rows.length+')'));
    const dl=element('dl',null,'property-list');
    for(const r of rows){dl.append(element('dt',r.name),element('dd',r.value+(r.unit?' '+r.unit:'')));if(r.kind)dl.lastChild.title=r.kind;}
    if(!rows.length)details.append(element('p','Aucune donnée disponible.'));else details.append(dl);
    host.append(details);
  }
  section('Identité',[{name:'GlobalId (GUID)',value:data.guid},{name:'Express ID',value:String(data.id)},{name:'Classe IFC',value:data.kind}]);
  section('Attributs IFC',data.attributes,false);
  section('Types associés',data.typeInfo.map(t=>({name:t.kind+' #'+t.id,value:t.name+' · '+t.guid})),false);
  for(const d of data.definitions)section(d.name+' · '+d.source+' · '+d.kind,d.rows);
  if(!data.definitions.length)host.append(element('p','Aucun jeu de propriétés ou de quantités trouvé.'));
  if(data.errors.length)section('Avertissements',data.errors.map((value,i)=>({name:String(i+1),value})),false);
}
