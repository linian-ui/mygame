import * as T from 'three';
import {createStage,parseModel,clean} from './stage.js';
import {build,setFace} from './models.js';
const $=id=>document.getElementById(id);
const stage=createStage(document.querySelector('canvas'));
const library=await (await fetch('./library.json')).json();
const rows=library.rows;
const labels={人物:'人物',动物:'动物',器械:'武器与配件',载具:'载具与组件'};
const words={female:'女性',male:'男性',adult:'成人',business:'商务',police:'警察',casual:'休闲',military:'军人',security:'保安',worker:'工人',medical:'医护',doctor:'医生',sports:'运动',knight:'骑士',mage:'法师',barbarian:'野蛮人',rogue:'游侠',hooded:'兜帽',archer:'弓手',king:'国王',queen:'女王',farmer:'农夫',adventurer:'冒险者',soldier:'士兵',cashier:'收银员',accountant:'会计',robot:'机器人',pirate:'海盗',child:'儿童',dragon:'龙',tank:'坦克',car:'汽车',bus:'巴士',train:'火车',dog:'狗',cat:'猫',cow:'牛',horse:'马',wolf:'狼',fox:'狐狸',bear:'熊',rabbit:'兔子',tiger:'虎',bird:'鸟',fish:'鱼',shark:'鲨鱼',dino:'恐龙',insect:'昆虫',cube:'方块',gun:'枪',blaster:'射线枪',knife:'刀',sword:'剑',axe:'斧',bow:'弓',arrow:'箭',shield:'盾',spear:'矛',ship:'船',boat:'船',spaceship:'飞船',truck:'卡车',taxi:'出租车',ambulance:'救护车',racing:'赛车',idle:'待机',walk:'行走',run:'跑步',sit:'坐',death:'倒地',jump:'跳跃',wave:'挥手',talk:'说话',attack:'攻击',punch:'出拳',dance:'跳舞',sprint:'冲刺',swim:'游泳',zombie:'僵尸',climb:'攀爬',listen:'倾听',head:'头',eye:'眼睛',blink:'眨眼',mouth:'嘴',smile:'微笑',jaw:'下颌',tongue:'舌头',brow:'眉毛',cheek:'脸颊',nose:'鼻',left:'左',right:'右',happy:'开心',angry:'生气',lid:'眼睑',close:'闭合'};
function translate(text){
 const v=text.replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase().split(/[^a-z]+/);
 return [...new Set(v.map(k=>words[k]).filter(Boolean))].join(' ');
}
const title=r=>r.label||r.name.replace('modular_men-','男 · ').replace('modular_women-','女 · ').replace('mini-characters-','迷你 · ').replace('blocky-characters-','方块 · ').replaceAll('_',' ');
const thumbKey=r=>[r.kind,r.provider,r.name].join('/');
for(const r of rows){
 const words=[r.name,r.group,r.provider,r.label,...r.clips].join(' ');
 r.keys=(words+' '+translate(words)).toLowerCase();
}
const thumbs=new Map();
async function images(){
 if(!thumbs.has(kind))thumbs.set(kind,fetch('./thumbs-'+kind+'.json').then(r=>r.json()).catch(()=>({})));
 const data=await thumbs.get(kind);
 for(const img of $('grid').querySelectorAll('img'))if(data[img.dataset.id])img.src='data:image/webp;base64,'+data[img.dataset.id];
}
function add(parent,tag,text=''){const e=document.createElement(tag);e.textContent=text;parent.append(e);return e}
let kind='人物',current=null,asset=null,raw=null,seq=0,face={},initial={},localAsset=null;
function filters(){
 const list=rows.filter(r=>r.kind===kind);
 $('source').replaceChildren(new Option('全部来源',''));
 for(const k of new Set(list.map(r=>r.provider)))$('source').add(new Option(k+' · '+list.filter(r=>r.provider===k).length,k));
 $('flag').value='';$('search').value='';
 for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-pressed',b.dataset.kind===kind);
 refresh();
}
function refresh(){
 const query=$('search').value.trim().toLowerCase().split(/\s+/),source=$('source').value,flag=$('flag').value;
 const list=rows.filter(r=>r.kind===kind&&(!source||r.provider===source)&&query.every(t=>r.keys.includes(t))&&
 (!flag||({faces:r.morphs,rig:r.bones,anim:r.clips.length,all:r.morphs&&r.bones&&r.clips.length})[flag]));
 const g=$('grid');g.replaceChildren();g.scrollTop=0;
 $('counter').replaceChildren();add($('counter'),'span',list.length+' 条');add($('counter'),'span','形变 · 骨骼 · 动作');
 for(const r of list){
  const b=add(g,'button');b.dataset.id=thumbKey(r);b.setAttribute('aria-pressed',current===r);
  const img=add(b,'img');img.loading='lazy';img.width=210;img.height=240;img.alt='';img.dataset.id=thumbKey(r);
  const name=translate(title(r));
  add(b,'b',name?name+' · '+title(r):title(r));
  add(b,'small',r.morphs+' 形 / '+r.bones+' 骨 / '+r.clips.length+' 动');
  b.title=r.provider+' · '+r.name;b.onclick=()=>open(r);
 }
 if(!list.length)add(g,'p','无匹配结果，试试清空搜索或筛选。');
 images();return list;
}
for(const [key,label] of Object.entries(labels)){
 const b=add(document.querySelector('nav'),'button',label);b.dataset.kind=key;
 b.onclick=()=>{kind=key;filters();const first=rows.find(r=>r.kind===kind);if(first)open(first)};
}
$('source').onchange=$('flag').onchange=()=>{const list=refresh();if(list.length&&!list.includes(current))open(list[0])};
$('search').oninput=refresh;
function channelName(k){return (translate(k)+' '+k).trim()}
function controls(){
 $('morphs').replaceChildren();
 const term=$('morphSearch').value.toLowerCase();
 const keys=stage.keys.filter(k=>channelName(k).toLowerCase().includes(term));
 for(const k of keys){
  const l=add($('morphs'),'label');l.title=k;add(l,'span',channelName(k));
  const val=add(l,'output'),s=add(l,'input');s.type='range';s.min=0;s.max=100;s.value=Math.round((face[k]||0)*100);val.value=s.value;
  s.oninput=()=>{face[k]=Number(s.value)/100;val.value=s.value;stage.setFace(face)};
 }
 if(!keys.length)add($('morphs'),'small','未找到这个通道');
}
function expressionUI(){
 $('mood').replaceChildren();$('morphSearch').value='';
 $('inspector').hidden=!stage.keys.length||current.provider==='MPFB';
 if($('inspector').hidden)return;
 const presets={'复位':{},'微笑':{AK_44_MouthSmileLeft:.9,AK_45_MouthSmileRight:.9,smile:1},'闭眼':{AK_09_EyeBlinkLeft:1,AK_10_EyeBlinkRight:1,lid:1},'惊讶':{AK_03_BrowInnerUp:1,AK_25_JawOpen:.6},'生气':{AK_01_BrowDownLeft:.9,AK_02_BrowDownRight:.9,angry:1}};
 for(const [name,values] of Object.entries(presets)){
  if(name!=='复位'&&!Object.keys(values).some(k=>stage.keys.includes(k)))continue;
  add($('mood'),'button',name).onclick=()=>{face={...initial,...values};stage.setFace(face);controls()};
 }
 controls();
}
$('morphSearch').oninput=controls;
function motionUI(index){
 $('clip').replaceChildren(new Option('静置姿势','-1'));
 asset.animations.forEach((clip,i)=>$('clip').add(new Option((translate(clip.name)+' '+clip.name).trim(),i)));
 $('clip').value=String(index);$('motion').hidden=!asset.animations.length;$('seek').value=0;
 $('play').textContent=index<0?'播放':'暂停';
}
function setClip(i){
 stage.play(asset.animations[i]);$('clip').value=String(i);$('play').textContent=i<0?'播放':'暂停';$('seek').value=0;
}
$('clip').onchange=()=>setClip(+ $('clip').value);
$('play').onclick=()=>{
 if(!stage.action){setClip(0);return}
 stage.action.paused=!stage.action.paused;$('play').textContent=stage.action.paused?'播放':'暂停';
};
$('seek').oninput=()=>{
 const f=Number($('seek').value)/1000;if(!stage.action)setClip(0);
 stage.action.paused=true;stage.action.time=f*Math.max(0,stage.action.getClip().duration-.00001);
 stage.render(performance.now(),0);$('seek').value=f*1000;$('play').textContent='播放';
};
function display(r,next,buffer){
 const {defaults,idle}=stage.load(next,r);
 asset=next;current=r;raw=buffer;face={...defaults};initial={...defaults};
 $('name').textContent=title(r);$('provider').textContent=r.provider+'  /  '+r.group;
 $('credit').hidden=r.provider!=='Rocketbox';
 $('stats').textContent=r.bones+' 骨骼  ·  '+r.morphs+' 形变  ·  '+asset.animations.length+' 动作';
 $('note').textContent=r.local?'只在本地预览，不上传、不打包。':r.provider==='Rocketbox'?'MIT · 已在 GLB 内嵌许可，分发时请保留。':r.provider==='MPFB'?'进入捏人工坊调整身材与五官。':!r.bones&&r.clips.length?'CC0 · 使用节点动画，无蒙皮骨架。':!r.clips.length?'CC0 · 保留原始静置姿势，未配动作。':'CC0 · 下载包含模型自带的全部动作。';
 if(r.refit)$('note').textContent+=' 已按胯高调整位移。';
 if(r.motion?.startsWith('mod'))$('note').textContent='CC0 · 18 段动作已从 UAL1 重定向，未做逐帧脚底锁定。';
 $('export').disabled=r.local||!raw;$('showBones').disabled=!r.bones;$('face').disabled=r.kind!=='人物';
 $('showBones').setAttribute('aria-pressed','false');
 motionUI(asset.animations.indexOf(idle));expressionUI();
 for(const btn of $('grid').children)btn.setAttribute('aria-pressed',btn.dataset.id===thumbKey(r));
 $('status').textContent='';$('viewerTitle').textContent=r.provider;
 if(!r.local)history.replaceState(null,'','#'+encodeURIComponent(thumbKey(r)));
}
async function open(r){
 const id=++seq;$('status').textContent='正在装配 '+r.name+'…';$('export').disabled=true;
 try{
  const buffer=await build(r,library);
  if(seq!==id)return;
  const next=await parseModel(buffer);
  if(seq!==id){clean(next.scene);return}
  localAsset=null;display(r,next,buffer);
 }catch(e){if(id===seq){$('status').textContent='加载未完成，点击重试 · '+e.message;console.error(e)}}
}
$('export').onclick=()=>{
 if(!raw||current.local)return;
 const b=Object.keys(face).length?setFace(raw,face):raw;
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([b],{type:'model/gltf-binary'}));a.download=current.provider+'-'+current.name+'.glb';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),20000);
};
$('full').onclick=()=>stage.fit();$('face').onclick=()=>stage.fit(true);
for(const [id,cb] of [['showBones',on=>stage.bones(on)],['spin',on=>stage.controls.autoRotate=on]]){
 $(id).onclick=()=>{const on=$(id).getAttribute('aria-pressed')!=='true';$(id).setAttribute('aria-pressed',on);cb(on)};
}
$('import').onclick=()=>$('file').click();
$('file').onchange=async()=>{
 const files=Array.from($('file').files);
 const file=files.find(f=>/\.(glb|fbx)$/i.test(f.name));if(!file){$('status').textContent='请选择一个 FBX 或 GLB 模型';return}
 const urls=new Map(files.filter(f=>/\.(png|jpe?g|webp|bmp)$/i.test(f.name)).map(f=>[f.name.toLowerCase(),URL.createObjectURL(f)]));
 let missing=false;
 const id=++seq;$('file').value='';$('status').textContent='正在读取本地模型…';
 try{
  const bytes=await file.arrayBuffer();
  const manager=new T.LoadingManager();
  manager.setURLModifier(url=>{
   if(/^(blob:|data:)/.test(url))return url;
   const key=decodeURIComponent(url).replaceAll(String.fromCharCode(92),'/').split('/').pop().toLowerCase();
   if(urls.has(key))return urls.get(key);
   if(!/\.fbx$/i.test(file.name))throw Error('请选择内嵌模型数据的 GLB，或同时选择纹理文件');
   missing=true;
   const tex=document.createElement('canvas');tex.width=tex.height=2;
   const ctx=tex.getContext('2d');ctx.fillStyle='#eee';ctx.fillRect(0,0,2,2);return tex.toDataURL();
  });
  let incoming;
  if(/\.fbx$/i.test(file.name)){
   const {FBXLoader}=await import('./loaders/loaders/FBXLoader.js');
   const scene=new FBXLoader(manager).parse(bytes,'');incoming={scene,animations:scene.animations||[]};
  }else if(/\.glb$/i.test(file.name)){
   const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
   const {MeshoptDecoder}=await import('./meshopt.js');
   incoming=await new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes,'');
  }else throw Error('请选择 GLB 或 FBX');
  if(seq!==id){clean(incoming.scene);return}
  let meshes=0,bones=0,morphs=0;
  incoming.scene.traverse(o=>{if(o.isMesh)meshes++;if(o.isBone)bones++;morphs=Math.max(morphs,o.morphTargetInfluences?.length||0)});
  if(!meshes){
   if(!localAsset||!incoming.animations.length)throw Error('请先导入带皮肤的角色，再导入同骨架动作');
   const names=new Set();localAsset.scene.traverse(n=>names.add(n.name));
   const ok=incoming.animations.filter(c=>c.tracks.length&&c.tracks.every(t=>names.has(T.PropertyBinding.parseTrackName(t.name).nodeName)));
   if(!ok.length)throw Error('动作骨骼名不匹配，需要重定向');
   const i=asset.animations.length;asset.animations.push(...ok);motionUI(i);setClip(i);$('status').textContent='已接入 '+ok.length+' 段本地动作';
   $('stats').textContent=current.bones+' 骨骼 · '+current.morphs+' 形变 · '+asset.animations.length+' 动作';
  }else{
   localAsset=incoming;display({local:true,provider:'本地',name:file.name,kind:'人物',group:'不上传',bones,morphs,clips:incoming.animations},incoming,null);
   if(missing)$('note').textContent='缺少外部贴图。可同时选择 FBX 和对应贴图文件。本地预览不会上传。';
  }
 }catch(e){$('status').textContent=e.message}finally{setTimeout(()=>urls.forEach(url=>URL.revokeObjectURL(url)),30000)}
};
new ResizeObserver(()=>stage.resize()).observe(document.querySelector('main'));
function tick(ms){
 requestAnimationFrame(tick);if(document.hidden)return;
 const a=stage.action;stage.render(ms,+$('speed').value);if(a&&!a.paused)$('seek').value=1000*a.time/a.getClip().duration;
}
let selected;try{selected=rows.find(r=>thumbKey(r)===decodeURIComponent(location.hash.slice(1)))}catch{}
kind=selected?.kind||kind;filters();requestAnimationFrame(tick);open(selected||rows[0]);
