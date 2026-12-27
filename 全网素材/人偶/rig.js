// These edits target the five GLBs packaged with this viewer. Their bind axes
// are aligned, and their animation samplers contain only local TR components.
import { Color, Euler, Quaternion, MathUtils } from 'three';

export const faces = {
  natural: ['自然', {}],
  smile: ['微笑', { BRW_Fun: .63, MTH_Fun: .84, MTH_Up: .24 }],
  joy: ['开怀', { BRW_Joy: .95, EYE_Joy: 1, MTH_Joy: .96 }],
  wink: ['眨眼', { EYE_Joy_L: 1, MTH_Fun: .85, BRW_Fun: .8 }],
  angry: ['生气', { EYE_Angry: .92, BRW_Angry: 1, MTH_Angry: .88 }],
  sad: ['难过', { EYE_Sorrow: .82, BRW_Sorrow: 1, MTH_Sorrow: .89 }],
  surprise: ['惊讶', { EYE_Surprised: .83, BRW_Surprised: 1, MTH_Surprised: .86 }],
  sleep: ['闭眼', { EYE_Close: 1, MTH_Up: .22 }]
};

export const sculpt = {
  EyeSize: '眼睛大小', EyeSpace: '眼距', EyeHeight: '眼睛高度', IrisSize: '虹膜大小',
  BrowHeight: '眉毛高度', NoseBridge: '鼻梁高度', MouthWidth: '嘴唇宽度',
  MouthHeight: '嘴唇高度', JawWidth: '下颌宽度', ChinLength: '下巴长度'
};
export const proportions = {
  height: '整体身高', head: '头部大小', shoulders: '肩宽', arms: '手臂长度',
  hands: '手掌大小', legs: '腿长', Waist: '腰围', HipWidth: '胯宽', CalfShape: '小腿围', SkirtFlare: '裙摆宽度'
};
export const angles = {
  lookX: ['视线左右', 12], lookY: ['视线上下', 10], yaw: ['转头', 40],
  pitch: ['低头', 22], roll: ['歪头', 22], spine: ['上身转向', 22],
  left: ['左臂外展', 45], right: ['右臂外展', 45], grip: ['手指弯曲', 30]
};
export const dyes = { hair: '发色', iris: '虹膜', cloth: '服装', jewel: '配饰' };
export const vowels = ['A', 'I', 'U', 'E', 'O'];
const neutralScalars = ['blinkL', 'blinkR', 'mouth', 'smirk', ...Object.keys(sculpt),
  ...Object.keys(angles), ...Object.keys(proportions)];
export function defaults() {
  return {
    ...Object.fromEntries(neutralScalars.map(k => [k, 0])),
    ...Object.fromEntries(Object.keys(dyes).map(k => [k, '#ffffff'])),
    face: 'smile', strength: 65, vowel: 'A', autoBlink: true
  };
}

