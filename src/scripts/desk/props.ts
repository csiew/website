import * as THREE from "three";
import type { ThemeName } from "./types";
import { createCoffeeRingTexture, createCoffeeTexture, createSoftShadowTexture } from "./textures";

export interface PropView {
  cx: number;
  cy: number;
  halfW: number;
  halfH: number;
  narrow: boolean;
  /** 0 on the wide desk, 1 once the camera has zoomed in around an open page. */
  focus: number;
}

export interface DeskProps {
  group: THREE.Group;
  update(view: PropView): void;
  setTheme(theme: ThemeName): void;
  coffeeRingTexture: THREE.Texture;
}

function standard(color: THREE.ColorRepresentation, roughness = 0.55, metalness = 0, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

function roundedShape(width: number, height: number, radius: number) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);

  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  shape.closePath();
  return shape;
}

function roundedPlate(
  width: number,
  height: number,
  radius: number,
  depth: number,
  bevel: number,
  material: THREE.Material,
  z = 0.025
) {
  const geometry = new THREE.ExtrudeGeometry(roundedShape(width, height, radius), {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 10
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.z = z;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, top: z + depth + bevel * 2 };
}

function flatRounded(width: number, height: number, radius: number, material: THREE.Material, z = 0) {
  const geometry = new THREE.ShapeGeometry(roundedShape(width, height, radius), 14);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.z = z;
  return mesh;
}

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, castShadow = true, receiveShadow = false) {
  const value = new THREE.Mesh(geometry, material);
  value.castShadow = castShadow;
  value.receiveShadow = receiveShadow;
  return value;
}

/* -------------------------------------------------------------------------- */
/* Laptop                                                                     */
/* -------------------------------------------------------------------------- */

