import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// An orthographic street model. Static architecture is batched by material.
export function mountRoute(el) {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-9, 9, 3, -3, 0.1, 90);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const city = new T.Group(),
    van = new T.Group();
  scene.add(city, van);
  const paints = new Map();
  function paint(color) {
    if (typeof color !== "string") return color;
    if (!paints.has(color))
      paints.set(color, new T.MeshStandardMaterial({ color, roughness: 0.76 }));
    return paints.get(color);
  }
  function mesh(parent, geometry, mat, x, y, z) {
    const obj = new T.Mesh(geometry, paint(mat));
    obj.position.set(x, y, z);
    obj.castShadow = obj.receiveShadow = true;
    parent.add(obj);
    return obj;
  }
  function box(parent, mat, x, y, z, w, h, d, r = 0) {
    return mesh(
      parent,
      r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
      mat,
      x,
      y,
      z,
    );
  }
  function texture(size, draw) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    draw(c.getContext("2d"), size);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }
  const glow = texture(128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "white");
    g.addColorStop(0.48, "#ffffff77");
    g.addColorStop(1, "#ffffff00");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  function pool(x, z, w, d, color, opacity, y = 0.024) {
    const m = mesh(
      scene,
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({
        color,
        map: glow,
        transparent: true,
        opacity,
        depthWrite: false,
      }),
      x,
      y,
      z,
    );
    m.rotation.x = -Math.PI / 2;
    m.castShadow = false;
    return m;
  }
  const lite = (color) => new T.MeshBasicMaterial({ color });
  const gold = "#ffb400",
    sun = "#ffc521",
    black = "#14171b",
    silver = "#a5acb1",
    glass = new T.MeshStandardMaterial({
      color: "#283340",
      roughness: 0.2,
      metalness: 0.3,
    });
  scene.background = new T.Color("#101215");
  scene.add(new T.HemisphereLight(0xf3f6ff, 0xb8a5a0, 1.65));
  const key = new T.DirectionalLight(0xfff1d6, 2.55);
  key.position.set(-4, 12, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {
    left: -13,
    right: 13,
    top: 10,
    bottom: -10,
    near: 0.5,
    far: 40,
  });
  key.shadow.normalBias = 0.018;
  key.shadow.bias = -0.00035;
  key.shadow.radius = 3;
  scene.add(key);
  const rim = new T.DirectionalLight(0xb0cbff, 1.35);
  rim.position.set(4, 5, -6);
  scene.add(rim);
  const road = "#24272c";
  box(city, road, 0, -0.11, 0, 44, 0.2, 32);
  let seed = 21;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const light = lite("#bd9856"),
    edge = lite("#474b51"),
    chalk = lite("#696d73");
  // The two cross streets run at x = +/- 4.5
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      const x = i * 9,
        z = j * 7 + 3.5;
      box(city, "#373b42", x, 0.062, z, 6.15, 0.14, 3.72, 0.065);
      box(city, "#2b2e34", x, 0.142, z, 6, 0.07, 3.57, 0.03);
      for (let k = 0; k < 3; k++) {
        const bx = x + (k - 1) * 1.97;
        const bz = z + (rand() - 0.5) * 0.36;
        const h =
          x === 0 && z === 3.5
            ? 0.18
            : (z > 0 && z < 5 ? 0.26 : 0.64) +
              rand() * (z > 0 && z < 5 ? 0.73 : 2.35);
        const w = 1.38 + rand() * 0.38,
          d = 2.25 + rand() * 0.6;
        const base = ["#242830", "#202329", "#292d34", "#30343a"][
          Math.floor(rand() * 4)
        ];
        box(city, base, bx, h / 2 + 0.17, bz, w, h, d, 0.045);
        box(city, "#383c43", bx, h + 0.18, bz, w - 0.04, 0.036, d - 0.04);
        box(city, base, bx, h + 0.21, bz, w - 0.19, 0.05, d - 0.19);
        if (rand() > 0.4 && h > 0.25)
          box(
            city,
            "#32363e",
            bx + 0.15,
            h + 0.31,
            bz - 0.38,
            w * 0.48,
            0.19,
            0.81,
            0.024,
          );
        for (let floor = 0.45; floor < h; floor += 0.45) {
          for (let m = 0; m < 4; m++)
            box(
              city,
              rand() > 0.91 ? light : "#171a1f",
              bx + (m - 1.5) * 0.32,
              floor,
              bz + d / 2 + 0.002,
              0.19,
              0.12,
              0.015,
            );
          for (let m = 0; m < 5; m++)
            box(
              city,
              rand() > 0.95 ? light : "#1a1d22",
              bx + w / 2 + 0.002,
              floor,
              bz + (m - 2) * 0.37,
              0.014,
              0.1,
              0.23,
            );
        }
      }
      for (let s of [-1, 1]) {
        box(city, edge, x, 0.004, z + s * 2, 6.2, 0.008, 0.035);
        box(city, edge, x + s * 3.19, 0.004, z, 0.035, 0.008, 3.78);
      }
      for (let k = -2; k <= 2; k++) {
        box(city, chalk, x + k * 1.22, 0.005, z - 3.5, 0.58, 0.012, 0.046);
        box(city, chalk, x + 4.5, 0.005, z + k * 0.73, 0.044, 0.012, 0.32);
      }
      for (let q = -4; q <= 4; q++)
        box(city, edge, x + 2.68, 0.009, z - 3.5 + q * 0.257, 0.4, 0.012, 0.11);
    }
  function batch(group) {
    const batches = new Map();
    for (const m of [...group.children]) {
      if (!m.isMesh) continue;
      m.updateMatrix();
      const g = m.geometry.index
        ? m.geometry.toNonIndexed()
        : m.geometry.clone();
      g.applyMatrix4(m.matrix);
      if (!batches.has(m.material)) batches.set(m.material, []);
      batches.get(m.material).push(g);
      group.remove(m);
      m.geometry.dispose();
    }
    for (const [mat, gs] of batches) {
      mesh(group, mergeGeometries(gs), mat, 0, 0, 0);
      for (const g of gs) g.dispose();
    }
  }
  batch(city);
  const path = new T.CurvePath();
  const wp = [
    [-18, 7],
    [-5.7, 7],
    [-4.5, 5.8],
    [-4.5, 1.45],
    [-3.48, 0.43],
    [3.43, 0.43],
    [4.5, -0.64],
    [4.5, -4.15],
  ];
  const vec = ([x, z]) => new T.Vector3(x, 0.055, z);
  for (let i = 1; i < wp.length; i++) {
    const a = vec(wp[i - 1]),
      b = vec(wp[i]);
    if (i % 2 === 1) path.add(new T.LineCurve3(a, b));
    else
      path.add(
        new T.QuadraticBezierCurve3(
          a,
          new T.Vector3(i === 4 ? a.x : b.x, 0.055, i === 4 ? b.z : a.z),
          b,
        ),
      );
  }
  const route = mesh(
    scene,
    new T.TubeGeometry(path, 280, 0.07, 10),
    lite("#ffbd15"),
    0,
    0,
    0,
  );
  route.castShadow = false;
  for (let j = 0; j < 2; j++) {
    const soft = new T.MeshBasicMaterial({
      color: "#ff9200",
      opacity: j ? 0.14 : 0.18,
      transparent: true,
      depthWrite: false,
    });
    const halo = mesh(
      scene,
      new T.TubeGeometry(path, 180, j ? 0.19 : 0.116, 8),
      soft,
      0,
      -0.002,
      0,
    );
    halo.castShadow = false;
  }
  const dots = Array.from({ length: 7 }, () =>
    mesh(scene, new T.SphereGeometry(0.087, 10, 8), lite("#fff5b4"), 0, 0.1, 0),
  );
  const dest = vec(wp.at(-1));
  pool(dest.x, dest.z, 3, 3, "#ffad00", 0.47);
  const pin = new T.Group();
  scene.add(pin);
  pin.position.copy(dest);
  const shape = new T.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(-0.18, 0.32, -0.69, 0.8, -0.69, 1.25);
  shape.bezierCurveTo(-0.69, 2.17, 0.69, 2.17, 0.69, 1.25);
  shape.bezierCurveTo(0.69, 0.8, 0.18, 0.32, 0, 0);
  const hole = new T.Path();
  hole.absarc(0, 1.28, 0.29, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  mesh(
    pin,
    new T.ExtrudeGeometry(shape, {
      depth: 0.22,
      bevelThickness: 0.045,
      bevelSize: 0.04,
      bevelSegments: 4,
      curveSegments: 28,
    }),
    sun,
    0,
    0,
    -0.11,
  );
  pin.rotation.y = 0.4;
  const ring = mesh(
    scene,
    new T.RingGeometry(0.42, 0.5, 54),
    lite("#ffcf43"),
    dest.x,
    0.081,
    dest.z,
  );
  ring.rotation.x = -Math.PI / 2;
  const rip = mesh(
    scene,
    new T.RingGeometry(0.46, 0.5, 54),
    new T.MeshBasicMaterial({ color: "#ffcd41", transparent: true }),
    dest.x,
    0.075,
    dest.z,
  );
  rip.rotation.x = -Math.PI / 2;
  // Delivery truck, including rubber trim, front fascia and reflective cab glazing.
  van.position.set(-0.43, 0.018, 0.43);
  pool(-0.55, 0.43, 6.25, 3.25, "#000000", 0.99, 0.085);
  const part = (...args) => box(van, ...args);
  part(black, 0, 0.51, 0, 4.55, 0.42, 1.68, 0.1);
  part("#9c6102", -0.82, 0.79, 0, 3.18, 0.07, 1.88, 0.03);
  part(gold, -0.82, 1.58, 0, 3.13, 1.84, 1.88, 0.115);
  part(sun, -0.82, 2.46, 0, 3.02, 0.07, 1.81, 0.034);
  part(gold, 1.58, 0.92, 0, 1.58, 0.78, 1.8, 0.15);
  part(gold, 1.31, 1.58, 0, 1.09, 1.14, 1.78, 0.13);
  part(glass, 1.43, 1.696, 0, 1.05, 0.866, 1.796, 0.105);
  part(sun, 1.29, 2.148, 0, 1.21, 0.173, 1.83, 0.082);
  part(glass, 1.99, 1.694, 0, 0.115, 0.867, 1.62, 0.053).rotation.z = 0.35;
  part(gold, 2.02, 1.231, 0, 0.67, 0.17, 1.79, 0.062);
  part(black, 2.35, 0.61, 0, 0.16, 0.26, 1.79, 0.07);
  part(black, 2.376, 0.954, 0, 0.04, 0.32, 0.8, 0.016);
  for (let i = 0; i < 3; i++)
    part("#525357", 2.406, 0.84 + i * 0.092, 0, 0.025, 0.019, 0.73);
  part("#ffb821", 2.441, 0.62, 0, 0.015, 0.125, 0.51);
  const brand = texture(512, (ctx) => {
    ctx.fillStyle = "#121314";
    ctx.font = "900 101px Arial";
    ctx.fillText("Relay", 181, 283);
    for (const x of [38, 94]) {
      ctx.beginPath();
      ctx.moveTo(x, 211);
      ctx.lineTo(x + 44, 211);
      ctx.lineTo(x + 77, 249);
      ctx.lineTo(x + 44, 287);
      ctx.lineTo(x, 287);
      ctx.lineTo(x + 32, 249);
      ctx.fill();
    }
  });
  const label = mesh(
    van,
    new T.PlaneGeometry(2.62, 2.55),
    new T.MeshBasicMaterial({
      map: brand,
      transparent: true,
      depthWrite: false,
    }),
    -0.82,
    1.5,
    0.945,
  );
  label.castShadow = false;
  const lamps = lite("#fff5c7");
  for (const s of [-1, 1]) {
    part(gold, 1.978, 1.697, s * 0.85, 0.087, 0.92, 0.084, 0.04).rotation.z =
      0.35;
    part(gold, 0.95, 1.67, s * 0.899, 0.096, 0.88, 0.035);
    part(black, 1.157, 1.173, s * 0.91, 0.201, 0.052, 0.04, 0.01);
    part(black, 1.819, 1.51, s * 0.99, 0.09, 0.05, 0.28);
    part(black, 1.82, 1.58, s * 1.106, 0.164, 0.31, 0.1, 0.033);
    part(lamps, 2.356, 1.005, s * 0.632, 0.055, 0.21, 0.323, 0.024);
    part("#b12512", -2.39, 0.919, s * 0.83, 0.066, 0.235, 0.096, 0.016);
    for (let i = 0; i < 4; i++)
      part("#ffde77", -2 + i * 0.77, 0.87, s * 0.947, 0.139, 0.055, 0.03);
    for (let x of [-1.57, 1.58]) {
      for (const [radius, width, offset, color] of [
        [0.469, 0.31, 0.822, "#0e1013"],
        [0.276, 0.32, 0.836, "#494d56"],
        [0.212, 0.33, 0.843, silver],
        [0.092, 0.34, 0.862, "#2e3238"],
      ]) {
        const wheel = mesh(
          van,
          new T.CylinderGeometry(radius, radius, width, 36),
          color,
          x,
          0.47,
          s * offset,
        );
        wheel.rotation.x = Math.PI / 2;
      }
      for (let j = 0; j < 6; j++) {
        const a = (j * Math.PI) / 3;
        part(
          black,
          x + 0.151 * Math.cos(a),
          0.47 + 0.151 * Math.sin(a),
          s * 1.011,
          0.043,
          0.043,
          0.026,
        );
      }
    }
  }
  label.removeFromParent();
  batch(van);
  van.add(label);
  const aim = new T.Vector3(0.07, 0.92, 0);
  let dx = 0,
    dy = 0,
    tx = 0,
    ty = 0,
    raf = 0,
    prev = -100,
    seen = true;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function render(t) {
    const time = reduced.matches ? 0 : t * 0.001;
    dx += (tx - dx) * 0.075;
    dy += (ty - dy) * 0.075;
    camera.position.set(
      7 + dx * 2.5 + Math.sin(time * 0.48) * 0.32,
      6.6 + dy * 1.3 + Math.sin(time * 0.62) * 0.1,
      11,
    );
    camera.lookAt(aim);
    pin.position.y = 0.285 + Math.sin(time * 2.4) * 0.1;
    rip.scale.setScalar(1 + ((time * 0.61) % 1) * 1.64);
    rip.material.opacity = 1 - ((time * 0.61) % 1);
    dots.forEach((m, i) => {
      m.position.copy(path.getPoint((time * 0.076 + i / 7) % 1));
      m.position.y = 0.107;
    });
    renderer.render(scene, camera);
  }
  function animate(t) {
    if (!seen || reduced.matches) return;
    if (t - prev >= 32) {
      prev = t;
      render(t);
    }
    raf = requestAnimationFrame(animate);
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = el;
    if (!w || !h) return;
    renderer.setSize(w, h);
    const half = Math.max(2.89, (7.45 * h) / w);
    camera.left = (-half * w) / h;
    camera.right = (half * w) / h;
    camera.top = half;
    camera.bottom = -half;
    camera.updateProjectionMatrix();
    render(0);
  }
  const move = (e) => {
    const r = el.getBoundingClientRect();
    tx = (e.clientX - r.left) / r.width - 0.5;
    ty = (e.clientY - r.top) / r.height - 0.5;
  };
  const leave = () => {
    tx = ty = 0;
  };
  function motionChanged() {
    cancelAnimationFrame(raf);
    tx = ty = dx = dy = 0;
    render(0);
    if (seen && !reduced.matches) raf = requestAnimationFrame(animate);
  }
  reduced.addEventListener("change", motionChanged);
  const ro = new ResizeObserver(resize);
  ro.observe(el);
  const io = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    cancelAnimationFrame(raf);
    if (seen) animate(performance.now());
  });
  io.observe(el);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerleave", leave);
  resize();
  el.appendChild(renderer.domElement);
  return () => {
    cancelAnimationFrame(raf);
    reduced.removeEventListener("change", motionChanged);
    ro.disconnect();
    io.disconnect();
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerleave", leave);
    scene.traverse((m) => {
      m.geometry?.dispose();
      m.material?.dispose();
    });
    glow.dispose();
    brand.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