// Discard unexpected keys and incorrect ranges even for locally saved presets.
export function readPreset(data) {
  const p = defaults();
  if (!data || typeof data !== 'object') return p;
  for (const k of neutralScalars.concat('strength')) {
    const min = ['strength', 'blinkL', 'blinkR', 'mouth'].includes(k) ? 0 : -100;
    const limit = angles[k]?.[1] ?? 100;
    if (Number.isFinite(data[k])) p[k] = MathUtils.clamp(Math.round(data[k]), Math.max(min, -limit), limit);
  }
  if (typeof data.face === 'string' && Object.hasOwn(faces, data.face)) p.face = data.face;
  if (vowels.includes(data.vowel)) p.vowel = data.vowel;
  if (typeof data.autoBlink === 'boolean') p.autoBlink = data.autoBlink;
  for (const k in dyes) {
    if (typeof data[k] === 'string' && /^#[0-9a-f]{6}$/i.test(data[k])) p[k] = data[k];
  }
  return p;
}

// Only inspect preset metadata. Never parse external meshes, scripts, URIs
// or animations from a user-selected file into the live scene.
export async function readEdits(file) {
  const header = new DataView(await file.slice(0, 20).arrayBuffer());
  const n = header.getUint32(12, true);
  if (header.getUint32(0, true) !== 0x46546c67 || header.getUint32(4, true) !== 2 ||
      header.getUint32(8, true) !== file.size || header.getUint32(16, true) !== 0x4e4f534a ||
      n > 2 * 1024 * 1024 || n + 20 > file.size) throw new Error('GLB header');
  const doc = JSON.parse(await file.slice(20, 20 + n).text());
  const preset = doc.asset?.extras?.lingrenDoll;
  if (preset?.version !== 1 || typeof preset.model !== 'string' || !preset.settings ||
      typeof preset.settings !== 'object' || Array.isArray(preset.settings)) throw new Error('No preset');
  return { model: preset.model, settings: readPreset(preset.settings) };
}

function weights(p, blink = 0) {
  const w = {};
  for (const k of [...Object.keys(sculpt), 'Waist', 'HipWidth', 'CalfShape', 'SkirtFlare']) {
    w[k] = p[k] / 100;
  }
  const l = Math.max(blink, p.blinkL / 100), r = Math.max(blink, p.blinkR / 100);
  const talk = p.mouth / 100;
  for (const [k, value] of Object.entries(faces[p.face][1])) {
    let v = p.strength / 100 * value;
    if (k.startsWith('MTH_')) v *= (1 - talk) * (1 - Math.abs(p.smirk) / 140);
    if (k.startsWith('EYE_')) v *= 1 - (k.endsWith('_L') ? l : Math.max(l, r));
    w[k] = v;
  }
  w.EYE_Close_L = l;
  w.EYE_Close_R = r;
  w['MTH_' + p.vowel] = talk;
  const lip = p.smirk < 0 ? 'MTH_Down' : 'MTH_Up';
  w[lip] = Math.min(1, (w[lip] || 0) + Math.abs(p.smirk) / 100);
  return w;
}

function dye(name, p) {
  if (/^(Hair|Fringe)/.test(name)) return p.hair;
  if (name === 'EyeIris') return p.iris;
  if (/^(Tops|Bottoms|Shoes)$/.test(name)) return p.cloth;
  if (/^(Ornaments|Embroidery)$/.test(name)) return p.jewel;
  return null;
}

function adjustments(p, bones) {
  const length = 1 + p.legs * .00075;
  const arms = 1 + p.arms * .00075;
  const scale = { Root: 1 + p.height * .0015, [bones.head]: 1 + p.head * .0011 };
  const offset = {};
  const rotate = {};
  function turn(name, x, y, z) {
    rotate[bones[name]] = new Quaternion().setFromEuler(
      new Euler(...[x, y, z].map(MathUtils.degToRad), 'YXZ')
    );
  }
  turn('head', p.pitch, p.yaw, p.roll);
  turn('chest', 0, p.spine, 0);
  for (const side of ['left', 'right']) {
    const sign = side === 'left' ? 1 : -1;
    scale[bones[side + 'UpperArm']] = arms;
    scale[bones[side + 'Hand']] = (1 + p.hands * .0012) / arms;
    scale[bones[side + 'UpperLeg']] = length;
    offset[bones[side + 'Shoulder']] = [p.shoulders * sign * .000115, 0, 0];
    turn(side + 'Eye', -p.lookY, p.lookX, 0);
    turn(side + 'UpperArm', 0, 0, sign * p[side]);
    for (const digit of ['Index', 'Middle', 'Ring', 'Little']) {
      for (const segment of ['Proximal', 'Intermediate', 'Distal']) {
        turn(side + digit + segment, 0, 0, -sign * p.grip * (segment === 'Distal' ? .62 : 1));
      }
    }
  }
  const legNodes = [bones.hips, bones.leftUpperLeg, bones.rightUpperLeg];
  function position(name, xyz) {
    const delta = offset[name];
    return xyz.map((v, i) => v * (legNodes.includes(name) && i === 1 ? length : 1) + (delta?.[i] || 0));
  }
  return { scale, rotate, position, length };
}

// Preview and export share the same functions for material, joint and morph edits.
// Sampling the source tracks from scratch avoids drift when scrubbing or pausing.
export function makeRig(gltf) {
  const root = gltf.scene.getObjectByName('Root');
  const names = root.userData.humanoid;
  const nodes = new Map(), meshes = [], shapes = new Set();
  gltf.scene.traverse(o => {
    if (o.isBone) nodes.set(o.name, { o, xyz: o.position.toArray() });
    if (o.isSkinnedMesh) {
      o.frustumCulled = false;
      const targets = Object.entries(o.morphTargetDictionary || {});
      for (const [k] of targets) shapes.add(k);
      meshes.push({ o, targets, color: o.material.color.clone() });
    }
  });
  const motions = gltf.animations.map(clip => ({
    name: clip.name,
    duration: clip.duration,
    tracks: clip.tracks.map(t => {
      const [name, prop] = t.name.split('.');
      return { name, prop, sample: t.createInterpolant(), node: nodes.get(name).o };
    })
  }));
  let params, edits;
  function update(p) {
    params = p;
    edits = adjustments(p, names);
    for (const [name, { o, xyz }] of nodes) {
      o.scale.setScalar(edits.scale[name] ?? 1);
      o.position.fromArray(edits.position(name, xyz));
    }
    for (const { o, color } of meshes) {
      const tint = dye(o.material.name, p);
      if (tint) o.material.color.copy(color).multiply(new Color(tint));
    }
  }
  function sample(motion, time, blink = 0) {
    for (const [name, { o, xyz }] of nodes) {
      o.quaternion.identity();
      if (name === names.hips) o.position.fromArray(edits.position(name, xyz));
    }
    for (const t of motion?.tracks ?? []) {
      const values = t.sample.evaluate(time);
      if (t.prop === 'position') t.node.position.fromArray(edits.position(t.name, values));
      else t.node.quaternion.fromArray(values);
    }
    for (const [name, q] of Object.entries(edits.rotate)) nodes.get(name).o.quaternion.multiply(q);
    const w = weights(params, blink);
    for (const { o, targets } of meshes) {
      for (const [k, i] of targets) o.morphTargetInfluences[i] = w[k] || 0;
    }
  }
  update(defaults());
  return { root, names, nodes, meshes, shapes, motions, sample, update,
    head: nodes.get(names.head).o, hips: nodes.get(names.hips).o };
}

// Keep the embedded images and morph buffers byte-for-byte. Only regenerate
// glTF JSON and patch the tightly packed, non-shared animation output arrays.
export function exportGLB(buffer, params) {
  const input = new DataView(buffer);
  const jsonLength = input.getUint32(12, true);
  const g = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLength)));
  g.asset.extras = { ...g.asset.extras,
    lingrenDoll: { version: 1, model: g.scenes[g.scene].name, settings: readPreset(params) }
  };
  const bin = buffer.slice(28 + jsonLength);
  const human = g.nodes.find(n => n.name === 'Root').extras.humanoid;
  const { scale, rotate, position } = adjustments(params, human);
  const w = weights(params);
  for (const n of g.nodes) {
    const name = n.name;
    if (scale[name] !== undefined) n.scale = Array(3).fill(scale[name]);
    if (rotate[name]) n.rotation = rotate[name].toArray();
    if (n.translation) n.translation = position(name, n.translation);
  }
  for (const mesh of g.meshes) {
    const keys = mesh.extras?.targetNames;
    if (keys) mesh.weights = keys.map(key => w[key] || 0);
  }
  for (const m of g.materials) {
    const tint = dye(m.name, params);
    if (!tint) continue;
    const pbr = m.pbrMetallicRoughness;
    const [r, g, b, alpha] = pbr.baseColorFactor || [1, 1, 1, 1];
    pbr.baseColorFactor = [...new Color(r, g, b).multiply(new Color(tint)).toArray(), alpha];
  }
  const q = new Quaternion();
  for (const anim of g.animations) {
    for (const c of anim.channels) {
      const { node, path } = c.target;
      const name = g.nodes[node].name;
      if (path === 'rotation' && !rotate[name]) continue;
      const a = g.accessors[anim.samplers[c.sampler].output];
      const view = g.bufferViews[a.bufferView];
      const width = path === 'rotation' ? 4 : 3;
      const data = new Float32Array(bin, (view.byteOffset || 0) + (a.byteOffset || 0), a.count * width);
      for (let i = 0; i < data.length; i += width) {
        if (path === 'rotation') q.fromArray(data, i).multiply(rotate[name]).normalize().toArray(data, i);
        if (path === 'translation') data.set(position(name, data.subarray(i, i + 3)), i);
      }
    }
  }
  const bytes = new TextEncoder().encode(JSON.stringify(g));
  const n = Math.ceil(bytes.length / 4) * 4;
  const output = new Uint8Array(28 + n + bin.byteLength);
  const header = new DataView(output.buffer);
  for (const [i, value] of [0x46546c67, 2, output.length, n, 0x4e4f534a].entries()) {
    header.setUint32(i * 4, value, true);
  }
  output.fill(32, 20, 20 + n);
  output.set(bytes, 20);
  header.setUint32(20 + n, bin.byteLength, true);
  header.setUint32(24 + n, 0x004e4942, true);
  output.set(new Uint8Array(bin), 28 + n);
  return output;
}
