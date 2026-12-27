import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// A two-band key light and a narrow, cool rim over the illustrated albedo.
// Keep the face almost flat so eye highlights and painted lashes stay intact.
function shade(material) {
  const name = material.name;
  if (/Eye|Brow|FaceMouth|Embroidery/.test(name)) return;
  const hair = /Hair|Fringe/.test(name), skin = name === 'Face' || name === 'Body';
  const jewelry = name === 'Ornaments';
  const weight = hair ? 1 : skin ? .38 : jewelry ? .23 : .76;
  material.customProgramCacheKey = () => 'cel_' + weight;
  material.onBeforeCompile = shader => {
    shader.uniforms.uKey = { value: weight };
    const vary = 'varying vec3 vShadeNormal;\n';
    shader.vertexShader = vary + shader.vertexShader.replace('#include <defaultnormal_vertex>',
      '#include <defaultnormal_vertex>\nvShadeNormal = normalize(transformedNormal);');
    shader.fragmentShader = vary + 'uniform float uKey;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
        vec3 n = normalize(vShadeNormal);
        if (!gl_FrontFacing) n = -n;
        float key = dot(n, normalize(vec3(-.56, .73, .45)));
        float band = .47 * smoothstep(-.32, .1, key) + .53 * smoothstep(.08, .14, key);
        vec3 shade = mix(vec3(.53,.53,.72), vec3(1.02,.99,1.), band);
        float rim = pow(1.0 - clamp(abs(n.z), 0., 1.), 3.2);
        float edge = smoothstep(-.35,.62, dot(n,vec3(.65,.68,-.25))) * rim;
        vec3 accent = edge * vec3(.26,.32,.5);
        if (uKey > .9) {
          float gloss = exp(-pow(abs(n.y - .34) * 9.0, 2.0));
          accent += vec3(.047,.038,.066) * gloss * (.35 + band * .65);
        }
        outgoingLight = mix(outgoingLight, outgoingLight * shade + accent, uKey);
        #include <opaque_fragment>`);
  };
}

export function styleCharacter(rig) {
  for (const { o } of rig.meshes) {
    const m = o.material;
    shade(m);
    if (m.map) m.map.anisotropy = 4;
    if (/FaceEyeline|FaceEyelash|FaceBrow|EyeHighlight/.test(m.name)) {
      o.renderOrder = 4;
      m.depthWrite = false;
    }
    if (!/^(Face|Tops|Body|Bottoms|Shoes|Hair\d+)$/.test(m.name)) continue;
    const ink = new T.MeshBasicMaterial({
      color: m.name === 'Face' ? 0x643749 : 0x20182f, side: T.BackSide,
      map: m.alphaTest ? m.map : null, alphaTest: m.alphaTest,
      polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1
    });
    const width = m.name === 'Face' ? .00085 : m.name.startsWith('Hair') ? .0008 : .0014;
    ink.customProgramCacheKey = () => 'ink_' + width;
    ink.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <skinning_vertex>',
        '#include <skinning_vertex>\ntransformed += normalize(objectNormal) * ' + width + ';');
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\ndiffuseColor.rgb = diffuse;');
    };
    const silhouette = new T.SkinnedMesh(o.geometry, ink);
    silhouette.bind(o.skeleton, o.bindMatrix);
    silhouette.morphTargetInfluences = o.morphTargetInfluences;
    silhouette.frustumCulled = false;
    silhouette.renderOrder = 1;
    o.parent.add(silhouette);
  }
}

export function disposeCharacter(scene) {
  const resources = new Set();
  scene.traverse(o => {
    if (o.geometry) resources.add(o.geometry);
    if (o.skeleton) resources.add(o.skeleton);
    if (o.material) {
      resources.add(o.material);
      if (o.material.map) resources.add(o.material.map);
    }
  });
  scene.removeFromParent();
  for (const r of resources) {
    if (r.isTexture) r.image?.close?.();
    r.dispose();
  }
}