function buildLaptop() {
  const group = new THREE.Group();
  group.rotation.z = THREE.MathUtils.degToRad(-18);

  const aluminium = standard("#bab5ad", 0.34, 0.62);
  const hingeMetal = standard("#77736e", 0.38, 0.55);
  const darkWell = standard("#282421", 0.62, 0.08);
  const keyMaterial = standard("#383431", 0.58, 0.04);
  const trackpadMaterial = standard("#a7a29a", 0.3, 0.5);
  const trackpadLine = standard("#8e8982", 0.46, 0.35);
  const lidScreen = standard("#171412", 0.22, 0.35);
  const rubber = standard("#262321", 0.85, 0);

  const body = roundedPlate(4.65, 3.12, 0.17, 0.062, 0.02, aluminium);
  body.mesh.position.z = 0.02;
  group.add(body.mesh);
  const top = body.top;

  // Open lid, seen almost edge-on from above
  const lidEdge = mesh(new THREE.BoxGeometry(4.22, 0.2, 0.035), hingeMetal, true, true);
  lidEdge.position.set(0, 1.5, 0.16);
  lidEdge.rotation.x = THREE.MathUtils.degToRad(62);
  group.add(lidEdge);
  const lidGlass = mesh(new THREE.PlaneGeometry(4.05, 0.17), lidScreen, false, false);
  lidGlass.position.set(0, 1.43, 0.24);
  lidGlass.rotation.x = THREE.MathUtils.degToRad(62);
  group.add(lidGlass);

  const hinge = mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.95, 16), hingeMetal, true, true);
  hinge.rotation.z = Math.PI / 2;
  hinge.position.set(0, 1.54, 0.075);
  group.add(hinge);

  // Keyboard well
  const well = flatRounded(3.72, 1.38, 0.075, darkWell, top + 0.002);
  well.position.y = 0.45;
  group.add(well);

  const cols = 12;
  const rows = 5;
  const wellW = 3.5;
  const wellH = 1.16;
  const gap = 0.045;
  const keyW = (wellW - (cols - 1) * gap) / cols;
  const keyH = (wellH - (rows - 1) * gap) / rows;
  const keyGeometry = new THREE.BoxGeometry(keyW, keyH, 0.026);

  // A few wider keys along the bottom row make it read as a real keyboard.
  const bottomRowWidths = [1, 1, 1, 1.15, 5.1, 1.15, 1, 1, 1];
  const keyMatrices: THREE.Matrix4[] = [];

  for (let row = 0; row < rows - 1; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = -wellW / 2 + keyW / 2 + col * (keyW + gap);
      const y = wellH / 2 - keyH / 2 - row * (keyH + gap);
      const matrix = new THREE.Matrix4().compose(
        new THREE.Vector3(x, y + 0.45, top + 0.022),
        new THREE.Quaternion(),
        new THREE.Vector3(1, 1, 1)
      );
      keyMatrices.push(matrix);
    }
  }

  // Bottom row
  {
    const y = -wellH / 2 + keyH / 2 + 0.45;
    const totalUnits = bottomRowWidths.reduce((sum, value) => sum + value, 0);
    const available = wellW - (bottomRowWidths.length - 1) * gap;
    const unitWidth = available / totalUnits;
    let cursor = -wellW / 2;
    bottomRowWidths.forEach((units, index) => {
      const width = unitWidth * units;
      const scale = new THREE.Vector3(width / keyW, 1, 1);
      const matrix = new THREE.Matrix4().compose(
        new THREE.Vector3(cursor + width / 2, y, top + 0.022),
        new THREE.Quaternion(),
        scale
      );
      keyMatrices.push(matrix);
      cursor += width + gap;
      if (index === bottomRowWidths.length - 1) cursor -= 0;
    });
  }

  const keyInstances = new THREE.InstancedMesh(keyGeometry, keyMaterial, keyMatrices.length);
  keyMatrices.forEach((matrix, index) => keyInstances.setMatrixAt(index, matrix));
  keyInstances.instanceMatrix.needsUpdate = true;
  group.add(keyInstances);

  // Key legends as tiny warm dots, one per key, almost subliminal at desk scale.
  const legendGeometry = new THREE.PlaneGeometry(0.055, 0.024);
  const legendMaterial = new THREE.MeshBasicMaterial({ color: "#b1aba2", transparent: true, opacity: 0.36 });
  const legends = new THREE.InstancedMesh(legendGeometry, legendMaterial, keyMatrices.length);
  keyMatrices.forEach((matrix, index) => {
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    matrix.decompose(position, quaternion, scale);
    const legendMatrix = new THREE.Matrix4().compose(
      new THREE.Vector3(position.x - 0.02 * scale.x, position.y, top + 0.037),
      new THREE.Quaternion(),
      new THREE.Vector3(Math.min(scale.x, 1.5), 1, 1)
    );
    legends.setMatrixAt(index, legendMatrix);
  });
  legends.instanceMatrix.needsUpdate = true;
  group.add(legends);

  // Trackpad
  const trackpadOutline = flatRounded(1.62, 0.94, 0.12, trackpadLine, top + 0.002);
  trackpadOutline.position.set(0, -0.73, top + 0.002);
  group.add(trackpadOutline);
  const trackpad = flatRounded(1.58, 0.9, 0.11, trackpadMaterial, top + 0.004);
  trackpad.position.set(0, -0.73, top + 0.004);
  group.add(trackpad);

  // Rubber feet peeking out on the palm-rest edge
  const footGeometry = new THREE.CylinderGeometry(0.075, 0.075, 0.025, 20);
  footGeometry.rotateX(Math.PI / 2);
  for (const fx of [-1.9, 1.9]) {
    const foot = mesh(footGeometry, rubber, false, false);
    foot.position.set(fx, 0.02, 0.018);
    group.add(foot);
  }

  return group;
}

/* -------------------------------------------------------------------------- */
/* Coffee cup on a saucer                                                     */
/* -------------------------------------------------------------------------- */

