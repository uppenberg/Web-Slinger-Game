import * as THREE from "../vendor/three.module.js";

export function applyHeroMaterials(model) {
  model.traverse((part) => {
    if (!part.isMesh) return;

    const original = Array.isArray(part.material)
      ? part.material
      : [part.material];
    const converted = original.map(convertHeroMaterial);
    part.material = Array.isArray(part.material) ? converted : converted[0];
  });
}

export function collectHeroBindQuaternions(model) {
  const bindQuaternions = new Map();

  model.traverse((node) => {
    if (node.isBone) {
      bindQuaternions.set(node.name, node.quaternion.clone());
    }
  });

  return bindQuaternions;
}

export function removeHeroRootMotion(clip) {
  clip.tracks = clip.tracks.filter(
    (track) => !/Hips.*\.position$/.test(track.name),
  );
  return clip;
}

function convertHeroMaterial(material) {
  const toonMaterial = new THREE.MeshToonMaterial({
    map: material.map,
    color: material.color ? material.color.clone() : 0xffffff,
    emissive: material.map ? 0xffffff : 0x000000,
    emissiveMap: material.map || null,
    emissiveIntensity: material.map ? 0.12 : 0,
    transparent: material.transparent,
    opacity: material.opacity,
    alphaTest: material.alphaTest,
    side: material.side,
  });

  toonMaterial.name = material.name;
  return toonMaterial;
}