function shadow() {
  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 p;
      void main(){p = uv - 0.5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);}`,
    fragmentShader: `varying vec2 p;
      void main(){float d = dot(p,p);
        gl_FragColor = vec4(.006,.01,.04,.78 * exp(-d * 22.));}`
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(1.45, .91), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -.004;
  return mesh;
}

export function makeStage(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(25, 1, .02, 35);
  const orbit = new OrbitControls(camera, canvas);
  orbit.enableDamping = true;
  orbit.dampingFactor = .11;
  orbit.enablePan = false;
  orbit.minPolarAngle = Math.PI * .27;
  orbit.maxPolarAngle = Math.PI * .58;
  orbit.minDistance = .56;
  orbit.maxDistance = 16;
  orbit.autoRotateSpeed = 1.25;
  const floor = shadow();
  const platform = canvas.closest('main')?.querySelector('.floor');
  const ground = new T.Vector3();
  let top = 0;
  scene.add(floor);
  let actor, rig, bones, framing, width, height, view = 'full', action = '';
  let fittedHeight = 1, cameraChanged = true;
  orbit.addEventListener('change', () => { cameraChanged = true; });
  const lastFocus = new T.Vector3();
  function characterHeight() {
    const { nodes, names, root, head } = rig;
    const legGain = (nodes.get(names.leftUpperLeg).o.scale.y - 1) * nodes.get(names.hips).xyz[1];
    const headGain = (head.scale.y - 1) * (framing.height - framing.neck);
    return (framing.height + legGain + headGain) * root.scale.y;
  }
  const eyeLine = new T.Vector3(), subject = new T.Vector3();

  function focus() {
    if (!rig) return;
    const h = characterHeight();
    rig.head.getWorldPosition(eyeLine);
    if (view === 'full') {
      subject.set(0, h * .487, 0);
    } else {
      subject.copy(eyeLine);
      subject.y += (view === 'face' ? framing.face : -.105) * rig.root.scale.y;
    }
  }
  // Reserve more horizontal space for the blade and spread arms on tall screens.
  function widthFactor(id) {
    if (id === 'rest') return 1.14;
    if (id === 'Sword_Idle' || id === 'Sword_Block') return 1.34;
    if (id.startsWith('Sword_')) return 1.83;
    if (id === 'Dance_Loop' || id.startsWith('Spell_')) return .94;
    return .58;
  }
  function setMotion(name) {
    const reframe = widthFactor(action) !== widthFactor(name);
    action = name;
    if (reframe && view === 'full') frame();
  }
  function frame(key = view) {
    cameraChanged = true;
    view = key;
    canvas.closest('main')?.classList.toggle('zoomed', key !== 'full');
    if (!rig || !width) return;
    focus();
    const total = fittedHeight = characterHeight();
    const span = view === 'full' ? total * Math.max(1.126, widthFactor(action) / camera.aspect) :
      (view === 'face' ? Math.max(framing.close * 1.16, .438 / camera.aspect) :
        Math.max(total * .62, .842 / camera.aspect)) * (view === 'face' ? rig.head.scale.y * rig.root.scale.y : 1);
    const distance = span / (2 * Math.tan(T.MathUtils.degToRad(camera.fov * .5)));
    const dir = new T.Vector3(.125, view === 'full' ? .088 : .015, 1).normalize();
    camera.position.copy(subject).addScaledVector(dir, distance);
    orbit.target.copy(subject);
    lastFocus.copy(subject);
    orbit.update();
  }
  function resize() {
    top = canvas.parentElement.offsetTop;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2, 2400 / Math.max(width, height)));
    renderer.setSize(width, height, false);
    frame();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  function mount(gltf, newRig, info) {
    if (actor) {
      disposeCharacter(actor);
      bones.removeFromParent();
      bones.dispose();
    }
    rig = newRig;
    actor = gltf.scene;
    framing = info;
    styleCharacter(rig);
    scene.add(actor);
    bones = new T.SkeletonHelper(rig.root);
    bones.material.depthTest = false;
    bones.material.depthWrite = false;
    bones.material.transparent = true;
    bones.renderOrder = 8;
    bones.visible = false;
    const colors = bones.geometry.attributes.color;
    for (let i = 0; i < colors.count; i++) {
      colors.setXYZ(i, ...(i % 2 ? [.28,.84,1] : [1,.69,.22]));
    }
    scene.add(bones);
    frame();
  }
  function draw(dt, overlay, poseChanged = true) {
    if (!actor || !width || !height) return;
    const showBones = bones.visible !== overlay;
    bones.visible = overlay;
    if (poseChanged && (view !== 'full' || Math.abs(characterHeight() - fittedHeight) > .00001)) {
      focus();
      const h = characterHeight();
      const resize = view === 'full' ? h / fittedHeight : 1;
      camera.position.sub(lastFocus).multiplyScalar(resize).add(subject);
      fittedHeight = h;
      orbit.target.copy(subject);
      lastFocus.copy(subject);
    }
    orbit.update(dt);
    // Keep inertia and rotation responsive without repainting a paused pose.
    if (!poseChanged && !cameraChanged && !showBones) return;
    renderer.render(scene, camera);
    if (platform && view === 'full' && cameraChanged) {
      ground.set(0, 0, 0).project(camera);
      platform.style.setProperty('--ground', Math.round(top + height * (.5 - ground.y / 2)) + 'px');
    }
    cameraChanged = false;
  }
  return { mount, frame, draw, orbit, setMotion };
}