function buildCoffee() {
  const group = new THREE.Group();

  const ceramic = standard("#e9e1d4", 0.46, 0);
  const ceramicWarm = standard("#ddd3c2", 0.5, 0);
  const blueCeramic = standard("#2f7190", 0.3, 0.04);
  const blueDark = standard("#255d79", 0.34, 0.04);
  const coffeeTexture = createCoffeeTexture();

  // Saucer
  const saucerGeometry = new THREE.CylinderGeometry(0.82, 0.75, 0.044, 72);
  saucerGeometry.rotateX(Math.PI / 2);
  const saucer = mesh(saucerGeometry, ceramic, true, true);
  saucer.position.z = 0.028;
  group.add(saucer);

  const saucerWell = mesh(new THREE.TorusGeometry(0.5, 0.022, 10, 72), ceramicWarm, false, false);
  saucerWell.position.z = 0.053;
  group.add(saucerWell);

  const paintedRing = mesh(new THREE.RingGeometry(0.64, 0.675, 72), blueCeramic, false, false);
  paintedRing.position.z = 0.052;
  group.add(paintedRing);

  // Cup body
  const bodyGeometry = new THREE.CylinderGeometry(0.46, 0.35, 0.5, 72, 1, true);
  bodyGeometry.rotateX(Math.PI / 2);
  const bodyMaterial = blueCeramic.clone();
  bodyMaterial.side = THREE.DoubleSide;
  const body = mesh(bodyGeometry, bodyMaterial, true, true);
  body.position.z = 0.052 + 0.25;
  group.add(body);

  const footGeometry = new THREE.CylinderGeometry(0.35, 0.33, 0.04, 48);
  footGeometry.rotateX(Math.PI / 2);
  const foot = mesh(footGeometry, blueDark, false, false);
  foot.position.z = 0.058;
  group.add(foot);

  // Thick rolled rim
  const rim = mesh(new THREE.TorusGeometry(0.452, 0.034, 14, 72), ceramic, true, true);
  rim.position.z = 0.566;
  group.add(rim);

  // Interior and the coffee surface
  const inside = mesh(new THREE.CircleGeometry(0.438, 64), ceramicWarm, false, false);
  inside.position.z = 0.564;
  group.add(inside);

  const innerShade = mesh(new THREE.RingGeometry(0.408, 0.438, 64), standard("#c9bfae", 0.6, 0), false, false);
  innerShade.position.z = 0.565;
  group.add(innerShade);

  const coffeeMaterial = new THREE.MeshStandardMaterial({
    map: coffeeTexture,
    roughness: 0.22,
    metalness: 0.02
  });
  const coffee = mesh(new THREE.CircleGeometry(0.41, 64), coffeeMaterial, false, false);
  coffee.position.z = 0.566;
  coffee.receiveShadow = true;
  group.add(coffee);

  // Handle, projecting to the right of the cup
  const handle = mesh(new THREE.TorusGeometry(0.225, 0.062, 18, 48, Math.PI * 1.28), blueCeramic, true, true);
  handle.rotation.z = -Math.PI * 0.64;
  handle.position.set(0.545, 0.025, 0.33);
  group.add(handle);

  return group;
}

/* -------------------------------------------------------------------------- */
/* Pencils and a pen                                                          */
/* -------------------------------------------------------------------------- */

function buildPencil(color: string, eraserColour: string) {
  const group = new THREE.Group();
  const bodyLength = 2.15;
  const radius = 0.066;

  const bodyMaterial = standard(color, 0.5, 0.02);
  const woodMaterial = standard("#d6ad7a", 0.8, 0);
  const graphiteMaterial = standard("#2b2927", 0.42, 0.15);
  const ferruleMaterial = standard("#b7b0a3", 0.3, 0.78);
  const eraserMaterial = standard(eraserColour, 0.82, 0);
  const bandMaterial = standard("#b88d1f", 0.5, 0.05);

  const bodyGeometry = new THREE.CylinderGeometry(radius, radius, bodyLength, 6);
  const body = mesh(bodyGeometry, bodyMaterial, true, true);
  group.add(body);

  // Painted stripe
  const stripe = mesh(new THREE.CylinderGeometry(radius * 1.005, radius * 1.005, 0.065, 6), bandMaterial, false, false);
  stripe.position.y = bodyLength / 2 - 0.18;
  group.add(stripe);

  // Sharpened wood and graphite point
  const woodCone = mesh(new THREE.ConeGeometry(radius, 0.27, 6), woodMaterial, true, false);
  woodCone.position.y = bodyLength / 2 + 0.135;
  group.add(woodCone);
  const leadCone = mesh(new THREE.ConeGeometry(0.023, 0.085, 8), graphiteMaterial, true, false);
  leadCone.position.y = bodyLength / 2 + 0.27 + 0.035;
  group.add(leadCone);

  // Ferrule and eraser
  const ferrule = mesh(new THREE.CylinderGeometry(radius * 1.04, radius * 1.04, 0.15, 20), ferruleMaterial, true, false);
  ferrule.position.y = -bodyLength / 2 - 0.075;
  group.add(ferrule);
  for (const offset of [-0.04, 0, 0.04]) {
    const groove = mesh(new THREE.TorusGeometry(radius * 1.045, 0.008, 6, 18), ferruleMaterial, false, false);
    groove.rotation.x = Math.PI / 2;
    groove.position.y = -bodyLength / 2 - 0.075 + offset;
    group.add(groove);
  }
  const eraser = mesh(new THREE.CylinderGeometry(radius * 1.02, radius * 0.98, 0.15, 20), eraserMaterial, true, false);
  eraser.position.y = -bodyLength / 2 - 0.15 - 0.07;
  group.add(eraser);

  return group;
}

