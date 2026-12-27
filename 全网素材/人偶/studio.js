import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeStage, disposeCharacter } from './render.js';
import {
  faces, sculpt, angles, proportions, dyes, vowels, defaults, readPreset, readEdits, makeRig, exportGLB
} from './rig.js';

const cast = {
  Yoru:  { name:'夜铃', neck:1.422, accent:'#8777bd', height:1.67, face:.046, close:.498 },
  Fleur: { name:'绯樱', neck:1.497, accent:'#b6729c', height:1.75, face:.054, close:.510 },
  Nova:  { name:'星弦', neck:1.466, accent:'#4987ac', height:1.72, face:.055, close:.527 },
  Kite:  { name:'凌风', neck:1.545, accent:'#547eac', height:1.81, face:.057, close:.52 },
  Mori:  { name:'森芽', neck:1.191, accent:'#528f87', height:1.59, face:.064, close:.584 }
};
const groups = {
  日常: { Poise_Loop:'自然呼吸', Wave_Loop:'挥手致意', Idle_Talking_Loop:'交谈', Yes:'点头',
    Idle_No_Loop:'摇头', Interact:'互动', Dance_Loop:'舞步' },
  移动: { Walk_Loop:'行走', Walk_Formal_Loop:'正步', Jog_Fwd_Loop:'慢跑', Sprint_Loop:'冲刺' },
  战斗: { Idle_Loop:'战斗待机', Spell_Simple_Idle_Loop:'法术蓄力', Spell_Simple_Shoot:'施法',
    Sword_Idle:'持剑待机', Sword_Block:'格挡', Sword_Attack:'横斩', Sword_Regular_Combo:'三连斩',
    Punch_Jab:'刺拳', Punch_Cross:'直拳', Hit_Chest:'胸部受击', Hit_Head:'头部受击' }
};
const $ = id => document.getElementById(id);
const loader = new GLTFLoader();
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const library = new Map();
const key = id => 'mygame.doll-atelier.v1.' + id;
let stage, rig, source, current, request, elapsed = 0, playing = !reduced;
let overlay = false, clock = 0, motion, speed = 1, frame = 'full';
let params = defaults(), messageTimer, dragging = false, dirty = true;

