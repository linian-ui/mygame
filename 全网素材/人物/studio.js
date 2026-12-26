import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {withMotions,assemble,sets,hair,pivots,tint,weights} from './assemble.js';
const $=q=>document.querySelector(q), canvas=$('canvas'), article=$('article');
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.01,40),controls=new OrbitControls(camera,canvas);
controls.minDistance=.22;controls.maxDistance=8;controls.autoRotateSpeed=2;
scene.add(new T.HemisphereLight(0xfff8ed,0xadc4db,1.8));
for(const [x,y,z,power,c] of [[3,4,4,2,0xfff4e5],[-3,2,-3,2.4,0xc6e2ff],[-2,1,3,.7,0xfffaf5]]){
 const l=new T.DirectionalLight(c,power);l.position.set(x,y,z);scene.add(l);
}
const platform=new T.Mesh(new T.CylinderGeometry(.67,.69,.038,96),new T.MeshStandardMaterial({color:0x394f51,roughness:.82}));
platform.position.y=-.04;scene.add(platform);
let motions,mixer,action,clips=[],previous=0;
const clipNames={idle:'待机',walk:'行走',run:'跑步',walk_back:'后退',strafe_left:'向左侧移',strafe_right:'向右侧移',idle_look:'环顾',idle_breathe:'呼吸',idle_fidget:'小动作',jump:'跳起',fall:'下落',land:'落地'};
function selectClip(){
 const clip=clips.find(c=>c.name===$('#clip').value);
 mixer?.stopAllAction();action=null;
 if(clip){
  posing=false;$('#pose').setAttribute('aria-pressed',false);
  action=mixer.clipAction(clip);action.reset().play();mixer.update(0);
 }
 $('#seek').value=0;$('#play').textContent=action?'暂停':'播放';
}
$('#clip').onchange=selectClip;
$('#play').onclick=()=>{
 if(!action){$('#clip').value='walk';selectClip();return}
 action.paused=!action.paused;$('#play').textContent=action.paused?'播放':'暂停';
};
$('#seek').oninput=()=>{
 const f=Number($('#seek').value)/1000;
 if(!action){$('#clip').value='walk';selectClip()}
 if(!action)return;
 action.paused=true;action.time=f*(action.getClip().duration-.00001);mixer.update(0);$('#play').textContent='播放';$('#seek').value=f*1000;
};
const defaults=()=>({style:'ponytail01',outfit:'city',palette:{skin:'#c99a80',iris:'#4a4c32',hair:'#382820',top:'#2f5f9e',pants:'#303b4d'},values:{gender_female:1,legLength:.28}});
let state=defaults(),model,rig,parts=[],skeleton,helper,rest,focus=false,posing=false,tab=0,token=0,dirty=true,height=1.65;
const storeKey='lingren-reserve-v1';
try{const saved=JSON.parse(localStorage.getItem(storeKey));if(saved?.values&&sets[saved.outfit]&&hair.includes(saved.style))state=saved}catch{}
function frame(close=focus){
 focus=close;
 const ratio=Math.max(1,.78/camera.aspect);
 const target=focus&&skeleton?skeleton.getBoneByName('head').position.clone():new T.Vector3(0,height/2,0);
 if(focus&&skeleton){skeleton.getBoneByName('head').getWorldPosition(target);target.y+=.015;target.z+=.05}
 controls.target.copy(target);camera.position.copy(target).add(new T.Vector3(0,0,focus ? .74*ratio : height*2.36*ratio));controls.update();
 for(const id of ['full','face'])$('#'+id).setAttribute('aria-pressed',(id==='face')===focus);
}
function resize(){
 const w=canvas.clientWidth,h=canvas.clientHeight;
 renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();frame();
}
new ResizeObserver(resize).observe($('main'));
function dispose(root){
 root?.traverse(m=>{if(!m.isMesh)return;m.geometry.dispose();for(const v of Object.values(m.material))if(v?.isTexture){v.dispose();v.source.data?.close?.()}m.material.dispose()});
}
async function load(){
 const id=++token;$('#export').disabled=true;$('#error').textContent='正在装配模型…';
 try{
  const data=withMotions(await assemble(state,rig),motions);
  if(id!==token)return;
  const parsed=await new GLTFLoader().parseAsync(data,'');
  const next=parsed.scene;
  if(id!==token){dispose(next);return}
  if(model){scene.remove(model,helper);helper.dispose();dispose(model)}
  mixer?.stopAllAction();action=null;parts=[];model=next;scene.add(model);
  mixer=new T.AnimationMixer(model);clips=parsed.animations;
  const savedClip=$('#clip').value;
  $('#clip').replaceChildren(new Option('静置姿势',''));
  for(const [id,label] of Object.entries(clipNames))if(clips.some(c=>c.name===id))$('#clip').add(new Option(label,id));
  $('#clip').value=savedClip;
  model.traverse(m=>{
   if(!m.isSkinnedMesh)return;
   skeleton=m.skeleton;m.frustumCulled=false;
   const g=m.geometry;
   parts.push({m,base:g.attributes.position.array.slice(),normal:g.attributes.normal.array.slice(),morph:g.morphAttributes,dict:m.morphTargetDictionary});
   // Bake active deltas on edit so mobiles need no 134-layer morph shader.
   g.morphAttributes={};m.morphTargetInfluences=undefined;m.morphTargetDictionary=undefined;
  });
  rest=skeleton.bones.map(b=>b.quaternion.clone());
  helper=new T.SkeletonHelper(model);helper.material.depthTest=false;helper.renderOrder=99;
  helper.visible=$('#bones').getAttribute('aria-pressed')==='true';scene.add(helper);
  apply();frame();selectClip();$('#error').textContent='';$('#export').disabled=false;
  $('#status').textContent=skeleton.bones.length+' 根骨骼 · 拖动旋转，滚轮或双指缩放';
 }catch(e){console.error(e);if(id===token)$('#error').textContent='加载失败，请刷新重试 · '+e.message}
}
function delta(dst,src,w){
 if(!src)return;
 const a=dst.array;
 for(let i=0,k=0;i<src.count;i++){
  a[k++]+=w*src.getX(i);a[k++]+=w*src.getY(i);a[k++]+=w*src.getZ(i);
 }
}
function apply(){
 if(!model)return;
 const t=action?.time,paused=action?.paused;
 if(action)action.stop();
 const w=weights(state.values,rig),coords=pivots(rig,w);
 for(const [i,b] of skeleton.bones.entries()){
  b.quaternion.copy(rest[i]);b.position.copy(coords[b.name]);b.parent.worldToLocal(b.position);b.updateMatrixWorld(true);
 }
 skeleton.calculateInverses();
 if(action){action.play();action.time=t;action.paused=paused;mixer.update(0)}
 let y=-1;
 for(const {m,base,normal,morph,dict} of parts){
  const {position:p,normal:n}=m.geometry.attributes;
  p.array.set(base);n.array.set(normal);
  for(const [k,v] of Object.entries(w)){
   const i=dict[k];if(!v||i===undefined)continue;
   delta(p,morph.position[i],v);delta(n,morph.normal?.[i],v);
  }
  if(m.name==='Body')for(let i=1;i<p.array.length;i+=3)y=Math.max(y,p.array[i]);
  p.needsUpdate=n.needsUpdate=true;
  const c=tint(m.material.name,state.palette);if(c)m.material.color.fromArray(c.toArray().map(x=>Math.min(x,1)));
 }
 height=y>0?y:coords.head.y+.14;
 $('#measure').textContent='约 '+Math.round(height*100)+' cm　·　'+skeleton.bones.length+' 骨';
 dirty=false;
}
function loop(ms){
 requestAnimationFrame(loop);
 if(model){
  if(dirty){
   const old=height;apply();
   if(!focus&&Math.abs(height-old)>.0005){
    const delta=camera.position.clone().sub(controls.target).multiplyScalar(height/old);
    controls.target.y+=(height-old)/2;camera.position.copy(controls.target).add(delta);
   }
  }
  if(action){
   mixer.update(Math.min(.06,(ms-previous)/1000)*Number($('#speed').value));
   if(!action.paused)$('#seek').value=1000*action.time/action.getClip().duration;
  }
  previous=ms;
  if(posing){
   const phase=.5-.5*Math.cos(ms*.0027);
   for(const [i,b] of skeleton.bones.entries()){
    b.quaternion.copy(rest[i]);
    if(b.name==='head')b.rotateY(Math.sin(ms*.002)*.4);
    if(b.name==='lowerarm_l')b.rotateX(phase*.65);
    if(b.name==='hand_r')b.rotateZ(phase*.36);
    if(/_0[123]_r$/.test(b.name))b.rotateX(phase*.45);
   }
  }
 }
 controls.update();renderer.render(scene,camera);
}
const forms=[
 ['身形','身高:height_short,height_tall:0.4','体重:weight_min,weight_max:.85','肌肉:muscle_min,muscle_max','整体比例:proportions_uncommon,proportions_ideal','成熟度:age_old','肩宽:shoulders','腰围:waist','胯宽:hips','胸围:breast_cup_min,breast_cup_max:.55','胸部紧实度:breast_firm_min,breast_firm_max:.6'],
 ['四肢与躯干','头部大小:headSize','躯干长度:torsoLength','手臂长度:armLength','手掌大小:handSize','腿长:legLength','大腿围:thighWidth','小腿围:calfWidth','脚掌大小:footSize']
];
const faceGroups=[['眼鼻','眼睛大小:eye_size','眼距:eye_spacing','眼角倾斜:eye_tilt','鼻宽:nose_width','鼻长:nose_length','鼻高:nose_height'],['脸型与嘴唇','额头:forehead','颧骨:cheekbones','下颌宽度:jaw_width','下巴:chin','嘴宽:mouth_width','唇形:lips','耳朵大小:ear_size']].map(([title,...rows])=>[title,...rows.map(row=>{const [label,id]=row.split(':');return label+':face_'+id+'_decr,face_'+id+'_incr'})]);
const moods={
 自然:{},微笑:{'mouth-corner-puller':.85,'eye-left-slit':.19,'eye-right-slit':.19},大笑:{'mouth-corner-puller':.95,'mouth-open':.52,'eye-left-slit':.49,'eye-right-slit':.49},
 惊讶:{'eyebrows-left-up':.92,'eyebrows-right-up':.92,'mouth-open':.72,'eye-left-opened-up':.65,'eye-right-opened-up':.65},
 生气:{'eyebrows-left-down':.88,'eyebrows-right-down':.88,'mouth-compression':.6,'nose-compression':.38},
 难过:{'eyebrows-left-inner-up':.9,'eyebrows-right-inner-up':.9,'mouth-depression':.8},
 眨左眼:{blink_left:1,'mouth-corner-puller':.56},闭眼:{blink_left:1,blink_right:1},抿嘴:{'mouth-pursing':.84}
};
const expressionGroups=[
 ['眼神与眉毛','左眼闭合:blink_left','右眼闭合:blink_right','左右看:look_left,look_right','上下看:look_down,look_up',
 ...['left','right'].flatMap((side,i)=>['睁大:eye-@-opened-up','眯眼:eye-@-slit','抬眉:eyebrows-@-up','压眉:eyebrows-@-down','内眉:eyebrows-@-inner-up','外眉:eyebrows-@-extern-up'].map(v=>(i?'右':'左')+v.replace('@',side)))],
 ['嘴部','张嘴:mouth-open','微笑:mouth-corner-puller','嘴角下压:mouth-depression','压唇:mouth-compression','撅嘴:mouth-pursing','唇前伸:mouth-protusion','唇外翻:mouth-eversion','嘴角内收:mouth-retraction','上提内收:mouth-upward-retraction','下压内收:mouth-depression-retraction','上提:mouth-elevation','说话:mouth-parling','左右分唇:mouth-part-later'],
 ['鼻部','皱鼻:nose-compression','鼻尖下压:nose-depression','左鼻翼扩张:nose-left-dilatation','右鼻翼扩张:nose-right-dilatation','左鼻翼上提:nose-left-elevation','右鼻翼上提:nose-right-elevation']
];
function add(tag,text='',parent=article){
 const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
}
function groupButtons(map,callback,selected){
 const group=add('div');group.className='grid';
 for(const name in map){const b=add('button',name,group);b.onclick=()=>callback(map[name]);if(map[name]===selected)b.setAttribute('aria-pressed',true)}
}
function sliders(groups){
 for(const [title,...rows] of groups){
  add('h2',title);
  for(const row of rows){
   const [label,keys,max='1']=row.split(':'),ids=keys.split(','),key=ids.at(-1),v=state.values;
   const l=add('label');add('span',label,l);const x=add('input','',l),o=add('output','',l);
   x.type='range';x.min=ids.length===2||/^[a-z]+[A-Z]|^shoulders$|^waist$|^hips$/.test(key)?-100:0;x.max=100;
   x.value=Math.round(((v[key]||0)-(ids.length===2?v[ids[0]]||0:0))*100/Number(max));
   o.value=x.value;x.dataset.key=key;
   x.oninput=()=>{
    o.value=x.value;const t=Number(x.value)*Number(max)/100;
    if(ids.length===2){v[ids[0]]=Math.max(0,-t);v[key]=Math.max(0,t)}else v[key]=t;
    dirty=true;
   };
  }
 }
}
function select(label,values,names,k){
 const l=add('label');add('span',label,l);const x=add('select','',l);x.id=k;
 values.forEach((v,i)=>{const o=add('option',names[i],x);o.value=v});
 x.value=state[k];x.onchange=()=>{state[k]=x.value;load()};
}
function renderPanel(){
 article.replaceChildren();article.scrollTop=0;
 document.querySelectorAll('nav button').forEach((b,i)=>b.setAttribute('aria-pressed',tab===i));
 if(tab===0){
  add('h2','人物预设');
  groupButtons({
   日常:['ponytail01','city',{gender_female:1,legLength:.28}],
   跑者:['short02','run',{gender_male:1,muscle_max:.45,shoulders:.25}],
   修长:['long01','dress',{gender_female:1,legLength:.61,height_tall:.13,weight_min:.25}],
   壮实:['short04','jacket',{gender_male:1,muscle_max:.6,weight_max:.37,shoulders:.46}],
   圆润:['afro01','hood',{weight_max:.56,waist:.25,hips:.2}],
   成熟:['braid01','coat',{age_old:.75,gender_female:.65,face_cheekbones_incr:.28}]
  },([style,outfit,values])=>{state={...defaults(),style,outfit,values};renderPanel();load()});
  add('h2','基础体型');
  groupButtons({女性:'gender_female',中性:'neutral',男性:'gender_male'},key=>{
   delete state.values.gender_male;delete state.values.gender_female;if(key!=='neutral')state.values[key]=1;dirty=true;renderPanel();
  },state.values.gender_male?'gender_male':state.values.gender_female?'gender_female':'neutral');
  sliders(forms);
 }else if(tab===1)sliders(faceGroups);
 else if(tab===2){
  add('h2','表情预设');
  groupButtons(moods,values=>{
   for(const k in state.values)if(/^(eye-|eyebrows-|nose-|mouth-|blink_|look_)/.test(k))delete state.values[k];
   Object.assign(state.values,values);dirty=true;renderPanel();
  });sliders(expressionGroups);
 }else{
  add('h2','装配');select('发型',hair,['短波波头','短发','齐耳发','长发','马尾','编发','短碎发','蓬松卷发'],'style');
  select('穿搭',Object.keys(sets),['日常 · 短袖牛仔','运动 · 短袖短裤','徒步 · 衬衫长靴','休闲 · 连帽衫','街头 · 夹克','旅行 · 风衣','连衣裙'],'outfit');
  add('h2','材质颜色');
  for(const [key,name] of Object.entries({skin:'肤色',iris:'瞳色',hair:'头发和眉毛',top:'上衣或裙子',pants:'裤子'})){
   const l=add('label');add('span',name,l);const c=add('input','',l);c.type='color';c.value=state.palette[key];c.oninput=()=>{state.palette[key]=c.value;dirty=true};
  }
 }
 add('p','保存只记在本浏览器。导出包含当前外观、表情与骨骼，导出带 12 段动作，试关节演示不写入。');
}
for(const [i,name] of ['体型','五官','表情','穿搭'].entries()){
 const b=add('button',name,$('nav'));b.onclick=()=>{tab=i;renderPanel();frame(i===1||i===2)};
}
function toggle(key,fn){
 const b=$('#'+key);b.onclick=()=>{const on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);fn(on)};
}
toggle('bones',on=>{if(helper)helper.visible=on});
toggle('turn',on=>controls.autoRotate=on);
toggle('pose',on=>{if(on){$('#clip').value='';selectClip()}posing=on;dirty=true});
$('#face').onclick=()=>frame(true);$('#full').onclick=()=>frame(false);
$('#reset').onclick=()=>{state=defaults();tab=0;focus=false;renderPanel();load()};
$('#save').onclick=()=>{try{localStorage.setItem(storeKey,JSON.stringify(state));$('#status').textContent='参数已保存 · 下次打开将自动恢复';$('#save').textContent='已保存';setTimeout(()=>$('#save').textContent='保存',1600)}catch{$('#error').textContent='浏览器禁止本地存储，请直接导出'}};
$('#export').onclick=async()=>{
 try{
  const data=withMotions(await assemble(structuredClone(state),rig),motions),a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([data],{type:'model/gltf-binary'}));a.download='Reserve-'+state.outfit+'.glb';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 }catch(e){$('#error').textContent=e.message}
};
renderPanel();resize();requestAnimationFrame(loop);
try{rig=await (await fetch('./joints.json')).json();motions=await (await fetch('./motions.glb')).arrayBuffer();await load()}catch(e){$('#error').textContent='请通过本地 HTTP 服务打开此页。'+e.message}