function buildPen() {
  const group = new THREE.Group();
  const bodyLength = 2.25;

  const black = standard("#22262c", 0.34, 0.55);
  const blackMatte = standard("#31363d", 0.58, 0.24);
  const silver = standard("#c2bdb4", 0.26, 0.82);

  const barrel = mesh(new THREE.CylinderGeometry(0.062, 0.052, bodyLength * 0.68, 24), blackMatte, true, true);
  barrel.position.y = -0.24;
  group.add(barrel);

  const upper = mesh(new THREE.CylinderGeometry(0.06, 0.062, bodyLength * 0.3, 24), black, true, true);
  upper.position.y = 0.78;
  group.add(upper);

  const ring = mesh(new THREE.CylinderGeometry(0.067, 0.067, 0.055, 24), silver, false, false);
  ring.position.y = 0.54;
  group.add(ring);

  const nose = mesh(new THREE.ConeGeometry(0.056, 0.26, 24), silver, true, false);
  nose.rotation.x = Math.PI;
  nose.position.y = -bodyLength * 0.34 - 0.14;
  group.add(nose);

  const nib = mesh(new THREE.ConeGeometry(0.024, 0.12, 16), silver, true, false);
  nib.rotation.x = Math.PI;
  nib.position.y = -bodyLength * 0.34 - 0.26 - 0.06;
  group.add(nib);

  const button = mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.12, 20), silver, false, false);
  button.position.y = 0.98;
  group.add(button);

  // Clip
  const clip = mesh(new THREE.BoxGeometry(0.036, 0.72, 0.026), silver, false, false);
  clip.position.set(0.065, 0.64, 0.03);
  group.add(clip);
  const clipFoot = mesh(new THREE.BoxGeometry(0.06, 0.04, 0.03), silver, false, false);
  clipFoot.position.set(0.04, 0.29, 0.03);
  group.add(clipFoot);

  return group;
}

/* -------------------------------------------------------------------------- */
/* Eraser and paper clips                                                     */
/* -------------------------------------------------------------------------- */

function buildEraser() {
  const group = new THREE.Group();
  const rubber = standard("#e8e2d8", 0.86, 0);
  const sleeve = standard("#3f6f92", 0.6, 0.02);
  const sleeveText = standard("#e9e2d4", 0.62, 0);

  const body = roundedPlate(1.04, 0.5, 0.09, 0.22, 0.028, rubber, 0.012);
  group.add(body.mesh);

  const wrap = roundedPlate(0.4, 0.515, 0.03, 0.235, 0.03, sleeve, 0.01);
  wrap.mesh.position.x = -0.06;
  wrap.mesh.castShadow = false;
  group.add(wrap.mesh);

  const label = mesh(new THREE.PlaneGeometry(0.22, 0.026), sleeveText, false, false);
  label.position.set(-0.06, 0.02, wrap.top + 0.012);
  group.add(label);

  return group;
}

function buildPaperClip() {
  const points = [
    [0.03, 0.16],
    [0.05, 0.04],
    [0.05, -0.24],
    [0.02, -0.345],
    [-0.035, -0.36],
    [-0.07, -0.27],
    [-0.078, 0.2],
    [-0.06, 0.34],
    [0.0, 0.43],
    [0.072, 0.41],
    [0.112, 0.3],
    [0.12, -0.04],
    [0.114, -0.31],
    [0.068, -0.445],
    [-0.018, -0.47],
    [-0.092, -0.41],
    [-0.13, -0.28],
    [-0.136, 0.05],
    [-0.13, 0.31],
    [-0.088, 0.455],
    [0.012, 0.512],
    [0.118, 0.45],
    [0.164, 0.33]
  ].map(([x, y]) => new THREE.Vector3(x, y, 0));

  const curve = new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.35);
  const geometry = new THREE.TubeGeometry(curve, 96, 0.017, 8, false);
  const material = standard("#c4c0b8", 0.26, 0.86);
  const clip = mesh(geometry, material, true, false);
  clip.position.z = 0.036;
  return clip;
}

/* -------------------------------------------------------------------------- */
/* Assemble desk props                                                        */
/* -------------------------------------------------------------------------- */

