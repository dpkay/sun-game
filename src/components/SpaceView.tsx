import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

interface Props {
  latDeg: number;
  day: number;
  time: number;
  locationName: string;
  flag: string;
}

const DEG = Math.PI / 180;
const EARTH_R = 1.3;
const SURFACE = 1.22;

// Convert latitude/longitude (degrees) to a unit direction vector.
// longitude 0 points toward local +x, latitude tips toward +y.
function latLonToDir(latDeg: number, lonDeg: number): THREE.Vector3 {
  const phi = latDeg * DEG;
  const lambda = lonDeg * DEG;
  return new THREE.Vector3(
    Math.cos(phi) * Math.cos(lambda),
    Math.sin(phi),
    Math.cos(phi) * Math.sin(lambda),
  );
}

// Fixed, hand-scattered "continent" spots for a cute bumpy planet.
const CONTINENTS: { lat: number; lon: number; r: number; color: number }[] = [
  { lat: 22, lon: 8, r: 0.34, color: 0x4f9e4f },
  { lat: 36, lon: -22, r: 0.3, color: 0x6fb96a },
  { lat: -12, lon: 30, r: 0.28, color: 0x8bc34a },
  { lat: 48, lon: 58, r: 0.26, color: 0x4f9e4f },
  { lat: -32, lon: -42, r: 0.32, color: 0x6fb96a },
  { lat: 8, lon: 118, r: 0.24, color: 0x8bc34a },
  { lat: -40, lon: 82, r: 0.22, color: 0x4f9e4f },
  { lat: 58, lon: -102, r: 0.28, color: 0x6fb96a },
  { lat: 2, lon: -72, r: 0.3, color: 0x8bc34a },
  { lat: 26, lon: 158, r: 0.2, color: 0x4f9e4f },
  { lat: -22, lon: -150, r: 0.26, color: 0x6fb96a },
  { lat: 44, lon: 138, r: 0.22, color: 0x8bc34a },
  { lat: -52, lon: 14, r: 0.18, color: 0x4f9e4f },
  { lat: 16, lon: -122, r: 0.24, color: 0x6fb96a },
];

