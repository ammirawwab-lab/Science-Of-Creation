import * as THREE from 'three';
import { BookTextureBundle } from './bookTextures';

export interface Book3DAssembly {
  root: THREE.Group;
  frontHingePivot: THREE.Group;
  pageLeaves: THREE.Group[];
  ribbonPivot: THREE.Group;
  rosetteGroup: THREE.Group;
  astrolabeRingGroup: THREE.Group;
  armillaryMeridianGroup: THREE.Group;
  armillaryMaterials: THREE.MeshPhysicalMaterial[];
  chapterNodeMats: THREE.MeshPhysicalMaterial[];
  chapterNodes: THREE.Mesh[];
  dispose: () => void;
}

function createCornerPlateGeometry(
  armLength: number,
  armWidth: number,
  depth: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(armLength, 0);
  shape.lineTo(armLength - armWidth * 0.35, armWidth);
  shape.lineTo(armWidth, armWidth);
  shape.lineTo(armWidth, armLength - armWidth * 0.35);
  shape.lineTo(0, armLength);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  geom.computeVertexNormals();
  return geom;
}

function createStarPolygonGeometry(
  outerR: number,
  innerR: number,
  pointsCount: number,
  depth: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const totalVerts = pointsCount * 2;
  for (let i = 0; i < totalVerts; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i / totalVerts) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.007,
    bevelSegments: 2,
  });
  geom.computeVertexNormals();
  return geom;
}

function createRoundedBoardGeometry(
  width: number,
  height: number,
  thickness: number,
  radius: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // Rounded right corners, square spine edge at x = 0
  shape.moveTo(0, -height / 2);
  shape.lineTo(width - radius, -height / 2);
  shape.quadraticCurveTo(width, -height / 2, width, -height / 2 + radius);
  shape.lineTo(width, height / 2 - radius);
  shape.quadraticCurveTo(width, height / 2, width - radius, height / 2);
  shape.lineTo(0, height / 2);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  geom.computeVertexNormals();
  return geom;
}