export function createDeskProps(anisotropy = 8): DeskProps {
  const group = new THREE.Group();
  const root = new THREE.Group();
  group.add(root);

  // Laptop (top-left)
  const laptop = buildLaptop();
  laptop.scale.setScalar(0.78);
  const laptopShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 3.4),
    new THREE.MeshBasicMaterial({ map: createSoftShadowTexture(), transparent: true, opacity: 0.46, depthWrite: false })
  );
  laptopShadow.position.z = 0.004;
  root.add(laptopShadow, laptop);

  // Coffee (top-right)
  const coffee = buildCoffee();
  const coffeeShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 2.35),
    new THREE.MeshBasicMaterial({ map: createSoftShadowTexture(), transparent: true, opacity: 0.5, depthWrite: false })
  );
  coffeeShadow.position.z = 0.004;
  root.add(coffeeShadow, coffee);

  // Pencil and pen (bottom-right)
  const writing = new THREE.Group();
  const yellowPencil = buildPencil("#e7b42f", "#d98d86");
  yellowPencil.position.set(-0.24, 0.12, 0.066);
  yellowPencil.rotation.z = -0.12;
  const darkPencil = buildPencil("#3c4048", "#c98d7b");
  darkPencil.scale.setScalar(0.94);
  darkPencil.position.set(0.32, -0.06, 0.062);
  darkPencil.rotation.z = 0.11;
  const pen = buildPen();
  pen.position.set(0.02, -0.15, 0.074);
  pen.rotation.z = 0.02;
  const writingShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 3.3),
    new THREE.MeshBasicMaterial({ map: createSoftShadowTexture(), transparent: true, opacity: 0.36, depthWrite: false })
  );
  writingShadow.position.z = 0.002;
  writing.add(writingShadow, yellowPencil, pen, darkPencil);
  root.add(writing);

  // Eraser (bottom-left)
  const eraser = buildEraser();
  eraser.rotation.z = 0.42;
  const eraserShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 1.05),
    new THREE.MeshBasicMaterial({ map: createSoftShadowTexture(), transparent: true, opacity: 0.4, depthWrite: false })
  );
  eraserShadow.position.z = 0.002;
  root.add(eraserShadow, eraser);

  // Paper clips
  const clipA = buildPaperClip();
  const clipB = buildPaperClip();
  const clipC = buildPaperClip();
  clipA.position.set(0, 0, 0.036);
  clipA.rotation.z = 0.5;
  clipB.position.set(0, 0, 0.036);
  clipB.rotation.z = -0.85;
  clipB.scale.setScalar(0.92);
  clipC.position.set(0, 0, 0.036);
  clipC.rotation.z = 1.8;
  clipC.scale.setScalar(0.86);
  root.add(clipA, clipB, clipC);

  // Coffee ring stain
  const coffeeRingTexture = createCoffeeRingTexture();
  coffeeRingTexture.anisotropy = anisotropy;
  const ringMaterial = new THREE.MeshBasicMaterial({
    map: coffeeRingTexture,
    transparent: true,
    opacity: 0.58,
    depthWrite: false
  });
  const coffeeRing = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 1.95), ringMaterial);
  coffeeRing.position.z = 0.005;
  root.add(coffeeRing);

  const setTheme = (_theme: ThemeName) => {
    // Materials pick up the scene lighting; cream and blue ceramic hold up in both moods.
  };

  const update = ({ cx, cy, halfW, halfH, focus }: PropView) => {
    const left = cx - halfW;
    const right = cx + halfW;
    const top = cy + halfH;
    const bottom = cy - halfH;

    // Laptop: its corner leans into the frame at the top-left; it slips away
    // when the camera moves in, leaving the stage to the open page.
    const laptopX = left + 0.9 - 2.25 * focus;
    const laptopY = top - 0.35 + 0.82 * focus;
    laptop.position.set(laptopX, laptopY, 0.015);
    laptopShadow.position.set(laptopX + 0.12, laptopY - 0.14, 0.004);

    // Saucer and cup snug in the top-right corner, below the tab notes.
    const coffeeX = right - 0.7;
    const coffeeY = top - 0.72;
    coffee.position.set(coffeeX, coffeeY, 0.03);
    coffeeShadow.position.set(coffeeX - 0.05, coffeeY - 0.08, 0.004);

    // Pencils slip in from the bottom-right edge.
    writing.position.set(right - 0.92, bottom + 1.12, 0.004);
    writing.rotation.z = -0.78;

    // Eraser sits near the bottom-left.
    eraser.position.set(left + 0.84, bottom + 0.66, 0.016);
    eraserShadow.position.set(left + 0.9, bottom + 0.58, 0.004);

    // Scatter the clips along the bottom edge.
    clipA.position.set(cx + 1.55, bottom + 0.55, 0.036);
    clipB.position.set(cx + 2.05, bottom + 0.88, 0.036);
    clipC.position.set(cx - 2.15, bottom + 0.52, 0.036);

    coffeeRing.position.set(cx - 1.2, bottom + 0.82, 0.005);
  };

  return { group, update, setTheme, coffeeRingTexture };
}