// Soft radial-gradient sprite texture for the sun's glow.
function makeGlowTexture(): THREE.Texture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255, 230, 150, 0.9)');
    grad.addColorStop(0.3, 'rgba(255, 210, 110, 0.5)');
    grad.addColorStop(1, 'rgba(255, 200, 90, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

// Billboard label texture: "flag name" in friendly bold text on transparent bg.
function makeLabelTexture(text: string): THREE.Texture {
  const w = 256;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    ctx.font = 'bold 36px -apple-system, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = 6;
    ctx.fillText(text, w / 2, h / 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export default function SpaceView(props: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const propsRef = useRef<Props>(props);
  propsRef.current = props;

  // Group that holds the location marker + label; rebuilt when the spot changes.
  const markerGroupRef = useRef<THREE.Group | null>(null);

  // One-time scene setup.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 360;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050914);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 200);
    camera.position.set(0, 3, 10);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 4.5;
    controls.maxDistance = 25;
    controls.target.set(0, 0, 0);

    // Stars scattered on a big sphere.
    const starCount = 600;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const dir = new THREE.Vector3(
        Math.random() * 2 - 1,
        Math.random() * 2 - 1,
        Math.random() * 2 - 1,
      );
      if (dir.lengthSq() < 1e-6) dir.set(0, 1, 0);
      dir.normalize().multiplyScalar(60);
      starPositions[i * 3] = dir.x;
      starPositions[i * 3 + 1] = dir.y;
      starPositions[i * 3 + 2] = dir.z;
    }
    const starGeom = new THREE.BufferGeometry();
    starGeom.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.14 });
    const stars = new THREE.Points(starGeom, starMat);
    scene.add(stars);

    // Lighting.
    const ambient = new THREE.AmbientLight(0x334466, 0.5);
    scene.add(ambient);

    // Earth: tiltGroup (fixed 23.44° tip) -> spinGroup (daily rotation).
    const tiltGroup = new THREE.Group();
    tiltGroup.rotation.z = -23.44 * DEG;
    scene.add(tiltGroup);

    const spinGroup = new THREE.Group();
    tiltGroup.add(spinGroup);

    // Ocean sphere.
    const ocean = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_R, 48, 48),
      new THREE.MeshLambertMaterial({ color: 0x3b82c4 }),
    );
    spinGroup.add(ocean);

    // Continent blobs.
    for (const c of CONTINENTS) {
      const blob = new THREE.Mesh(
        new THREE.SphereGeometry(c.r, 16, 16),
        new THREE.MeshLambertMaterial({ color: c.color }),
      );
      const dir = latLonToDir(c.lat, c.lon);
      blob.position.copy(dir.clone().multiplyScalar(SURFACE));
      // Orient so the squash hugs the surface, then flatten.
      blob.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      blob.scale.set(1, 0.55, 1);
      spinGroup.add(blob);
    }

    // Polar caps.
    const capMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    for (const sign of [1, -1]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 24), capMat);
      cap.position.set(0, sign * SURFACE, 0);
      cap.scale.set(1, 0.4, 1);
      spinGroup.add(cap);
    }

    // Axis of rotation — sits in the tilt group so it visibly leans.
    const axis = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 3.8, 12),
      new THREE.MeshBasicMaterial({ color: 0xffd9a0 }),
    );
    tiltGroup.add(axis);

    // Marker group (rebuilt by the marker effect). Spins with the planet.
    const markerGroup = new THREE.Group();
    markerGroupRef.current = markerGroup;
    spinGroup.add(markerGroup);

    // Sun: sphere + glow sprite + directional light, orbiting in the x-z plane.
    const sunGroup = new THREE.Group();
    scene.add(sunGroup);

    const sunBody = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 32, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd75e }),
    );
    sunGroup.add(sunBody);

    const glowTexture = makeGlowTexture();
    const glowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTexture, transparent: true, depthWrite: false }),
    );
    glowSprite.scale.set(3.5, 3.5, 1);
    sunGroup.add(glowSprite);

    const sunLight = new THREE.DirectionalLight(0xffffff, 2.2);
    const lightTarget = new THREE.Object3D();
    scene.add(lightTarget);
    sunLight.target = lightTarget;
    sunGroup.add(sunLight);

    // Resize handling.
    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    });
    resizeObserver.observe(container);

    // Render loop.
    let frameId = 0;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const p = propsRef.current;

      // Sun's yearly position: June solstice (day 172) -> +x.
      const theta = ((p.day - 172) / 365) * Math.PI * 2;
      sunGroup.position.set(Math.cos(theta) * 6.5, 0, Math.sin(theta) * 6.5);

      // Daily spin: hour angle H = (time - 12) * 15° in radians.
      const H = ((p.time - 12) / 12) * Math.PI;
      spinGroup.rotation.y = H - theta;

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Rebuild the location marker + label whenever the spot or its name changes.
  useEffect(() => {
    const group = markerGroupRef.current;
    if (!group) return;

    // Clear previous marker contents.
    for (let i = group.children.length - 1; i >= 0; i--) {
      const child = group.children[i];
      group.remove(child);
      child.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = (mesh as THREE.Mesh).material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
        const sprite = obj as THREE.Sprite;
        if (sprite.isSprite && sprite.material.map) sprite.material.map.dispose();
      });
    }

    const dir = latLonToDir(props.latDeg, 0);

    // Little house standing on the surface, oriented outward.
    const stand = new THREE.Group();
    stand.position.copy(dir.clone().multiplyScalar(EARTH_R));
    stand.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

    const houseBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.09, 0.09),
      new THREE.MeshLambertMaterial({ color: 0xd23b3b }),
    );
    houseBody.position.set(0, 0.045, 0);
    stand.add(houseBody);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(0.075, 0.06, 4),
      new THREE.MeshLambertMaterial({ color: 0xc1440e }),
    );
    roof.position.set(0, 0.12, 0);
    roof.rotation.y = Math.PI / 4;
    stand.add(roof);

    group.add(stand);

    // Billboard label floating above the marker.
    const labelTexture = makeLabelTexture(`${props.flag} ${props.locationName}`);
    const label = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: labelTexture, transparent: true, depthWrite: false }),
    );
    label.position.copy(dir.clone().multiplyScalar(EARTH_R + 0.55));
    label.scale.set(1.6, 0.4, 1);
    group.add(label);
  }, [props.latDeg, props.locationName, props.flag]);

  return <div className="space-view" ref={containerRef} />;
}
