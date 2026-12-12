import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { rootDistance, sampleDistance, type MotionCurve } from "./walk";

type RestClip = "Wave" | "Idle" | "Sit";
type StageState = { active: boolean; clip: RestClip; interrupt: boolean };
type Options = {
  host: HTMLElement; modelUrl: string; dracoPath: string; basisPath?: string;
  entranceWalk: boolean; onReady: () => void; onError: () => void; onTravel: (moving: boolean) => void;
};
export type Engine = { setState: (state: StageState) => void; dispose: () => void };

function disposeTree(root: THREE.Object3D) {
  const gs = new Set<THREE.BufferGeometry>(), ms = new Set<THREE.Material>();
  const ts = new Set<THREE.Texture>(), bs = new Set<ImageBitmap>(), ss = new Set<THREE.Skeleton>();
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh) return;
    gs.add(m.geometry);
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      if (!mat) continue;
      ms.add(mat);
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture) ts.add(v);
    }
    if ((m as THREE.SkinnedMesh).isSkinnedMesh) ss.add((m as THREE.SkinnedMesh).skeleton);
  });
  ss.forEach((s) => s.dispose());
  ts.forEach((t) => {
    if (typeof ImageBitmap !== "undefined" && t.image instanceof ImageBitmap) bs.add(t.image);
    t.dispose();
  });
  bs.forEach((b) => b.close());
  ms.forEach((m) => m.dispose());
  gs.forEach((g) => g.dispose());
}

