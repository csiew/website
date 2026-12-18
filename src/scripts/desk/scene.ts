import * as THREE from "three";
import { createDeskProps } from "./props";
import {
  createPaperTexture,
  createSoftShadowTexture,
  createStickyTexture,
  createWoodTexture
} from "./textures";
import type { SectionKey, SheetProjection, ThemeName } from "./types";

const SHEET_IDS: SectionKey[] = ["home", "posts", "projects"];
const PAPER_W = 4.0;
const PAPER_H = 4.0 * Math.SQRT2;
const PAPER_D = 0.022;
const STICKY_W = 1.12;
const STICKY_H = 0.96;
const STICKY_D = 0.012;
const STICKY_Y = PAPER_H / 2 + 0.03;
/** Distance from the sheet edge to the centre of a sticky note in its top corner. */
const STICKY_CORNER_INSET = 0.64;

const DEG = Math.PI / 180;

export interface DeskSceneOptions {
  canvas: HTMLCanvasElement;
  stage: HTMLElement;
  theme: ThemeName;
  activeSection: SectionKey | null;
  reducedMotion: boolean;
  onFrame?: (projections: SheetProjection[]) => void;
}

export interface DeskSceneController {
  setActiveSection(section: SectionKey | null, options?: { animate?: boolean }): void;
  setHover(section: SectionKey | null): void;
  setTheme(theme: ThemeName): void;
  resize(): void;
  getProjections(): SheetProjection[];
  pickSheet(clientX: number, clientY: number): SectionKey | null;
  dispose(): void;
}

interface ViewState {
  x: number;
  y: number;
  zoom: number;
}

interface SheetTarget {
  x: number;
  y: number;
  rot: number;
  stickyX: number;
  stickyRot: number;
}

interface SheetRuntime {
  id: SectionKey;
  group: THREE.Group;
  stickyGroup: THREE.Group;
  visible: boolean;
  hideAt: number | null;
  x: number;
  y: number;
  rot: number;
  hover: number;
  stickyX: number;
  stickyRot: number;
  tx: number;
  ty: number;
  trot: number;
  tStickyX: number;
  tStickyRot: number;
}

