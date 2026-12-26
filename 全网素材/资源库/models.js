// MIT. Load one member of a versioned source pack, then attach compatible tracks by node name.
import {MeshoptDecoder} from './meshopt.js';
import {inflateSync} from './loaders/libs/fflate.module.js';
const cache=new Map(), enc=new TextEncoder(),dec=new TextDecoder();
function bytes(value){return value instanceof Uint8Array?value:new Uint8Array(value)}
export async function getFile(name){
 if(cache.has(name))return cache.get(name);
 const pending=fetch(new URL(name,import.meta.url)).then(async r=>{
  if(!r.ok)throw Error(name+' HTTP '+r.status);
  return new Uint8Array(await r.arrayBuffer());
 }).catch(e=>{cache.delete(name);throw e});
 if(cache.size>=5)cache.delete(cache.keys().next().value);
 cache.set(name,pending);return pending;
}
export async function unpack(row,read=getFile){
 if(row.file)return read(row.file);
 const file=await read('packs/'+row.pack);
 const raw=inflateSync(file.subarray(row.offset,row.offset+row.size));
 if(raw.length!==row.bytes)throw Error('素材包长度不符 '+row.name);
 return raw;
}
export function parse(src){
 const b=bytes(src),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(v.getUint32(0,true)!==0x46546c67||v.getUint32(8,true)!==b.length)throw Error('GLB 文件不完整');
 const n=v.getUint32(12,true);
 return [JSON.parse(dec.decode(b.subarray(20,20+n))),b.subarray(28+n)];
}
export function encode(d,chunks){
 const size=chunks.reduce((n,b)=>n+b.length,0);d.buffers=[{byteLength:size}];
 const j=enc.encode(JSON.stringify(d)),n=(j.length+3)&~3;
 const b=new Uint8Array(28+n+size);
 new Uint32Array(b.buffer,0,5).set([0x46546c67,2,b.length,n,0x4e4f534a]);
 b.fill(32,20,20+n);b.set(j,20);
 new Uint32Array(b.buffer,20+n,2).set([size,0x004e4942]);
 let i=28+n;for(const chunk of chunks){b.set(chunk,i);i+=chunk.length}
 return b;
}
function unmesh(src){
 const [d,b]=parse(src);
 if(!d.extensionsUsed?.includes('EXT_meshopt_compression'))return [d,b];
 const pieces=[];let offset=0;
 for(const view of d.bufferViews){
  const e=view.extensions?.EXT_meshopt_compression;
  let dst=new Uint8Array((view.byteLength+3)&~3);
  if(e){
   const start=e.byteOffset||0;
   MeshoptDecoder.decodeGltfBuffer(dst,e.count,e.byteStride,b.subarray(start,start+e.byteLength),e.mode,e.filter);
   delete view.extensions;
  }else dst.set(b.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength));
  view.buffer=0;view.byteOffset=offset;pieces.push(dst);offset+=dst.length;
 }
 for(const key of ['extensionsRequired','extensionsUsed']){
  d[key]=d[key]?.filter(x=>x!=='EXT_meshopt_compression');
  if(!d[key]?.length)delete d[key];
 }
 const bin=new Uint8Array(offset);let p=0;for(const v of pieces){bin.set(v,p);p+=v.length}
 return [d,bin];
}
function attach(d,s,base){
 const map=new Map(d.nodes.map((n,i)=>[n.name,i]));
 for(const skin of d.skins||[])for(const i of skin.joints)map.set(d.nodes[i].name,i);
 const views=d.bufferViews.length,accessors=d.accessors.length;
 for(const v of s.bufferViews){v.byteOffset=base+(v.byteOffset||0);d.bufferViews.push(v)}
 for(const a of s.accessors){if(a.bufferView!=null)a.bufferView+=views;d.accessors.push(a)}
 d.animations??=[];
 const keys=new Set(d.animations.map(a=>a.name));
 for(const a of s.animations){
  if(keys.has(a.name))continue;
  const channels=[],samplers=[];
  for(const c of a.channels){
   const n=map.get(s.nodes[c.target.node].name);
   if(n===undefined)continue;
   const samp=a.samplers[c.sampler];
   samplers.push({...samp,input:samp.input+accessors,output:samp.output+accessors});
   channels.push({sampler:samplers.length-1,target:{...c.target,node:n}});
  }
  if(channels.length)d.animations.push({name:a.name,channels,samplers});
 }
}
export async function build(row,library,read=getFile){
 const src=await unpack(row,read);
 if(!row.motion&&row.provider!=='Rocketbox')return src;
 await MeshoptDecoder.ready;
 const [d,b]=unmesh(src),chunks=[b];
 if(row.provider==='Rocketbox')d.asset.extras={...d.asset.extras,license:"MIT License\n\nCopyright (c) 2020 Microsoft\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the \"Software\"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.\n"};
 if(row.motion==='ual'){
  for(const item of library.ual){
   const [s,bin]=parse(await unpack(item,read));
   attach(d,s,chunks.reduce((n,c)=>n+c.length,0));chunks.push(bin);
  }
 }else if(row.motion){
  const [s,bin]=unmesh(await read(row.motion+'.glb'));
  if(row.refit){
   const hip=doc=>doc.nodes.find(n=>n.name==='Bip01 Pelvis').translation[1];
   const ratio=hip(d)/hip(s),seen=new Set();
   for(const clip of s.animations)for(const c of clip.channels){
    if(c.target.path!=='translation'||s.nodes[c.target.node].name!=='Bip01 Pelvis')continue;
    const a=s.accessors[clip.samplers[c.sampler].output],v=s.bufferViews[a.bufferView];
    if(a.componentType!==5126||a.type!=='VEC3')throw Error('不支持的位移数据');
    const step=(v.byteStride||12)/4,offset=(v.byteOffset||0)+(a.byteOffset||0);
    const floats=new Float32Array(bin.buffer,bin.byteOffset+offset,(a.count-1)*step+3);
    for(let i=0;i<a.count;i++){
     const pos=offset+i*step*4;
     if(seen.has(pos))continue;
     seen.add(pos);for(let j=0;j<3;j++)floats[i*step+j]*=ratio;
    }
    delete a.min;delete a.max;
   }
  }
  attach(d,s,b.length);chunks.push(bin);
 }
 return encode(d,chunks);
}
export function setFace(src,values){
 const [d,b]=parse(src);
 for(const m of d.meshes)if(m.extras?.targetNames){
  m.weights=m.extras.targetNames.map((k,i)=>values[k]??m.weights?.[i]??0);
 }
 return encode(d,[b]);
}