export function buildLuxuryBookAssembly(
  textures: BookTextureBundle
): Book3DAssembly {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeom = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Architectural volume dimensions
  const COVER_W = 2.18;
  const COVER_H = 3.08;
  const BOARD_T = 0.048;
  const PAGES_T = 0.34;
  const HINGE_X = -COVER_W / 2 + 0.03; // -1.06
  const BOARD_SPAN_W = COVER_W - 0.03; // 2.15
  const PAGE_W = COVER_W - 0.11;
  const PAGE_H = COVER_H - 0.14;

  // Distinct Physical PBR Materials (matte Moroccan calfskin vs brushed gold leaf vs enamel inlay)
  const leatherMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: textures.leatherAlbedo,
      bumpMap: textures.leatherBump,
      bumpScale: 0.016,
      roughnessMap: textures.leatherRoughness,
      roughness: 0.78,
      metalness: 0.04,
      sheen: 0.42,
      sheenRoughness: 0.62,
      sheenColor: new THREE.Color('#215f49'),
      clearcoat: 0.08,
      clearcoatRoughness: 0.55,
    })
  );

  const frontFaceMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: textures.coverOrnament,
      metalnessMap: textures.coverGoldMetalness,
      roughnessMap: textures.coverGoldRoughness,
      bumpMap: textures.coverGoldBump,
      bumpScale: 0.015,
      roughness: 0.88,
      metalness: 0.92,
      sheen: 0.32,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color('#215f49'),
      clearcoat: 0.14,
      clearcoatRoughness: 0.42,
      envMapIntensity: 1.25,
    })
  );

  const goldMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#dbb560'),
      roughness: 0.17,
      metalness: 0.94,
      anisotropy: 0.78,
      anisotropyRotation: Math.PI * 0.25,
      clearcoat: 0.32,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.5,
    })
  );

  const antiqueBrassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#c89c46'),
      roughness: 0.22,
      metalness: 0.91,
      anisotropy: 0.68,
      anisotropyRotation: Math.PI * 0.15,
      clearcoat: 0.26,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.4,
    })
  );

  const emeraldInlayMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#0a3b2c'),
      roughness: 0.22,
      metalness: 0.14,
      clearcoat: 0.94,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.2,
    })
  );

  const spinePlateMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: textures.spinePlateAlbedo,
      roughness: 0.32,
      metalness: 0.72,
      clearcoat: 0.28,
      clearcoatRoughness: 0.2,
      envMapIntensity: 1.35,
    })
  );

  const pageEdgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.pageEdgeAlbedo,
      bumpMap: textures.pageEdgeBump,
      bumpScale: 0.01,
      roughness: 0.76,
      metalness: 0.16,
    })
  );

  const pageTopFaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.innerPageAlbedo,
      color: new THREE.Color('#dfd3b8'),
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.35,
      side: THREE.DoubleSide,
    })
  );

  const endpaperMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.endpaperAlbedo,
      roughness: 0.88,
      metalness: 0.03,
    })
  );

  const ribbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#8e2324'),
      roughness: 0.56,
      metalness: 0.06,
      side: THREE.DoubleSide,
    })
  );

  const root = new THREE.Group();

  // -------------------------------------------------------------------------
  // 1. BACK HARDCOVER BOARD + INNER MARBLED ENDPAPER
  // -------------------------------------------------------------------------
  const backGroup = new THREE.Group();
  const backBoardGeom = trackGeom(
    createRoundedBoardGeometry(BOARD_SPAN_W, COVER_H, BOARD_T, 0.06)
  );
  const backBoardMesh = new THREE.Mesh(backBoardGeom, leatherMat);
  backBoardMesh.position.set(HINGE_X, 0, -PAGES_T / 2 - BOARD_T - 0.008);
  backBoardMesh.castShadow = true;
  backBoardMesh.receiveShadow = true;
  backGroup.add(backBoardMesh);

  // Back gold perimeter trim border
  const backTrimGeom = trackGeom(new THREE.BoxGeometry(0.018, COVER_H - 0.22, 0.008));
  const backRightTrim = new THREE.Mesh(backTrimGeom, goldMat);
  backRightTrim.position.set(
    HINGE_X + BOARD_SPAN_W - 0.12,
    0,
    -PAGES_T / 2 - BOARD_T - 0.015
  );
  backGroup.add(backRightTrim);

  // Inner back endpaper facing +Z
  const backEndpaperGeom = trackGeom(new THREE.PlaneGeometry(PAGE_W, PAGE_H));
  const backEndpaperMesh = new THREE.Mesh(backEndpaperGeom, endpaperMat);
  backEndpaperMesh.position.set(HINGE_X + PAGE_W / 2 + 0.03, 0, -PAGES_T / 2 - 0.001);
  backEndpaperMesh.receiveShadow = true;
  backGroup.add(backEndpaperMesh);

  root.add(backGroup);

  // -------------------------------------------------------------------------
  // 2. LAYERED GILT PAPER PAGE BLOCK
  // -------------------------------------------------------------------------
  const pageBlockGeom = trackGeom(new THREE.BoxGeometry(PAGE_W, PAGE_H, PAGES_T));
  const pageBlockMaterials = [
    pageEdgeMat, // +X fore-edge
    leatherMat, // -X spine inner
    pageEdgeMat, // +Y top edge
    pageEdgeMat, // -Y bottom edge
    pageTopFaceMat, // +Z top printed parchment page
    pageTopFaceMat, // -Z bottom parchment sheet
  ];
  const pageBlockMesh = new THREE.Mesh(pageBlockGeom, pageBlockMaterials);
  pageBlockMesh.position.set(HINGE_X + PAGE_W / 2 + 0.01, 0, 0);
  pageBlockMesh.castShadow = true;
  pageBlockMesh.receiveShadow = true;
  root.add(pageBlockMesh);

  // Stepped inner page rim ridges on fore-edge for luxury depth
  for (let s = 0; s < 3; s++) {
    const stepGeom = trackGeom(
      new THREE.BoxGeometry(0.012, PAGE_H - 0.01, PAGES_T * (0.86 - s * 0.24))
    );
    const stepMesh = new THREE.Mesh(stepGeom, pageEdgeMat);
    stepMesh.position.set(
      HINGE_X + PAGE_W + 0.012 + s * 0.005,
      0,
      0
    );
    root.add(stepMesh);
  }

  // -------------------------------------------------------------------------
  // 3. CURVED MOROCCAN LEATHER SPINE + 5 RAISED BANDS + WOVEN HEADBANDS
  // -------------------------------------------------------------------------
  const spineGroup = new THREE.Group();
  const spineRadius = PAGES_T / 2 + BOARD_T + 0.012;
  const spineGeom = trackGeom(
    new THREE.CylinderGeometry(
      spineRadius,
      spineRadius,
      COVER_H + 0.012,
      28,
      1,
      false,
      Math.PI,
      Math.PI
    )
  );
  // Semi-cylinder theta [PI..2PI] wraps directly around the -X spine edge
  const spineMesh = new THREE.Mesh(spineGeom, leatherMat);
  spineMesh.position.set(HINGE_X + 0.012, 0, 0);
  spineMesh.castShadow = true;
  spineMesh.receiveShadow = true;
  spineGroup.add(spineMesh);

  // 5 Raised Leather Spine Ribs + Gold-Tooled Twin Rings
  const ribOffsetsY = [-1.1, -0.55, 0, 0.55, 1.1];
  const ribGeom = trackGeom(
    new THREE.TorusGeometry(spineRadius + 0.006, 0.015, 12, 24, Math.PI)
  );
  const goldBandGeom = trackGeom(
    new THREE.TorusGeometry(spineRadius + 0.012, 0.0045, 8, 24, Math.PI)
  );

  for (const ry of ribOffsetsY) {
    const rib = new THREE.Mesh(ribGeom, leatherMat);
    rib.position.set(HINGE_X + 0.012, ry, 0);
    rib.rotation.x = Math.PI * 0.5;
    rib.rotation.z = Math.PI * 0.5;
    rib.castShadow = true;
    spineGroup.add(rib);

    for (const offsetZ of [-0.022, 0.022]) {
      const goldBand = new THREE.Mesh(goldBandGeom, goldMat);
      goldBand.position.set(HINGE_X + 0.012, ry + offsetZ, 0);
      goldBand.rotation.x = Math.PI * 0.5;
      goldBand.rotation.z = Math.PI * 0.5;
      spineGroup.add(goldBand);
    }
  }

  // Spine engraved brass title plate facing -X between the upper raised ribs
  const spineCartoucheGeom = trackGeom(new THREE.BoxGeometry(0.014, 0.38, 0.19));
  const spineCartouche = new THREE.Mesh(spineCartoucheGeom, goldMat);
  spineCartouche.position.set(HINGE_X - spineRadius + 0.014, 0.275, 0);
  spineGroup.add(spineCartouche);

  const spineLabelPlane = new THREE.Mesh(
    trackGeom(new THREE.PlaneGeometry(0.175, 0.35)),
    spinePlateMat
  );
  spineLabelPlane.rotation.y = -Math.PI * 0.5;
  spineLabelPlane.position.set(HINGE_X - spineRadius + 0.006, 0.275, 0);
  spineGroup.add(spineLabelPlane);

  // Woven Silk Headbands at top & bottom spine caps
  const headbandGeom = trackGeom(
    new THREE.CylinderGeometry(
      PAGES_T / 2 + 0.008,
      PAGES_T / 2 + 0.008,
      0.032,
      18,
      1,
      false,
      Math.PI,
      Math.PI
    )
  );
  for (const hy of [PAGE_H / 2 - 0.006, -PAGE_H / 2 + 0.006]) {
    const hb = new THREE.Mesh(headbandGeom, goldMat);
    hb.position.set(HINGE_X + 0.02, hy, 0);
    spineGroup.add(hb);
  }

  root.add(spineGroup);

  // -------------------------------------------------------------------------
  // 4. HANGING CRIMSON & GOLD SILK BOOKMARK RIBBON
  // -------------------------------------------------------------------------
  const ribbonPivot = new THREE.Group();
  ribbonPivot.position.set(HINGE_X + 0.65, -PAGE_H / 2 + 0.02, 0.02);

  const ribbonShape = new THREE.Shape();
  ribbonShape.moveTo(-0.04, 0);
  ribbonShape.lineTo(0.04, 0);
  ribbonShape.lineTo(0.04, -0.34);
  ribbonShape.lineTo(0, -0.27);
  ribbonShape.lineTo(-0.04, -0.34);
  ribbonShape.closePath();

  const ribbonGeom = trackGeom(
    new THREE.ExtrudeGeometry(ribbonShape, {
      depth: 0.006,
      bevelEnabled: false,
    })
  );
  const ribbonMesh = new THREE.Mesh(ribbonGeom, ribbonMat);
  ribbonMesh.rotation.x = -0.14;
  ribbonMesh.castShadow = true;
  ribbonPivot.add(ribbonMesh);
  root.add(ribbonPivot);

  // -------------------------------------------------------------------------
  // 5. ANIMATED FANNING PARCHMENT PAGES (Visible when Front Cover Swings Open)
  // -------------------------------------------------------------------------
  const pageLeaves: THREE.Group[] = [];
  const leafGeom = trackGeom(
    new THREE.PlaneGeometry(PAGE_W - 0.04, PAGE_H - 0.03, 14, 1)
  );
  // Shift plane vertices so left spine edge sits cleanly at x = 0 & add gentle book curvature
  const posAttr = leafGeom.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i) + (PAGE_W - 0.04) / 2;
    const normX = x / (PAGE_W - 0.04);
    const archZ = Math.sin(normX * Math.PI) * 0.028;
    posAttr.setX(i, x);
    posAttr.setZ(i, archZ);
  }
  leafGeom.computeVertexNormals();

  for (let i = 0; i < 6; i++) {
    const leafPivot = new THREE.Group();
    leafPivot.position.set(HINGE_X + 0.02, 0, PAGES_T / 2 + 0.004 - i * 0.0055);
    const leafMesh = new THREE.Mesh(leafGeom, pageTopFaceMat);
    leafMesh.castShadow = false;
    leafMesh.receiveShadow = true;
    leafPivot.add(leafMesh);
    root.add(leafPivot);
    pageLeaves.push(leafPivot);
  }

  // -------------------------------------------------------------------------
  // 6. HINGED FRONT HARDCOVER BOARD + RECESSED FRAME + 3D ROSETTE + CORNERS
  // -------------------------------------------------------------------------
  const frontHingePivot = new THREE.Group();
  frontHingePivot.position.set(HINGE_X, 0, PAGES_T / 2 + 0.008);

  // Front Hardcover Leather Board
  const frontBoardGeom = trackGeom(
    createRoundedBoardGeometry(BOARD_SPAN_W, COVER_H, BOARD_T, 0.06)
  );
  const frontBoardMesh = new THREE.Mesh(frontBoardGeom, leatherMat);
  frontBoardMesh.castShadow = true;
  frontBoardMesh.receiveShadow = true;
  frontHingePivot.add(frontBoardMesh);

  // High-res engraved gold-tooled cover leather face plane on outer +Z board surface
  const coverFaceZ = BOARD_T + 0.011;
  const coverFaceGeom = trackGeom(
    new THREE.PlaneGeometry(BOARD_SPAN_W - 0.06, COVER_H - 0.06)
  );
  const coverFaceMesh = new THREE.Mesh(coverFaceGeom, frontFaceMat);
  coverFaceMesh.position.set((BOARD_SPAN_W - 0.02) / 2, 0, coverFaceZ);
  coverFaceMesh.receiveShadow = true;
  frontHingePivot.add(coverFaceMesh);

  // Inner marbled endpaper on underside (-Z) of front hardcover
  const frontInnerEndpaper = new THREE.Mesh(
    trackGeom(new THREE.PlaneGeometry(PAGE_W, PAGE_H)),
    endpaperMat
  );
  frontInnerEndpaper.rotation.y = Math.PI;
  frontInnerEndpaper.position.set(PAGE_W / 2 + 0.02, 0, -0.011);
  frontHingePivot.add(frontInnerEndpaper);

  // Spine hinge crease decorative vertical gold rail
  const hingeCreaseRail = new THREE.Mesh(
    trackGeom(new THREE.BoxGeometry(0.014, COVER_H - 0.1, 0.014)),
    antiqueBrassMat
  );
  hingeCreaseRail.position.set(0.11, 0, coverFaceZ + 0.004);
  frontHingePivot.add(hingeCreaseRail);

  // Outer & Inner Raised 3D Gold Moulding Frame Rails
  const frameCenterX = BOARD_SPAN_W * 0.525;
  const frameW = BOARD_SPAN_W - 0.34;
  const frameH = COVER_H - 0.32;
  const frameThick = 0.016;
  const frameDepth = 0.014;

  const hBarGeom = trackGeom(
    new THREE.BoxGeometry(frameW + frameThick, frameThick, frameDepth)
  );
  const vBarGeom = trackGeom(
    new THREE.BoxGeometry(frameThick, frameH, frameDepth)
  );

  for (const sy of [-1, 1]) {
    const hBar = new THREE.Mesh(hBarGeom, goldMat);
    hBar.position.set(frameCenterX, (sy * frameH) / 2, coverFaceZ + 0.006);
    hBar.castShadow = true;
    frontHingePivot.add(hBar);
  }
  for (const sx of [-1, 1]) {
    const vBar = new THREE.Mesh(vBarGeom, goldMat);
    vBar.position.set(
      frameCenterX + (sx * frameW) / 2,
      0,
      coverFaceZ + 0.006
    );
    vBar.castShadow = true;
    frontHingePivot.add(vBar);
  }

  // 4 Sculpted Brass Corner Protectors + Corner Rivet Studs flush around the gold border frame
  const cornerGeom = trackGeom(createCornerPlateGeometry(0.24, 0.048, 0.016));
  const studGeom = trackGeom(new THREE.SphereGeometry(0.012, 12, 10));
  const cornerRightX = frameCenterX + frameW / 2 + 0.014;
  const cornerLeftX = frameCenterX - frameW / 2 - 0.014;
  const cornerTopY = frameH / 2 + 0.014;
  const cornerBotY = -frameH / 2 - 0.014;

  const outerCorners: Array<{ x: number; y: number; rotZ: number; dx: number; dy: number }> = [
    { x: cornerRightX, y: cornerTopY, rotZ: Math.PI, dx: -1, dy: -1 },
    { x: cornerRightX, y: cornerBotY, rotZ: Math.PI * 0.5, dx: -1, dy: 1 },
    { x: cornerLeftX, y: cornerTopY, rotZ: -Math.PI * 0.5, dx: 1, dy: -1 },
    { x: cornerLeftX, y: cornerBotY, rotZ: 0, dx: 1, dy: 1 },
  ];

  for (const c of outerCorners) {
    const cornerMesh = new THREE.Mesh(cornerGeom, antiqueBrassMat);
    cornerMesh.position.set(c.x, c.y, coverFaceZ + 0.006);
    cornerMesh.rotation.z = c.rotZ;
    cornerMesh.castShadow = true;
    frontHingePivot.add(cornerMesh);

    const stud = new THREE.Mesh(studGeom, goldMat);
    stud.position.set(
      c.x + c.dx * 0.024,
      c.y + c.dy * 0.024,
      coverFaceZ + 0.026
    );
    frontHingePivot.add(stud);
  }

  // -------------------------------------------------------------------------
  // 7. CENTRAL SCULPTED 3D GEOMETRIC ROSETTE MEDALLION (MULTI-LAYERED)
  // -------------------------------------------------------------------------
  const rosetteGroup = new THREE.Group();
  rosetteGroup.position.set(frameCenterX, 0.34, coverFaceZ + 0.006);

  // Outer brass bezel ring
  const outerRing = new THREE.Mesh(
    trackGeom(new THREE.TorusGeometry(0.41, 0.018, 14, 48)),
    goldMat
  );
  outerRing.castShadow = true;
  rosetteGroup.add(outerRing);

  // Deep emerald medallion well backing
  const wellDisc = new THREE.Mesh(
    trackGeom(new THREE.CylinderGeometry(0.39, 0.39, 0.012, 48)),
    emeraldInlayMat
  );
  wellDisc.rotation.x = Math.PI * 0.5;
  wellDisc.position.z = 0.003;
  rosetteGroup.add(wellDisc);

  // Outer 8-pointed Islamic Khatam star in high-polish gold
  const outerStarGeom = trackGeom(createStarPolygonGeometry(0.365, 0.23, 8, 0.018));
  const outerStar = new THREE.Mesh(outerStarGeom, goldMat);
  outerStar.position.z = 0.008;
  outerStar.castShadow = true;
  rosetteGroup.add(outerStar);

  // Secondary rotated emerald jewel star inlay
  const innerInlayStarGeom = trackGeom(
    createStarPolygonGeometry(0.245, 0.165, 8, 0.014)
  );
  const innerInlayStar = new THREE.Mesh(innerInlayStarGeom, emeraldInlayMat);
  innerInlayStar.rotation.z = Math.PI / 8;
  innerInlayStar.position.z = 0.024;
  rosetteGroup.add(innerInlayStar);

  // Central filigree gold core star + dome boss
  const coreStarGeom = trackGeom(createStarPolygonGeometry(0.145, 0.088, 8, 0.016));
  const coreStar = new THREE.Mesh(coreStarGeom, goldMat);
  coreStar.position.z = 0.036;
  coreStar.castShadow = true;
  rosetteGroup.add(coreStar);

  const centerBoss = new THREE.Mesh(
    trackGeom(new THREE.SphereGeometry(0.048, 22, 16)),
    antiqueBrassMat
  );
  centerBoss.scale.set(1, 1, 0.45);
  centerBoss.position.z = 0.056;
  rosetteGroup.add(centerBoss);

  // 8 subtle gold micro-studs ringing the Khatam bezel perimeter
  const rosetteStudGeom = trackGeom(new THREE.SphereGeometry(0.01, 10, 8));
  for (let si = 0; si < 8; si++) {
    const sa = (si / 8) * Math.PI * 2 + Math.PI / 8;
    const sMesh = new THREE.Mesh(rosetteStudGeom, goldMat);
    sMesh.position.set(Math.cos(sa) * 0.37, Math.sin(sa) * 0.37, 0.016);
    rosetteGroup.add(sMesh);
  }

  frontHingePivot.add(rosetteGroup);

  // Delicate Fore-Edge Brass Clasp Hinge Plates on front board right rim
  const claspGeom = trackGeom(new THREE.BoxGeometry(0.055, 0.14, 0.022));
  const claspStudGeom = trackGeom(new THREE.CylinderGeometry(0.012, 0.012, 0.026, 12));
  for (const cy of [-0.62, 0.62]) {
    const claspPlate = new THREE.Mesh(claspGeom, antiqueBrassMat);
    claspPlate.position.set(BOARD_SPAN_W - 0.022, cy, coverFaceZ + 0.004);
    claspPlate.castShadow = true;
    frontHingePivot.add(claspPlate);

    const claspPin = new THREE.Mesh(claspStudGeom, goldMat);
    claspPin.rotation.x = Math.PI * 0.5;
    claspPin.position.set(BOARD_SPAN_W - 0.032, cy, coverFaceZ + 0.008);
    frontHingePivot.add(claspPin);
  }

  root.add(frontHingePivot);

  // -------------------------------------------------------------------------
  // 8. GROUNDED MUSEUM ASTROLABE BRASS RING PLINTH & ARMILLARY SPHERE
  // -------------------------------------------------------------------------
  const astrolabeRingGroup = new THREE.Group();
  const deskRingMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#c8a253'),
      roughness: 0.28,
      metalness: 0.85,
      transparent: true,
      opacity: 0.4,
    })
  );
  const fineRingMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#dec078'),
      roughness: 0.22,
      metalness: 0.92,
      transparent: true,
      opacity: 0.28,
    })
  );
  const armillaryMaterials: THREE.MeshPhysicalMaterial[] = [
    deskRingMat,
    fineRingMat,
  ];

  const outerHaloRing = new THREE.Mesh(
    trackGeom(new THREE.TorusGeometry(1.38, 0.009, 10, 80)),
    deskRingMat
  );
  outerHaloRing.rotation.x = Math.PI * 0.5;
  astrolabeRingGroup.add(outerHaloRing);

  const innerHaloRing = new THREE.Mesh(
    trackGeom(new THREE.TorusGeometry(1.06, 0.0055, 8, 64)),
    deskRingMat
  );
  innerHaloRing.rotation.x = Math.PI * 0.5;
  astrolabeRingGroup.add(innerHaloRing);

  const tickGeom = trackGeom(new THREE.BoxGeometry(0.013, 0.004, 0.075));
  for (let ti = 0; ti < 24; ti++) {
    const ta = (ti / 24) * Math.PI * 2;
    const isMajor = ti % 2 === 0;
    const tickMesh = new THREE.Mesh(tickGeom, isMajor ? deskRingMat : fineRingMat);
    const radius = 1.22;
    tickMesh.position.set(Math.sin(ta) * radius, 0, Math.cos(ta) * radius);
    tickMesh.rotation.y = ta;
    if (!isMajor) tickMesh.scale.set(0.65, 1, 0.6);
    astrolabeRingGroup.add(tickMesh);
  }

  // Secondary inclined armillary meridian rings that unfold majestically as the user scrolls
  const armillaryMeridianGroup = new THREE.Group();
  const eclipticRing = new THREE.Mesh(
    trackGeom(new THREE.TorusGeometry(1.62, 0.007, 10, 88)),
    fineRingMat
  );
  eclipticRing.rotation.set(Math.PI * 0.34, 0.24, 0);
  armillaryMeridianGroup.add(eclipticRing);

  const meridianRing = new THREE.Mesh(
    trackGeom(new THREE.TorusGeometry(1.78, 0.0055, 8, 88)),
    fineRingMat
  );
  meridianRing.rotation.set(-Math.PI * 0.28, -Math.PI * 0.32, 0.12);
  armillaryMeridianGroup.add(meridianRing);

  // 10 Sculptural Chapter Nodes orbiting along the ecliptic ring (representing Chapters 01–10)
  const chapterNodeGeom = trackGeom(new THREE.OctahedronGeometry(0.044, 0));
  const chapterNodes: THREE.Mesh[] = [];
  const chapterNodeMats: THREE.MeshPhysicalMaterial[] = [];
  const chapterTints = [
    '#d4b46a', // 01 Cosmology
    '#c8a253', // 02 Geology
    '#7eb8ae', // 03 Oceans
    '#c4b38a', // 04 Weather
    '#9bc18d', // 05 Botany
    '#d4b46a', // 06 Zoology
    '#d9a773', // 07 Human Biology
    '#c8b06b', // 08 Health
    '#b8a8d4', // 09 Psychology
    '#e4cf9f', // 10 Social Ethics
  ];

  for (let ci = 0; ci < 10; ci++) {
    const mat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(chapterTints[ci]),
        emissive: new THREE.Color(chapterTints[ci]),
        emissiveIntensity: 0.22,
        roughness: 0.2,
        metalness: 0.88,
        clearcoat: 0.6,
        transparent: true,
        opacity: 0.52,
      })
    );
    const node = new THREE.Mesh(chapterNodeGeom, mat);
    const angle = (ci / 10) * Math.PI * 2;
    const r = 1.62;
    node.position.set(
      Math.cos(angle) * r,
      Math.sin(angle) * r * Math.sin(0.18),
      Math.sin(angle) * r * Math.cos(0.18)
    );
    node.rotation.set(0.4, angle, 0.2);
    eclipticRing.add(node);
    chapterNodes.push(node);
    chapterNodeMats.push(mat);
  }

  astrolabeRingGroup.add(armillaryMeridianGroup);
  astrolabeRingGroup.position.set(0, -1.68, 0.04);

  return {
    root,
    frontHingePivot,
    pageLeaves,
    ribbonPivot,
    rosetteGroup,
    astrolabeRingGroup,
    armillaryMeridianGroup,
    armillaryMaterials,
    chapterNodeMats,
    chapterNodes,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