export function createDeskScene(options: DeskSceneOptions): DeskSceneController {
  const { canvas, stage, reducedMotion } = options;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;

  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const textures: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(texture: T) => {
    textures.push(texture);
    return texture;
  };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#3a2418");

  const camera = new THREE.OrthographicCamera(-8, 8, 5, -5, 0.5, 40);
  camera.position.set(0, 0.05, 20);
  camera.lookAt(0, 0.05, 0);

  /* ----------------------------- Lighting ------------------------------- */

  const hemisphere = new THREE.HemisphereLight("#fff2df", "#4b2f1c", 1.25);
  scene.add(hemisphere);

  const keyLight = new THREE.DirectionalLight("#ffe0b6", 2.15);
  keyLight.position.set(4.5, 6.5, 10);
  keyLight.target.position.set(0, 0.15, 0);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -17;
  keyLight.shadow.camera.right = 17;
  keyLight.shadow.camera.top = 13;
  keyLight.shadow.camera.bottom = -13;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 40;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.025;
  keyLight.shadow.radius = 3;
  scene.add(keyLight, keyLight.target);

  /* ------------------------------- Desk --------------------------------- */

  const woodTextures: Partial<Record<ThemeName, THREE.Texture>> = {};
  const getWoodTexture = (theme: ThemeName) => {
    if (!woodTextures[theme]) {
      const texture = track(createWoodTexture(theme));
      texture.anisotropy = maxAnisotropy;
      woodTextures[theme] = texture;
    }
    return woodTextures[theme] as THREE.Texture;
  };

  const deskMaterial = new THREE.MeshStandardMaterial({
    map: getWoodTexture(options.theme),
    roughness: 0.76,
    metalness: 0
  });
  const deskMesh = new THREE.Mesh(new THREE.PlaneGeometry(24, 15, 1, 1), deskMaterial);
  deskMesh.position.z = 0;
  deskMesh.receiveShadow = true;
  scene.add(deskMesh);

  /* ------------------------------- Props -------------------------------- */

  const props = createDeskProps(maxAnisotropy);
  scene.add(props.group);

  /* ------------------------------ Sheets -------------------------------- */

  const softShadow = track(createSoftShadowTexture());
  const pickMeshes: THREE.Object3D[] = [];

  const sheets: SheetRuntime[] = SHEET_IDS.map((id) => {
    const group = new THREE.Group();

    const paperTexture = track(createPaperTexture(id, maxAnisotropy));
    const paperTop = new THREE.MeshStandardMaterial({
      map: paperTexture,
      roughness: 0.92,
      metalness: 0
    });
    const paperEdge = new THREE.MeshStandardMaterial({ color: "#e6dbc4", roughness: 0.94, metalness: 0 });
    const paperBottom = new THREE.MeshStandardMaterial({ color: "#d9cdb6", roughness: 0.96, metalness: 0 });

    const paper = new THREE.Mesh(new THREE.BoxGeometry(PAPER_W, PAPER_H, PAPER_D), [
      paperEdge,
      paperEdge,
      paperEdge,
      paperEdge,
      paperTop,
      paperBottom
    ]);
    paper.position.z = PAPER_D / 2;
    paper.castShadow = true;
    paper.receiveShadow = true;
    paper.userData.sheetId = id;
    pickMeshes.push(paper);
    group.add(paper);

    const stickyInfo = createStickyTexture(id, maxAnisotropy);
    const stickyTexture = track(stickyInfo.texture);
    const stickyTop = new THREE.MeshStandardMaterial({
      map: stickyTexture,
      roughness: 0.86,
      metalness: 0
    });
    const stickyEdge = new THREE.MeshStandardMaterial({ color: stickyInfo.edgeColor, roughness: 0.9, metalness: 0 });

    const stickyGroup = new THREE.Group();
    const stickyShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(STICKY_W + 0.24, STICKY_H + 0.24),
      new THREE.MeshBasicMaterial({
        map: softShadow,
        transparent: true,
        opacity: 0.46,
        depthWrite: false
      })
    );
    stickyShadow.position.z = PAPER_D + 0.0028;
    stickyGroup.add(stickyShadow);

    const sticky = new THREE.Mesh(new THREE.BoxGeometry(STICKY_W, STICKY_H, STICKY_D), [
      stickyEdge,
      stickyEdge,
      stickyEdge,
      stickyEdge,
      stickyTop,
      stickyEdge
    ]);
    sticky.position.z = PAPER_D + 0.004 + STICKY_D / 2;
    sticky.castShadow = true;
    sticky.receiveShadow = false;
    sticky.userData.sheetId = id;
    pickMeshes.push(sticky);
    stickyGroup.add(sticky);
    group.add(stickyGroup);

    scene.add(group);

    return {
      id,
      group,
      stickyGroup,
      visible: true,
      hideAt: null,
      x: 0,
      y: 0,
      rot: 0,
      hover: 0,
      stickyX: -1,
      stickyRot: 0,
      tx: 0,
      ty: 0,
      trot: 0,
      tStickyX: 0,
      tStickyRot: 0
    };
  });

  /* ----------------------------- Layout --------------------------------- */

  let width = 1;
  let height = 1;
  let narrow = false;
  let pHome = 60;
  let pFocus = 60;

  let homeView: ViewState = { x: 0, y: 0.05, zoom: 1 };
  let focusView: ViewState = { x: 0, y: 0.1, zoom: 1 };
  let viewTarget: ViewState = { ...homeView };
  let currentView: ViewState = { ...homeView };

  let activeSection: SectionKey | null = options.activeSection;
  let hovered: SectionKey | null = null;
  let started = false;
  let disposed = false;

  const pointer = { x: 0, y: 0, active: false };
  const parallax = { x: 0, y: 0 };

  function computeMetrics() {
    width = Math.max(1, stage.clientWidth);
    height = Math.max(1, stage.clientHeight);
    narrow = width < 900;

    if (narrow) {
      pHome = Math.max(8, Math.min(width / 9.3, height / 13.9));
      pFocus = pHome;
      homeView = { x: 0, y: 0.78, zoom: 1 };
      focusView = { x: 0, y: -0.05, zoom: 1 };
    } else {
      pHome = Math.max(8, Math.min(width / 15.4, height / 8.8));
      const rawFocus = Math.min(height / 7.4, width / 14.2);
      pFocus = Math.min(Math.max(rawFocus, pHome), pHome * 1.26);
      homeView = { x: 0, y: 0.05, zoom: 1 };
      focusView = { x: 0, y: 0.1, zoom: pFocus / pHome };
    }
  }

  function stickyPose(side: -1 | 1) {
    return {
      stickyX: side * (PAPER_W / 2 - STICKY_CORNER_INSET),
      stickyRot: side > 0 ? 0.06 : -0.055
    };
  }

  function overviewSheet(x: number, y: number, rot: number, side: -1 | 1): SheetTarget {
    return { x, y, rot, ...stickyPose(side) };
  }

  function computeTargets(): Record<SectionKey, SheetTarget> {
    if (narrow) {
      const overview: Record<SectionKey, SheetTarget> = {
        home: overviewSheet(0.06, 3.65, -2.4 * DEG, 1),
        posts: overviewSheet(-2.11, -2.14, -4.8 * DEG, -1),
        projects: overviewSheet(2.11, -2.03, 4.2 * DEG, 1)
      };

      if (!activeSection) return overview;

      return {
        ...overview,
        [activeSection]: {
          x: focusView.x,
          y: focusView.y,
          rot: 0.4 * DEG,
          ...stickyPose(activeSection === "projects" ? 1 : -1)
        }
      };
    }

    if (!activeSection) {
      return {
        home: overviewSheet(-4.12, 0.05, -5.4 * DEG, 1),
        posts: overviewSheet(0.07, 0.4, 1.8 * DEG, 1),
        projects: overviewSheet(4.25, 0.03, -3.2 * DEG, 1)
      };
    }

    const mapping =
      activeSection === "home"
        ? { left: "posts" as const, right: "projects" as const }
        : activeSection === "posts"
          ? { left: "home" as const, right: "projects" as const }
          : { left: "home" as const, right: "posts" as const };

    // The inactive pages wait just outside the camera frame. Blank stationery
    // corners peek in from the edges (roughly 1.2 paper-edge scale pixels plus
    // a small inset), with each sticky note sitting naturally in the corner.
    const p = pFocus;
    const stickyInset = 16;
    const stickyScreenX = stickyInset + (STICKY_W / 2) * p;
    const leftStickyY = Math.max(122, 1.42 * p + 6);
    const rightStickyY = Math.max(180, 2.08 * p + 4);

    const leftPose = stickyPose(1);
    const leftRot = -5 * DEG;
    const leftStickyWorldX = focusView.x + (stickyScreenX - width / 2) / p;
    const leftStickyWorldY = focusView.y + (height / 2 - leftStickyY) / p;
    const leftDx = Math.cos(leftRot) * leftPose.stickyX - Math.sin(leftRot) * STICKY_Y;
    const leftDy = Math.sin(leftRot) * leftPose.stickyX + Math.cos(leftRot) * STICKY_Y;
    const leftTarget: SheetTarget = {
      x: leftStickyWorldX - leftDx,
      y: leftStickyWorldY - leftDy,
      rot: leftRot,
      ...leftPose
    };

    const rightPose = stickyPose(-1);
    const rightRot = 5 * DEG;
    const rightStickyWorldX = focusView.x + ((width - stickyScreenX) - width / 2) / p;
    const rightStickyWorldY = focusView.y + (height / 2 - rightStickyY) / p;
    const rightDx = Math.cos(rightRot) * rightPose.stickyX - Math.sin(rightRot) * STICKY_Y;
    const rightDy = Math.sin(rightRot) * rightPose.stickyX + Math.cos(rightRot) * STICKY_Y;
    const rightTarget: SheetTarget = {
      x: rightStickyWorldX - rightDx,
      y: rightStickyWorldY - rightDy,
      rot: rightRot,
      ...rightPose
    };

    const targets: Partial<Record<SectionKey, SheetTarget>> = {};
    targets[mapping.left] = leftTarget;
    targets[mapping.right] = rightTarget;
    targets[activeSection] = {
      x: focusView.x,
      y: focusView.y,
      rot: 0.7 * DEG,
      ...stickyPose(activeSection === "projects" ? 1 : -1)
    };
    return targets as Record<SectionKey, SheetTarget>;
  }

  function refreshTargets() {
    viewTarget = activeSection ? { ...focusView } : { ...homeView };
    const targets = computeTargets();

    for (const sheet of sheets) {
      const target = targets[sheet.id];
      sheet.tx = target.x;
      sheet.ty = target.y;
      sheet.trot = target.rot;
      sheet.tStickyX = target.stickyX;
      sheet.tStickyRot = target.stickyRot;
    }
  }

  function snapSheet(sheet: SheetRuntime) {
    sheet.x = sheet.tx;
    sheet.y = sheet.ty;
    sheet.rot = sheet.trot;
    sheet.stickyX = sheet.tStickyX;
    sheet.stickyRot = sheet.tStickyRot;
    sheet.hover = hovered === sheet.id && activeSection !== sheet.id ? 1 : 0;
    sheet.group.position.set(sheet.x, sheet.y, 0.022 + sheet.hover * 0.16);
    sheet.group.rotation.z = sheet.rot + sheet.hover * (sheet.id === "projects" ? 0.016 : -0.016);
    sheet.group.scale.setScalar(1 + sheet.hover * 0.018);
    sheet.stickyGroup.position.set(sheet.stickyX, STICKY_Y, 0);
    sheet.stickyGroup.rotation.z = sheet.stickyRot;
    sheet.group.visible = sheet.visible;
  }

  function applyCameraFrustum() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);

    camera.left = -width / (2 * pHome);
    camera.right = width / (2 * pHome);
    camera.top = height / (2 * pHome);
    camera.bottom = -height / (2 * pHome);
    camera.updateProjectionMatrix();

    const visibleHomeW = width / pHome;
    const visibleHomeH = height / pHome;
    deskMesh.scale.set(
      Math.max(1, visibleHomeW / 23, visibleHomeH / 14),
      Math.max(1, visibleHomeW / 23, visibleHomeH / 14),
      1
    );
  }

  function handleResize(snap = false) {
    forceRender = true;
    const previousW = width;
    const previousH = height;
    computeMetrics();
    if (!snap && previousW === width && previousH === height && started) {
      return;
    }

    applyCameraFrustum();
    refreshTargets();

    if (!started || snap || reducedMotion) {
      currentView = { ...viewTarget };
      for (const sheet of sheets) snapSheet(sheet);
    }
  }

  function setActiveSection(section: SectionKey | null, config?: { animate?: boolean }) {
    const previous = activeSection;
    if (previous === section) {
      refreshTargets();
      return;
    }

    const animate = (config?.animate ?? true) && !reducedMotion;
    const overlayWasOpen = previous !== null;
    activeSection = section;
    forceRender = true;
    refreshTargets();

    const now = performance.now();

    for (const sheet of sheets) {
      if (sheet.id === section) {
        sheet.hideAt = animate ? now + (overlayWasOpen ? 250 : 330) : null;
        if (!animate) {
          sheet.visible = false;
          snapSheet(sheet);
        } else {
          sheet.visible = true;
        }
      } else {
        sheet.hideAt = null;
        const wasActive = previous === sheet.id;
        sheet.visible = true;
        if (!animate || wasActive) {
          // Either snapping, or the page is slipping back out from under the overlay.
          if (!animate) snapSheet(sheet);
        }
      }
    }

    if (!animate) {
      currentView = { ...viewTarget };
    }
  }

  /* ----------------------------- Theme ---------------------------------- */

  function setTheme(theme: ThemeName) {
    forceRender = true;
    const texture = getWoodTexture(theme);
    deskMaterial.map = texture;
    deskMaterial.needsUpdate = true;

    if (theme === "light") {
      hemisphere.color.set("#fff2df");
      hemisphere.groundColor.set("#4b2f1c");
      hemisphere.intensity = 1.25;
      keyLight.color.set("#ffe0b6");
      keyLight.intensity = 2.15;
      renderer.toneMappingExposure = 1.0;
      scene.background = new THREE.Color("#3a2418");
    } else {
      hemisphere.color.set("#9baed8");
      hemisphere.groundColor.set("#1b0d07");
      hemisphere.intensity = 0.78;
      keyLight.color.set("#ffb571");
      keyLight.intensity = 2.3;
      renderer.toneMappingExposure = 0.94;
      scene.background = new THREE.Color("#120b08");
    }

    props.setTheme(theme);
    renderer.shadowMap.needsUpdate = true;
  }

  /* ----------------------------- Pointer -------------------------------- */

  function handlePointerMove(event: PointerEvent) {
    if (event.pointerType && event.pointerType !== "mouse") {
      pointer.active = false;
      return;
    }
    forceRender = true;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    pointer.x = THREE.MathUtils.clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    pointer.y = THREE.MathUtils.clamp(-(((event.clientY - rect.top) / rect.height) * 2 - 1), -1, 1);
    pointer.active = true;
  }

  function handlePointerLeave() {
    pointer.active = false;
    forceRender = true;
  }

  /* --------------------------- Projection ------------------------------- */

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  function pickSheet(clientX: number, clientY: number): SectionKey | null {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -(((clientY - rect.top) / rect.height) * 2 - 1);
    raycaster.setFromCamera(pointerNdc, camera);

    const hits = raycaster.intersectObjects(pickMeshes, false);
    for (const hit of hits) {
      const id = hit.object.userData.sheetId as SectionKey | undefined;
      if (!id) continue;
      const sheet = sheets.find((candidate) => candidate.id === id);
      if (sheet?.group.visible) return id;
    }
    return null;
  }

  function getProjections(): SheetProjection[] {
    const currentP = pHome * currentView.zoom;
    const camX = camera.position.x;
    const camY = camera.position.y;
    const focusMode = activeSection !== null && !narrow;

    return sheets.map((sheet) => {
      const group = sheet.group;
      const scale = group.scale.x;

      // Around an open page, the other pages only show a sticky tab at the
      // screen edge, so that tab is their clickable hotspot.
      if (focusMode && activeSection !== null && sheet.id !== activeSection) {
        const angle = group.rotation.z;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const localX = sheet.stickyX * scale;
        const localY = STICKY_Y * scale;
        const worldX = sheet.x + cos * localX - sin * localY;
        const worldY = sheet.y + sin * localX + cos * localY;

        return {
          id: sheet.id,
          x: (worldX - camX) * currentP + width / 2,
          y: height / 2 - (worldY - camY) * currentP,
          width: STICKY_W * currentP * scale,
          height: STICKY_H * currentP * scale,
          rotation: -(angle + sheet.stickyRot),
          visible: group.visible
        };
      }

      return {
        id: sheet.id,
        x: (sheet.x - camX) * currentP + width / 2,
        y: height / 2 - (sheet.y - camY) * currentP,
        width: PAPER_W * currentP * scale,
        height: PAPER_H * currentP * scale,
        rotation: -group.rotation.z,
        visible: group.visible
      };
    });
  }

  /* ------------------------------ Loop ---------------------------------- */

  let raf = 0;
  let lastTime = performance.now();
  let forceRender = true;
  let wasMoving = true;

  function approach(current: number, target: number, k: number, epsilon: number, onChange: (value: number) => void) {
    const next = current + (target - current) * k;
    onChange(next);
    return Math.abs(target - next) > epsilon;
  }

  function update(now: number, delta: number) {
    const dt = Math.min(Math.max(delta, 0), 0.05);
    let moving = false;

    // Camera
    const camK = reducedMotion ? 1 : 1 - Math.exp(-6.6 * dt);
    if (approach(currentView.x, viewTarget.x, camK, 0.0004, (value) => { currentView.x = value; })) moving = true;
    if (approach(currentView.y, viewTarget.y, camK, 0.0004, (value) => { currentView.y = value; })) moving = true;
    if (approach(currentView.zoom, viewTarget.zoom, camK, 0.0003, (value) => { currentView.zoom = value; })) moving = true;

    // Parallax: barely there, just enough to make the desk feel like an object.
    const parallaxScale = activeSection ? 0.032 : 0.12;
    const parTargetX = pointer.active ? pointer.x * parallaxScale : 0;
    const parTargetY = pointer.active ? pointer.y * parallaxScale * 0.72 : 0;
    const parK = reducedMotion ? 1 : 1 - Math.exp(-3.2 * dt);
    if (approach(parallax.x, parTargetX, parK, 0.0004, (value) => { parallax.x = value; })) moving = true;
    if (approach(parallax.y, parTargetY, parK, 0.0004, (value) => { parallax.y = value; })) moving = true;

    camera.zoom = currentView.zoom;
    camera.position.x = currentView.x + parallax.x;
    camera.position.y = currentView.y + parallax.y;
    camera.updateProjectionMatrix();

    // Sheets
    const sheetK = reducedMotion ? 1 : 1 - Math.exp(-6.8 * dt);
    const stickyK = reducedMotion ? 1 : 1 - Math.exp(-8.4 * dt);
    const hoverK = reducedMotion ? 1 : 1 - Math.exp(-10 * dt);

    for (const sheet of sheets) {
      if (approach(sheet.x, sheet.tx, sheetK, 0.0004, (value) => { sheet.x = value; })) moving = true;
      if (approach(sheet.y, sheet.ty, sheetK, 0.0004, (value) => { sheet.y = value; })) moving = true;
      if (approach(sheet.rot, sheet.trot, sheetK, 0.0004, (value) => { sheet.rot = value; })) moving = true;
      if (approach(sheet.stickyX, sheet.tStickyX, stickyK, 0.0005, (value) => { sheet.stickyX = value; })) moving = true;
      if (approach(sheet.stickyRot, sheet.tStickyRot, stickyK, 0.0004, (value) => { sheet.stickyRot = value; })) moving = true;

      const hoverTarget = hovered === sheet.id && activeSection !== sheet.id ? 1 : 0;
      if (approach(sheet.hover, hoverTarget, hoverK, 0.002, (value) => { sheet.hover = value; })) moving = true;

      sheet.group.position.set(sheet.x, sheet.y, 0.022 + sheet.hover * 0.16);
      sheet.group.rotation.z = sheet.rot + sheet.hover * (sheet.id === "projects" ? 0.018 : -0.018);
      sheet.group.scale.setScalar(1 + sheet.hover * 0.018);
      sheet.stickyGroup.position.set(sheet.stickyX, STICKY_Y, 0);
      sheet.stickyGroup.rotation.z = sheet.stickyRot;

      if (sheet.hideAt !== null) {
        moving = true;
        if (now >= sheet.hideAt) {
          sheet.visible = false;
          sheet.hideAt = null;
        }
      }
      sheet.group.visible = sheet.visible;
    }

    // Props stay pinned near the edges of the current framing.
    const currentP = pHome * currentView.zoom;
    const focusAmount = !narrow && focusView.zoom > 1.0001
      ? THREE.MathUtils.clamp((currentView.zoom - 1) / (focusView.zoom - 1), 0, 1)
      : 0;
    props.update({
      cx: currentView.x,
      cy: currentView.y,
      halfW: width / (2 * currentP),
      halfH: height / (2 * currentP),
      narrow,
      focus: focusAmount
    });

    return moving;
  }

  function frame(now: number) {
    if (disposed) return;
    raf = window.requestAnimationFrame(frame);
    const moving = update(now, (now - lastTime) / 1000);
    lastTime = now;

    // Render on demand: the desk sleeps when nothing is moving, which saves
    // battery and lets software-rendered browsers stay responsive.
    if (moving || wasMoving || forceRender) {
      renderer.render(scene, camera);
      options.onFrame?.(getProjections());
      forceRender = false;
    }
    wasMoving = moving;
  }

  /* ---------------------------- Bootstrap ------------------------------- */

  started = false;
  computeMetrics();
  applyCameraFrustum();
  refreshTargets();
  currentView = { ...viewTarget };

  for (const sheet of sheets) {
    sheet.visible = sheet.id !== activeSection;
    sheet.hideAt = null;
    snapSheet(sheet);
  }

  setTheme(options.theme);
  props.update({
    cx: currentView.x,
    cy: currentView.y,
    halfW: width / (2 * pHome * currentView.zoom),
    halfH: height / (2 * pHome * currentView.zoom),
    narrow,
    focus: !narrow && focusView.zoom > 1.0001
      ? THREE.MathUtils.clamp((currentView.zoom - 1) / (focusView.zoom - 1), 0, 1)
      : 0
  });

  renderer.render(scene, camera);
  options.onFrame?.(getProjections());
  forceRender = false;
  wasMoving = false;
  started = true;

  const resizeObserver = new ResizeObserver(() => handleResize());
  resizeObserver.observe(stage);
  window.addEventListener("resize", () => handleResize());
  window.addEventListener("pointermove", handlePointerMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", handlePointerLeave);
  window.addEventListener("blur", handlePointerLeave);

  lastTime = performance.now();
  raf = window.requestAnimationFrame(frame);

  return {
    setActiveSection,
    setHover(section) {
      if (hovered === section) return;
      hovered = section;
      forceRender = true;
    },
    setTheme,
    resize() {
      handleResize();
    },
    getProjections,
    pickSheet,
    dispose() {
      disposed = true;
      window.cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
      document.documentElement.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("blur", handlePointerLeave);
      for (const texture of textures) texture.dispose();
      props.coffeeRingTexture.dispose();
      renderer.dispose();
    }
  };
}