export function mountStage(o: Options): Engine {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.setAttribute("aria-hidden", "true");
  o.host.append(renderer.domElement);

  const scene = new THREE.Scene();
  const halfHeight = .62;
  const camera = new THREE.OrthographicCamera(-1, 1, halfHeight, -halfHeight, .1, 14);
  camera.position.set(0, 1.09, 4.4);
  camera.lookAt(0, .57, 0);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, .04);
  scene.environment = environment.texture;
  scene.environmentIntensity = .82;
  room.dispose(); pmrem.dispose();

  const key = new THREE.DirectionalLight(0xffedd4, 2.3);
  key.position.set(-2.4, 3.5, 3.3);
  const rim = new THREE.DirectionalLight(0xdbebff, 1.25);
  rim.position.set(2, 2, -3);
  scene.add(key, rim, new THREE.HemisphereLight(0xfffaf2, 0x77644b, .40));

  const group = new THREE.Group();
  scene.add(group);
  // One grounded alpha stamp, no additional shadow-map pass.
  const stamp = document.createElement("canvas");
  stamp.width = stamp.height = 64;
  const ctx = stamp.getContext("2d")!;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 31);
  gradient.addColorStop(0, "rgba(20,41,30,.34)");
  gradient.addColorStop(.52, "rgba(20,41,30,.13)");
  gradient.addColorStop(1, "rgba(25,36,29,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(.48, .42),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(stamp), transparent: true, depthWrite: false, toneMapped: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -.012;
  group.add(shadow);
  // Optional dedicated stool beside the ground contact point, never in the header.
  // Author Sit so the hips meet the .46-high seat in normalized stage units.
  const stool = new THREE.Group();
  const walnut = new THREE.MeshStandardMaterial({ color: 0x624336, roughness: .75 });
  const pad = new THREE.MeshStandardMaterial({ color: 0x203d2f, roughness: .83 });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m = walnut) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z); stool.add(mesh);
  };
  box(.36, .055, .32, 0, .433, -.11, pad);
  for (const x of [-.14, .14]) for (const z of [-.23, .01]) box(.022, .42, .022, x, .21, z);
  stool.visible = false;
  group.add(stool);
  const loader = new GLTFLoader();
  const draco = new DRACOLoader().setDecoderPath(o.dracoPath).setWorkerLimit(1);
  loader.setDRACOLoader(draco);
  const ktx = o.basisPath ? new KTX2Loader().setTranscoderPath(o.basisPath).setWorkerLimit(1).detectSupport(renderer) : undefined;
  if (ktx) loader.setKTX2Loader(ktx);

  let disposed = false, lost = false, frame = 0, previous = 0, halfWidth = 1, dock = .7, scale = 1;
  let state: StageState = { active: false, clip: "Idle", interrupt: false };
  let model: THREE.Object3D | undefined, mixer: THREE.AnimationMixer | undefined;
  let current: THREE.AnimationAction | undefined;
  const clips = new Map<string, THREE.AnimationClip>();
  let curve: MotionCurve | undefined;
  let entrance: { time: number; from: number } | undefined;
  const active = () => !!model && state.active && !disposed && !lost && !document.hidden;

  function resize() {
    const w = o.host.clientWidth, h = o.host.clientHeight;
    if (!w || !h) return;
    halfWidth = halfHeight * w / h;
    camera.left = -halfWidth; camera.right = halfWidth;
    camera.updateProjectionMatrix();
    if (entrance) finishTravel();
    dock = Math.max(0, halfWidth - 60 * (2 * halfHeight / h));
    group.position.x = dock;
    renderer.setSize(w, h, false);
    if (active() && !frame) renderer.render(scene, camera);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(o.host);
  resize();

  function play(name: string, immediate = false) {
    if (!mixer || !model) return;
    stool.visible = name === "Sit" && clips.has("Sit");
    shadow.scale.setScalar(stool.visible ? 1.25 : 1);
    const clip = clips.get(name) ?? clips.get("Idle");
    if (!clip) return;
    const action = mixer.clipAction(clip, model);
    if (action === current) return;
    const old = current;
    action.reset().setEffectiveWeight(1).setEffectiveTimeScale(1);
    if (name === "Wave") action.setLoop(THREE.LoopOnce, 1);
    else action.setLoop(THREE.LoopRepeat, Infinity);
    action.clampWhenFinished = name === "Wave";
    if (immediate) old?.stop();
    else old?.fadeOut(.3);
    if (!immediate && old) action.fadeIn(.3);
    action.play();
    current = action;
  }
  function finishTravel() {
    if (!entrance) return;
    entrance = undefined;
    group.rotation.y = 0;
    group.position.x = dock;
    play(state.clip);
    o.onTravel(false);
  }
  function tick(t: number) {
    frame = 0;
    if (!active()) { previous = 0; return; }
    const dt = previous ? Math.min(.05, (t - previous) / 1000) : 0;
    previous = t;
    if (entrance && curve && mixer) {
      entrance.time = Math.min(curve.duration, entrance.time + dt);
      if (current) { current.time = entrance.time; mixer.update(0); }
      // No CSS time or distance. Pose and displacement use the same sample.
      group.position.x = entrance.from + sampleDistance(curve, entrance.time) * scale;
      if (entrance.time >= curve.duration) finishTravel();
    } else mixer?.update(dt);
    renderer.render(scene, camera);
    if (active() && !frame) frame = requestAnimationFrame(tick);
  }
  function sync() {
    if (active() && !frame) frame = requestAnimationFrame(tick);
    if (!active()) {
      if (frame) cancelAnimationFrame(frame);
      frame = 0; previous = 0;
    }
  }
  const visibility = () => { previous = 0; sync(); };
  const onLost = (e: Event) => { e.preventDefault(); lost = true; sync(); o.onError(); };
  document.addEventListener("visibilitychange", visibility);
  renderer.domElement.addEventListener("webglcontextlost", onLost);

  loader.loadAsync(o.modelUrl).then((asset) => {
    if (disposed) { disposeTree(asset.scene); return; }
    model = asset.scene;
    group.add(model);
    model.updateMatrixWorld(true);
    const raw = new THREE.Box3().setFromObject(model);
    const center = raw.getCenter(new THREE.Vector3()), height = raw.max.y - raw.min.y;
    if (!Number.isFinite(height) || height < .01) throw new Error("Invalid Shafi bounds");
    scale = .96 / height;
    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, -raw.min.y * scale + .018, -center.z * scale);
    for (const c of asset.animations) clips.set(c.name, c.clone());
    if (!clips.has("Idle") || !clips.has("Wave")) throw new Error("Shafi GLB requires Idle and Wave clips");
    mixer = new THREE.AnimationMixer(model);
    resize();

    const walk = clips.get("Walk");
    const root = walk?.tracks.find((t) => t.name === "ShafiTravel.position" && t.getInterpolation() === THREE.InterpolateLinear);
    if (o.entranceWalk && walk && root && model.getObjectByName("ShafiTravel")) {
      curve = rootDistance(root.times, root.values, walk.duration);
      const run = curve ? curve.distance * scale : 0;
      if (curve && run >= .18 && dock - run >= -halfWidth + .33 && !state.interrupt) {
        // Zero only the exported planar translation, preserving root Y and joint animation.
        const v = root.values;
        for (let i = 3; i < v.length; i += 3) { v[i] = v[0]; v[i + 2] = v[2]; }
        entrance = { time: 0, from: dock - run };
        group.rotation.y = Math.PI / 2;
        group.position.x = entrance.from;
        current = mixer.clipAction(walk, model);
        current.reset().setLoop(THREE.LoopOnce, 1);
        current.clampWhenFinished = true;
        current.play();
        current.paused = true;
        mixer.update(0);
        o.onTravel(true);
      }
    }
    if (!entrance) play(state.clip, true);
    o.onReady();
    sync();
  }).catch(() => {
    if (disposed) return;
    lost = true; sync(); o.onError();
  });
  return {
    setState(s) {
      state = s;
      if (s.interrupt && entrance) finishTravel();
      if (!entrance && s.active) play(s.clip);
      sync();
    },
    dispose() {
      if (disposed) return;
      disposed = true; sync();
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      renderer.domElement.removeEventListener("webglcontextlost", onLost);
      mixer?.stopAllAction();
      if (model) mixer?.uncacheRoot(model);
      disposeTree(group); environment.dispose(); draco.dispose(); ktx?.dispose();
      renderer.dispose(); renderer.domElement.remove();
    },
  };
}