function inform(message) {
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => $('toast').classList.remove('show'), 2600);
}
function pressed(parent, field, value) {
  for (const b of parent.querySelectorAll('button')) {
    b.setAttribute('aria-pressed', String(b.dataset[field] === value));
  }
}
function fill(input) {
  const fraction = (Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min));
  input.style.setProperty('--fill', fraction * 100 + '%');
}
function group(label) {
  const row = document.createElement('div');
  row.className = 'label';
  const title = document.createElement('h3');
  title.textContent = label;
  row.append(title);
  return row;
}
function slider(id, label, max = 100, min = -max, unit = '%') {
  const row = document.createElement('label');
  row.className = 'range';
  row.innerHTML = '<span>' + label + '</span><input type="range"><output></output>';
  const input = row.querySelector('input');
  Object.assign(input, { min, max, id });
  input.dataset.param = id;
  input.dataset.unit = unit;
  input.setAttribute('aria-label', label);
  input.oninput = () => {
    dirty = true;
    params[id] = Number(input.value);
    if (id === 'strength' && params.face === 'natural') {
      params.face = 'smile';
      pressed($('faces'), 'face', 'smile');
    }
    displayValue(input);
    rig?.update(params);
  };
  return row;
}
function displayValue(input) {
  const value = params[input.dataset.param];
  input.value = String(value);
  input.nextElementSibling.value = value + input.dataset.unit;
  fill(input);
}
function syncPanel() {
  dirty = true;
  $('SkirtFlare').previousElementSibling.textContent = current === 'Nova' ? '侧甲宽度' : '裙摆宽度';
  $('SkirtFlare').setAttribute('aria-label', $('SkirtFlare').previousElementSibling.textContent);
  for (const input of document.querySelectorAll('input[data-param]')) {
    input.parentElement.hidden = input.id === 'SkirtFlare' && !rig?.shapes.has('SkirtFlare');
    displayValue(input);
  }
  for (const name in dyes) $(name + 'Dye').value = params[name];
  $('autoBlink').checked = params.autoBlink;
  pressed($('faces'), 'face', params.face);
  pressed($('vowels'), 'vowel', params.vowel);
  rig?.update(params);
}
function setView(mode) {
  frame = mode;
  stage?.frame(mode);
  pressed($('camera'), 'frame', mode);
}
function showPage(page) {
  for (const el of $('scroll').children) el.hidden = el.id !== page;
  $('scroll').scrollTop = 0;
  pressed($('tabs'), 'page', page);
  if (page === 'face') setView('face');
  if (page === 'body' || page === 'pose') setView('full');
}
function buildControls() {
  for (const [id, who] of Object.entries(cast)) {
    const b = document.createElement('button');
    b.className = 'actor';
    b.dataset.id = id;
    b.title = who.name;
    b.setAttribute('aria-label', who.name);
    b.style.setProperty('--wash', who.accent + '84');
    b.innerHTML = '<i><img src="./portraits/' + id + '.webp" alt=""></i><span>' + who.name + '</span>';
    b.onclick = () => load(id);
    $('roster').append(b);
  }
  for (const [id, [label]] of Object.entries(faces)) {
    const button = document.createElement('button');
    button.className = 'face';
    button.dataset.face = id;
    button.innerHTML = '<img alt=""><span>' + label + '</span>';
    button.onclick = () => {
      params.face = id;
      params.strength = id === 'natural' ? 0 : 100;
      params.blinkL = params.blinkR = params.mouth = params.smirk = 0;
      syncPanel();
    };
    $('faces').append(button);
  }
  $('strengthRow').append(slider('strength', '表情强度', 100, 0));
  $('autoBlink').onchange = e => { params.autoBlink = e.target.checked; };
  for (const vowel of vowels) {
    const button = document.createElement('button');
    button.textContent = button.dataset.vowel = vowel;
    button.onclick = () => {
      params.vowel = vowel;
      if (!params.mouth) params.mouth = 72;
      syncPanel();
    };
    $('vowels').append(button);
  }
  $('features').append(slider('mouth', '发音强度', 100, 0), slider('smirk', '嘴角'),
    slider('blinkL', '闭左眼', 100, 0), slider('blinkR', '闭右眼', 100, 0));
  for (const [k, text] of Object.entries(sculpt)) {
    if (k === 'EyeSize' || k === 'NoseBridge') $('face').append(group(k === 'EyeSize' ? '眉眼' : '五官轮廓'));
    $('face').append(slider(k, text));
  }
  $('body').append(group('颜色叠加'));
  const colors = document.createElement('div');
  colors.id = 'colors';
  for (const [key, name] of Object.entries(dyes)) {
    const label = document.createElement('label');
    label.className = 'dye';
    label.textContent = name;
    const tint = document.createElement('input');
    Object.assign(tint, { type: 'color', id: key + 'Dye', value: '#ffffff' });
    tint.oninput = () => { dirty = true; params[key] = tint.value; rig?.update(params); };
    label.append(tint);
    colors.append(label);
  }
  const note = document.createElement('p');
  note.className = 'tip';
  note.textContent = '选择浅色给原材质染色。选择白色恢复原色。';
  $('body').append(colors, note, group('身体比例'));
  for (const [k, label] of Object.entries(proportions)) $('body').append(slider(k, label));
  const head = group('关节偏移');
  const bones = $('bones').cloneNode(true);
  bones.id = 'rigButton';
  bones.className = '';
  bones.append('显示骨骼');
  head.append(bones);
  $('pose').append(head);
  for (const [k, [label, limit]] of Object.entries(angles)) {
    if (k === 'spine') $('pose').append(group('躯干与手臂'));
    $('pose').append(slider(k, label, limit, -limit, '°'));
  }
  const tip = document.createElement('p');
  tip.className = 'tip';
  tip.textContent = '角度叠加在每一段动作上。暂停播放或选择 T 形站姿，可以更方便地微调关节。';
  $('pose').append(tip);
  for (const [groupName, clips] of Object.entries(groups)) {
    const group = document.createElement('optgroup');
    group.label = groupName;
    for (const [id, label] of Object.entries(clips)) group.append(new Option(label, id));
    $('motion').append(group);
  }
  $('motion').append(new Option('T 形站姿', 'rest'));
  for (const t of $('tabs').children) t.onclick = () => showPage(t.dataset.page);
  for (const btn of $('camera').children) btn.onclick = () => setView(btn.dataset.frame);
  $('bones').onclick = $('rigButton').onclick = () => {
    overlay = !overlay;
    for (const el of [$('bones'), $('rigButton')]) el.setAttribute('aria-pressed', String(overlay));
  };
  $('turn').onclick = () => {
    if (!stage) return;
    stage.orbit.autoRotate = !stage.orbit.autoRotate;
    $('turn').setAttribute('aria-pressed', String(stage.orbit.autoRotate));
  };
  $('motion').onchange = () => {
    elapsed = 0;
    chooseMotion();
    if (motion) setPlaying(true);
  };
  $('play').onclick = () => setPlaying(!playing);
  $('seek').oninput = e => {
    elapsed = (motion?.duration || 0) * Number(e.target.value) / 1000;
    progress();
  };
  $('seek').onpointerdown = e => { dragging = true; e.target.setPointerCapture(e.pointerId); };
  $('seek').onlostpointercapture = () => { dragging = false; };
  $('speed').onchange = e => { speed = Number(e.target.value); };
  $('export').onclick = download;
  $('restore').onclick = () => $('presetFile').click();
  $('presetFile').onchange = async e => {
    const [file] = e.target.files;
    e.target.value = '';
    if (!file) return;
    const active = request;
    try {
      const { model, settings } = await readEdits(file);
      if (request !== active) return;
      if (!Object.hasOwn(cast, model)) throw new Error('Unknown model');
      if (model !== current) return load(model, settings);
      library.set(model, settings);
      params = settings;
      syncPanel();
      setView(frame);
      inform('已读回' + cast[model].name + '的参数，点击保存可记在此浏览器');
    } catch {
      inform('请选择从本工坊导出的 GLB 文件');
    }
  };
  $('save').onclick = () => {
    if (!current) return;
    try {
      localStorage.setItem(key(current), JSON.stringify(params));
      inform('已将' + cast[current].name + '的参数保存在此浏览器');
    } catch { inform('浏览器禁止本地存储，仍可导出 GLB'); }
  };
  $('reset').onclick = () => {
    if (!current) return;
    params = defaults();
    library.set(current, params);
    syncPanel();
    setView(frame);
    inform('已重置当前人偶，点击保存可覆盖旧参数');
  };
}
// The prop stays outside the avatar file. Reparent it before the old rig
// is disposed so that switching avatars never disposes the shared blade.
let blade, bladeRequest;
function showBlade() {
  if (!rig || !motion?.name.startsWith('Sword_')) {
    blade?.removeFromParent();
    return;
  }
  if (!blade) {
    if (!bladeRequest) {
      bladeRequest = loader.loadAsync('./Aster.glb').then(gltf => {
        blade = gltf.scene;
        showBlade();
      }).catch(() => {
        bladeRequest = null;
        inform('预览佩剑加载失败，仍可检查手部动作');
      });
    }
    return;
  }
  const hand = rig.nodes.get(rig.names.rightHand).o;
  const length = Math.abs(rig.nodes.get(rig.names.rightMiddleProximal).xyz[0]);
  blade.rotation.set(Math.PI / 2, 0, 0);
  blade.position.set(-length * .86, -length * .30, .004);
  blade.scale.setScalar(length / .069 * .9);
  hand.add(blade);
  dirty = true;
}
function chooseMotion() {
  motion = rig?.motions.find(m => m.name === $('motion').value);
  for (const id of ['play', 'speed', 'seek']) $(id).disabled = !motion;
  stage?.setMotion(motion?.name || 'rest');
  showBlade();
  progress();
}
function setPlaying(on) {
  dirty = true;
  playing = on;
  const text = on ? '暂停' : '播放';
  $('play').title = text;
  $('play').setAttribute('aria-label', text);
  $('play').querySelector('use').setAttribute('href', on ? '#i-pause' : '#i-play');
}
function progress() {
  dirty = true;
  const t = motion?.duration || 0;
  $('seek').value = t ? String(elapsed / t * 1000) : '0';
  fill($('seek'));
  $('time').textContent = elapsed.toFixed(1) + ' / ' + t.toFixed(1) + 's';
}
function download() {
  if (!source || !current) return;
  const data = exportGLB(source, params);
  const url = URL.createObjectURL(new Blob([data], { type: 'model/gltf-binary' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = current + '-custom.glb';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  inform('GLB 含当前造型、手动表情和全部动作');
}
function fail(id, reason) {
  $('loading').hidden = false;
  $('loading').classList.add('error');
  $('notice').textContent = reason;
  $('fallback').href = './models/' + id + '.glb';
  $('fallback').hidden = $('retry').hidden = false;
  $('retry').onclick = () => stage ? load(id) : location.reload();
  $('export').disabled = true;
}
async function load(id, restored) {
  request?.abort();
  const ticket = request = new AbortController();
  const info = cast[id];
  pressed($('roster'), 'id', id);
  $('loading').hidden = false;
  $('loading').classList.remove('error');
  $('notice').textContent = '正在载入' + info.name + '…';
  $('export').disabled = true;
  $('fallback').hidden = $('retry').hidden = true;
  $('panel').inert = $('player').inert = true;
  $('character').style.visibility = 'hidden';
  if (!stage) return fail(id, '需要 WebGL 2 才能在线预览，可直接下载模型。');
  try {
    const response = await fetch('./models/' + id + '.glb', { signal: ticket.signal });
    if (!response.ok) throw new Error(String(response.status));
    const bytes = await response.arrayBuffer();
    if (ticket.signal.aborted) return;
    const gltf = await loader.parseAsync(bytes, '');
    if (ticket.signal.aborted) return disposeCharacter(gltf.scene);
    const next = makeRig(gltf);
    if (restored) library.set(id, restored);
    if (!library.has(id)) {
      let saved;
      try { saved = JSON.parse(localStorage.getItem(key(id))); } catch {}
      const settings = readPreset(saved);
      if (!saved && reduced) settings.autoBlink = false;
      library.set(id, settings);
    }
    current = id;
    rig = next;
    params = library.get(id);
    source = bytes;
    $('name').textContent = info.name;
    $('latin').textContent = id.toUpperCase();
    $('stats').textContent = rig.nodes.size + ' 关节　·　' + rig.shapes.size + ' 形变　·　' + rig.motions.length + ' 动作';
    document.documentElement.style.setProperty('--accent', info.accent);
    for (const b of $('faces').children) b.querySelector('img').src = './portraits/' + id + '-' + b.dataset.face + '.webp';
    syncPanel();
    chooseMotion();
    rig.sample(motion, elapsed);
    stage.mount(gltf, rig, info);
    stage.draw(0, overlay);
    $('character').style.visibility = 'visible';
    $('loading').hidden = true;
    $('export').disabled = false;
    $('panel').inert = $('player').inert = false;
    if (restored) inform('已读回' + info.name + '的参数，点击保存可记在此浏览器');
  } catch (error) {
    if (ticket.signal.aborted) return;
    console.error(error);
    fail(id, '人偶加载失败。可以重试，或下载原始 GLB。');
  }
}
let last = 0;
function animate(ms) {
  requestAnimationFrame(animate);
  const dt = Math.min(.1, (ms - last) / 1000);
  last = ms;
  if (!rig || !$('loading').hidden || document.hidden) return;
  if (playing && !dragging && motion) {
    clock += dt;
    elapsed = (elapsed + dt * speed) % motion.duration;
    progress();
  }
  const phase = clock % 3.83;
  const blink = params.autoBlink && playing && !dragging && motion ?
    Math.max(0, 1 - Math.abs(phase - 3.13) / .095) : 0;
  if (dirty) rig.sample(motion, elapsed, blink);
  stage.draw(dt, overlay, dirty);
  dirty = false;
}
function sky() {
  const rings = $('stars');
  for (let i = 0; i < 16; i++) {
    const mark = document.createElementNS(rings.namespaceURI, 'path');
    mark.setAttribute('d', i % 4 ? 'M300 22v13M297 28h6' : 'M300 8L305 28 300 48 295 28Z M284 28h32');
    mark.setAttribute('transform', 'rotate(' + i * 22.5 + ' 300 300)');
    rings.append(mark);
  }
  for (let i = 0; i < 96; i++) {
    const star = document.createElement('i');
    star.className = i % 9 ? 'spark' : 'spark cross';
    star.style.setProperty('--x', (i * 73.22 + 6) % 100 + '%');
    star.style.setProperty('--y', (i * i * 3.97 + i * 21.1 + 13) % 100 + '%');
    star.style.setProperty('--w', 1 + i % 3 * .65 + 'px');
    star.style.setProperty('--a', .18 + .06 * (i % 7));
    document.querySelector('.sky').append(star);
  }
}
buildControls();
sky();
setPlaying(playing);
try { stage = makeStage($('character')); } catch (error) { console.error(error); }
const initial = new URLSearchParams(location.search).get('model');
load(Object.hasOwn(cast, initial) ? initial : 'Yoru');
requestAnimationFrame(animate);
