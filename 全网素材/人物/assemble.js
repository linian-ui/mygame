import {BufferGeometry,BufferAttribute,Matrix4,Vector3,Quaternion,Color} from '../../vendor/three/three.module.min.js';

const zones={tshirt:8,shirt:512,hoodie:1024,jeans:2,shorts:256,boots:8192,shoes:1,dress:2048,jacket:4096,trenchcoat:16};
export const sets={
 city:['tshirt','jeans','shoes'],run:['tshirt','shorts','shoes'],trail:['shirt','jeans','boots'],
 hood:['hoodie','jeans','shoes'],jacket:['shirt','jeans','boots','jacket'],
 coat:['tshirt','jeans','boots','trenchcoat'],dress:['dress','shoes']
};
export const hair=['bob01','short02','bob02','long01','ponytail01','braid01','short04','afro01'];
const decode=new TextDecoder(), encode=new TextEncoder();
function parse(buffer){
 const view=new DataView(buffer);
 if(view.getUint32(0,true)!==0x46546c67)throw Error('无效 GLB');
 const len=view.getUint32(12,true);
 return [JSON.parse(decode.decode(new Uint8Array(buffer,20,len))),new Uint8Array(buffer,28+len).slice()];
}
function pack(d,arrays){
 const j=encode.encode(JSON.stringify(d)), n=(j.length+3)&~3;
 const bytes=new Uint8Array(28+n+d.buffers[0].byteLength);
 new Uint32Array(bytes.buffer,0,5).set([0x46546c67,2,bytes.length,n,0x4e4f534a]);
 bytes.fill(32,20,20+n);bytes.set(j,20);
 new Uint32Array(bytes.buffer,20+n,2).set([d.buffers[0].byteLength,0x004e4942]);
 let offset=28+n;for(const a of arrays){bytes.set(a,offset);offset+=a.length}
 return bytes.buffer;
}
function offset(d,accessor){
 const a=d.accessors[accessor];return (d.bufferViews[a.bufferView].byteOffset||0)+(a.byteOffset||0);
}
function cover(d,bin,mask){
 for(const m of d.meshes)for(const p of m.primitives){
  const key=p.attributes._CCZONE;
  if(key===undefined||!mask)continue;
  const z=new Float32Array(bin.buffer,offset(d,key),d.accessors[key].count);
  const a=d.accessors[p.indices], T=a.componentType===5123?Uint16Array:Uint32Array;
  const ind=new T(bin.buffer,offset(d,p.indices),a.count);
  let n=0;
  for(let k=0;k<ind.length;k+=3){
   const i=ind[k],j=ind[k+1],l=ind[k+2];
   if(!(mask & z[i] & z[j] & z[l])){ind[n++]=i;ind[n++]=j;ind[n++]=l}
  }
  if(!n)throw Error('服装遮罩异常');
  a.count=n;delete a.max;delete a.min;
 }
}
function tangents(d,bin){
 const chunks=[bin];
 for(const mesh of d.meshes)for(const p of mesh.primitives){
  if(!d.materials[p.material].normalTexture||p.attributes.TANGENT!==undefined)continue;
  const g=new BufferGeometry();
  for(const [key,name,size] of [['POSITION','position',3],['NORMAL','normal',3],['TEXCOORD_0','uv',2]]){
   const id=p.attributes[key],count=d.accessors[id].count;
   g.setAttribute(name,new BufferAttribute(new Float32Array(bin.buffer,offset(d,id),count*size),size));
  }
  const ix=d.accessors[p.indices],T=ix.componentType===5123?Uint16Array:Uint32Array;
  g.setIndex(new BufferAttribute(new T(bin.buffer,offset(d,p.indices),ix.count),1));
  g.computeTangents();
  const t=g.attributes.tangent;
  for(let i=0;i<t.count;i++)if(!t.getW(i)||!(Math.hypot(t.getX(i),t.getY(i),t.getZ(i))>.01))t.setXYZW(i,1,0,0,1);
  const bufferView=d.bufferViews.push({buffer:0,byteOffset:d.buffers[0].byteLength,byteLength:t.array.byteLength,target:34962})-1;
  d.buffers[0].byteLength+=t.array.byteLength;
  p.attributes.TANGENT=d.accessors.push({bufferView,componentType:5126,count:t.count,type:'VEC4'})-1;
  chunks.push(new Uint8Array(t.array.buffer));
 }
 return chunks;
}
function append(d,s){
 const v=d.bufferViews.length,a=d.accessors.length,t=d.textures.length,mt=d.materials.length;
 for(const view of s.bufferViews)view.byteOffset=(view.byteOffset||0)+d.buffers[0].byteLength;
 for(const attr of s.accessors){
  if(attr.bufferView!==undefined)attr.bufferView+=v;
  if(attr.sparse){attr.sparse.indices.bufferView+=v;attr.sparse.values.bufferView+=v}
 }
 for(const im of s.images)im.bufferView+=v;
 for(const tex of s.textures){tex.source+=d.images.length;if(tex.sampler!==undefined)tex.sampler+=d.samplers.length}
 for(const mat of s.materials){
  for(const x of [mat.normalTexture,mat.pbrMetallicRoughness.baseColorTexture,mat.pbrMetallicRoughness.metallicRoughnessTexture,mat.extras?.ccMask])if(x)x.index+=t;
 }
 for(const mesh of s.meshes){
  for(const p of mesh.primitives){
   p.indices+=a;p.material+=mt;
   for(const o of [p.attributes,...p.targets])for(const k in o)o[k]+=a;
  }
  d.nodes[d.scenes[0].nodes[0]].children.push(d.nodes.length);
  d.nodes.push({name:mesh.name,mesh:d.meshes.length,skin:0});d.meshes.push(mesh);
 }
 for(const k of ['bufferViews','accessors','textures','materials','images','samplers'])d[k].push(...s[k]);
 d.buffers[0].byteLength+=s.buffers[0].byteLength;
}
export function weights(values,rig){
 const w={...values};
 for(const name in rig.morphs)if(name.startsWith('corr_')){
  const [a,b]=name.slice(5).split('__');w[name]=(w[a]||0)*(w[b]||0);
 }
 return w;
}
// Refit bind pivots in model space, preserving the orientation of each bone.
export function pivots(rig,w){
 const points={};
 for(const [key,v] of Object.entries(rig.bones))points[key]=new Vector3(...v);
 for(const [k,value] of Object.entries(w))if(value&&rig.morphs[k]){
  for(const [key,v] of Object.entries(rig.morphs[k]))points[key].addScaledVector(new Vector3(...v),value);
 }
 return points;
}
function fit(d,bin,points){
 const skin=d.skins[0],ibm=new Float32Array(bin.buffer,offset(d,skin.inverseBindMatrices),skin.joints.length*16);
 function walk(i,parent){
  const n=d.nodes[i],local=points[n.name].clone().applyMatrix4(parent.clone().invert());
  n.translation=local.toArray();
  const world=parent.clone().multiply(new Matrix4().compose(local,new Quaternion(...(n.rotation||[0,0,0,1])),new Vector3(1,1,1)));
  world.clone().invert().toArray(ibm,16*skin.joints.indexOf(i));
  for(const child of n.children||[])walk(child,world);
 }
 walk(skin.joints[0],new Matrix4());
}
export function tint(name,palette){
 const key=name==='Skin'?'skin':name==='Iris'?'iris':name.startsWith('Hair_')||name==='Eyebrow'?'hair':/^Cloth_(shirt|tshirt|hoodie|dress|jacket|trenchcoat)$/.test(name)?'top':/^Cloth_(jeans|shorts)$/.test(name)?'pants':null;
 return key&&palette?.[key]?new Color(palette[key]).multiplyScalar(key==='skin'?1.61:2):null;
}
const cache=new Map();
async function fetchFile(name){
 if(!cache.has(name))cache.set(name,fetch(new URL('parts/'+name+'.glb',import.meta.url)).then(r=>{
  if(!r.ok)throw Error(name+' '+r.status);return r.arrayBuffer();
 }).catch(e=>{cache.delete(name);throw e}));
 return cache.get(name);
}
export async function assemble({style='bob01',outfit='city',values={},palette={}},rig,read=fetchFile){
 if(!hair.includes(style)||!Object.hasOwn(sets,outfit))throw Error('未知发型或套装');
 const clothes=sets[outfit],names=['base_body','hair_'+style,...clothes.map(k=>'clothing_'+k)];
 const [body,...items]=await Promise.all(names.map(async k=>parse(await read(k))));
 const [d,bin]=body,arrays=[],w=weights(values,rig);
 const mask=clothes.reduce((v,k)=>v|zones[k],0);
 cover(d,bin,mask);arrays.push(...tangents(d,bin));
 for(const [s,b] of items){
  const id=s.meshes[0].name.replace('Cloth_','');
  const layer=k=>({boots:1,shoes:1,shorts:2,jeans:2,shirt:3,tshirt:3,dress:3}[k]||4);
  cover(s,b,clothes.reduce((v,k)=>layer(k)>layer(id)?v|zones[k]:v,0));
  arrays.push(...tangents(s,b));append(d,s);
 }
 for(const m of d.meshes)m.weights=m.extras.targetNames.map(k=>w[k]||0);
 for(const m of d.materials){
  const c=tint(m.name,palette);if(c)m.pbrMetallicRoughness.baseColorFactor=[...c.toArray().map(x=>Math.min(1,x)),1];
 }
 fit(d,bin,pivots(rig,w));
 const arm=d.nodes[d.scenes[0].nodes[0]];
 d.scenes[0].nodes.push(...arm.children.filter(i=>d.nodes[i].skin!==undefined));
 arm.children=arm.children.filter(i=>d.nodes[i].skin===undefined);
 return pack(d,arrays);
}

// Transfer a same-rig GLB clip library by exact node names, keeping skin and morph data.
export function withMotions(body,motions){
 const [d,bin]=parse(body),[s,anim]=parse(motions);
 const ids=new Map(d.nodes.map((n,i)=>[n.name,i]));
 const v=d.bufferViews.length,a=d.accessors.length;
 for(const view of s.bufferViews)view.byteOffset=(view.byteOffset||0)+bin.length;
 for(const attr of s.accessors)attr.bufferView+=v;
 for(const clip of s.animations){
  for(const c of clip.channels){
   const key=s.nodes[c.target.node].name;
   if(!ids.has(key))throw Error('缺少骨骼 '+key);
   c.target.node=ids.get(key);
  }
  for(const channel of clip.samplers){channel.input+=a;channel.output+=a}
 }
 d.accessors.push(...s.accessors);d.bufferViews.push(...s.bufferViews);
 d.buffers[0].byteLength+=anim.length;d.animations=s.animations;
 return pack(d,[bin,anim]);
}
