import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {MeshoptDecoder} from './meshopt.js';
export function clean(model){
 const textures=new Set(),skeletons=new Set();
 model?.traverse(o=>{
  if(o.skeleton)skeletons.add(o.skeleton);
  o.geometry?.dispose();
  for(const m of [].concat(o.material||[])){
   for(const t of Object.values(m))if(t?.isTexture)textures.add(t);
   m.dispose();
  }
 });
 for(const t of textures){t.dispose();t.source?.data?.close?.()}
 for(const s of skeletons)s.dispose();
}
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export function parseModel(raw){
 const buffer=raw instanceof ArrayBuffer?raw:raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
 return loader.parseAsync(buffer,'');
}
export function createStage(canvas,mini=false){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:mini});
 renderer.setPixelRatio(mini?1:Math.min(devicePixelRatio,1.6));
 const camera=new T.PerspectiveCamera(31,1,.001,4000),scene=new T.Scene();
 const controls=new OrbitControls(camera,canvas);
 controls.enableDamping=!mini;controls.autoRotateSpeed=1.6;
 scene.add(new T.HemisphereLight(0xfff8ee,0xb8ccda,1.65));
 for(const [x,y,z,intensity,color] of [[3,4,4,2.05,0xfff3e4],[-3,3,-2,2.3,0xb0d8ff],[-2,2,3,.55,0xfff8fa]]){
  const light=new T.DirectionalLight(color,intensity);light.position.set(x,y,z);scene.add(light);
 }
 let model,mixer,action,bones,box,facePoint,distance,size,kind,morphs=[],last=0;
 const stage={
  renderer,scene,camera,controls,
  get model(){return model},get action(){return action},
  get keys(){return [...new Set(morphs.flatMap(p=>Object.keys(p.dict)))]},
  setFace(values){
   for(const {mesh,dict,attr,base,normal,norm0} of morphs){
    const geo=mesh.geometry,p=geo.attributes.position;
    p.array.set(base);if(normal)normal.array.set(norm0);
    for(const [k,v] of Object.entries(values)){
     if(!v||dict[k]===undefined)continue;
     const index=dict[k];
     for(const [dest,delta] of [[p,attr.position?.[index]],[normal,attr.normal?.[index]]]){
      if(!dest||!delta)continue;
      for(let i=0,j=0;i<delta.count;i++){
       dest.array[j++]+=v*delta.getX(i);dest.array[j++]+=v*delta.getY(i);dest.array[j++]+=v*delta.getZ(i);
      }
     }
    }
    p.needsUpdate=true;if(normal)normal.needsUpdate=true;
   }
  },
  fit(close=false){
   if(!model)return;
   const center=box.getCenter(new T.Vector3());
   if(close){
    if(facePoint)facePoint.getWorldPosition(center);
    else center.y=box.max.y-size.y*.14;
    if(facePoint)center.y+=size.y*.025;
   }
   const h=close?size.y*.265:Math.max(size.y,size.x/camera.aspect,size.z*.7);
   distance=Math.max(.01,h*2.12+(close?0:size.z*.27));
   controls.target.copy(center);
   const turn=close?0:kind==='人物'?.23:.82;
   const offset=new T.Vector3(turn,close?0:kind==='人物'?.07:.56,1).normalize();
   camera.position.copy(center).addScaledVector(offset,distance);
   camera.near=Math.max(distance/2500,.00001);camera.far=distance*130;
   controls.minDistance=distance*.04;controls.maxDistance=distance*12;
   camera.updateProjectionMatrix();controls.update();
  },
  clear(){
   if(!model)return;
   mixer.stopAllAction();mixer.uncacheRoot(model);scene.remove(model,bones);bones.dispose();clean(model);
   model=null;action=null;facePoint=null;morphs=[];renderer.renderLists.dispose();
  },
  load(asset,row){
   stage.clear();kind=row.kind;model=asset.scene;scene.add(model);
   const defaults={};
   model.traverse(o=>{
    if(o.isBone&&/^(head|Bip01_?Head|mixamorigHead)$/i.test(o.name))facePoint=o;
    if(!o.isMesh)return;
    o.frustumCulled=false;
    const g=o.geometry;
    if(!g.morphAttributes?.position?.length||row.local)return;
    const dict=o.morphTargetDictionary||{};
    for(const [key,i] of Object.entries(dict))if(o.morphTargetInfluences[i])defaults[key]=o.morphTargetInfluences[i];
    const p=g.attributes.position,n=g.attributes.normal;
    if(p.isInterleavedBufferAttribute||p.normalized||n?.isInterleavedBufferAttribute||n?.normalized){
     for(const key of ['position','normal']){
      const v=g.attributes[key];if(!v)continue;
      const out=new T.Float32BufferAttribute(new Float32Array(v.count*3),3);
      for(let i=0;i<v.count;i++)out.setXYZ(i,v.getX(i),v.getY(i),v.getZ(i));
      g.setAttribute(key,out);
     }
    }
    morphs.push({mesh:o,dict,attr:g.morphAttributes,base:g.attributes.position.array.slice(),normal:g.attributes.normal,norm0:g.attributes.normal?.array.slice()});
    g.morphAttributes={};o.morphTargetInfluences=undefined;o.morphTargetDictionary=undefined;
   });
   stage.setFace(defaults);
   mixer=new T.AnimationMixer(model);
   const idle=asset.animations.find(c=>/^idle(_loop)?$/i.test(c.name));
   stage.play(idle);model.updateMatrixWorld(true);
   bones=new T.SkeletonHelper(model);bones.material.depthTest=false;bones.visible=false;bones.renderOrder=200;scene.add(bones);
   box=new T.Box3().setFromObject(model,true);
   if(box.isEmpty()||!Number.isFinite(box.min.y))box.set(new T.Vector3(-.5,0,-.5),new T.Vector3(.5,1,.5));
   size=box.getSize(new T.Vector3());
   stage.fit();return {defaults,idle};
  },
  bones(on){if(bones)bones.visible=on},
  play(clip){
   if(!mixer)return;
   mixer.stopAllAction();action=null;
   if(clip){action=mixer.clipAction(clip);action.reset().play();mixer.update(0)}
  },
  resize(){const w=canvas.clientWidth||256,h=canvas.clientHeight||256;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();if(model)stage.fit()},
  render(ms=0,speed=1){
   if(action)mixer.update(Math.min(.06,Math.max(0,ms-last)/1000)*speed);
   last=ms;controls.update();renderer.render(scene,camera);
  }
 };
 stage.resize();return stage;
}
