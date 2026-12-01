import { createSpeech } from "./speech.js";
import { createSoundPlayer } from "./modules/audio.js";
import { bindGameControls } from "./modules/controls.js";
import {
  applyHeroMaterials,
  collectHeroBindQuaternions,
  removeHeroRootMotion,
} from "./modules/hero-model-utils.js";
import * as THREE from "./vendor/three.module.js";
import { GLTFLoader } from "./vendor/GLTFLoader.js";
import { clone as cloneSkeleton } from "./vendor/utils/SkeletonUtils.js";
const GAME_VERSION = "1.1.8";
document.getElementById("gameVersionHud").textContent = document.getElementById(
  "gameVersionMenu",
).textContent = "Version " + GAME_VERSION;
try {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x66bde3);
  scene.fog = new THREE.Fog(0x66bde3, 120, 240);
  const camera = new THREE.PerspectiveCamera(
    55,
    innerWidth / innerHeight,
    0.1,
    400,
  );
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.body.prepend(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xe5f8ff, 0x6f7891, 1.45));
  const sun = new THREE.DirectionalLight(0xffffff, 1.65);
  sun.position.set(-30, 60, 20);
  scene.add(sun);
  const mat = (c) => new THREE.MeshToonMaterial({ color: c });
  const webCanvas = document.createElement("canvas");
  webCanvas.width = 256;
  webCanvas.height = 256;
  const webCtx = webCanvas.getContext("2d");
  webCtx.fillStyle = "#e42938";
  webCtx.fillRect(0, 0, 256, 256);
  webCtx.strokeStyle = "#591d32";
  webCtx.lineWidth = 3;
  for (let x = 0; x <= 256; x += 32) {
    webCtx.beginPath();
    webCtx.moveTo(x, 0);
    webCtx.lineTo(x, 256);
    webCtx.stroke();
  }
  for (let y = 0; y <= 256; y += 28) {
    webCtx.beginPath();
    for (let x = 0; x <= 256; x += 32) {
      webCtx.moveTo(x, y);
      webCtx.quadraticCurveTo(x + 16, y + 8, x + 32, y);
    }
    webCtx.stroke();
  }
  const webTexture = new THREE.CanvasTexture(webCanvas);
  webTexture.colorSpace = THREE.SRGBColorSpace;
  const materials = {
    road: mat(0x555f78),
    side: mat(0xb9b3aa),
    line: mat(0xffed98),
    glass: mat(0x87dcf5),
    red: new THREE.MeshToonMaterial({ map: webTexture }),
    blue: mat(0x225ac1),
    black: mat(0x16243d),
    white: mat(0xffffff),
    green: mat(0x4fae63),
    trunk: mat(0x805538),
  };
  const buildings = [
    0xd87968, 0xe2aa67, 0x6796b9, 0x9677a5, 0xd3b480, 0x729f98,
  ].map(mat);
  const box = new THREE.BoxGeometry(1, 1, 1),
    sphere = new THREE.SphereGeometry(1, 20, 14),
    cylinder = new THREE.CylinderGeometry(1, 1, 1, 8);
  function block(parent, geometry, material, x, y, z, sx, sy, sz) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    parent.add(mesh);
    return mesh;
  }
  function outline(mesh) {
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(box),
      new THREE.LineBasicMaterial({ color: 0x303951 }),
    );
    mesh.add(edges);
  }
  const CHUNK = 72,
    RADIUS = 2,
    chunks = new Map(),
    collision = [];
  function rand(x, z, n) {
    let v = Math.sin(x * 127.1 + z * 311.7 + n * 74.7) * 43758.5453;
    return v - Math.floor(v);
  }
  function makeChunk(cx, cz) {
    const g = new THREE.Group();
    g.position.set(cx * CHUNK, 0, cz * CHUNK);
    scene.add(g);
    const solids = [],
      windows = [];
    block(g, box, materials.road, 0, -0.25, 0, CHUNK, 0.5, CHUNK);
    // Every chunk contains four blocks, divided by crossing roads.
    for (let ix = 0; ix < 2; ix++)
      for (let iz = 0; iz < 2; iz++) {
        const x = (ix - 0.5) * 36,
          z = (iz - 0.5) * 36;
        block(g, box, materials.side, x, 0.05, z, 27, 0.2, 27);
        const h = 12 + Math.floor(rand(cx * 2 + ix, cz * 2 + iz, 1) * 24),
          w = 18 + rand(cx * 2 + ix, cz * 2 + iz, 2) * 4,
          d = 18 + rand(cx * 2 + ix, cz * 2 + iz, 3) * 4;
        const b = block(
          g,
          box,
          buildings[
            Math.floor(rand(cx * 2 + ix, cz * 2 + iz, 4) * buildings.length)
          ],
          x,
          h / 2 + 0.2,
          z,
          w,
          h,
          d,
        );
        outline(b);
        solids.push({
          x: cx * CHUNK + x,
          z: cz * CHUNK + z,
          w,
          d,
          h: h + 0.2,
        });
        block(g, box, materials.black, x, h + 0.35, z, w + 1, 0.35, d + 1);
        block(g, box, materials.side, x, h + 1.1, z, w * 0.23, 1.5, d * 0.25);
        block(
          g,
          box,
          materials.black,
          x + w * 0.3,
          h + 1.3,
          z - d * 0.25,
          0.15,
          2.2,
          0.15,
        );
        block(
          g,
          box,
          materials.black,
          x,
          h * 0.48,
          z + d / 2 + 0.08,
          w,
          0.22,
          0.15,
        );
        block(
          g,
          box,
          materials.black,
          x,
          h * 0.48,
          z - d / 2 - 0.08,
          w,
          0.22,
          0.15,
        );
        block(
          g,
          box,
          materials.black,
          x + w / 2 + 0.08,
          h * 0.48,
          z,
          0.15,
          0.22,
          d,
        );
        block(
          g,
          box,
          materials.black,
          x - w / 2 - 0.08,
          h * 0.48,
          z,
          0.15,
          0.22,
          d,
        );
        // Windows are grouped geometry instances for a comic-book facade.
        for (let y = 3; y < h - 1; y += 4)
          for (let k = -1; k <= 1; k++) {
            windows.push(
              [x + k * w * 0.27, y, z + d / 2 + 0.03, 2, 2, 0.08],
              [x + k * w * 0.27, y, z - d / 2 - 0.03, 2, 2, 0.08],
              [x + w / 2 + 0.03, y, z + k * d * 0.27, 0.08, 2, 2],
              [x - w / 2 - 0.03, y, z + k * d * 0.27, 0.08, 2, 2],
            );
          }
      }
    const windowMesh = new THREE.InstancedMesh(
        box,
        materials.glass,
        windows.length,
      ),
      dummy = new THREE.Object3D();
    windows.forEach((v, i) => {
      dummy.position.set(v[0], v[1], v[2]);
      dummy.scale.set(v[3], v[4], v[5]);
      dummy.updateMatrix();
      windowMesh.setMatrixAt(i, dummy.matrix);
    });
    g.add(windowMesh);
    for (let t = -30; t <= 30; t += 12) {
      block(g, box, materials.line, t, 0.03, 0, 5, 0.04, 0.25);
      block(g, box, materials.line, 0, 0.03, t, 0.25, 0.04, 5);
    }
    return { g, solids };
  }
  function disposeChunkLines(chunk) {
    chunk.g.traverse((object) => {
      if (!object.isLineSegments) return;
      object.geometry.dispose();
      object.material.dispose();
    });
  }
  function updateChunks() {
    const cx = Math.floor((player.position.x + CHUNK / 2) / CHUNK),
      cz = Math.floor((player.position.z + CHUNK / 2) / CHUNK);
    for (let x = cx - RADIUS; x <= cx + RADIUS; x++)
      for (let z = cz - RADIUS; z <= cz + RADIUS; z++) {
        const key = x + "," + z;
        if (!chunks.has(key)) chunks.set(key, makeChunk(x, z));
      }
    for (const [key, c] of chunks) {
      const [x, z] = key.split(",").map(Number);
      if (Math.abs(x - cx) > RADIUS || Math.abs(z - cz) > RADIUS) {
        scene.remove(c.g);
        disposeChunkLines(c);
        chunks.delete(key);
      }
    }
    collision.length = 0;
    for (const c of chunks.values()) collision.push(...c.solids);
  }
  const player = new THREE.Group();
  scene.add(player);
  const body = new THREE.Group();
  player.add(body);
  // Rounded, outlined character assembled from local geometry.
  const ink = new THREE.MeshBasicMaterial({
    color: 0x101b2d,
    side: THREE.BackSide,
  });
  function heroPart(parent, geometry, material, x, y, z, sx, sy, sz) {
    const m = block(parent, geometry, material, x, y, z, sx, sy, sz);
    const border = new THREE.Mesh(geometry, ink);
    border.scale.setScalar(1.08);
    m.add(border);
    return m;
  }
  const darkBlue = mat(0x123d94),
    highlightBlue = mat(0x3187d5);
  heroPart(body, sphere, materials.blue, 0, 1.02, 0, 0.37, 0.36, 0.23);
  heroPart(body, sphere, materials.blue, 0, 1.38, 0, 0.48, 0.52, 0.27);
  heroPart(body, sphere, materials.red, 0, 1.55, -0.025, 0.43, 0.39, 0.27);
  for (const side of [-1, 1]) {
    heroPart(
      body,
      sphere,
      materials.red,
      side * 0.18,
      1.58,
      -0.17,
      0.24,
      0.19,
      0.14,
    );
    heroPart(
      body,
      sphere,
      materials.blue,
      side * 0.31,
      1.25,
      0.08,
      0.13,
      0.3,
      0.19,
    );
  }
  for (const side of [-1, 1]) {
    const panel = block(
      body,
      sphere,
      highlightBlue,
      side * 0.36,
      1.25,
      0.03,
      0.095,
      0.34,
      0.18,
    );
    panel.rotation.z = side * 0.18;
  }
  heroPart(body, cylinder, materials.red, 0, 1.9, 0, 0.13, 0.18, 0.13);
  heroPart(body, sphere, materials.red, 0, 2.19, 0, 0.34, 0.41, 0.3);
  for (const side of [-1, 1]) {
    const socket = heroPart(
      body,
      sphere,
      materials.black,
      side * 0.145,
      2.22,
      -0.265,
      0.16,
      0.115,
      0.065,
    );
    socket.rotation.z = side * 0.34;
    const eye = block(
      body,
      sphere,
      materials.white,
      side * 0.145,
      2.22,
      -0.317,
      0.12,
      0.075,
      0.035,
    );
    eye.rotation.z = side * 0.34;
  }
  // Emblems on both sides remain legible as the camera moves.
  for (const z of [-0.292, 0.292]) {
    block(body, sphere, materials.black, 0, 1.54, z, 0.075, 0.13, 0.018);
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const line = block(
          body,
          box,
          materials.black,
          side * 0.11,
          1.44 + i * 0.09,
          z,
          0.18,
          0.022,
          0.014,
        );
        line.rotation.z = side * (i - 1) * 0.55;
      }
  }
  const arms = [],
    legs = [],
    forearms = [],
    shins = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.43, 1.69, 0);
    body.add(arm);
    arms.push(arm);
    heroPart(
      arm,
      sphere,
      materials.red,
      side * 0.05,
      -0.12,
      0,
      0.17,
      0.24,
      0.17,
    );
    heroPart(
      arm,
      sphere,
      materials.blue,
      side * 0.11,
      -0.35,
      0,
      0.13,
      0.25,
      0.13,
    );
    const forearm = new THREE.Group();
    forearm.position.set(side * 0.11, -0.54, 0);
    arm.add(forearm);
    forearms.push(forearm);
    heroPart(forearm, sphere, materials.red, 0, -0.11, 0, 0.13, 0.23, 0.13);
    heroPart(forearm, sphere, materials.red, 0, -0.3, 0, 0.14, 0.15, 0.13);
    for (const sideFinger of [-1, 1])
      heroPart(
        forearm,
        sphere,
        materials.red,
        sideFinger * 0.08,
        -0.39,
        -0.025,
        0.055,
        0.1,
        0.06,
      );
    const leg = new THREE.Group();
    leg.position.set(side * 0.21, 0.91, 0);
    body.add(leg);
    legs.push(leg);
    heroPart(leg, sphere, materials.blue, 0, -0.17, 0, 0.19, 0.3, 0.18);
    heroPart(leg, sphere, darkBlue, 0, -0.44, 0, 0.145, 0.23, 0.15);
    const shin = new THREE.Group();
    shin.position.set(0, -0.52, 0);
    leg.add(shin);
    shins.push(shin);
    heroPart(shin, sphere, materials.red, 0, -0.16, 0, 0.145, 0.23, 0.15);
    heroPart(shin, sphere, materials.red, 0, -0.34, -0.06, 0.15, 0.105, 0.22);
  }
  // Both locally stored character models share a Mixamo-style skeleton.
  let detailedHero = null,
    heroRig = null,
    heroMixer = null,
    heroActions = {},
    activeHeroAction = null,
    selectedHeroType = "hatch";
  const boneDelta = new THREE.Quaternion();
  const originalHeroParts = [...body.children],
    heroModels = {},
    modelStatus = document.getElementById("modelStatus");
  const heroFiles = { hatch: "./models/hatch_spidey_3.glb" };
  const heroBones = {
    armL: "mixamorig:LeftArm_09",
    armR: "mixamorig:RightArm_033",
    elbowL: "mixamorig:LeftForeArm_010",
    elbowR: "mixamorig:RightForeArm_034",
    legL: "mixamorig:LeftUpLeg_056",
    legR: "mixamorig:RightUpLeg_00",
    kneeL: "mixamorig:LeftLeg_057",
    kneeR: "mixamorig:RightLeg_061",
    hand: "mixamorig:RightHand_035",
  };
  function useHero(key) {
    selectedHeroType = key;
    const record = heroModels[key];
    for (const part of originalHeroParts)
      part.visible = !record || !!record.error;
    for (const item of Object.values(heroModels))
      if (item.model) item.model.visible = false;
    if (heroMixer) heroMixer.stopAllAction();
    activeHeroAction = null;
    if (!record || record.error) {
      detailedHero = null;
      heroRig = null;
      heroMixer = null;
      heroActions = {};
      modelStatus.textContent = record?.error
        ? " Kunde inte laddas"
        : " Laddar...";
      return;
    }
    record.model.visible = true;
    detailedHero = record.model;
    heroRig = record.rig;
    heroMixer = record.mixer;
    heroActions = record.actions;
    modelStatus.textContent = "";
  }
  function loadHero(key, url) {
    new GLTFLoader().load(
      url,
      (gltf) => {
        try {
          const model = gltf.scene;
          model.updateMatrixWorld(true);
          const bounds = new THREE.Box3().setFromObject(model),
            height = bounds.max.y - bounds.min.y;
          if (!Number.isFinite(height) || height < 0.01)
            throw new Error("Invalid model bounds");
          const scale = 2.5 / height;
          model.scale.setScalar(scale);
          model.position.set(
            (bounds.min.x + bounds.max.x) * 0.5 * scale,
            -bounds.min.y * scale,
            (bounds.min.z + bounds.max.z) * 0.5 * scale,
          );
          model.rotation.y = Math.PI;
          const restModelY = model.position.y;
          const rig = {};
          for (const [name, boneName] of Object.entries(heroBones)) {
            const bone = model.getObjectByName(
              THREE.PropertyBinding.sanitizeNodeName(boneName),
            );
            if (!bone) throw new Error("Missing bone: " + boneName);
            rig[name] = { bone, base: bone.quaternion.clone() };
          }
          applyHeroMaterials(model);
          model.visible = false;
          body.add(model);
          body.updateWorldMatrix(true, true);
          const worldAxis = new THREE.Vector3(1, 0, 0).applyQuaternion(
            body.getWorldQuaternion(new THREE.Quaternion()),
          );
          for (const part of Object.values(rig))
            part.axis = worldAxis
              .clone()
              .applyQuaternion(
                part.bone.getWorldQuaternion(new THREE.Quaternion()).invert(),
              )
              .normalize();
          const bindQuats = collectHeroBindQuaternions(model);
          const mixer = new THREE.AnimationMixer(model),
            actions = {};
          for (const original of gltf.animations) {
            if (original.duration < 0.1) continue;
            const clip = removeHeroRootMotion(original.clone());
            actions[original.name] = mixer.clipAction(clip);
          }
          if (key === "hatch") {
            actions.stand = actions["mixamo.com"] || actions.stand;
            actions.run = actions["Fast Run"] || actions.run;
          }
          heroModels[key] = {
            model,
            rig,
            mixer,
            actions,
            clips: gltf.animations,
            restModelY,
            bindQuats,
          };
          prepareVillainAnimations();
          if (selectedHeroType === key) useHero(key);
        } catch (error) {
          console.warn("Modellen kunde inte användas", error);
          heroModels[key] = { error: true };
          if (selectedHeroType === key) useHero(key);
        }
      },
      undefined,
      (error) => {
        console.warn("Modellen kunde inte laddas", error);
        heroModels[key] = { error: true };
        if (selectedHeroType === key) useHero(key);
      },
    );
  }
  modelStatus.textContent = " Laddar Hatch Spidey...";
  for (const [key, url] of Object.entries(heroFiles)) loadHero(key, url);
  player.position.set(0, 0, 0);
  let velocity = new THREE.Vector3(),
    facing = new THREE.Vector3(0, 0, -1),
    grounded = true,
    swing = null,
    elapsed = 0;
  const rope = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 1, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false }),
  );
  rope.renderOrder = 10;
  rope.visible = false;
  scene.add(rope);
  const ropeAxis = new THREE.Vector3(0, 1, 0);
  const keys = {};
  const keymap = {
    KeyW: "forward",
    ArrowUp: "forward",
    KeyS: "back",
    ArrowDown: "back",
    KeyA: "left",
    ArrowLeft: "left",
    KeyD: "right",
    ArrowRight: "right",
    Space: "jump",
    KeyF: "web",
    KeyQ: "pull",
    KeyE: "wall",
  };
  bindGameControls({
    keys,
    keymap,
    joystick: document.getElementById("joystick"),
    joystickKnob: document.getElementById("joystickKnob"),
    buttons: document.querySelectorAll("[data-key]"),
    isBanned: () => banActive,
  });
  function anchor() {
    let best = null,
      score = Infinity;
    for (const b of collision) {
      const dx = b.x - player.position.x,
        dz = b.z - player.position.z,
        dist = Math.hypot(dx, dz);
      if (dist < 5 || dist > 65) continue;
      const dot = (dx * facing.x + dz * facing.z) / dist;
      if (dot < 0.15) continue;
      const s = dist + (1 - dot) * 30;
      if (s < score) {
        score = s;
        const p = new THREE.Vector3(
          THREE.MathUtils.clamp(
            player.position.x,
            b.x - b.w / 2,
            b.x + b.w / 2,
          ),
          Math.min(b.h - 1, Math.max(player.position.y + 12, b.h * 0.8)),
          THREE.MathUtils.clamp(
            player.position.z,
            b.z - b.d / 2,
            b.z + b.d / 2,
          ),
        );
        best = p;
      }
    }
    return best;
  }
  function gamepad() {
    const pads = navigator.getGamepads?.() || [];
    for (const p of pads) {
      if (p) {
        return {
          x: Math.abs(p.axes[0]) > 0.18 ? p.axes[0] : 0,
          y: Math.abs(p.axes[1]) > 0.18 ? p.axes[1] : 0,
          jump: !!(p.buttons[0]?.pressed || p.buttons[1]?.pressed),
          web: !!p.buttons[2]?.pressed,
          pull: !!p.buttons[4]?.pressed,
          wall: !!p.buttons[5]?.pressed,
        };
      }
    }
    return { x: 0, y: 0, jump: false };
  }
  // Sound, voice and optional locally supplied recordings.
  const lines = {
    start: "Nu kör vi! Staden behöver oss!",
    fangad: "Snyggt jobbat! En bov mindre!",
    boss: "Se upp! En ärkerival har dykt upp!",
    hint: "Följ pilen och ljuspelaren för att hitta bovarna!",
    sving: "Håll inne hoppknappen i luften för att svinga!",
    traff: "Träff! Fortsätt skjuta nät!",
    seger: "Fantastiskt! Ärkerivalen är fångad!",
    slut: "Bra k\u00e4mpat! Sk\u00e4rmtiden \u00e4r slut f\u00f6r idag. Nu kan du st\u00e4nga spelet och g\u00f6ra n\u00e5got annat.",
    omgang: "Tiden \u00e4r slut! Vilken hj\u00e4lteinsats!",
    landning: "Ingen fara, upp och hoppa igen!",
    fast: "Hoppsan! Jag tar mig loss strax!",
    uppdrag: "Uppdrag klart! Snyggt jobbat!",
  };
  let playerName = "",
    playerNameCueCount = 0,
    voiceTimer = 0,
    hintTimer = 18,
    swingSoundTimer = 0,
    lastLandingVoice = 0,
    subtitleTimer = null;
  const subtitle = document.getElementById("subtitle");
  function setVisible(element, visible) {
    element.classList.toggle("is-visible", visible);
  }
  function setHidden(element, hidden) {
    element.classList.toggle("is-hidden", hidden);
  }
  const webShotAudio = new Audio("./ljud/spider_web.mp3");
  webShotAudio.preload = "auto";
  const sound = createSoundPlayer(webShotAudio);
  const speech = createSpeech(
    (message) => (document.getElementById("voiceStatus").textContent = message),
  );
  speech.init();
  document.getElementById("testVoice").onclick = () => {
    speech.unlock();
    speakText(
      "F\u00f6lj pilen! Se upp! Gobby flyger iv\u00e4g p\u00e5 sin glidare!",
    );
  };
  function speakText(text, done) {
    speech.speak(text, done);
  }
  function addressPlayer(text) {
    if (!playerName) return text;
    playerNameCueCount++;
    return playerNameCueCount % 3 === 0 ? playerName + ", " + text : text;
  }
  function say(id, force = false, spokenText = null) {
    if (!force && voiceTimer > 0) return;
    voiceTimer = 5;
    const text = spokenText || lines[id];
    if (!text) return;
    const message = addressPlayer(text);
    subtitle.textContent = message;
    setVisible(subtitle, true);
    clearTimeout(subtitleTimer);
    subtitleTimer = setTimeout(() => setVisible(subtitle, false), 5500);
    speakText(message);
  }
  function guide(text) {
    if (!playing || voiceTimer > 0) return false;
    voiceTimer = 7;
    const message = addressPlayer(text);
    subtitle.textContent = message;
    setVisible(subtitle, true);
    clearTimeout(subtitleTimer);
    subtitleTimer = setTimeout(() => setVisible(subtitle, false), 6500);
    speakText(message);
    return true;
  }
  if (
    "serviceWorker" in navigator &&
    (location.protocol === "https:" ||
      location.hostname === "localhost" ||
      location.hostname === "127.0.0.1")
  )
    navigator.serviceWorker
      .register("./service-worker.js")
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => reg.active?.postMessage({ type: "CACHE_TTS" }))
      .catch(console.warn);
  // Fiender och spelomgång
  let playing = false,
    banActive = false,
    minutes = 10,
    totalMinutes = 30,
    timeLeft = 0,
    totalElapsed = 0,
    totalTimeLeft = 1800,
    score = 0,
    caught = 0,
    bossPending = false,
    shotCooldown = 0,
    spawnTimer = 0,
    trappedTime = 0,
    trapImmunity = 0,
    shootPoseTime = 0;
  const enemies = [],
    shots = [];
  const status = document.getElementById("status"),
    menu = document.getElementById("menu");
  function updateTotalDisplay() {
    totalTimeLeft = Math.max(0, totalMinutes * 60 - totalElapsed);
    const t = Math.ceil(totalTimeLeft);
    document.getElementById("totalStatus").textContent =
      `TOTAL SK\u00c4RMTID KVAR ${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
  }
  updateTotalDisplay();
  const missionElement = document.getElementById("mission");
  const missionTypes = [
    { type: "capRoof", goal: 1, label: "Hitta Cap på taket", unit: "" },
    { type: "cat", goal: 1, label: "Rädda katten på taket", unit: "" },
    {
      type: "target",
      goal: 1,
      label: "Fånga den markerade boven",
      unit: "",
    },
    {
      type: "roofBoss",
      goal: 1,
      label: "Fånga ärkerivalen på taket",
      unit: "",
    },
    { type: "roof", goal: 1, label: "Nå det lysande taket", unit: "" },
    { type: "catch", goal: 3, label: "Fånga 3 bovar", unit: "" },
    { type: "swing", goal: 8, label: "Svinga i 8 sekunder", unit: " s" },
    { type: "move", goal: 80, label: "Spring 80 meter", unit: " m" },
  ];
  let missionIndex = 0,
    missionProgress = 0,
    missionsComplete = 0,
    missionPoint = null,
    missionEnemy = null,
    missionBoss = null,
    missionAnnouncement = true;
  function showMission() {
    const m = missionTypes[missionIndex];
    missionElement.textContent = `UPPDRAG: ${m.label} (${Math.min(m.goal, Math.floor(missionProgress))}/${m.goal}${m.unit})`;
  }
  function missionAdd(type, amount) {
    if (!playing) return;
    const m = missionTypes[missionIndex];
    if (m.type !== type) return;
    missionProgress += amount;
    if (missionProgress >= m.goal) {
      score += 25;
      missionsComplete++;
      missionIndex = (missionIndex + 1) % missionTypes.length;
      missionProgress = 0;
      clearMissionMarker();
      missionAnnouncement = true;
      sound("point");
      say("uppdrag");
    }
    showMission();
  }

  document.getElementById("settingsToggle").onclick = () => {
    const panel = document.getElementById("settingsPanel");
    const open = !panel.classList.contains("is-visible");
    setVisible(panel, open);
    document.getElementById("settingsToggle").textContent = open
      ? "Inst\u00e4llningar"
      : "St\u00e4ng inst\u00e4llningar";
  };
  document.getElementById("totalMinus").onclick = () => {
    totalMinutes = Math.max(1, totalMinutes - 1);
    document.getElementById("totalMinutes").textContent = totalMinutes;
    updateTotalDisplay();
  };
  document.getElementById("totalPlus").onclick = () => {
    totalMinutes = Math.min(180, totalMinutes + 1);
    document.getElementById("totalMinutes").textContent = totalMinutes;
    updateTotalDisplay();
  };
  document.getElementById("minus").onclick = () => {
    minutes = Math.max(1, minutes - 1);
    document.getElementById("minutes").textContent = minutes;
  };
  document.getElementById("plus").onclick = () => {
    minutes = Math.min(30, minutes + 1);
    document.getElementById("minutes").textContent = minutes;
  };
  document.getElementById("resetSettings").onclick = () => {
    minutes = 10;
    totalMinutes = 30;
    totalElapsed = 0;
    updateTotalDisplay();
    document.getElementById("minutes").textContent = minutes;
    document.getElementById("totalMinutes").textContent = totalMinutes;
    document.getElementById("playBan").checked = false;
    banActive = false;
    setVisible(document.getElementById("banMessage"), false);
    menu.querySelector("h1").textContent = "\u{1F578} N\u00e4thj\u00e4lten";
    menu.querySelector("p").textContent =
      "F\u00e5nga bovar och \u00e4rkerivaler!";
    document.getElementById("start").textContent = "SPELA!";
    for (const k in keys) keys[k] = false;
  };
  document.getElementById("start").onclick = () => {
    speech.unlock();
    document.activeElement?.blur();
    for (const k in keys) keys[k] = false;
    playerName = document
      .getElementById("playerName")
      .value.trim()
      .slice(0, 24);
    playerNameCueCount = 0;
    try {
      localStorage.setItem("webhero-name", playerName);
    } catch {
      // Local storage can be unavailable; the game still works without saving.
    }
    if (document.getElementById("playBan").checked) {
      banActive = true;
      playing = false;
      velocity.set(0, 0, 0);
      swing = null;
      const message =
        (playerName ? playerName + ", " : "") +
        "du beh\u00f6ver lyssna p\u00e5 dina f\u00f6r\u00e4ldrar. Kom tillbaka n\u00e4r du har varit duktig.";
      const notice = document.getElementById("banMessage");
      notice.textContent = message;
      setVisible(notice, true);
      menu.querySelector("h1").textContent = "Spelf\u00f6rbud";
      document.getElementById("start").textContent = "S\u00c4G IGEN";
      speakText(message);
      return;
    }
    if (totalTimeLeft <= 0) {
      say("slut", true);
      return;
    }
    banActive = false;
    setVisible(document.getElementById("banMessage"), false);
    sound("fanfare");
    say("start", true);
    for (const e of enemies) {
      if (e.hangRope) e.hangRope.geometry.dispose();
      scene.remove(e.group);
    }
    enemies.length = 0;
    for (const s of shots) scene.remove(s.mesh);
    shots.length = 0;
    stopCapShield();
    capShieldCooldown = 0;
    score = 0;
    caught = 0;
    bossPending = false;
    shootPoseTime = 0;
    pullTarget = null;
    pullTime = 0;
    wallTime = 0;
    wallInfo = null;
    wallDrawing = false;
    wallProgress = 0;
    wallGroup.visible = false;
    pullLine.visible = false;
    wasPull = false;
    wasWall = false;
    missionIndex = 0;
    missionProgress = 0;
    missionsComplete = 0;
    missionAnnouncement = true;
    capAsked = false;
    capWaypoint = null;
    capPathTimer = 0;
    capRoot && (capRoot.visible = false);
    if (capBeam) capBeam.visible = false;
    companionActive = false;
    capTeamThugs = 0;
    capTeamBosses = 0;
    capTalkPending = false;
    capFalling = false;
    capVerticalSpeed = 0;
    setVisible(document.getElementById("capTalk"), false);
    setVisible(document.getElementById("capChoice"), false);
    hintTimer = 18;
    clearMissionMarker();
    showMission();
    trappedTime = 0;
    trapImmunity = 0;
    timeLeft = Math.min(minutes * 60, totalTimeLeft);
    spawnTimer = 0;
    playing = true;
    setHidden(menu, true);
  };
  try {
    document.getElementById("playerName").value =
      localStorage.getItem("webhero-name") || "";
  } catch {
    // Local storage can be unavailable; the game still works without loading a name.
  }
  const thugColors = [0x9153a8, 0xd17255, 0x416eaa, 0x738c58].map(mat),
    enemyDark = mat(0x28324b),
    beamMat = new THREE.MeshBasicMaterial({
      color: 0xffe34e,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    }),
    netMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      wireframe: true,
    });
  const bossDesigns = [
    { name: "Green Goblin", kind: "goblin", color: 0x47843d },
    { name: "Doctor Octopus", kind: "octopus", color: 0x4b8037 },
    { name: "Lizard", kind: "lizard", color: 0x65a94e },
    { name: "Scorpion", kind: "scorpion", color: 0x9a7d39 },
    { name: "Rhino", kind: "rhino", color: 0x8d9ba7 },
    { name: "Electro", kind: "electro", color: 0x368a52 },
    { name: "Venom", kind: "venom", color: 0x222633 },
    { name: "Shocker", kind: "shocker", color: 0x9b7137 },
  ];
  const bossColors = bossDesigns.map((d) => mat(d.color)),
    purple = mat(0x76428f),
    metal = mat(0xabb5bd),
    yellow = mat(0xffdc34),
    skin = mat(0xe3af89),
    cone = new THREE.ConeGeometry(1, 1, 8);
  let latestBossName = "";
  const bossVoiceLines = {
    goblin: {
      arrival: "Se upp! Gobby flyger iv\u00e4g p\u00e5 sin glidare!",
      captured: "Snyggt jobbat! Gobby \u00e4r f\u00e5ngad!",
    },
    octopus: {
      arrival: "Se upp! Doctor Octopus attackerar med sina tentakler!",
      captured: "Bra jobbat! Doctor Octopus \u00e4r f\u00e5ngad!",
    },
    lizard: {
      arrival: "Se upp! Lizard jagar dig genom staden!",
      captured: "Snyggt! Lizard \u00e4r f\u00e5ngad!",
    },
    scorpion: {
      arrival: "Se upp! Scorpion svingar sin svans mot dig!",
      captured: "Bra f\u00e5ngat! Scorpion \u00e4r f\u00e5ngad!",
    },
    rhino: {
      arrival: "Se upp! Rhino rusar rakt mot dig!",
      captured: "Starkt jobbat! Rhino \u00e4r f\u00e5ngad!",
    },
    electro: {
      arrival: "Se upp! Electro laddar upp sin elattack!",
      captured: "Snyggt jobbat! Electro \u00e4r f\u00e5ngad!",
    },
    venom: {
      arrival: "Se upp! Venom jagar dig genom staden!",
      captured: "Bra jobbat! Venom \u00e4r f\u00e5ngad!",
    },
    shocker: {
      arrival: "Se upp! Shocker laddar sina st\u00f6thandskar!",
      captured: "Snyggt! Shocker \u00e4r f\u00e5ngad!",
    },
  };
  const electroAttackSequence = [
      ["Electro_Attack_Charge", 1.333333],
      ["Electro_Attack_Bolt", 0.875],
      ["Electro_Attack_Burst", 1.166667],
    ],
    electroAttackDuration = electroAttackSequence.reduce(
      (total, phase) => total + phase[1],
      0,
    );
  const electroSegmentGeometry = new THREE.CylinderGeometry(0.5, 0.5, 1, 6);
  function createElectroEffect(e) {
    const effect = new THREE.Group(),
      layers = [];
    for (const [color, radius] of [
      [0x44dfff, 0.12],
      [0xffee55, 0.075],
      [0xffffff, 0.035],
    ]) {
      const material = new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        }),
        segments = [];
      for (let i = 0; i < 7; i++) {
        const mesh = new THREE.Mesh(electroSegmentGeometry, material);
        mesh.scale.set(radius * 2, 1, radius * 2);
        mesh.frustumCulled = false;
        effect.add(mesh);
        segments.push(mesh);
      }
      layers.push(segments);
    }
    effect.visible = false;
    e.group.add(effect);
    e.electroEffect = effect;
    e.electroLayers = layers;
    e.electroMissOffset = new THREE.Vector3();
  }
  function updateElectroEffect(e) {
    if (!e.electroEffect) return;
    const elapsed = electroAttackDuration - e.attackTime,
      active = e.attackTime > 0 && elapsed >= electroAttackSequence[0][1];
    e.electroEffect.visible = active;
    if (!active) return;
    const start = new THREE.Vector3(0, 1.9, 0),
      end = player.position
        .clone()
        .sub(e.group.position)
        .add(e.electroMissOffset)
        .add(new THREE.Vector3(0, 1.35, 0)),
      axis = end.clone().sub(start),
      side = new THREE.Vector3(-axis.z, 0, axis.x).normalize(),
      up = new THREE.Vector3(0, 1, 0);
    if (side.lengthSq() < 0.01) side.set(1, 0, 0);
    for (let l = 0; l < e.electroLayers.length; l++) {
      const points = [];
      for (let i = 0; i < 8; i++) {
        const t = i / 7,
          spread = i === 0 || i === 7 ? 0 : (Math.random() - 0.5) * 0.7,
          wiggle = i === 0 || i === 7 ? 0 : (Math.random() - 0.5) * 0.55;
        points.push(
          start
            .clone()
            .addScaledVector(axis, t)
            .addScaledVector(side, (l - 1) * 0.12 + spread)
            .add(
              new THREE.Vector3(
                wiggle,
                i === 0 || i === 7 ? 0 : (Math.random() - 0.5) * 0.65,
                wiggle,
              ),
            ),
        );
      }
      for (let i = 0; i < 7; i++) {
        const segment = e.electroLayers[l][i],
          delta = points[i + 1].clone().sub(points[i]);
        segment.position
          .copy(points[i])
          .add(points[i + 1])
          .multiplyScalar(0.5);
        segment.quaternion.setFromUnitVectors(up, delta.clone().normalize());
        segment.scale.y = delta.length();
      }
    }
  }
  function bossAnnouncement() {
    const kind = bossDesigns.find((d) => d.name === latestBossName)?.kind;
    return (
      bossVoiceLines[kind]?.arrival ||
      "Se upp! " + latestBossName + " har dykt upp!"
    );
  }
  const octoTubes = [];
  for (const side of [-1, 1])
    for (const upper of [true, false]) {
      const points = upper
        ? [
            [side * 0.38, 1.4, 0.25],
            [side * 0.95, 1.65, 0.42],
            [side * 1.45, 2.25, 0.32],
            [side * 1.72, 1.9, -0.05],
          ]
        : [
            [side * 0.4, 1.1, 0.3],
            [side * 0.95, 0.7, 0.5],
            [side * 1.55, 0.35, 0.25],
            [side * 1.75, 0.85, -0.12],
          ];
      octoTubes.push(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(
            points.map((p) => new THREE.Vector3(...p)),
          ),
          24,
          0.115,
          8,
          false,
        ),
      );
    }
  // Shared imported boss models, with a separate skeleton and mixer per enemy.
  const villainTemplates = {},
    villainClips = {};
  const canonicalBone = (name) => name.replace(/_\d+$/, "");
  const venomBones = {
    mixamorigHips: "pelvis",
    mixamorigSpine: "spine_01",
    mixamorigSpine1: "spine_02",
    mixamorigSpine2: "spine_03",
    mixamorigNeck: "neck_01",
    mixamorigHead: "head",
    mixamorigLeftShoulder: "clavicle_l",
    mixamorigRightShoulder: "clavicle_r",
    mixamorigLeftArm: "upperarm_l",
    mixamorigRightArm: "upperarm_r",
    mixamorigLeftForeArm: "lowerarm_l",
    mixamorigRightForeArm: "lowerarm_r",
    mixamorigLeftHand: "hand_l",
    mixamorigRightHand: "hand_r",
    mixamorigLeftUpLeg: "thigh_l",
    mixamorigRightUpLeg: "thigh_r",
    mixamorigLeftLeg: "calf_l",
    mixamorigRightLeg: "calf_r",
    mixamorigLeftFoot: "foot_l",
    mixamorigRightFoot: "foot_r",
    mixamorigLeftToeBase: "ball_l",
    mixamorigRightToeBase: "ball_r",
  };
  function prepareVillainAnimations() {}
  function attachVillain(e) {
    const template = villainTemplates[e.kind];
    if (!template || e.villainModel || !e.figure) return;
    const sourceTemplate =
      e.kind === "venom" && template.animations.length === 0
        ? villainTemplates.rhino
        : template;
    if (!sourceTemplate) return;
    const retargetRhino = e.kind === "venom" && sourceTemplate !== template;
    try {
      const model = cloneSkeleton(template.scene);
      model.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(model),
        height = bounds.max.y - bounds.min.y;
      if (!Number.isFinite(height) || height < 0.01)
        throw new Error("Invalid model bounds");
      const scale = (e.kind === "venom" ? 2.45 : 2.3) / height;
      model.scale.setScalar(scale);
      model.position.set(
        -(bounds.min.x + bounds.max.x) * 0.5 * scale,
        -bounds.min.y * scale,
        -(bounds.min.z + bounds.max.z) * 0.5 * scale,
      );
      const baseParts = [...e.figure.children];
      e.figure.add(model);
      for (const part of baseParts) part.visible = false;
      const targetBones = new Map();
      if (retargetRhino)
        model.traverse((node) => {
          const name = canonicalBone(node.name);
          if (!targetBones.has(name)) targetBones.set(name, node.name);
        });
      const mixer = new THREE.AnimationMixer(model),
        actions = {};
      for (const original of sourceTemplate.animations) {
        if (original.duration < 0.1) continue;
        const clip = original.clone();
        clip.tracks = clip.tracks.flatMap((track) => {
          if (!/\.(quaternion|position|scale)$/.test(track.name)) return [];
          if (!retargetRhino) return [track];
          const separator = track.name.lastIndexOf("."),
            sourceName = canonicalBone(
              track.name.slice(0, separator).replace("mixamorig:", "mixamorig"),
            ),
            targetName = targetBones.get(venomBones[sourceName]);
          if (!targetName) return [];
          const mapped = track.clone();
          mapped.name = targetName + track.name.slice(separator);
          return [mapped];
        });
        if (clip.tracks.length) actions[original.name] = mixer.clipAction(clip);
      }
      for (const [name, clip] of Object.entries(villainClips[e.kind] || {}))
        actions[name] = mixer.clipAction(clip);
      e.villainModel = model;
      e.villainMixer = mixer;
      e.villainActions = actions;
      e.villainAction = null;
      e.entryAction =
        Object.entries(actions).find(
          ([name]) => name.includes("MaleBig_Entry") || name.includes("Entry"),
        )?.[1] || null;
      e.entryPending = !!e.entryAction;
      e.entryPlaying = false;
      if (e.entryAction) {
        e.entryAction.setLoop(THREE.LoopOnce, 1);
        e.entryAction.clampWhenFinished = true;
      }
      e.attackTime = 0;
    } catch (error) {
      console.warn("Villain model could not be used", error);
    }
  }
  function animateVillain(e, dt, moving) {
    if (!e.villainMixer) return;
    e.attackTime = Math.max(0, e.attackTime - dt);
    const entries = Object.entries(e.villainActions),
      find = (part) => entries.find(([name]) => name.includes(part))?.[1];
    let wanted = null;
    if (e.entryPending && e.entryAction) {
      wanted = e.entryAction;
      e.entryPending = false;
      e.entryPlaying = true;
    } else if (e.entryPlaying) {
      if (e.entryAction.isRunning()) wanted = e.entryAction;
      else e.entryPlaying = false;
    }
    if (!wanted && e.attackTime > 0) {
      if (e.kind === "electro") {
        const attackElapsed = electroAttackDuration - e.attackTime;
        let cursor = 0;
        for (const [name, duration] of electroAttackSequence) {
          if (attackElapsed < cursor + duration) {
            wanted = e.villainActions[name];
            break;
          }
          cursor += duration;
        }
      } else if (e.kind === "shocker") {
        if (e.attackMode === "special") wanted = find("Anim_Shocker_Special");
        else {
          const attackElapsed = 6.52 - e.attackTime;
          wanted =
            attackElapsed < 1.28
              ? find("Ultimate_Windup")
              : attackElapsed < 4.56
                ? find("Anim_Shocker_Ultimate|")
                : attackElapsed < 5.56
                  ? find("Ultimate_Repeat")
                  : find("Ultimate_Final");
        }
      } else
        wanted =
          find("Ultimate_Start") ||
          find("Tentacle_Double") ||
          find("Claw_Swipe") ||
          find("Tail_Strike") ||
          find("Attack_Dive") ||
          find("Strike");
    }
    if (!wanted && e.hitReact > 0) wanted = find("Passive_OnStart");
    if (!wanted) {
      if (moving) {
        wanted =
          e.kind === "octopus"
            ? e.villainActions["Tentacle_Walk_Elevate"] || find("Tentacle_Walk")
            : e.kind === "lizard"
              ? find("Beast_Sprint")
              : e.kind === "scorpion"
                ? find("Sprint_Run")
                : e.kind === "goblin"
                  ? find("Full_Throttle") || find("Glider_Patrol")
                  : e.kind === "rhino"
                    ? find("Shell_Fidget")
                    : e.kind === "venom"
                      ? find("Shell_Fidget")
                      : e.kind === "electro"
                        ? e.villainActions["Electro_Idle_Loop"]
                        : e.kind === "shocker"
                          ? find("Shell_Idle_RedGuardian")
                          : e.villainActions.run;
      } else {
        wanted =
          e.kind === "octopus"
            ? e.villainActions["Idle_Menacing_Sway"] || find("Idle_Menacing")
            : e.kind === "lizard"
              ? find("Predator_Prowl")
              : e.kind === "scorpion"
                ? find("Combat_Stance")
                : e.kind === "goblin"
                  ? find("Glider_Patrol")
                  : e.kind === "electro"
                    ? e.villainActions["Electro_Idle_Loop"]
                    : e.kind === "rhino" || e.kind === "venom"
                      ? find("Shell_Fidget")
                      : e.kind === "shocker"
                        ? Math.floor(e.phase / 8) % 2
                          ? find("Anim_Shocker_Shell_Idle_RedGuardian")
                          : find("Anim_Shocker_Shell_Idle|")
                        : e.villainActions.stand;
      }
      wanted =
        wanted || find("Shell_Fidget") || find("Shell_Idle") || entries[0]?.[1];
    }
    if (wanted && wanted !== e.villainAction) {
      if (e.villainAction) e.villainAction.fadeOut(0.16);
      wanted.reset().fadeIn(0.16).play();
      e.villainAction = wanted;
    }
    e.villainMixer.update(dt);
  }
  for (const kind of [
    "rhino",
    "venom",
    "shocker",
    "octopus",
    "lizard",
    "scorpion",
    "goblin",
    "electro",
  ])
    new GLTFLoader().load(
      "./models/" +
        ({
          electro: "electro-90s-game-character",
          octopus: "doctor-octopus-1994-tas",
          lizard: "the-lizard-1994-tas",
          scorpion: "scorpion-1994-tas",
          goblin: "green-goblin-1994-tas",
        }[kind] || kind) +
        ".glb",
      (gltf) => {
        gltf.scene.traverse((part) => {
          if (!part.isMesh) return;
          for (const m of Array.isArray(part.material)
            ? part.material
            : [part.material]) {
            if ("metalness" in m) m.metalness = 0;
            if ("roughness" in m) m.roughness = 0.9;
          }
        });
        villainTemplates[kind] = gltf;
        prepareVillainAnimations();
        for (const e of enemies)
          if (e.kind === kind || (kind === "rhino" && e.kind === "venom"))
            attachVillain(e);
      },
      undefined,
      (error) => console.warn("Rivalmodellen kunde inte laddas", kind, error),
    );
  const bossLabels = new Map();
  function bossLabel(name) {
    if (!bossLabels.has(name)) {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 96;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#172038";
      ctx.fillRect(0, 0, 512, 96);
      ctx.strokeStyle = "#ffe85b";
      ctx.lineWidth = 7;
      ctx.strokeRect(4, 4, 504, 88);
      ctx.font = "bold 48px sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(name, 256, 49, 480);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      bossLabels.set(
        name,
        new THREE.SpriteMaterial({ map: texture, depthTest: false }),
      );
    }
    const label = new THREE.Sprite(bossLabels.get(name));
    label.position.y = 5.4;
    label.scale.set(7, 1.3, 1);
    label.renderOrder = 11;
    return label;
  }
  const trapVisual = new THREE.Mesh(
    new THREE.SphereGeometry(1, 12, 8),
    new THREE.MeshBasicMaterial({
      color: 0xffcc33,
      wireframe: true,
      transparent: true,
      opacity: 0.8,
    }),
  );
  trapVisual.position.y = 1.2;
  trapVisual.scale.set(1, 1.45, 1);
  trapVisual.visible = false;
  player.add(trapVisual);
  // Web tools: limited-duration pull and barrier, with separate cooldowns.
  let pullTarget = null,
    pullTime = 0,
    wallTime = 0,
    wallInfo = null,
    wallDrawing = false,
    wallProgress = 0,
    wasPull = false,
    wasWall = false;
  const abilityInfo = document.createElement("div");
  abilityInfo.className = "ability-info";
  document.querySelector(".hud").appendChild(abilityInfo);
  const pullLine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.07, 1, 8),
    new THREE.MeshBasicMaterial({ color: 0xcafaff, depthTest: false }),
  );
  pullLine.renderOrder = 11;
  pullLine.visible = false;
  scene.add(pullLine);
  const wallGroup = new THREE.Group();
  wallGroup.visible = false;
  scene.add(wallGroup);
  const wallPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 5),
    new THREE.MeshBasicMaterial({
      color: 0xc6f5ff,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  wallGroup.add(wallPanel);
  const webLines = [],
    webSpokes = 16,
    webRings = 7,
    webRx = 4.4,
    webRy = 2.4;
  function webPoint(angle, radius) {
    return new THREE.Vector3(
      Math.cos(angle) * webRx * radius,
      Math.sin(angle) * webRy * radius,
      0.025,
    );
  }
  for (let i = 0; i < webSpokes; i++) {
    const angle = (i * Math.PI * 2) / webSpokes;
    webLines.push(webPoint(angle, 0), webPoint(angle, 1));
  }
  for (let ring = 1; ring <= webRings; ring++) {
    const radius = ring / webRings;
    for (let i = 0; i < webSpokes; i++) {
      const a = (i * Math.PI * 2) / webSpokes,
        step = (Math.PI * 2) / webSpokes;
      let previous = webPoint(a, radius);
      for (let j = 1; j <= 5; j++) {
        const t = j / 5,
          angle = a + step * t,
          sag = radius * (1 - 0.14 * Math.sin(Math.PI * t));
        const current = webPoint(angle, sag);
        webLines.push(previous, current);
        previous = current;
      }
    }
  }
  const webLineGeometry = new THREE.BufferGeometry().setFromPoints(webLines);
  webLineGeometry.setDrawRange(0, 0);
  wallGroup.add(
    new THREE.LineSegments(
      webLineGeometry,
      new THREE.LineBasicMaterial({ color: 0xf4ffff }),
    ),
  );
  function startPull() {
    let best = null,
      bestDistance = 40;
    for (const e of enemies) {
      if (e.captured || Math.abs(e.group.position.y - player.position.y) > 3)
        continue;
      const d = e.group.position.distanceTo(player.position);
      if (d < bestDistance) {
        best = e;
        bestDistance = d;
      }
    }
    if (!best) {
      guide("Ingen bov är nära nog för nätlinan!");
      return;
    }
    pullTarget = best;
    pullTime = 1.5;
    shootPoseTime = 0.45;
    sound("shot");
  }
  function startWall() {
    if (wallDrawing) return;
    const nx = facing.x,
      nz = facing.z,
      x = player.position.x + nx * 5,
      z = player.position.z + nz * 5,
      bottom = player.position.y;
    wallInfo = { x, z, nx, nz, bottom };
    wallTime = 0;
    wallProgress = 0;
    wallDrawing = true;
    webLineGeometry.setDrawRange(0, 0);
    wallPanel.material.opacity = 0;
    wallGroup.position.set(x, bottom + 2.5, z);
    wallGroup.rotation.y = Math.atan2(nx, nz);
    wallGroup.visible = true;
    sound("swing");
  }
  function wallBlocks(x0, z0, x1, z1, y) {
    if (
      !wallInfo ||
      wallTime <= 0 ||
      y < wallInfo.bottom - 1 ||
      y > wallInfo.bottom + 5
    )
      return false;
    const { x, z, nx, nz } = wallInfo;
    const a = (x0 - x) * nx + (z0 - z) * nz,
      b = (x1 - x) * nx + (z1 - z) * nz;
    if (a * b > 0) return false;
    const ratio = Math.abs(a) / (Math.abs(a) + Math.abs(b) || 1),
      cx = x0 + (x1 - x0) * ratio,
      cz = z0 + (z1 - z0) * ratio;
    return Math.abs((cx - x) * -nz + (cz - z) * nx) <= 4.8;
  }
  function shieldPathBlocked(x0, z0, x1, z1, y) {
    const dx = x1 - x0,
      dz = z1 - z0,
      padding = 0.7;

    return collision.some((building) => {
      if (y <= 0.8 || y >= building.h + 0.8) return false;

      let entry = 0,
        exit = 1;
      for (const [start, delta, min, max] of [
        [
          x0,
          dx,
          building.x - building.w / 2 - padding,
          building.x + building.w / 2 + padding,
        ],
        [
          z0,
          dz,
          building.z - building.d / 2 - padding,
          building.z + building.d / 2 + padding,
        ],
      ]) {
        if (Math.abs(delta) < 0.0001) {
          if (start < min || start > max) return false;
          continue;
        }

        const first = (min - start) / delta,
          second = (max - start) / delta;
        entry = Math.max(entry, Math.min(first, second));
        exit = Math.min(exit, Math.max(first, second));
        if (entry > exit) return false;
      }

      return true;
    });
  }
  function updateAbilities(dt, pad) {
    wallTime = Math.max(0, wallTime - dt);
    const pull = !!(keys.pull || pad.pull),
      wall = !!(keys.wall || pad.wall);
    if (pull && !wasPull) startPull();
    if (wall && !wasWall) startWall();
    if (wallDrawing) {
      if (!wall) {
        wallDrawing = false;
        wallProgress = 0;
        wallGroup.visible = false;
        wallInfo = null;
      } else {
        wallProgress = Math.min(1, wallProgress + dt / 1.6);
        const count = Math.floor((webLines.length * wallProgress) / 2) * 2;
        webLineGeometry.setDrawRange(0, count);
        wallPanel.material.opacity = 0.18 * wallProgress;
        shootPoseTime = 0.2;
        if (wallProgress >= 1) {
          wallDrawing = false;
          wallTime = 7;
          sound("point");
        }
      }
    } else if (wallTime <= 0) {
      wallGroup.visible = false;
      wallInfo = null;
    }
    wasPull = pull;
    wasWall = wall;
    abilityInfo.textContent = wallDrawing
      ? `NÄTVÄGG: ${Math.floor(wallProgress * 100)} %`
      : "";
  }
  function updatePull(dt) {
    if (
      !pullTarget ||
      !enemies.includes(pullTarget) ||
      pullTarget.captured ||
      pullTime <= 0
    ) {
      pullTarget = null;
      pullLine.visible = false;
      return;
    }
    pullTime -= dt;
    const e = pullTarget,
      dx = player.position.x - e.group.position.x,
      dz = player.position.z - e.group.position.z,
      d = Math.hypot(dx, dz);
    if (d > 2) {
      const step = Math.min(d - 2, 12 * dt),
        nx = e.group.position.x + (dx / d) * step,
        nz = e.group.position.z + (dz / d) * step;
      const safe = e.roof
        ? Math.abs(nx - e.roof.x) < e.roof.w / 2 - 1 &&
          Math.abs(nz - e.roof.z) < e.roof.d / 2 - 1
        : !collision.some(
            (b) =>
              Math.abs(nx - b.x) < b.w / 2 + 1 &&
              Math.abs(nz - b.z) < b.d / 2 + 1,
          );
      if (
        safe &&
        !wallBlocks(
          e.group.position.x,
          e.group.position.z,
          nx,
          nz,
          e.group.position.y,
        )
      ) {
        e.group.position.x = nx;
        e.group.position.z = nz;
      }
    }
    body.updateWorldMatrix(true, true);
    const hand = heroRig
      ? heroRig.hand.bone.getWorldPosition(new THREE.Vector3())
      : forearms[1].localToWorld(new THREE.Vector3(0, -0.3, 0));
    const end = e.group.position
        .clone()
        .add(new THREE.Vector3(0, e.boss ? 2 : 1.2, 0)),
      dir = end.sub(hand),
      length = dir.length();
    pullLine.visible = length > 0.001;
    if (pullLine.visible) {
      pullLine.position.copy(hand).addScaledVector(dir, 0.5);
      pullLine.scale.set(1, length, 1);
      pullLine.quaternion.setFromUnitVectors(ropeAxis, dir.normalize());
    }
  }
  const beamGeo = new THREE.CylinderGeometry(1.1, 1.1, 80, 8, 1, true),
    netGeo = new THREE.SphereGeometry(1, 10, 8);
  const webStrandGeo = new THREE.TorusGeometry(1, 0.032, 5, 32),
    webStrandMat = new THREE.MeshBasicMaterial({ color: 0xf5ffff });
  function addWebbing(e, full = false) {
    const scale = e.boss ? 1.7 : 1;
    const count = full ? 7 : 2;
    for (let i = 0; i < count && e.webLayers < 32; i++) {
      const strand = new THREE.Mesh(webStrandGeo, webStrandMat);
      const n = e.webLayers++;
      strand.position.y = scale * (1.2 + ((n % 3) - 1) * 0.2);
      strand.scale.set(1.05 * scale, 1.2 * scale, 1.05 * scale);
      strand.rotation.set(
        ((n % 4) * Math.PI) / 4,
        ((n % 3) * Math.PI) / 3,
        n * 0.42,
      );
      e.group.add(strand);
    }
  }
  function hangEnemy(e) {
    let best = null,
      bestDistance = Infinity;
    const p = e.group.position;
    for (const b of collision) {
      const x = THREE.MathUtils.clamp(p.x, b.x - b.w / 2, b.x + b.w / 2),
        z = THREE.MathUtils.clamp(p.z, b.z - b.d / 2, b.z + b.d / 2);
      const candidates = [
        [b.x - b.w / 2 - 0.8, z],
        [b.x + b.w / 2 + 0.8, z],
        [x, b.z - b.d / 2 - 0.8],
        [x, b.z + b.d / 2 + 0.8],
      ];
      for (const [wx, wz] of candidates) {
        const distance = Math.hypot(wx - p.x, wz - p.z);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = new THREE.Vector3(wx, Math.min(b.h - 4, e.boss ? 3 : 4), wz);
        }
      }
    }
    if (best && bestDistance < 35) {
      e.hangTarget = best;
      const rope = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 2.2 * (e.boss ? 1.7 : 1), 0),
          new THREE.Vector3(0, 4.2 * (e.boss ? 1.7 : 1), 0),
        ]),
        webStrandMat,
      );
      e.group.add(rope);
      e.hangRope = rope;
    }
  }
  // Local glTF cat model; a simple cat remains visible if loading fails.
  const missionMarker = new THREE.Group();
  scene.add(missionMarker);
  missionMarker.visible = false;
  const markerMat = new THREE.MeshBasicMaterial({
    color: 0x51f4ff,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  block(missionMarker, beamGeo, markerMat, 0, 40, 0, 1, 1, 1);
  const halo = block(
    missionMarker,
    new THREE.TorusGeometry(2, 0.12, 8, 40),
    new THREE.MeshBasicMaterial({ color: 0x51f4ff }),
    0,
    0.2,
    0,
    1,
    1,
    1,
  );
  halo.rotation.x = Math.PI / 2;
  const catRoot = new THREE.Group();
  missionMarker.add(catRoot);
  const catLabel = bossLabel("KATT");
  catLabel.position.y = 3.2;
  catLabel.scale.set(4.2, 0.8, 1);
  missionMarker.add(catLabel);
  const catFallback = new THREE.Group();
  catRoot.add(catFallback);
  const catFur = mat(0xa7754c);
  block(catFallback, sphere, catFur, 0, 0.4, 0, 0.42, 0.4, 0.3);
  block(catFallback, sphere, catFur, 0, 0.85, -0.1, 0.3, 0.3, 0.25);
  for (const side of [-1, 1])
    block(catFallback, cone, catFur, side * 0.2, 1.12, -0.1, 0.1, 0.25, 0.1);
  new GLTFLoader().load(
    "./models/cat.glb",
    (gltf) => {
      const model = gltf.scene;
      const bounds = new THREE.Box3().setFromObject(model),
        size = bounds.getSize(new THREE.Vector3()),
        center = bounds.getCenter(new THREE.Vector3());
      const scale = 1.4 / Math.max(size.y, 0.01);
      model.scale.setScalar(scale);
      model.position.set(
        -center.x * scale,
        -bounds.min.y * scale,
        -center.z * scale,
      );
      catRoot.add(model);
      catFallback.visible = false;
    },
    undefined,
    (e) => console.warn("Kattmodellen kunde inte laddas", e),
  );
  let capRoot = null,
    capMixer = null,
    capActions = {},
    capAction = null,
    capAsked = false,
    companionActive = false,
    capAttackTimer = 0,
    capTeamThugs = 0,
    capTeamBosses = 0,
    capTalkPending = false,
    capFalling = false,
    capVerticalSpeed = 0,
    capBeam = null,
    capShield = null,
    capShieldFlight = null,
    capShieldCooldown = 0,
    capThrowAnimTime = 0,
    capCarriedShields = [];
  document.getElementById("capFollow").onclick = () => {
    companionActive = true;
    capFalling = true;
    capVerticalSpeed = -1;
    playCap("lunge_land");
    setVisible(document.getElementById("capChoice"), false);
    missionAdd("capRoof", 1);
  };
  document.getElementById("capSolo").onclick = () => {
    companionActive = false;
    setVisible(document.getElementById("capChoice"), false);
    missionAdd("capRoof", 1);
  };
  new GLTFLoader().load(
    "./models/captain-america.glb",
    (gltf) => {
      capRoot = new THREE.Group();
      scene.add(capRoot);
      capBeam = new THREE.Mesh(
        beamGeo,
        new THREE.MeshBasicMaterial({
          color: 0x55a854,
          transparent: true,
          opacity: 0.32,
          depthWrite: false,
        }),
      );
      capBeam.position.y = 40;
      capBeam.visible = false;
      scene.add(capBeam);
      const model = gltf.scene;
      model.updateMatrixWorld(true);
      const capShieldNode = model.getObjectByName("Object_9");
      if (capShieldNode && !capCarriedShields.includes(capShieldNode))
        capCarriedShields.push(capShieldNode);
      const bounds = new THREE.Box3().setFromObject(model),
        height = bounds.max.y - bounds.min.y;
      model.scale.setScalar(2.5 / height);
      model.position.set(
        (-(bounds.min.x + bounds.max.x) * 1.25) / height,
        (-bounds.min.y * 2.5) / height,
        (-(bounds.min.z + bounds.max.z) * 1.25) / height,
      );
      model.rotation.y = Math.PI;
      capRoot.add(model);
      model.traverse((o) => {
        if (o.isMesh) {
          const shieldName = (
            (o.name || "") +
            " " +
            (o.geometry?.name || "")
          ).toLowerCase();
          if (shieldName.includes("shield")) capCarriedShields.push(o);
          o.material = Array.isArray(o.material)
            ? o.material.map(cloneCapMaterial)
            : cloneCapMaterial(o.material);
        }
      });
      const capLight = new THREE.PointLight(0x55a854, 4, 12);
      capLight.position.set(0, 1.8, 0);
      capRoot.add(capLight);
      const capHalo = new THREE.Mesh(
        new THREE.TorusGeometry(1.2, 0.12, 8, 32),
        new THREE.MeshBasicMaterial({
          color: 0x55ff64,
          transparent: true,
          opacity: 0.9,
        }),
      );
      capHalo.rotation.x = Math.PI / 2;
      capHalo.position.y = 0.12;
      capRoot.add(capHalo);
      capRoot.visible = false;
      if (missionPoint && missionTypes[missionIndex].type === "capRoof") {
        capRoot.position.copy(missionPoint);
        capRoot.visible = true;
      }
      capMixer = new THREE.AnimationMixer(model);
      for (const clip of gltf.animations)
        capActions[clip.name] = capMixer.clipAction(clip);
    },
    undefined,
    (e) => console.warn("Cap-modellen kunde inte laddas", e),
  );
  let capPauseQuestionActive = false;
  const capTalk = document.getElementById("capTalk");
  const capTalkText = document.getElementById("capTalkText");
  const capTeamYes = document.getElementById("capTeamYes");
  const capTeamNo = document.getElementById("capTeamNo");
  const capReadButtons = [
    document.getElementById("capReadA"),
    document.getElementById("capReadB"),
    document.getElementById("capReadC"),
  ];
  const capReadingCards = [
    {
      story: "Vad är 1 + 2?",
      options: ["3", "4", "5"],
      answer: "3",
      hint: "Börja på ett och räkna två steg framåt.",
    },
    {
      story: "Vad är 3 + 1?",
      options: ["4", "5", "2"],
      answer: "4",
      hint: "Lägg till ett steg efter tre.",
    },
    {
      story: "Vad är 2 + 2?",
      options: ["4", "3", "5"],
      answer: "4",
      hint: "Räkna två steg vidare från två.",
    },
    {
      story: "Vad är 5 - 1?",
      options: ["4", "3", "6"],
      answer: "4",
      hint: "Ta bort ett från fem.",
    },
    {
      story: "Vad är 3 - 1?",
      options: ["2", "1", "4"],
      answer: "2",
      hint: "Ta bort ett från tre.",
    },
    {
      story: "Vad är 1 + 1?",
      options: ["2", "3", "0"],
      answer: "2",
      hint: "Ett steg vidare från ett.",
    },
    {
      story: "Vad är snö?",
      options: ["Kall", "Varm", "Rund"],
      answer: "Kall",
      hint: "Tänk på hur det känns ute på vintern.",
    },
    {
      story: "Vad gör en fisk?",
      options: ["Simmar", "Flyger", "Skäller"],
      answer: "Simmar",
      hint: "Fisken rör sig i vattnet.",
    },
    {
      story: "Vilken form har en boll?",
      options: ["Rund", "Platt", "Fyrkantig"],
      answer: "Rund",
      hint: "Bollen kan rulla åt alla håll.",
    },
    {
      story: "Vad kan en fågel göra?",
      options: ["Flyga", "Gräva", "Simma"],
      answer: "Flyga",
      hint: "Fågeln använder sina vingar.",
    },
    {
      story: "Hur känns eld?",
      options: ["Varm", "Kall", "Blöt"],
      answer: "Varm",
      hint: "Eld kan värma och bränna.",
    },
    {
      story: "Vilken färg har gräs?",
      options: ["Grönt", "Lila", "Blått"],
      answer: "Grönt",
      hint: "Titta på gräset i en park.",
    },
    {
      story: "Hur många ben har en hund?",
      options: ["Fyra", "Två", "Sex"],
      answer: "Fyra",
      hint: "Räkna hundens tassar.",
    },
    {
      story: "Vad lyser på natten?",
      options: ["Månen", "Sko", "Boll"],
      answer: "Månen",
      hint: "Titta upp mot himlen när det är mörkt.",
    },
    {
      story: "Vad har fyra hjul?",
      options: ["Bil", "Fisk", "Fågel"],
      answer: "Bil",
      hint: "Fordonet kör på vägen.",
    },
    {
      story: "Vad säger en katt?",
      options: ["Mjau", "Vov", "Bää"],
      answer: "Mjau",
      hint: "Kattens ljud börjar på m.",
    },
    {
      story: "Vad säger en hund?",
      options: ["Vov", "Mjau", "Nöff"],
      answer: "Vov",
      hint: "Hunden skäller.",
    },
    {
      story: "Vilken färg har en banan?",
      options: ["Gul", "Blå", "Röd"],
      answer: "Gul",
      hint: "Den mogna bananen har solens färg.",
    },
    {
      story: "Vad har Spidey?",
      options: ["Sköld", "Nät", "Trollstav"],
      answer: "Sköld",
      hint: "Spidey håller den på armen.",
    },
    {
      story: "Vad kan du läsa?",
      options: ["Bok", "Sko", "Boll"],
      answer: "Bok",
      hint: "Du bläddrar i den och läser orden.",
    },
    {
      story: "Vad kan du äta?",
      options: ["Äpple", "Boll", "Sko"],
      answer: "Äpple",
      hint: "Det är en frukt.",
    },
    {
      story: "Vad använder Spidey?",
      options: ["Nät", "Sköld", "Fisk"],
      answer: "Nät",
      hint: "Spidey skjuter trådar som fastnar.",
    },
    {
      story: "Vem hjälper Spidey?",
      options: ["Människor", "Stenar", "Skor"],
      answer: "Människor",
      hint: "En hjälte hjälper dem som behöver hjälp.",
    },
    {
      story: "Vad säger en ko?",
      options: ["Muu", "Mjau", "Vov"],
      answer: "Muu",
      hint: "Kon råmar.",
    },
    {
      story: "Vad lyser på dagen?",
      options: ["Solen", "Månen", "Lampa"],
      answer: "Solen",
      hint: "Den värmer hela jorden på dagen.",
    },
    {
      story: "Vad åker på rälsen?",
      options: ["Tåg", "Båt", "Cykel"],
      answer: "Tåg",
      hint: "Det långa fordonet har många vagnar.",
    },
    {
      story: "Vad växer i en trädgård?",
      options: ["Blommor", "Bilar", "Skor"],
      answer: "Blommor",
      hint: "De har blad och kan dofta gott.",
    },
    { story: "Vill du ta paus?", pause: true },
  ];
  let capReadingDeck = [];
  function nextCapReadingCard() {
    if (!capReadingDeck.length) {
      capReadingDeck = capReadingCards.slice();
      for (let i = capReadingDeck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [capReadingDeck[i], capReadingDeck[j]] = [
          capReadingDeck[j],
          capReadingDeck[i],
        ];
      }
    }
    return capReadingDeck.pop();
  }
  function finishCapReading(correct) {
    capTalkText.textContent = correct
      ? "Rätt! Ska vi gå?"
      : "Inte riktigt. Läs igen och tänk efter!";
    for (const button of capReadButtons) setHidden(button, true);
    capTeamYes.textContent = "Ja";
    capTeamNo.textContent = "Nej";
    setVisible(capTeamYes, true);
    setVisible(capTeamNo, true);
    if (correct) speakText("Rätt! Ska vi gå?");
  }
  function chooseCapReadingAnswer(button, card) {
    if (button.textContent === card.answer) {
      finishCapReading(true);
      return;
    }
    capTalkText.textContent = "Inte riktigt. " + card.hint + " Försök igen!";
    speakText("Inte riktigt. " + card.hint + " Försök igen!");
  }
  function showCapReadingCard() {
    if (!capTalk || !capTalkText) return;
    const card = nextCapReadingCard();
    capPauseQuestionActive = !!card.pause;
    capTalk.classList.add("active");
    setVisible(capTalk, true);
    capTalkText.textContent = card.story;
    for (const button of capReadButtons) setHidden(button, true);
    setVisible(capTeamYes, false);
    setVisible(capTeamNo, false);
    if (card.pause) {
      setHidden(capReadButtons[0], false);
      capReadButtons[0].textContent = "Ja";
      capReadButtons[0].onclick = () => capTeamYes.click();
      setHidden(capReadButtons[1], false);
      capReadButtons[1].textContent = "Nej";
      capReadButtons[1].onclick = () => capTeamNo.click();
      setVisible(capTeamYes, false);
      setVisible(capTeamNo, false);
      return;
    }
    const options = card.options.slice();
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    capReadButtons.forEach((button, index) => {
      button.textContent = options[index];
      setHidden(button, false);
      button.onclick = () => chooseCapReadingAnswer(button, card);
    });
  }
  function recordCapTeamCatch(isBoss) {
    if (!companionActive || capTalkPending) return;
    if (isBoss) capTeamBosses++;
    else capTeamThugs++;
    if (capTeamThugs >= 10 || capTeamBosses >= 3) {
      capTalkPending = true;
      companionActive = false;
      missionElement.textContent = "Gå till hjälten!";
      say("fangad", true, "Captain America vill prata. Gå fram!");
    }
  }
  document.getElementById("capTeamYes").onclick = () => {
    if (capPauseQuestionActive) {
      capPauseQuestionActive = false;
      capTalkPending = false;
      companionActive = false;
      setVisible(document.getElementById("capTalk"), false);
      missionElement.textContent = "Du går själv.";
      return;
    }
    capTalkPending = false;
    capTeamThugs = 0;
    capTeamBosses = 0;
    companionActive = true;
    capFalling = true;
    capVerticalSpeed = -1;
    playCap("lunge_land");
    setVisible(document.getElementById("capTalk"), false);
    setHidden(document.getElementById("capReadA"), false);
    setHidden(document.getElementById("capReadB"), false);
    setHidden(document.getElementById("capReadC"), false);
    setVisible(document.getElementById("capTeamYes"), false);
    setVisible(document.getElementById("capTeamNo"), false);
    missionElement.textContent = "Hjälten följer med!";
  };
  document.getElementById("capTeamNo").onclick = () => {
    if (capPauseQuestionActive) {
      capPauseQuestionActive = false;
      capTalkPending = false;
      companionActive = true;
      setVisible(document.getElementById("capTalk"), false);
      missionElement.textContent = "Hjälten följer med!";
      return;
    }
    capTalkPending = false;
    companionActive = false;
    setVisible(document.getElementById("capTalk"), false);
    missionElement.textContent = "Du går själv.";
  };
  let capWaypoint = null,
    capPathTimer = 0,
    capPathGoalX = Infinity,
    capPathGoalZ = Infinity;
  function capFindWaypoint(sx, sz, gx, gz, canWalk, canMove) {
    const step = 4,
      minX = Math.floor(Math.min(sx, gx) / step) - 8,
      maxX = Math.ceil(Math.max(sx, gx) / step) + 8,
      minZ = Math.floor(Math.min(sz, gz) / step) - 8,
      maxZ = Math.ceil(Math.max(sz, gz) / step) + 8,
      width = maxX - minX + 1,
      height = maxZ - minZ + 1,
      total = width * height;
    if (total > 12000) return null;
    const startX = Math.max(
        0,
        Math.min(width - 1, Math.round(sx / step) - minX),
      ),
      startZ = Math.max(0, Math.min(height - 1, Math.round(sz / step) - minZ)),
      start = startZ * width + startX,
      parents = new Int32Array(total),
      queue = new Int32Array(total);
    parents.fill(-2);
    parents[start] = -1;
    let head = 0,
      tail = 0,
      found = -1;
    queue[tail++] = start;
    while (head < tail) {
      const at = queue[head++],
        ix = at % width,
        iz = Math.floor(at / width),
        x = (minX + ix) * step,
        z = (minZ + iz) * step;
      if (Math.hypot(x - gx, z - gz) < step * 1.5) {
        found = at;
        break;
      }
      for (const [ox, oz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = ix + ox,
          nz = iz + oz;
        if (nx < 0 || nz < 0 || nx >= width || nz >= height) continue;
        const ni = nz * width + nx;
        if (parents[ni] !== -2) continue;
        const px = (minX + nx) * step,
          pz = (minZ + nz) * step;
        if (!canWalk(px, pz) || !canMove(x, z, px, pz)) continue;
        parents[ni] = at;
        queue[tail++] = ni;
      }
    }
    if (found < 0) return null;
    let at = found;
    while (parents[at] !== start && parents[at] >= 0) at = parents[at];
    return at === start
      ? null
      : new THREE.Vector3(
          (minX + (at % width)) * step,
          0,
          (minZ + Math.floor(at / width)) * step,
        );
  }
  function playCap(name) {
    const next = capActions[name];
    if (next && capAction !== next) {
      capAction?.fadeOut(0.2);
      next.reset().fadeIn(0.2).play();
      capAction = next;
    }
  }
  function cloneCapMaterial(material) {
    const copy = material.clone();
    if (copy.emissive) {
      copy.emissive.set(0x55a854);
      copy.emissiveIntensity = 0.3;
    }
    return copy;
  }
  function makeCapShield() {
    const group = new THREE.Group();
    const red = new THREE.MeshStandardMaterial({
        color: 0xd71920,
        metalness: 0.35,
        roughness: 0.4,
      }),
      white = new THREE.MeshStandardMaterial({
        color: 0xf4f4f4,
        metalness: 0.2,
        roughness: 0.45,
      }),
      blue = new THREE.MeshStandardMaterial({
        color: 0x1765b5,
        metalness: 0.3,
        roughness: 0.4,
      });
    const disk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 0.14, 32),
      red,
    );
    group.add(disk);
    for (const radius of [0.48, 0.34]) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius, 0.055, 8, 32),
        radius === 0.48 ? white : red,
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.08;
      group.add(ring);
    }
    const center = new THREE.Mesh(new THREE.CircleGeometry(0.25, 32), blue);
    center.rotation.x = -Math.PI / 2;
    center.position.y = 0.09;
    group.add(center);
    const starShape = new THREE.Shape();
    starShape.moveTo(0, 0.18);
    starShape.lineTo(0.045, 0.05);
    starShape.lineTo(0.18, 0.05);
    starShape.lineTo(0.075, -0.025);
    starShape.lineTo(0.115, -0.16);
    starShape.lineTo(0, -0.08);
    starShape.lineTo(-0.115, -0.16);
    starShape.lineTo(-0.075, -0.025);
    starShape.lineTo(-0.18, 0.05);
    starShape.lineTo(-0.045, 0.05);
    starShape.closePath();
    const star = new THREE.Mesh(new THREE.ShapeGeometry(starShape), white);
    star.rotation.x = -Math.PI / 2;
    star.position.y = 0.1;
    group.add(star);
    group.visible = false;
    scene.add(group);
    return group;
  }
  function launchCapShield(target) {
    if (!capRoot || !target || target.captured) return;
    if (!capShield) capShield = makeCapShield();
    for (const part of capCarriedShields) part.visible = false;
    capThrowAnimTime = 0.9;
    const startY = target.group.position.y + (target.boss ? 2 : 1.2),
      direction = new THREE.Vector3(
        target.group.position.x - capRoot.position.x,
        0,
        target.group.position.z - capRoot.position.z,
      );
    if (direction.lengthSq() < 0.01) return;
    direction.normalize();
    capShield.position.set(capRoot.position.x, startY, capRoot.position.z);
    capShield.rotation.set(0, 0, 0);
    capShield.visible = true;
    capShieldFlight = {
      target,
      direction,
      hits: 0,
      hit: new Set(),
      life: 8,
      returning: false,
    };
    const throwAction = capActions.attack_heavy1;
    if (throwAction) {
      capAction?.fadeOut(0.1);
      capAction = throwAction;
      capAction.setLoop(THREE.LoopOnce, 1);
      capAction.clampWhenFinished = true;
      capAction.reset().fadeIn(0.1).play();
    }
  }
  function stopCapShield() {
    if (capShield) capShield.visible = false;
    for (const part of capCarriedShields) part.visible = true;
    capShieldFlight = null;
  }
  function returnCapShield(flight) {
    flight.returning = true;
    flight.target = null;
    flight.life = Math.max(flight.life, 4);
  }
  function updateCapShield(dt) {
    const flight = capShieldFlight;
    if (!flight) return;
    flight.life -= dt;
    if (flight.life <= 0) {
      stopCapShield();
      return;
    }
    if (flight.returning) {
      if (!capRoot) {
        stopCapShield();
        return;
      }
      const dx = capRoot.position.x - capShield.position.x,
        dz = capRoot.position.z - capShield.position.z,
        distance = Math.hypot(dx, dz);
      if (distance < 1.5) {
        stopCapShield();
        return;
      }
      flight.direction.set(dx, 0, dz).normalize();
    } else if (
      !flight.target ||
      !enemies.includes(flight.target) ||
      flight.target.captured
    ) {
      returnCapShield(flight);
      return;
    }
    const from = capShield.position.clone();
    const nextPosition = from
      .clone()
      .addScaledVector(flight.direction, 24 * dt);
    if (
      shieldPathBlocked(
        from.x,
        from.z,
        nextPosition.x,
        nextPosition.z,
        capShield.position.y,
      )
    ) {
      if (flight.returning) stopCapShield();
      else returnCapShield(flight);
      return;
    }
    capShield.position.copy(nextPosition);
    capShield.rotation.y += dt * 10;
    if (flight.returning) {
      if (
        Math.hypot(
          capRoot.position.x - capShield.position.x,
          capRoot.position.z - capShield.position.z,
        ) < 1.5
      )
        stopCapShield();
      return;
    }
    const target = flight.target,
      to = capShield.position,
      dx = to.x - from.x,
      dz = to.z - from.z,
      lengthSq = dx * dx + dz * dz,
      along = lengthSq
        ? THREE.MathUtils.clamp(
            ((target.group.position.x - from.x) * dx +
              (target.group.position.z - from.z) * dz) /
              lengthSq,
            0,
            1,
          )
        : 0,
      nearX = from.x + dx * along,
      nearZ = from.z + dz * along;
    if (
      Math.hypot(
        target.group.position.x - nearX,
        target.group.position.z - nearZ,
      ) < 1.35 &&
      Math.abs(target.group.position.y + (target.boss ? 2 : 1.2) - to.y) < 1.8
    ) {
      target.shieldStun = 4.5;
      target.attackTime = 0;
      target.attackCooldown = Math.max(target.attackCooldown, 4.5);
      target.hitReact = 0.45;
      addWebbing(target);
      flight.hit.add(target);
      flight.hits++;
      if (flight.hits >= 3) {
        returnCapShield(flight);
        return;
      }
      let next = null,
        best = 26;
      for (const candidate of enemies) {
        if (
          candidate.captured ||
          flight.hit.has(candidate) ||
          Math.abs(
            candidate.group.position.y + (candidate.boss ? 2 : 1.2) - to.y,
          ) > 1.8
        )
          continue;
        const d = Math.hypot(
          candidate.group.position.x - target.group.position.x,
          candidate.group.position.z - target.group.position.z,
        );
        if (
          d < best &&
          !shieldPathBlocked(
            target.group.position.x,
            target.group.position.z,
            candidate.group.position.x,
            candidate.group.position.z,
            capShield.position.y,
          ) &&
          !wallBlocks(
            target.group.position.x,
            target.group.position.z,
            candidate.group.position.x,
            candidate.group.position.z,
            target.group.position.y,
          )
        ) {
          next = candidate;
          best = d;
        }
      }
      if (!next) {
        returnCapShield(flight);
        return;
      }
      flight.target = next;
      flight.direction
        .set(
          next.group.position.x - target.group.position.x,
          0,
          next.group.position.z - target.group.position.z,
        )
        .normalize();
      flight.life = Math.max(flight.life, 2);
    }
  }
  const missionBeam = new THREE.MeshBasicMaterial({
    color: 0x4de9ff,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
  function clearMissionMarker() {
    missionMarker.visible = false;
    missionPoint = null;
    if (missionEnemy && missionEnemy.beam) missionEnemy.beam.material = beamMat;
    missionEnemy = null;
    missionBoss = null;
  }
  function missionInstruction(hint) {
    const type = missionTypes[missionIndex].type;
    const activeBoss = enemies.find((e) => e.boss && !e.captured),
      bossActive = !!activeBoss;
    if (hint && bossActive)
      return (
        "Pilen visar " +
        activeBoss.name +
        ". Fånga den först, så hittar vi uppdraget sedan!"
      );
    const texts = {
      cat: hint
        ? "Följ pilen till katten. Håll hoppknappen inne för att svinga upp på taket!"
        : "En katt behöver hjälp! Följ pilen och ta dig upp på taket.",
      roofBoss: hint
        ? "Följ pilen och svinga upp till taket. Håll sedan inne nätknappen!"
        : latestBossName + " finns på ett tak! Följ pilen och fånga den.",
      target: hint
        ? "Leta efter den blå ljuspelaren och håll inne nätknappen!"
        : "Nu ska vi fånga den markerade boven. Följ pilen!",
      roof: hint
        ? "Följ den blå ljuspelaren och svinga till taket!"
        : "Nytt uppdrag! Ta dig till det lysande taket.",
      catch: hint
        ? "Följ pilen och håll inne nätknappen nära bovarna."
        : "Nu ska vi fånga tre bovar!",
      swing: hint
        ? "Hoppa och håll inne hoppknappen för att svinga."
        : "Svinga genom staden i åtta sekunder!",
      move: hint
        ? "Använd pilarna eller styrspaken för att springa."
        : "Nu springer vi genom staden!",
    };
    return texts[type] || "Följ pilen!";
  }
  function prepareMission() {
    const type = missionTypes[missionIndex].type;
    if (type === "capRoof" || type === "cat" || type === "roof") {
      if (!missionPoint) {
        const options = collision
          .map((b) => ({
            b,
            d: Math.hypot(b.x - player.position.x, b.z - player.position.z),
          }))
          .filter((o) => o.d > 22 && o.d < 65)
          .sort((a, b) => a.d - b.d);
        if (options.length) {
          const b = options[0].b;
          missionPoint = new THREE.Vector3(
            b.x + b.w * 0.3,
            b.h + 0.25,
            b.z + b.d * 0.3,
          );
          missionMarker.position.copy(missionPoint);
          missionMarker.visible = true;
          catRoot.visible = type === "cat";
          catLabel.visible = type === "cat";
          if (type === "capRoof" && capRoot) {
            capRoot.position.copy(missionPoint);
            capRoot.visible = true;
          }
        }
      }
    } else if (
      type === "roofBoss" &&
      (!missionBoss || !enemies.includes(missionBoss))
    ) {
      missionBoss = spawnEnemy(true, true) || null;
      if (missionBoss) {
        sound("fanfare");
        say("boss", true, bossAnnouncement());
      }
    } else if (
      type === "target" &&
      (!missionEnemy ||
        missionEnemy.captured ||
        !enemies.includes(missionEnemy))
    ) {
      if (missionEnemy) missionEnemy.beam.material = beamMat;
      missionEnemy = enemies.find((e) => !e.boss && !e.captured) || null;
      if (missionEnemy) missionEnemy.beam.material = missionBeam;
    }
  }
  const navigatorBox = document.getElementById("navigator"),
    navigatorArrow = document.getElementById("navigator-arrow"),
    navigatorLabel = document.getElementById("navigator-label"),
    navigatorDistance = document.getElementById("navigator-distance");
  function spawnEnemy(boss = false, onRoof = false) {
    let pos = null,
      roof = null;
    if (onRoof) {
      const choices = collision
        .map((b) => ({
          b,
          d: Math.hypot(b.x - player.position.x, b.z - player.position.z),
        }))
        .filter((o) => o.d > 22 && o.d < 65)
        .sort((a, b) => a.d - b.d);
      if (choices.length) {
        roof = choices[0].b;
        pos = new THREE.Vector3(
          roof.x + roof.w * 0.3,
          roof.h + 0.2,
          roof.z + roof.d * 0.3,
        );
      }
    } else
      for (let i = 0; i < 40; i++) {
        const a = Math.random() * Math.PI * 2,
          dist = 25 + Math.random() * 35,
          x = player.position.x + Math.cos(a) * dist,
          z = player.position.z + Math.sin(a) * dist;
        if (
          !collision.some(
            (b) =>
              Math.abs(x - b.x) < b.w / 2 + 2 &&
              Math.abs(z - b.z) < b.d / 2 + 2,
          )
        ) {
          pos = new THREE.Vector3(x, 0, z);
          break;
        }
      }
    if (!pos) return false;
    const designIndex = boss
        ? Math.floor(Math.random() * bossDesigns.length)
        : -1,
      design = boss ? bossDesigns[designIndex] : null;
    const flyingGoblin = boss && design?.kind === "goblin";
    if (flyingGoblin) pos.y = roof ? roof.h + 3.5 : 10.5;
    const group = new THREE.Group();
    group.position.copy(pos);
    scene.add(group);
    const scale = boss ? 1.7 : 1;
    const figure = new THREE.Group();
    figure.scale.setScalar(scale);
    group.add(figure);
    const costume = boss
      ? bossColors[designIndex]
      : thugColors[Math.floor(Math.random() * thugColors.length)];
    block(figure, sphere, costume, 0, 1.05, 0, 0.56, 0.7, 0.34);
    for (const side of [-1, 1])
      block(
        figure,
        sphere,
        costume,
        side * 0.24,
        1.28,
        -0.15,
        0.31,
        0.29,
        0.24,
      );
    block(
      figure,
      sphere,
      design?.kind === "octopus" || !boss ? skin : costume,
      0,
      1.91,
      0,
      0.38,
      0.4,
      0.36,
    );
    // Mask, eyes, gloves and boots make each figure readable at a distance.
    if (!boss) {
      block(figure, sphere, enemyDark, 0, 1.96, -0.32, 0.38, 0.14, 0.1);
      block(figure, sphere, enemyDark, 0, 2.18, 0.01, 0.39, 0.18, 0.36);
      block(figure, box, enemyDark, 0, 0.83, -0.34, 0.9, 0.13, 0.05);
      block(figure, box, metal, 0, 0.83, -0.38, 0.16, 0.1, 0.04);
    }
    for (const side of [-1, 1]) {
      block(figure, sphere, enemyDark, side * 0.25, 0.27, 0, 0.18, 0.37, 0.2);
      block(
        figure,
        sphere,
        enemyDark,
        side * 0.25,
        0.05,
        -0.07,
        0.2,
        0.11,
        0.28,
      );
      block(figure, sphere, costume, side * 0.65, 1.05, 0, 0.19, 0.52, 0.2);
      block(figure, sphere, enemyDark, side * 0.65, 0.63, 0, 0.18, 0.17, 0.17);
      if (!boss || design.kind === "goblin" || design.kind === "rhino") {
        block(
          figure,
          sphere,
          enemyDark,
          side * 0.14,
          1.98,
          -0.33,
          0.1,
          0.08,
          0.045,
        );
        block(
          figure,
          sphere,
          materials.white,
          side * 0.14,
          1.98,
          -0.37,
          0.055,
          0.04,
          0.025,
        );
      }
    }
    if (design) {
      latestBossName = design.name;
      group.add(bossLabel(design.name));
      if (design.kind === "goblin") {
        for (const side of [-1, 1]) {
          const ear = block(
            figure,
            cone,
            costume,
            side * 0.44,
            2.05,
            0.02,
            0.15,
            0.6,
            0.13,
          );
          ear.rotation.z = -side * 0.75;
          block(figure, sphere, purple, side * 0.67, 0.68, 0, 0.2, 0.28, 0.2);
        }
        block(figure, box, purple, 0, 0.78, -0.32, 0.82, 0.16, 0.08);
        block(figure, sphere, purple, 0, 1.48, 0.15, 0.55, 0.14, 0.25);
        block(figure, cone, purple, 0, 2.44, 0, 0.43, 0.7, 0.43);
        block(figure, box, purple, 0, 1.37, 0.35, 0.9, 0.16, 0.08);
        for (const side of [-1, 1])
          block(figure, cone, costume, side * 0.4, 2.02, 0, 0.13, 0.38, 0.1);
      }
      if (design.kind === "octopus") {
        block(figure, box, metal, 0, 1.1, -0.34, 0.85, 0.13, 0.08);
        block(figure, sphere, enemyDark, 0, 2.17, 0.02, 0.39, 0.18, 0.36);
        for (const side of [-1, 1]) {
          block(
            figure,
            sphere,
            enemyDark,
            side * 0.16,
            1.96,
            -0.34,
            0.12,
            0.09,
            0.04,
          );
          for (let j = 0; j < 2; j++) {
            const index = (side === -1 ? 0 : 2) + j;
            figure.add(new THREE.Mesh(octoTubes[index], metal));
            const tipY = j === 0 ? 1.9 : 0.85;
            block(
              figure,
              sphere,
              metal,
              side * (j === 0 ? 1.72 : 1.75),
              tipY,
              -0.05,
              0.22,
              0.18,
              0.2,
            );
            for (const clawSide of [-1, 1]) {
              const claw = block(
                figure,
                cone,
                metal,
                side * (j === 0 ? 1.72 : 1.75) + clawSide * 0.14,
                tipY - 0.14,
                -0.1,
                0.065,
                0.28,
                0.065,
              );
              claw.rotation.z = clawSide * 0.3;
            }
          }
        }
      }
      if (design.kind === "rhino") {
        for (const side of [-1, 1]) {
          block(figure, sphere, metal, side * 0.62, 1.45, 0, 0.4, 0.38, 0.38);
          block(
            figure,
            sphere,
            metal,
            side * 0.66,
            1.02,
            0.03,
            0.29,
            0.56,
            0.3,
          );
          block(figure, sphere, metal, side * 0.3, 0.38, 0, 0.26, 0.43, 0.27);
        }
        const horn = block(
          figure,
          cone,
          metal,
          0,
          2.12,
          -0.45,
          0.16,
          0.55,
          0.16,
        );
        horn.rotation.x = -1.05;
        block(figure, sphere, metal, 0, 1.1, 0.07, 0.68, 0.75, 0.42);
      }
      if (design.kind === "electro") {
        for (const side of [-1, 1]) {
          block(figure, sphere, yellow, side * 0.65, 0.75, 0, 0.2, 0.21, 0.2);
          const bolt = block(
            figure,
            box,
            yellow,
            side * 0.38,
            1.23,
            -0.31,
            0.12,
            0.65,
            0.07,
          );
          bolt.rotation.z = side * 0.45;
        }
        for (let j = 0; j < 5; j++) {
          const spike = block(
            figure,
            cone,
            yellow,
            Math.sin((j * Math.PI * 2) / 5) * 0.3,
            1.93 + Math.cos((j * Math.PI * 2) / 5) * 0.3,
            -0.25,
            0.12,
            0.5,
            0.08,
          );
          spike.rotation.z = (-j * Math.PI * 2) / 5;
        }
        block(figure, box, yellow, 0, 1.05, -0.35, 0.16, 0.85, 0.04);
      }
    }
    const beam = block(group, beamGeo, beamMat, 0, 40, 0, 1, 1, 1);
    const net = block(
      group,
      netGeo,
      netMat,
      0,
      1.2 * scale,
      0,
      1.2 * scale,
      1.4 * scale,
      1.2 * scale,
    );
    net.visible = false;
    const enemy = {
      group,
      figure,
      beam,
      net,
      boss,
      roof,
      kind: design?.kind || null,
      name: design?.name || null,
      hits: boss
        ? ["octopus", "lizard", "scorpion"].includes(design?.kind)
          ? 9
          : 7
        : 3,
      flyHeight: flyingGoblin ? 10.5 : null,
      hitReact: 0,
      hitStyle: Math.floor(Math.random() * 3),
      phase: Math.random() * 7,
      dir: Math.random() * Math.PI * 2,
      captured: 0,
      attackCooldown: 0,
      webLayers: 0,
      hangTarget: null,
      hangRope: null,
      shieldStun: 0,
    };
    enemies.push(enemy);
    if (enemy.kind === "electro") createElectroEffect(enemy);
    if (
      [
        "rhino",
        "venom",
        "shocker",
        "octopus",
        "lizard",
        "scorpion",
        "goblin",
        "electro",
      ].includes(enemy.kind)
    )
      attachVillain(enemy);
    return enemy;
  }
  function fire() {
    if (shotCooldown > 0) return;
    shotCooldown = 0.19;
    shootPoseTime = 0.3;
    sound("shot");
    let activeTarget = null,
      activeDistance = 65,
      capturedTarget = null,
      capturedDistance = 65;
    for (const e of enemies) {
      const d = e.group.position.distanceTo(player.position);
      if (d >= 65) continue;

      if (e.captured) {
        if (d < capturedDistance) {
          capturedTarget = e;
          capturedDistance = d;
        }
      } else if (d < activeDistance) {
        activeTarget = e;
        activeDistance = d;
      }
    }
    const target = activeTarget || capturedTarget;
    body.updateWorldMatrix(true, true);
    const hand = heroRig
      ? heroRig.hand.bone.getWorldPosition(new THREE.Vector3())
      : forearms[1].localToWorld(new THREE.Vector3(0, -0.3, 0));
    const mesh = block(
      scene,
      netGeo,
      netMat,
      hand.x,
      hand.y,
      hand.z,
      0.22,
      0.22,
      0.22,
    );
    const direction = facing.clone();
    shots.push({ mesh, target, direction, life: 1.4 });
  }
  function updateGame(dt, pad) {
    if (!playing) {
      setVisible(navigatorBox, false);
      trapVisual.visible = false;
      return;
    }
    if (
      document.getElementById("capTalk").classList.contains("is-visible") ||
      document.getElementById("capChoice").classList.contains("is-visible")
    )
      return;
    updateAbilities(dt, pad);
    timeLeft = Math.max(0, timeLeft - dt);
    totalElapsed += dt;
    updateTotalDisplay();
    trappedTime = Math.max(0, trappedTime - dt);
    trapImmunity = Math.max(0, trapImmunity - dt);
    trapVisual.visible = trappedTime > 0;
    trapVisual.rotation.y += dt * 2;
    shotCooldown -= dt;
    spawnTimer -= dt;
    voiceTimer -= dt;
    hintTimer -= dt;
    if (missionAnnouncement && voiceTimer <= 0) {
      if (guide(missionInstruction(false))) {
        missionAnnouncement = false;
        hintTimer = 25;
      }
    } else if (hintTimer <= 0 && voiceTimer <= 0) {
      if (guide(missionInstruction(true))) hintTimer = 30;
    }
    if (spawnTimer <= 0) {
      if (enemies.filter((e) => !e.captured && !e.boss).length < 7)
        spawnEnemy();
      if (bossPending && spawnEnemy(true)) {
        bossPending = false;
        sound("fanfare");
        say("boss", true, bossAnnouncement());
      }
      spawnTimer = 0.7;
    }
    prepareMission();
    if (keys.web || pad.web) fire();
    for (let i = shots.length - 1; i >= 0; i--) {
      const shot = shots[i];
      shot.life -= dt;
      shot.mesh.rotation.x += dt * 10;
      shot.mesh.rotation.y += dt * 8;
      const target = shot.target;
      if (target && !enemies.includes(target)) shot.target = null;
      if (shot.life <= 0) {
        scene.remove(shot.mesh);
        shots.splice(i, 1);
        continue;
      }
      if (!shot.target) {
        shot.mesh.position.addScaledVector(shot.direction, 45 * dt);
        continue;
      }
      const dest = target.group.position
        .clone()
        .add(new THREE.Vector3(0, target.boss ? 2 : 1.2, 0));
      const delta = dest.sub(shot.mesh.position),
        step = 45 * dt;
      if (delta.length() <= step) {
        const e = target;
        sound("hit");
        addWebbing(e);
        e.hitReact =
          (e.villainActions &&
            Object.values(e.villainActions)
              .find((a) => a.getClip().name.includes("Passive_OnStart"))
              ?.getClip().duration) ||
          0.5;
        if (!e.captured) {
          e.hits--;
          if (e.hits > 0 && e.boss) say("traff");
          if (e.hits <= 0) {
            e.captured = 7;
            recordCapTeamCatch(e.boss);
            e.net.visible = true;
            e.beam.visible = false;
            addWebbing(e, true);
            hangEnemy(e);
            score += e.boss ? 50 : 10;
            sound(e.boss ? "fanfare" : "point");
            if (e.boss)
              say(
                "seger",
                true,
                bossVoiceLines[e.kind]?.captured ||
                  "Bra jobbat! " + e.name + " \u00e4r f\u00e5ngad!",
              );
            else say("fangad");
            if (e === missionBoss) missionAdd("roofBoss", 1);
            if (!e.boss) {
              caught++;
              if (e === missionEnemy) missionAdd("target", 1);
              else missionAdd("catch", 1);
              if (caught % 3 === 0) bossPending = true;
            }
          }
        }
        scene.remove(shot.mesh);
        shots.splice(i, 1);
      } else shot.mesh.position.addScaledVector(delta.normalize(), step);
    }
    updateCapShield(dt);
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.captured) {
        if (e.electroEffect) e.electroEffect.visible = false;
        e.captured -= dt;
        e.hitReact = Math.max(0, e.hitReact - dt);
        animateVillain(e, dt, false);
        e.net.rotation.y += dt * 0.6;
        if (e.hangTarget) {
          e.group.position.lerp(e.hangTarget, 1 - Math.exp(-3 * dt));
          e.figure.rotation.z =
            Math.sin(elapsed * (2 + e.hitStyle)) * (0.05 + e.hitReact * 0.35);
          e.figure.rotation.x =
            Math.sin(elapsed * (3 + e.hitStyle)) * (0.03 + e.hitReact * 0.2);
        }
        if (e.captured <= 0) {
          if (e.hangRope) e.hangRope.geometry.dispose();
          scene.remove(e.group);
          enemies.splice(i, 1);
        }
        continue;
      }
      e.shieldStun = Math.max(0, e.shieldStun - dt);
      e.hitReact = Math.max(0, e.hitReact - dt);
      e.figure.rotation.z =
        e.hitReact * Math.sin(elapsed * (12 + e.hitStyle * 3)) * 0.4;
      e.figure.rotation.x = e.hitReact * (e.hitStyle === 1 ? -0.4 : 0.15);
      e.phase += dt;
      const capNearEnemy =
        (companionActive &&
          capRoot &&
          capRoot.visible &&
          Math.hypot(
            e.group.position.x - capRoot.position.x,
            e.group.position.z - capRoot.position.z,
          ) < 7) ||
        e.shieldStun > 0;
      const dx = player.position.x - e.group.position.x,
        dz = player.position.z - e.group.position.z,
        range = Math.hypot(dx, dz);
      const relentlessBoss = ["octopus", "lizard", "scorpion"].includes(e.kind);
      if (
        e.boss &&
        range < (relentlessBoss ? 58 : 45) &&
        (Math.abs(player.position.y - e.group.position.y) < 8 ||
          e.kind === "goblin")
      ) {
        e.dir = Math.atan2(dz, dx);
      } else e.dir += Math.sin(e.phase) * dt * 0.4;
      const speed = capNearEnemy
        ? 0
        : e.kind === "electro" && e.attackTime > 0
          ? 0
          : relentlessBoss
            ? 5.3
            : e.kind === "goblin"
              ? 4.8
              : e.boss
                ? 4.5
                : 2;
      const nx = e.group.position.x + Math.cos(e.dir) * dt * speed,
        nz = e.group.position.z + Math.sin(e.dir) * dt * speed;
      if (
        e.kind === "electro" &&
        e.villainActions?.Electro_Attack_Charge &&
        range < 18 &&
        e.attackCooldown <= 0 &&
        !wallBlocks(
          e.group.position.x,
          e.group.position.z,
          player.position.x,
          player.position.z,
          e.group.position.y,
        )
      ) {
        e.attackTime = electroAttackDuration;
        e.attackCooldown = 7;
        e.electroAttackHitDone = false;
        e.electroAttackHits = Math.random() >= 0.25;
        e.electroMissOffset.set(0, 0, 0);
        if (!e.electroAttackHits) {
          const aimSide = new THREE.Vector3(-dz, 0, dx).normalize();
          e.electroMissOffset
            .copy(aimSide)
            .multiplyScalar(
              (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 2),
            );
        }
      }
      if (e.kind === "goblin" && range < 18 && e.attackCooldown <= 0) {
        e.attackTime = 2.79;
        e.attackCooldown = 5;
      }
      if (e.attackCooldown > 0)
        e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      if (
        e.kind === "electro" &&
        e.attackTime > 0 &&
        !e.electroAttackHitDone &&
        electroAttackDuration - e.attackTime >= electroAttackSequence[0][1]
      ) {
        if (
          e.electroAttackHits &&
          !trapImmunity &&
          range < 18 &&
          !wallBlocks(
            e.group.position.x,
            e.group.position.z,
            player.position.x,
            player.position.z,
            e.group.position.y,
          )
        ) {
          trappedTime = 1.6;
          trapImmunity = 6;
          sound("hit");
          say("fast", true);
        }
        e.electroAttackHitDone = true;
      }
      updateElectroEffect(e);
      if (
        e.boss &&
        e.kind !== "electro" &&
        range < 2.4 &&
        Math.abs(player.position.y - e.group.position.y) < 2.8 &&
        trapImmunity <= 0 &&
        !wallBlocks(
          e.group.position.x,
          e.group.position.z,
          player.position.x,
          player.position.z,
          e.group.position.y,
        )
      ) {
        trappedTime = 1.6;
        trapImmunity = 6;
        if (e.villainMixer) {
          if (e.kind === "shocker") {
            e.attackIndex = (e.attackIndex || 0) + 1;
            e.attackMode = e.attackIndex % 2 ? "special" : "ultimate";
            e.attackTime = e.attackMode === "special" ? 1.96 : 6.52;
          } else
            e.attackTime =
              {
                octopus: 2.5,
                lizard: 2.58,
                scorpion: 2.42,
                goblin: 2.79,
                rhino: 1.32,
                venom: 1.32,
              }[e.kind] || 1.3;
        }
        sound("hit");
        say("fast", true);
      }
      const free =
        e.roof && e.kind !== "goblin"
          ? Math.abs(nx - e.roof.x) < e.roof.w / 2 - 1 &&
            Math.abs(nz - e.roof.z) < e.roof.d / 2 - 1
          : !collision.some(
              (b) =>
                Math.abs(nx - b.x) < b.w / 2 + (e.kind === "goblin" ? 3 : 1) &&
                Math.abs(nz - b.z) < b.d / 2 + (e.kind === "goblin" ? 3 : 1) &&
                (e.kind !== "goblin" || e.group.position.y < b.h + 0.2),
            );
      const unblocked =
        !capNearEnemy &&
        free &&
        !wallBlocks(
          e.group.position.x,
          e.group.position.z,
          nx,
          nz,
          e.group.position.y,
        );
      if (unblocked) {
        e.group.position.x = nx;
        e.group.position.z = nz;
      } else if (!capNearEnemy) e.dir += 2;
      animateVillain(e, dt, unblocked);
      e.figure.rotation.y =
        -e.dir -
        Math.PI / 2 +
        ([
          "octopus",
          "lizard",
          "scorpion",
          "goblin",
          "rhino",
          "venom",
          "shocker",
        ].includes(e.kind)
          ? Math.PI
          : 0);
      if (e.kind === "goblin") {
        const aboveHouse = collision.some(
          (b) =>
            Math.abs(e.group.position.x - b.x) < b.w / 2 + 3 &&
            Math.abs(e.group.position.z - b.z) < b.d / 2 + 3 &&
            e.group.position.y >= b.h + 0.2,
        );
        const targetHeight = capNearEnemy
          ? e.group.position.y
          : aboveHouse
            ? e.group.position.y
            : e.flyHeight;
        e.group.position.y += THREE.MathUtils.clamp(
          targetHeight - e.group.position.y,
          -4 * dt,
          4 * dt,
        );
        e.figure.position.y = capNearEnemy ? 0 : Math.sin(e.phase * 2.1) * 0.12;
      } else
        e.figure.position.y = capNearEnemy
          ? 0
          : Math.abs(Math.sin(e.phase * 5)) * 0.12;
      if (e.group.position.distanceTo(player.position) > 110) {
        scene.remove(e.group);
        enemies.splice(i, 1);
        if (e.boss && e !== missionBoss) bossPending = true;
      }
    }
    if (capRoot && capRoot.visible) {
      if (capBeam) {
        capBeam.visible = true;
        capBeam.position.set(capRoot.position.x, 40, capRoot.position.z);
      }
      const capHouseMargin = 1.8,
        capFloor = (x, z) => {
          let floor = 0.15;
          for (const b of collision) {
            if (
              Math.abs(x - b.x) < b.w / 2 - 0.45 &&
              Math.abs(z - b.z) < b.d / 2 - 0.45
            )
              floor = Math.max(floor, b.h + 0.15);
          }
          return floor;
        },
        capLandingBlocked = (x, z) =>
          collision.some(
            (b) =>
              Math.abs(x - b.x) < b.w / 2 + capHouseMargin &&
              Math.abs(z - b.z) < b.d / 2 + capHouseMargin,
          );
      if (capFalling) {
        capVerticalSpeed -= 18 * dt;
        const nextY = capRoot.position.y + capVerticalSpeed * dt,
          floor = capFloor(capRoot.position.x, capRoot.position.z);
        if (nextY <= floor) {
          if (
            floor <= 0.6 &&
            capLandingBlocked(capRoot.position.x, capRoot.position.z)
          ) {
            const ox = capRoot.position.x,
              oz = capRoot.position.z;
            let best = null,
              bestD = Infinity;
            for (let ring = 1; ring <= 48 && !best; ring++) {
              for (let dx = -ring; dx <= ring; dx++) {
                for (const dz of [-ring, ring]) {
                  const x = ox + dx * 0.5,
                    z = oz + dz * 0.5,
                    d = dx * dx + dz * dz;
                  if (
                    d >= bestD ||
                    capFloor(x, z) > 0.6 ||
                    capLandingBlocked(x, z)
                  )
                    continue;
                  best = { x, z };
                  bestD = d;
                }
              }
              for (let dz = -ring + 1; dz < ring; dz++) {
                for (const dx of [-ring, ring]) {
                  const x = ox + dx * 0.5,
                    z = oz + dz * 0.5,
                    d = dx * dx + dz * dz;
                  if (
                    d >= bestD ||
                    capFloor(x, z) > 0.6 ||
                    capLandingBlocked(x, z)
                  )
                    continue;
                  best = { x, z };
                  bestD = d;
                }
              }
            }
            if (best) capRoot.position.set(best.x, floor, best.z);
          }
          capRoot.position.y = capFloor(capRoot.position.x, capRoot.position.z);
          capVerticalSpeed = 0;
          capFalling = false;
        } else capRoot.position.y = nextY;
      }
      const victim = companionActive
        ? enemies.find(
            (e) =>
              e.boss &&
              !e.captured &&
              e.group.position.distanceTo(player.position) < 70,
          ) ||
          enemies.find(
            (e) =>
              !e.boss &&
              !e.captured &&
              e.group.position.distanceTo(player.position) < 38,
          )
        : null;
      capShieldCooldown = Math.max(0, capShieldCooldown - dt);
      capThrowAnimTime = Math.max(0, capThrowAnimTime - dt);
      if (victim) {
        const shieldTargets = enemies.filter(
          (e) =>
            !e.captured &&
            Math.hypot(
              e.group.position.x - capRoot.position.x,
              e.group.position.z - capRoot.position.z,
            ) > 6 &&
            Math.hypot(
              e.group.position.x - capRoot.position.x,
              e.group.position.z - capRoot.position.z,
            ) < 30 &&
            !wallBlocks(
              capRoot.position.x,
              capRoot.position.z,
              e.group.position.x,
              e.group.position.z,
              capRoot.position.y,
            ),
        );
        if (
          shieldTargets.length >= 2 &&
          capShieldCooldown <= 0 &&
          !capShieldFlight
        ) {
          const firstTarget = shieldTargets.includes(victim)
            ? victim
            : shieldTargets[0];
          launchCapShield(firstTarget);
          capShieldCooldown = 3.8;
        }
      }
      const dest = companionActive
        ? victim
          ? victim.group.position
          : player.position
        : capRoot.position;
      const canWalk = (x, z) => {
          if (capFloor(x, z) > capRoot.position.y + 0.45) return false;
          for (const b of collision) {
            if (
              capRoot.position.y < b.h - 0.35 &&
              Math.abs(x - b.x) < b.w / 2 + capHouseMargin &&
              Math.abs(z - b.z) < b.d / 2 + capHouseMargin
            )
              return false;
          }
          return true;
        },
        canMove = (x0, z0, x1, z1) => {
          const length = Math.hypot(x1 - x0, z1 - z0),
            steps = Math.max(1, Math.ceil(length / 0.55));
          let lastX = x0,
            lastZ = z0;
          for (let i = 1; i <= steps; i++) {
            const t = i / steps,
              x = x0 + (x1 - x0) * t,
              z = z0 + (z1 - z0) * t;
            if (
              !canWalk(x, z) ||
              wallBlocks(lastX, lastZ, x, z, capRoot.position.y)
            )
              return false;
            lastX = x;
            lastZ = z;
          }
          return true;
        },
        directClear = (x, z) =>
          canMove(capRoot.position.x, capRoot.position.z, x, z);
      let targetX = dest.x,
        targetZ = dest.z;
      if (!directClear(targetX, targetZ)) {
        capPathTimer -= dt;
        if (
          !capWaypoint ||
          capPathTimer <= 0 ||
          Math.hypot(capPathGoalX - dest.x, capPathGoalZ - dest.z) > 6 ||
          Math.hypot(
            capRoot.position.x - capWaypoint.x,
            capRoot.position.z - capWaypoint.z,
          ) < 2.5
        ) {
          capWaypoint = capFindWaypoint(
            capRoot.position.x,
            capRoot.position.z,
            dest.x,
            dest.z,
            canWalk,
            canMove,
          );
          capPathTimer = 0.5;
          capPathGoalX = dest.x;
          capPathGoalZ = dest.z;
        }
        if (capWaypoint) {
          targetX = capWaypoint.x;
          targetZ = capWaypoint.z;
        }
      } else {
        capWaypoint = null;
        capPathTimer = 0;
      }
      const dx = targetX - capRoot.position.x,
        dz = targetZ - capRoot.position.z,
        gap = Math.hypot(dx, dz);
      let fighting = !!(
        victim &&
        Math.hypot(
          victim.group.position.x - capRoot.position.x,
          victim.group.position.z - capRoot.position.z,
        ) < 2.8
      );
      if (capFalling) playCap("lunge_land");
      else if (capThrowAnimTime > 0) {
        capRoot.rotation.y = Math.atan2(-dx, -dz) - Math.PI / 2;
      } else if (fighting) {
        capRoot.rotation.y = Math.atan2(-dx, -dz) - Math.PI / 2;
        capAttackTimer -= dt;
        if (capAttackTimer <= 0) {
          capAttackTimer = 1.8;
          const attacks = [
            "attack_light1",
            "attack_light2",
            "attack_light3",
            "attack_heavy1",
          ].filter((name) => capActions[name]);
          const next = attacks[Math.floor(Math.random() * attacks.length)];
          if (next) {
            capAction?.fadeOut(0.12);
            capAction = capActions[next];
            capAction.setLoop(THREE.LoopRepeat, Infinity);
            capAction.clampWhenFinished = false;
            capAction.reset().fadeIn(0.12).play();
          }
          victim.hitReact = 0.35;
        }
      } else if (gap > 2) {
        const step = Math.min(gap - 1, 9 * dt),
          nx = capRoot.position.x + (dx / gap) * step,
          nz = capRoot.position.z + (dz / gap) * step,
          clear = (x, z) =>
            canMove(capRoot.position.x, capRoot.position.z, x, z);
        let moved = false;
        if (clear(nx, nz)) {
          capRoot.position.x = nx;
          capRoot.position.z = nz;
          moved = true;
        } else {
          if (clear(nx, capRoot.position.z)) {
            capRoot.position.x = nx;
            moved = true;
          }
          if (clear(capRoot.position.x, nz)) {
            capRoot.position.z = nz;
            moved = true;
          }
        }
        capRoot.rotation.y = Math.atan2(-dx, -dz) - Math.PI / 2;
        if (moved) {
          if (
            capFloor(capRoot.position.x, capRoot.position.z) <
            capRoot.position.y - 0.45
          ) {
            capFalling = true;
            capVerticalSpeed = 0;
          }
          playCap("run");
        } else playCap("idle");
      } else playCap("idle");
      if (capMixer) capMixer.update(dt);
    }
    if (
      capTalkPending &&
      capRoot &&
      capRoot.visible &&
      Math.hypot(
        player.position.x - capRoot.position.x,
        player.position.z - capRoot.position.z,
      ) < 3.2 &&
      Math.abs(player.position.y - capRoot.position.y) < 3 &&
      !document.getElementById("capTalk").classList.contains("is-visible")
    ) {
      setVisible(document.getElementById("capTalk"), true);
      showCapReadingCard();
    }
    let nearest = null,
      nearestDist = Infinity;
    const activeBosses = enemies.filter((e) => e.boss && !e.captured);
    const candidates =
      missionBoss && !missionBoss.captured
        ? [missionBoss]
        : activeBosses.length
          ? activeBosses
          : enemies;
    for (const e of candidates) {
      if (e.captured) continue;
      const d = e.group.position.distanceTo(player.position);
      if (d < nearestDist) {
        nearest = e;
        nearestDist = d;
      }
    }
    if (capTalkPending && capRoot)
      nearest = { group: capRoot, boss: false, missionLabel: "CAP" };
    else if (!activeBosses.length) {
      if (missionPoint)
        nearest = {
          group: missionMarker,
          boss: false,
          missionLabel:
            missionTypes[missionIndex].type === "cat" ? "KATT" : "TAK",
        };
      else if (missionEnemy && !missionEnemy.captured)
        nearest = {
          group: missionEnemy.group,
          boss: false,
          missionLabel: "UPPDRAG",
        };
    }
    setVisible(navigatorBox, !!nearest);
    if (nearest) {
      const dx = nearest.group.position.x - player.position.x,
        dz = nearest.group.position.z - player.position.z;
      const forward = new THREE.Vector3();
      camera.getWorldDirection(forward);
      forward.y = 0;
      forward.normalize();
      const right = new THREE.Vector3(-forward.z, 0, forward.x);
      const angle = Math.atan2(
        dx * right.x + dz * right.z,
        dx * forward.x + dz * forward.z,
      );
      navigatorArrow.style.transform = `rotate(${angle}rad)`;
      navigatorLabel.textContent = nearest.boss
        ? "ÄRKERIVAL"
        : nearest.missionLabel || "BOV";
      navigatorDistance.textContent = `${Math.round(Math.hypot(dx, dz))} m`;
    }
    const t = Math.ceil(timeLeft);
    status.textContent = `PO\u00c4NG ${score}  \u2022  OMG\u00c5NG ${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
    if (timeLeft <= 0 || totalTimeLeft <= 0) {
      sound("fanfare");
      say(totalTimeLeft <= 0 ? "slut" : "omgang", true);
      playing = false;
      clearMissionMarker();
      pullTarget = null;
      pullLine.visible = false;
      wallGroup.visible = false;
      wallTime = 0;
      wallInfo = null;
      wallDrawing = false;
      wallProgress = 0;
      setVisible(navigatorBox, false);
      menu.querySelector("h1").textContent = "Bra kämpat!";
      menu.querySelector("p").textContent =
        `Du fick ${score} poäng, fångade ${caught} bovar och klarade ${missionsComplete} uppdrag!`;
      document.getElementById("start").textContent = "SPELA IGEN!";
      setHidden(menu, false);
    }
  }
  const clock = new THREE.Clock();
  camera.position.set(0, 8, 14);
  camera.lookAt(0, 2, 0);
  updateChunks();
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.033);
    elapsed += dt;
    shootPoseTime = Math.max(0, shootPoseTime - dt);
    const pad = gamepad();
    updateGame(dt, pad);
    let ix = banActive ? 0 : (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + pad.x,
      iz = banActive ? 0 : (keys.back ? 1 : 0) - (keys.forward ? 1 : 0) + pad.y;
    const move = new THREE.Vector3(ix, 0, iz);
    if (move.length() > 1) move.normalize();
    const cameraForward = new THREE.Vector3();
    camera.getWorldDirection(cameraForward);
    cameraForward.y = 0;
    cameraForward.normalize();
    const cameraRight = new THREE.Vector3(-cameraForward.z, 0, cameraForward.x);
    const desired = new THREE.Vector3()
      .addScaledVector(cameraRight, move.x)
      .addScaledVector(cameraForward, -move.z);
    if (desired.lengthSq() > 0.01) {
      desired.normalize();
      facing.lerp(desired, Math.min(1, dt * 9)).normalize();
      body.rotation.y = Math.atan2(-facing.x, -facing.z);
    }
    const jump = !banActive && !!(keys.jump || pad.jump);
    let climbingWall = null;
    if (playing && jump && desired.lengthSq() > 0.1) {
      for (const b of collision) {
        if (player.position.y >= b.h + 0.25 || player.position.y < -0.1)
          continue;
        const x = player.position.x,
          z = player.position.z,
          left = b.x - b.w / 2,
          right = b.x + b.w / 2,
          near = b.z - b.d / 2,
          far = b.z + b.d / 2;
        const candidates = [];
        if (z >= near - 0.4 && z <= far + 0.4) {
          candidates.push(
            { distance: Math.abs(x - left), nx: 1, nz: 0 },
            { distance: Math.abs(x - right), nx: -1, nz: 0 },
          );
        }
        if (x >= left - 0.4 && x <= right + 0.4) {
          candidates.push(
            { distance: Math.abs(z - near), nx: 0, nz: 1 },
            { distance: Math.abs(z - far), nx: 0, nz: -1 },
          );
        }
        for (const c of candidates) {
          if (
            c.distance <= 1.3 &&
            desired.x * c.nx + desired.z * c.nz > 0.45 &&
            (!climbingWall || c.distance < climbingWall.distance)
          )
            climbingWall = { building: b, ...c };
        }
      }
    }
    const climbing = !!climbingWall;
    const targetSpeed = (grounded ? 12 : 10) * (trappedTime > 0 ? 0.4 : 1);
    if (!swing) {
      velocity.x = THREE.MathUtils.damp(
        velocity.x,
        desired.x * targetSpeed,
        grounded ? 8 : 0.55,
        dt,
      );
      velocity.z = THREE.MathUtils.damp(
        velocity.z,
        desired.z * targetSpeed,
        grounded ? 8 : 0.55,
        dt,
      );
    } else if (desired.lengthSq() > 0.1) {
      velocity.addScaledVector(desired, 5 * dt);
    }
    if (climbing) {
      swing = null;
      grounded = false;
      velocity.set(0, 6, 0);
    }
    if (!climbing && jump && grounded) {
      velocity.y = 12;
      grounded = false;
      sound("jump");
    }
    if (!climbing && jump && !grounded && !swing && player.position.y > 1.5) {
      const a = anchor();
      if (a) {
        swing = {
          anchor: a,
          length: Math.max(7, a.distanceTo(player.position) * 0.9),
          age: 0,
        };
        sound("swing");
        velocity.addScaledVector(facing, 5);
        velocity.y = Math.max(velocity.y, 5);
      }
    }
    if (!jump) swing = null;
    if (!climbing) velocity.y -= 24 * dt;
    if (swing) {
      swing.age += dt;
      if (swing.age > 1.8) {
        const next = anchor();
        if (next && next.distanceTo(swing.anchor) > 5) {
          swing = {
            anchor: next,
            length: Math.max(7, next.distanceTo(player.position) * 0.92),
            age: 0,
          };
          velocity.y = Math.max(velocity.y, 4);
          sound("swing");
        } else swing.age = 1.2;
      }
      swingSoundTimer -= dt;
      if (swingSoundTimer <= 0) {
        sound("swing");
        swingSoundTimer = 0.8;
      }
      velocity.addScaledVector(facing, 18 * dt);
      velocity.x = THREE.MathUtils.clamp(velocity.x, -23, 23);
      velocity.z = THREE.MathUtils.clamp(velocity.z, -23, 23);
      const delta = player.position.clone().sub(swing.anchor);
      if (delta.length() > swing.length) {
        delta.normalize();
        const outward = velocity.dot(delta);
        if (outward > 0) velocity.addScaledVector(delta, -outward);
        player.position.copy(swing.anchor).addScaledVector(delta, swing.length);
      }
    } else rope.visible = false;
    const old = player.position.clone();
    player.position.addScaledVector(velocity, dt);
    for (const b of collision) {
      const pad = 0.5,
        minX = b.x - b.w / 2 - pad,
        maxX = b.x + b.w / 2 + pad,
        minZ = b.z - b.d / 2 - pad,
        maxZ = b.z + b.d / 2 + pad;
      const insideX = player.position.x > minX && player.position.x < maxX,
        insideZ = player.position.z > minZ && player.position.z < maxZ;
      if (!insideX || !insideZ) continue;
      if (old.y >= b.h && player.position.y <= b.h && velocity.y <= 0) {
        player.position.y = b.h;
        velocity.y = 0;
        grounded = true;
        swing = null;
      } else if (player.position.y < b.h && old.y < b.h) {
        // Resolve only the blocked axis, preserving motion along the facade.
        const wasOutsideX = old.x <= minX || old.x >= maxX,
          wasOutsideZ = old.z <= minZ || old.z >= maxZ;
        let blockX = wasOutsideX && !wasOutsideZ,
          blockZ = wasOutsideZ && !wasOutsideX;
        if (!blockX && !blockZ) {
          const penetrationX = Math.min(
              player.position.x - minX,
              maxX - player.position.x,
            ),
            penetrationZ = Math.min(
              player.position.z - minZ,
              maxZ - player.position.z,
            );
          blockX = penetrationX < penetrationZ;
          blockZ = !blockX;
        }
        if (blockX) {
          const left =
            old.x <= minX || (old.x < maxX && player.position.x < b.x);
          player.position.x = left ? minX - 0.01 : maxX + 0.01;
          if ((left && velocity.x > 0) || (!left && velocity.x < 0))
            velocity.x = 0;
        }
        if (blockZ) {
          const front =
            old.z <= minZ || (old.z < maxZ && player.position.z < b.z);
          player.position.z = front ? minZ - 0.01 : maxZ + 0.01;
          if ((front && velocity.z > 0) || (!front && velocity.z < 0))
            velocity.z = 0;
        }
        if (swing) velocity.y = Math.max(velocity.y, 7);
      }
    }
    if (climbing && player.position.y >= climbingWall.building.h + 0.2) {
      player.position.x += climbingWall.nx * 0.95;
      player.position.z += climbingWall.nz * 0.95;
      player.position.y = climbingWall.building.h + 0.2;
      velocity.y = 0;
      grounded = true;
    }
    if (player.position.y <= 0) {
      player.position.y = 0;
      if (velocity.y < -8) {
        sound("land");
        velocity.y = 4;
        if (playing && elapsed - lastLandingVoice > 25) {
          say("landning");
          lastLandingVoice = elapsed;
        }
      } else velocity.y = 0;
      grounded = velocity.y === 0;
      swing = null;
    } else if (velocity.y !== 0) grounded = false;
    const running = grounded && desired.lengthSq() > 0.1,
      stride = running ? Math.sin(elapsed * 11) : 0,
      shooting = shootPoseTime > 0;
    // Poses blend smoothly so movement never snaps between running, jumping and swinging.
    let pose;
    if (climbing) {
      const reach = Math.sin(elapsed * 8);
      pose = {
        armL: -1.4 + reach * 0.35,
        armR: -1.4 - reach * 0.35,
        legL: reach * 0.45,
        legR: -reach * 0.45,
        elbowL: -0.3,
        elbowR: -0.3,
        kneeL: 0.3,
        kneeR: 0.3,
        tilt: 0,
        lean: 0,
      };
    } else if (swing) {
      pose = {
        armL: -0.9,
        armR: -2.55,
        legL: 0.45,
        legR: -0.65,
        elbowL: -0.55,
        elbowR: -0.25,
        kneeL: 0.8,
        kneeR: 0.25,
        tilt: -0.25,
        lean: -0.25,
      };
    } else if (!grounded) {
      const falling = velocity.y < 0;
      pose = {
        armL: falling ? -0.8 : -1.8,
        armR: falling ? -0.8 : -1.8,
        legL: falling ? 0.3 : -0.45,
        legR: falling ? -0.35 : 0.35,
        elbowL: -0.35,
        elbowR: -0.35,
        kneeL: 0.55,
        kneeR: 0.3,
        tilt: 0,
        lean: falling ? 0.12 : -0.12,
      };
    } else if (running) {
      pose = {
        armL: -stride * 0.8,
        armR: stride * 0.8,
        legL: stride * 0.75,
        legR: -stride * 0.75,
        elbowL: -0.65,
        elbowR: -0.65,
        kneeL: Math.max(0, -stride) * 0.8,
        kneeR: Math.max(0, stride) * 0.8,
        tilt: 0,
        lean: 0.12,
      };
    } else {
      pose = {
        armL: 0.08,
        armR: 0.08,
        legL: 0,
        legR: 0,
        elbowL: -0.12,
        elbowR: -0.12,
        kneeL: 0,
        kneeR: 0,
        tilt: 0,
        lean: 0,
      };
    }
    if (shooting && !swing) {
      pose.armR = -1.35;
      pose.elbowR = -0.2;
    }
    const blend = 1 - Math.exp(-10 * dt);
    for (const [obj, value] of [
      [arms[0], pose.armL],
      [arms[1], pose.armR],
      [legs[0], pose.legL],
      [legs[1], pose.legR],
      [forearms[0], pose.elbowL],
      [forearms[1], pose.elbowR],
      [shins[0], pose.kneeL],
      [shins[1], pose.kneeR],
    ])
      obj.rotation.x = THREE.MathUtils.lerp(obj.rotation.x, value, blend);
    arms[0].rotation.z = THREE.MathUtils.lerp(
      arms[0].rotation.z,
      swing ? -0.35 : -0.06,
      blend,
    );
    arms[1].rotation.z = THREE.MathUtils.lerp(
      arms[1].rotation.z,
      swing ? 0.18 : 0.06,
      blend,
    );
    body.rotation.z = THREE.MathUtils.damp(body.rotation.z, pose.tilt, 5, dt);
    body.rotation.x = THREE.MathUtils.damp(body.rotation.x, pose.lean, 5, dt);
    if (detailedHero) {
      const onWall = climbing && selectedHeroType === "hatch";
      const restY = heroModels[selectedHeroType].restModelY;
      detailedHero.rotation.x = THREE.MathUtils.damp(
        detailedHero.rotation.x,
        onWall ? Math.PI / 2 : 0,
        10,
        dt,
      );
      detailedHero.position.y = THREE.MathUtils.damp(
        detailedHero.position.y,
        restY + (onWall ? 0.75 : 0),
        10,
        dt,
      );
    }
    if (heroRig && heroMixer) {
      const clipName =
        selectedHeroType === "hatch"
          ? climbing
            ? "Wall Crawl"
            : swing
              ? "Swing"
              : !grounded
                ? "Spidey Jumping"
                : running
                  ? "run"
                  : "stand"
          : swing
            ? swing.age < 0.65
              ? "swingStart"
              : "hanging"
            : !grounded
              ? "braceDrop"
              : running
                ? "run"
                : "stand";
      const action = heroActions[clipName] || heroActions.stand;
      if (action) {
        action.timeScale = clipName === "Wall Crawl" ? 2 : 1;
        if (activeHeroAction !== action) {
          if (activeHeroAction) activeHeroAction.fadeOut(0.16);
          action.reset().fadeIn(0.16).play();
          activeHeroAction = action;
        }
        heroMixer.update(dt);
      }
      if (shooting && !swing && !climbing) {
        const part = heroRig.armR;
        boneDelta.setFromAxisAngle(part.axis, -0.65);
        part.bone.quaternion.multiply(boneDelta);
      }
    }

    if (playing) updatePull(dt);
    if (playing && missionPoint) {
      halo.rotation.z += dt;
      const horizontal = Math.hypot(
        player.position.x - missionPoint.x,
        player.position.z - missionPoint.z,
      );
      if (
        missionTypes[missionIndex].type === "capRoof" &&
        horizontal < 4 &&
        Math.abs(player.position.y - missionPoint.y) < 3 &&
        !capAsked
      ) {
        capAsked = true;
        setVisible(document.getElementById("capChoice"), true);
      } else if (
        horizontal < 3 &&
        Math.abs(player.position.y - missionPoint.y) < 2
      )
        missionAdd(missionTypes[missionIndex].type, 1);
    }
    if (playing) {
      if (swing) missionAdd("swing", dt);
      if (grounded && !swing)
        missionAdd(
          "move",
          Math.hypot(player.position.x - old.x, player.position.z - old.z),
        );
    }
    if (swing) {
      body.updateWorldMatrix(true, true);
      const handPosition = heroRig
        ? heroRig.hand.bone.getWorldPosition(new THREE.Vector3())
        : forearms[1].localToWorld(new THREE.Vector3(0, -0.3, 0));
      const ropeDirection = swing.anchor.clone().sub(handPosition);
      const ropeLength = ropeDirection.length();
      rope.visible = ropeLength > 0.001;
      if (rope.visible) {
        rope.position.copy(handPosition).addScaledVector(ropeDirection, 0.5);
        rope.scale.set(1, ropeLength, 1);
        rope.quaternion.setFromUnitVectors(ropeAxis, ropeDirection.normalize());
      }
    } else rope.visible = false;
    updateChunks();
    const target = player.position.clone().add(new THREE.Vector3(0, 2, 0));
    const behind = facing.clone().multiplyScalar(-9);
    const camGoal = target
      .clone()
      .add(behind)
      .add(new THREE.Vector3(0, 5, 0));
    camera.position.lerp(camGoal, 1 - Math.exp(-3 * dt));
    camera.lookAt(target);
    renderer.render(scene, camera);
  }
  animate();
  window.addEventListener("resize", () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });
} catch (e) {
  console.error(e);
  document.getElementById("error").classList.add("is-visible");
}
