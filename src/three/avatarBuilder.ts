import * as THREE from 'three';
import {
  AvatarConfig,
  AvatarPerformanceMetrics,
  ExpressionPreset,
  PosePreset,
  VRChatRank,
  VisemeType,
} from '../types/avatar';
import { AvatarMaterialSet } from './avatarMaterials';

export interface AvatarRigHandles {
  root: THREE.Group;
  avatarGroup: THREE.Group;
  skeletonOverlay: THREE.Group;
  bones: {
    hips: THREE.Group;
    spine: THREE.Group;
    chest: THREE.Group;
    neck: THREE.Group;
    head: THREE.Group;
    leftShoulder: THREE.Group;
    leftUpperArm: THREE.Group;
    leftLowerArm: THREE.Group;
    leftHand: THREE.Group;
    rightShoulder: THREE.Group;
    rightUpperArm: THREE.Group;
    rightLowerArm: THREE.Group;
    rightHand: THREE.Group;
    leftUpperLeg: THREE.Group;
    leftLowerLeg: THREE.Group;
    leftFoot: THREE.Group;
    rightUpperLeg: THREE.Group;
    rightLowerLeg: THREE.Group;
    rightFoot: THREE.Group;
    tailSegments: THREE.Group[];
    hairSwayLeft: THREE.Group | null;
    hairSwayRight: THREE.Group | null;
    wingLeft: THREE.Group | null;
    wingRight: THREE.Group | null;
    earLeft: THREE.Group | null;
    earRight: THREE.Group | null;
  };
  face: {
    leftEyelid: THREE.Mesh;
    rightEyelid: THREE.Mesh;
    leftBrow: THREE.Mesh;
    rightBrow: THREE.Mesh;
    leftIris: THREE.Mesh;
    rightIris: THREE.Mesh;
    mouthMesh: THREE.Mesh;
  };
  metrics: AvatarPerformanceMetrics;
  dispose: () => void;
}

function createExtrudedShape(
  points: [number, number][],
  depth: number,
  bevelSize = 0.008
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
    steps: 1,
  });
  geo.center();
  return geo;
}

function createTaperedStrand(
  curvePoints: THREE.Vector3[],
  radiusStart: number,
  radiusEnd: number,
  tubularSegments = 14,
  radialSegments = 8
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(curvePoints);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radiusStart, radialSegments, false);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const center = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    const ringIndex = Math.floor(i / (radialSegments + 1));
    const t = Math.min(1, ringIndex / tubularSegments);
    curve.getPointAt(t, center);
    v.fromBufferAttribute(pos, i).sub(center);
    const scale = THREE.MathUtils.lerp(1, radiusEnd / Math.max(0.001, radiusStart), Math.pow(t, 0.85));
    v.multiplyScalar(scale).add(center);
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geo.computeVertexNormals();
  return geo;
}

function evaluateVRChatRank(
  triangles: number,
  bones: number,
  materials: number,
  meshes: number,
  platform: 'pc' | 'quest'
): VRChatRank {
  if (platform === 'pc') {
    if (triangles <= 32000 && bones <= 75 && materials <= 4 && meshes <= 2) return 'Excellent';
    if (triangles <= 70000 && bones <= 150 && materials <= 8 && meshes <= 8) return 'Good';
    if (triangles <= 70000 && bones <= 256 && materials <= 16 && meshes <= 24) return 'Medium';
    if (triangles <= 70000 && bones <= 400 && materials <= 32) return 'Poor';
    return 'Very Poor';
  }
  // Quest / Android thresholds
  if (triangles <= 7500 && bones <= 75 && materials <= 1 && meshes <= 1) return 'Excellent';
  if (triangles <= 10000 && bones <= 90 && materials <= 2 && meshes <= 2) return 'Good';
  if (triangles <= 15000 && bones <= 150 && materials <= 4 && meshes <= 4) return 'Medium';
  if (triangles <= 20000 && bones <= 150 && materials <= 8 && meshes <= 8) return 'Poor';
  return 'Very Poor';
}

export function buildVRChatAvatar(
  config: AvatarConfig,
  mats: AvatarMaterialSet
): AvatarRigHandles {
  const geometries: THREE.BufferGeometry[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const root = new THREE.Group();
  root.name = config.name || 'VRChatAvatar';

  const avatarGroup = new THREE.Group();
  avatarGroup.name = 'Armature';
  root.add(avatarGroup);

  const makeBone = (name: string, x: number, y: number, z: number, parent: THREE.Object3D) => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };

  const makeMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    name: string,
    castShadow = true
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.castShadow = castShadow;
    m.receiveShadow = true;
    return m;
  };

  // Proportions
  const sWidth = config.shoulderWidth;
  const limbT = config.limbThickness;

  // Humanoid Bone Hierarchy (grounded so shoe sole touches y = 0)
  const hips = makeBone('Hips', 0, 0.88, 0, avatarGroup);
  const spine = makeBone('Spine', 0, 0.11, 0, hips);
  const chest = makeBone('Chest', 0, 0.17, 0, spine);
  const neck = makeBone('Neck', 0, 0.22, 0, chest);
  const head = makeBone('Head', 0, 0.085, 0, neck);
  head.scale.setScalar(config.headScale);

  const leftShoulder = makeBone('LeftShoulder', 0.065 * sWidth, 0.18, 0, chest);
  const leftUpperArm = makeBone('LeftUpperArm', 0.09 * sWidth, 0, 0, leftShoulder);
  const leftLowerArm = makeBone('LeftLowerArm', 0, -0.24, 0, leftUpperArm);
  const leftHand = makeBone('LeftHand', 0, -0.23, 0, leftLowerArm);

  const rightShoulder = makeBone('RightShoulder', -0.065 * sWidth, 0.18, 0, chest);
  const rightUpperArm = makeBone('RightUpperArm', -0.09 * sWidth, 0, 0, rightShoulder);
  const rightLowerArm = makeBone('RightLowerArm', 0, -0.24, 0, rightUpperArm);
  const rightHand = makeBone('RightHand', 0, -0.23, 0, rightLowerArm);

  const leftUpperLeg = makeBone('LeftUpperLeg', 0.092, -0.02, 0, hips);
  const leftLowerLeg = makeBone('LeftLowerLeg', 0, -0.41, 0, leftUpperLeg);
  const leftFoot = makeBone('LeftFoot', 0, -0.39, 0, leftLowerLeg);

  const rightUpperLeg = makeBone('RightUpperLeg', -0.092, -0.02, 0, hips);
  const rightLowerLeg = makeBone('RightLowerLeg', 0, -0.41, 0, rightUpperLeg);
  const rightFoot = makeBone('RightFoot', 0, -0.39, 0, rightLowerLeg);

  // =========================================================
  // 1. TORSO & OUTFIT SILHOUETTE
  // =========================================================
  if (config.outfit === 'street-hoodie') {
    // Pelvis / Shorts base
    const hipGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.01, -0.08),
          new THREE.Vector2(0.145, -0.06),
          new THREE.Vector2(0.15, 0.04),
          new THREE.Vector2(0.125, 0.12),
        ],
        20
      )
    );
    const hipMesh = makeMesh(hipGeo, mats.outfitSecondary, 'Hips_CargoShorts');
    hipMesh.scale.set(1.06, 1, 0.78);
    hips.add(hipMesh);

    // Sculpted hoodie lower torso
    const spineGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.138, -0.02),
          new THREE.Vector2(0.145, 0.03),
          new THREE.Vector2(0.122, 0.12),
          new THREE.Vector2(0.126, 0.19),
        ],
        22
      )
    );
    const spineMesh = makeMesh(spineGeo, mats.outfitPrimary, 'Hoodie_Waist');
    spineMesh.scale.set(1.08, 1, 0.8);
    spine.add(spineMesh);

    // Hoodie rib hem band
    const hemGeo = trackGeo(new THREE.TorusGeometry(0.132, 0.018, 10, 24));
    hemGeo.rotateX(Math.PI / 2);
    const hemMesh = makeMesh(hemGeo, mats.outfitSecondary, 'Hoodie_Hem');
    hemMesh.position.y = -0.01;
    hemMesh.scale.set(1.06, 1, 0.78);
    spine.add(hemMesh);

    // Hoodie upper chest
    const chestGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.124, -0.01),
          new THREE.Vector2(0.148 * sWidth, 0.11),
          new THREE.Vector2(0.138 * sWidth, 0.2),
          new THREE.Vector2(0.068, 0.23),
        ],
        22
      )
    );
    const chestMesh = makeMesh(chestGeo, mats.outfitPrimary, 'Hoodie_Chest');
    chestMesh.scale.set(1.08, 1, 0.78);
    chest.add(chestMesh);

    // Sculpted hood cowl around neck
    const cowlGeo = trackGeo(new THREE.TorusGeometry(0.088, 0.038, 12, 24, Math.PI * 1.45));
    cowlGeo.rotateX(Math.PI * 0.45);
    cowlGeo.rotateZ(Math.PI * 0.78);
    const cowlMesh = makeMesh(cowlGeo, mats.outfitSecondary, 'Hoodie_Cowl');
    cowlMesh.position.set(0, 0.22, -0.015);
    chest.add(cowlMesh);

    // Drawstrings + glowing aglet tips
    [-0.032, 0.032].forEach((dx, idx) => {
      const cord = makeMesh(
        trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.12, 8)),
        mats.outfitSecondary,
        `Hoodie_Cord_${idx}`
      );
      cord.position.set(dx, 0.14, 0.112);
      cord.rotation.x = -0.08;
      chest.add(cord);

      const aglet = makeMesh(
        trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.022, 8)),
        mats.accentGlow,
        `Hoodie_Aglet_${idx}`
      );
      aglet.position.set(dx, 0.078, 0.118);
      chest.add(aglet);
    });

    // Front kangaroo pocket accent
    const pocketGeo = trackGeo(
      createExtrudedShape(
        [
          [-0.08, -0.04],
          [0.08, -0.04],
          [0.065, 0.04],
          [-0.065, 0.04],
        ],
        0.024,
        0.006
      )
    );
    const pocket = makeMesh(pocketGeo, mats.outfitSecondary, 'Hoodie_Pocket');
    pocket.position.set(0, 0.05, 0.105);
    spine.add(pocket);
  } else if (config.outfit === 'tactical-suit') {
    // Sleek armored pelvis
    const hipGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.02, -0.07),
          new THREE.Vector2(0.132, -0.04),
          new THREE.Vector2(0.136, 0.06),
          new THREE.Vector2(0.112, 0.12),
        ],
        20
      )
    );
    const hipMesh = makeMesh(hipGeo, mats.outfitPrimary, 'Tactical_Pelvis');
    hipMesh.scale.set(1.04, 1, 0.74);
    hips.add(hipMesh);

    // Belt + glowing buckle
    const belt = makeMesh(
      trackGeo(new THREE.CylinderGeometry(0.122, 0.126, 0.036, 20)),
      mats.outfitMetal,
      'Tactical_Belt'
    );
    belt.position.y = 0.095;
    belt.scale.set(1.06, 1, 0.76);
    hips.add(belt);

    const buckle = makeMesh(
      trackGeo(createExtrudedShape([[-0.03, -0.018], [0.03, -0.018], [0.022, 0.018], [-0.022, 0.018]], 0.016, 0.004)),
      mats.accentGlow,
      'Tactical_Buckle'
    );
    buckle.position.set(0, 0.095, 0.098);
    hips.add(buckle);

    // Spine fitted core
    const spineGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.114, 0),
          new THREE.Vector2(0.108, 0.09),
          new THREE.Vector2(0.118, 0.18),
        ],
        20
      )
    );
    const spineMesh = makeMesh(spineGeo, mats.outfitPrimary, 'Tactical_Abdomen');
    spineMesh.scale.set(1.04, 1, 0.74);
    spine.add(spineMesh);

    // Armored Chest Core
    const chestGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.118, 0),
          new THREE.Vector2(0.142 * sWidth, 0.12),
          new THREE.Vector2(0.132 * sWidth, 0.2),
          new THREE.Vector2(0.062, 0.23),
        ],
        22
      )
    );
    const chestMesh = makeMesh(chestGeo, mats.outfitSecondary, 'Tactical_Chest');
    chestMesh.scale.set(1.06, 1, 0.76);
    chest.add(chestMesh);

    // Beveled breastplate + glowing reactor core
    const plateGeo = trackGeo(
      createExtrudedShape(
        [
          [0, -0.06],
          [0.105 * sWidth, 0.01],
          [0.085 * sWidth, 0.075],
          [0, 0.055],
          [-0.085 * sWidth, 0.075],
          [-0.105 * sWidth, 0.01],
        ],
        0.026,
        0.008
      )
    );
    const plate = makeMesh(plateGeo, mats.outfitMetal, 'Tactical_ChestPlate');
    plate.position.set(0, 0.13, 0.096);
    chest.add(plate);

    const core = makeMesh(
      trackGeo(new THREE.OctahedronGeometry(0.024, 0)),
      mats.accentGlow,
      'Tactical_Core'
    );
    core.scale.set(0.9, 1.2, 0.45);
    core.position.set(0, 0.135, 0.115);
    chest.add(core);
  } else {
    // Cyber Kimono
    // Pleated skirt / hakama silhouette on hips
    const skirtGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.21, -0.26),
          new THREE.Vector2(0.18, -0.14),
          new THREE.Vector2(0.145, 0.02),
          new THREE.Vector2(0.122, 0.11),
        ],
        24
      )
    );
    const skirtMesh = makeMesh(skirtGeo, mats.outfitPrimary, 'Kimono_Skirt');
    skirtMesh.scale.set(1.06, 1, 0.86);
    hips.add(skirtMesh);

    // Glowing skirt trim ring
    const trimGeo = trackGeo(new THREE.TorusGeometry(0.206, 0.007, 8, 28));
    trimGeo.rotateX(Math.PI / 2);
    const trimMesh = makeMesh(trimGeo, mats.accentGlow, 'Kimono_SkirtTrim');
    trimMesh.position.y = -0.255;
    trimMesh.scale.set(1.06, 1, 0.86);
    hips.add(trimMesh);

    // Obi sash
    const obiGeo = trackGeo(new THREE.CylinderGeometry(0.128, 0.134, 0.1, 22));
    const obi = makeMesh(obiGeo, mats.outfitSecondary, 'Kimono_Obi');
    obi.position.y = 0.05;
    obi.scale.set(1.06, 1, 0.82);
    spine.add(obi);

    // Obi back bow
    const bowGeo = trackGeo(
      createExtrudedShape(
        [
          [-0.095, -0.035],
          [-0.015, -0.015],
          [0.015, -0.015],
          [0.095, -0.035],
          [0.085, 0.045],
          [0.015, 0.018],
          [-0.015, 0.018],
          [-0.085, 0.045],
        ],
        0.025,
        0.006
      )
    );
    const bow = makeMesh(bowGeo, mats.accentGlow, 'Kimono_ObiBow');
    bow.position.set(0, 0.055, -0.118);
    spine.add(bow);

    // Kimono wrap chest
    const chestGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.118, -0.08),
          new THREE.Vector2(0.138 * sWidth, 0.1),
          new THREE.Vector2(0.128 * sWidth, 0.2),
          new THREE.Vector2(0.06, 0.23),
        ],
        22
      )
    );
    const chestMesh = makeMesh(chestGeo, mats.outfitPrimary, 'Kimono_Chest');
    chestMesh.scale.set(1.05, 1, 0.78);
    chest.add(chestMesh);

    // Wrap V-collar
    const lapelGeo = trackGeo(
      createExtrudedShape(
        [
          [0, 0.04],
          [0.065, 0.21],
          [0.038, 0.22],
          [0, 0.095],
          [-0.038, 0.22],
          [-0.065, 0.21],
        ],
        0.016,
        0.004
      )
    );
    const lapel = makeMesh(lapelGeo, mats.outfitSecondary, 'Kimono_Collar');
    lapel.position.set(0, 0.125, 0.096);
    chest.add(lapel);
  }

  // Neck
  const neckMesh = makeMesh(
    trackGeo(new THREE.CylinderGeometry(0.042, 0.048, 0.11, 16)),
    mats.skin,
    'Neck_Mesh'
  );
  neckMesh.position.y = 0.04;
  neck.add(neckMesh);

  // =========================================================
  // 2. HEAD, FACE, EYES, EYELIDS & VISEME MOUTH
  // =========================================================
  const craniumGeo = trackGeo(new THREE.SphereGeometry(0.118, 28, 24));
  craniumGeo.scale(0.96, 1.03, 0.98);
  const cranium = makeMesh(craniumGeo, mats.faceSkin, 'Head_Cranium');
  cranium.position.set(0, 0.105, 0);
  head.add(cranium);

  // Subtle sculpted chin / lower jaw contour
  const jawGeo = trackGeo(new THREE.SphereGeometry(0.088, 20, 16));
  jawGeo.scale(0.9, 0.85, 0.88);
  const jaw = makeMesh(jawGeo, mats.faceSkin, 'Head_Jaw');
  jaw.position.set(0, 0.065, 0.018);
  head.add(jaw);

  // Subtle stylized nose
  const noseGeo = trackGeo(new THREE.ConeGeometry(0.008, 0.022, 8));
  noseGeo.rotateX(Math.PI * 0.35);
  const nose = makeMesh(noseGeo, mats.skin, 'Head_Nose', false);
  nose.position.set(0, 0.082, 0.114);
  head.add(nose);

  // Human ears (subtle when kemono ears aren't covering)
  [-1, 1].forEach((side) => {
    const ear = makeMesh(
      trackGeo(new THREE.SphereGeometry(0.02, 10, 10)),
      mats.skin,
      side > 0 ? 'Head_Ear_L' : 'Head_Ear_R'
    );
    ear.scale.set(0.45, 1.2, 0.7);
    ear.position.set(side * 0.112, 0.095, -0.005);
    head.add(ear);
  });

  // Eyes (left & right)
  const buildEye = (side: 1 | -1) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.043, 0.102, 0.102);
    eyeGroup.rotation.y = side * 0.19;
    head.add(eyeGroup);

    const scleraMesh = makeMesh(
      trackGeo(new THREE.SphereGeometry(0.022, 16, 14)),
      mats.sclera,
      side > 0 ? 'Eye_Sclera_L' : 'Eye_Sclera_R',
      false
    );
    scleraMesh.scale.set(1.05, 1.15, 0.35);
    eyeGroup.add(scleraMesh);

    const irisMesh = makeMesh(
      trackGeo(new THREE.CircleGeometry(0.0175, 20)),
      mats.iris,
      side > 0 ? 'Eye_Iris_L' : 'Eye_Iris_R',
      false
    );
    irisMesh.position.z = 0.0085;
    irisMesh.scale.set(0.88, 1.12, 1);
    eyeGroup.add(irisMesh);

    // Upper lash arch
    const lashGeo = trackGeo(new THREE.TorusGeometry(0.021, 0.0032, 6, 16, Math.PI * 0.85));
    lashGeo.rotateZ(Math.PI * 0.075);
    const lash = makeMesh(lashGeo, mats.eyelash, side > 0 ? 'Eye_Lash_L' : 'Eye_Lash_R', false);
    lash.position.set(0, 0.004, 0.007);
    eyeGroup.add(lash);

    // Blink / Expression eyelid curtain
    const lidGeo = trackGeo(new THREE.SphereGeometry(0.0235, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.52));
    const lid = makeMesh(lidGeo, mats.skin, side > 0 ? 'Eye_Lid_L' : 'Eye_Lid_R', false);
    lid.scale.set(1.08, 1.18, 0.42);
    lid.rotation.x = -Math.PI * 0.46; // open by default
    eyeGroup.add(lid);

    // Eyebrow
    const browGeo = trackGeo(new THREE.BoxGeometry(0.032, 0.0045, 0.006));
    const brow = makeMesh(browGeo, mats.eyelash, side > 0 ? 'Eyebrow_L' : 'Eyebrow_R', false);
    brow.position.set(0, 0.034, 0.009);
    brow.rotation.z = side * -0.05;
    eyeGroup.add(brow);

    return { lid, brow, irisMesh };
  };

  const leftEye = buildEye(1);
  const rightEye = buildEye(-1);

  // Mouth (scales/morphs for VRChat Visemes + Expressions)
  const mouthGeo = trackGeo(new THREE.SphereGeometry(0.014, 14, 10));
  const mouthMesh = makeMesh(mouthGeo, mats.mouthInner, 'Face_Mouth', false);
  mouthMesh.position.set(0, 0.044, 0.098);
  mouthMesh.scale.set(1.1, 0.22, 0.35);
  head.add(mouthMesh);

  // =========================================================
  // 3. HAIR STYLES
  // =========================================================
  let hairSwayLeft: THREE.Group | null = null;
  let hairSwayRight: THREE.Group | null = null;

  // Base hair crown cap (shared)
  const crownGeo = trackGeo(new THREE.SphereGeometry(0.125, 24, 20, 0, Math.PI * 2, 0, Math.PI * 0.62));
  const crownMesh = makeMesh(crownGeo, mats.hair, 'Hair_Crown');
  crownMesh.position.set(0, 0.112, -0.006);
  crownMesh.rotation.x = -0.18;
  head.add(crownMesh);

  // Swept front bangs (curved locks)
  const bangCount = config.hair === 'spiky-rebel' ? 7 : 5;
  for (let i = 0; i < bangCount; i++) {
    const t = i / (bangCount - 1) - 0.5;
    const xOffset = t * 0.15;
    const tipOffset = t * 0.03 + (i % 2 === 0 ? 0.012 : -0.012);
    const bangGeo = trackGeo(
      createTaperedStrand(
        [
          new THREE.Vector3(xOffset * 0.55, 0.21, 0.04),
          new THREE.Vector3(xOffset * 0.95, 0.165, 0.115),
          new THREE.Vector3(xOffset + tipOffset, 0.108 - Math.abs(t) * 0.02, 0.122 - Math.abs(t) * 0.015),
        ],
        0.024,
        0.003,
        10,
        7
      )
    );
    head.add(makeMesh(bangGeo, mats.hair, `Hair_Bang_${i}`));
  }

  // Side framing locks
  [-1, 1].forEach((side) => {
    const sideLock = trackGeo(
      createTaperedStrand(
        [
          new THREE.Vector3(side * 0.095, 0.18, 0.03),
          new THREE.Vector3(side * 0.125, 0.1, 0.055),
          new THREE.Vector3(side * 0.105, 0.01, 0.065),
        ],
        0.025,
        0.004,
        12,
        8
      )
    );
    head.add(makeMesh(sideLock, mats.hair, side > 0 ? 'Hair_SideLock_L' : 'Hair_SideLock_R'));
  });

  if (config.hair === 'cyber-bob') {
    // Sleek curved back bob shell
    const bobBack = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.085, 0.0),
          new THREE.Vector2(0.132, 0.05),
          new THREE.Vector2(0.132, 0.13),
          new THREE.Vector2(0.06, 0.2),
        ],
        20,
        Math.PI * 0.65,
        Math.PI * 0.7
      )
    );
    const bobMesh = makeMesh(bobBack, mats.hair, 'Hair_BobBack');
    bobMesh.position.set(0, 0.01, -0.015);
    head.add(bobMesh);
  } else if (config.hair === 'twin-tails') {
    // Back hair cap + dual articulated twin tails
    const backLocks = [-0.05, 0, 0.05];
    backLocks.forEach((bx, idx) => {
      const geo = trackGeo(
        createTaperedStrand(
          [
            new THREE.Vector3(bx * 0.5, 0.18, -0.07),
            new THREE.Vector3(bx, 0.1, -0.125),
            new THREE.Vector3(bx * 1.1, 0.02, -0.115),
          ],
          0.032,
          0.008,
          10,
          8
        )
      );
      head.add(makeMesh(geo, mats.hair, `Hair_Back_${idx}`));
    });

    const buildTwinTail = (side: 1 | -1) => {
      const pivot = makeBone(side > 0 ? 'Hair_TwinTail_L' : 'Hair_TwinTail_R', side * 0.125, 0.17, -0.04, head);
      // Tie band
      const band = makeMesh(
        trackGeo(new THREE.TorusGeometry(0.024, 0.007, 8, 14)),
        mats.accentGlow,
        `Hair_Tie_${side}`
      );
      band.rotation.y = Math.PI / 2;
      pivot.add(band);

      const tailGeo = trackGeo(
        createTaperedStrand(
          [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(side * 0.075, -0.08, -0.04),
            new THREE.Vector3(side * 0.105, -0.24, -0.06),
            new THREE.Vector3(side * 0.085, -0.39, -0.02),
          ],
          0.036,
          0.005,
          16,
          9
        )
      );
      pivot.add(makeMesh(tailGeo, mats.hair, `Hair_TwinTailMesh_${side}`));
      return pivot;
    };
    hairSwayLeft = buildTwinTail(1);
    hairSwayRight = buildTwinTail(-1);
  } else if (config.hair === 'spiky-rebel') {
    const spikeAngles = [-0.75, -0.4, 0, 0.4, 0.75];
    spikeAngles.forEach((ang, idx) => {
      const geo = trackGeo(
        createTaperedStrand(
          [
            new THREE.Vector3(Math.sin(ang) * 0.05, 0.17, -0.05),
            new THREE.Vector3(Math.sin(ang) * 0.13, 0.19, -0.12),
            new THREE.Vector3(Math.sin(ang) * 0.17, 0.12 + (idx % 2) * 0.04, -0.17),
          ],
          0.03,
          0.003,
          10,
          7
        )
      );
      head.add(makeMesh(geo, mats.hair, `Hair_Spike_${idx}`));
    });
  } else if (config.hair === 'sleek-halo') {
    // Long flowing back veil + floating geometric halo ring
    const pivot = makeBone('Hair_LongFlow', 0, 0.14, -0.06, head);
    [-0.06, -0.02, 0.02, 0.06].forEach((hx, idx) => {
      const geo = trackGeo(
        createTaperedStrand(
          [
            new THREE.Vector3(hx * 0.6, 0.03, -0.02),
            new THREE.Vector3(hx * 1.1, -0.12, -0.07),
            new THREE.Vector3(hx * 1.25, -0.32, -0.06),
          ],
          0.034,
          0.007,
          14,
          8
        )
      );
      pivot.add(makeMesh(geo, mats.hair, `Hair_LongStrand_${idx}`));
    });
    hairSwayLeft = pivot;

    // Floating holographic halo
    const halo = makeMesh(
      trackGeo(new THREE.TorusGeometry(0.115, 0.006, 10, 32)),
      mats.accentGlow,
      'Hair_HaloRing',
      false
    );
    halo.rotation.x = Math.PI / 2 - 0.18;
    halo.position.set(0, 0.28, -0.03);
    head.add(halo);
  }

  // =========================================================
  // 4. EARS & HEADWEAR ACCESSORIES
  // =========================================================
  let earLeft: THREE.Group | null = null;
  let earRight: THREE.Group | null = null;

  if (config.ears === 'fox-ears') {
    const buildFoxEar = (side: 1 | -1) => {
      const pivot = makeBone(`FoxEar_${side}`, side * 0.072, 0.215, 0.01, head);
      pivot.rotation.z = side * -0.34;
      pivot.rotation.x = 0.12;
      const outerGeo = trackGeo(new THREE.ConeGeometry(0.038, 0.12, 5));
      const outer = makeMesh(outerGeo, mats.hair, `FoxEar_Outer_${side}`);
      outer.scale.set(0.85, 1, 0.55);
      outer.position.y = 0.055;
      pivot.add(outer);

      const innerGeo = trackGeo(new THREE.ConeGeometry(0.022, 0.085, 4));
      const inner = makeMesh(innerGeo, mats.hairInner, `FoxEar_Inner_${side}`);
      inner.scale.set(0.8, 1, 0.35);
      inner.position.set(0, 0.048, 0.012);
      pivot.add(inner);

      const ring = makeMesh(
        trackGeo(new THREE.TorusGeometry(0.014, 0.003, 6, 12)),
        mats.outfitMetal,
        `FoxEar_Ring_${side}`
      );
      ring.position.set(side * 0.018, 0.05, 0.008);
      ring.rotation.y = Math.PI / 2;
      pivot.add(ring);
      return pivot;
    };
    earLeft = buildFoxEar(1);
    earRight = buildFoxEar(-1);
  } else if (config.ears === 'cat-ears') {
    const buildCatEar = (side: 1 | -1) => {
      const pivot = makeBone(`CatEar_${side}`, side * 0.075, 0.21, 0.015, head);
      pivot.rotation.z = side * -0.42;
      const outer = makeMesh(
        trackGeo(new THREE.ConeGeometry(0.036, 0.075, 6)),
        mats.hair,
        `CatEar_Outer_${side}`
      );
      outer.scale.set(0.95, 1, 0.55);
      outer.position.y = 0.035;
      pivot.add(outer);

      const inner = makeMesh(
        trackGeo(new THREE.ConeGeometry(0.02, 0.05, 4)),
        mats.hairInner,
        `CatEar_Inner_${side}`
      );
      inner.scale.set(0.85, 1, 0.35);
      inner.position.set(0, 0.03, 0.011);
      pivot.add(inner);
      return pivot;
    };
    earLeft = buildCatEar(1);
    earRight = buildCatEar(-1);
  } else if (config.ears === 'mecha-fins') {
    [-1, 1].forEach((side) => {
      const fin = makeMesh(
        trackGeo(createExtrudedShape([[0, 0], [0.022, 0.13], [0.004, 0.15], [-0.014, 0.02]], 0.012, 0.003)),
        mats.outfitMetal,
        `MechaFin_${side}`
      );
      fin.position.set(side * 0.125, 0.145, -0.015);
      fin.rotation.z = side * -0.25;
      fin.rotation.x = -0.25;
      head.add(fin);

      const led = makeMesh(
        trackGeo(new THREE.BoxGeometry(0.005, 0.09, 0.016)),
        mats.accentGlow,
        `MechaFin_LED_${side}`
      );
      led.position.set(side * 0.129, 0.14, -0.015);
      led.rotation.z = side * -0.25;
      led.rotation.x = -0.25;
      head.add(led);
    });
  }

  if (config.headwear === 'tech-visor') {
    const visorGeo = trackGeo(
      new THREE.CylinderGeometry(0.118, 0.118, 0.054, 24, 1, true, -Math.PI * 0.34, Math.PI * 0.68)
    );
    const visor = makeMesh(visorGeo, mats.visorGlass, 'Headwear_TechVisor', false);
    visor.position.set(0, 0.105, 0.01);
    visor.renderOrder = 2;
    head.add(visor);

    // Visor brow frame
    const frameGeo = trackGeo(
      new THREE.TorusGeometry(0.119, 0.005, 8, 24, Math.PI * 0.72)
    );
    frameGeo.rotateX(Math.PI / 2);
    frameGeo.rotateZ(-Math.PI * 0.14);
    const frame = makeMesh(frameGeo, mats.outfitMetal, 'Headwear_VisorFrame');
    frame.position.set(0, 0.132, 0.01);
    head.add(frame);
  } else if (config.headwear === 'round-glasses') {
    [-1, 1].forEach((side) => {
      const rim = makeMesh(
        trackGeo(new THREE.TorusGeometry(0.027, 0.0028, 8, 20)),
        mats.outfitMetal,
        `Glasses_Rim_${side}`
      );
      rim.position.set(side * 0.044, 0.102, 0.116);
      rim.rotation.y = side * 0.16;
      head.add(rim);

      const lens = makeMesh(
        trackGeo(new THREE.CircleGeometry(0.025, 16)),
        mats.visorGlass,
        `Glasses_Lens_${side}`,
        false
      );
      lens.position.set(side * 0.044, 0.102, 0.116);
      lens.rotation.y = side * 0.16;
      lens.renderOrder = 2;
      head.add(lens);
    });
    const bridge = makeMesh(
      trackGeo(new THREE.BoxGeometry(0.032, 0.003, 0.003)),
      mats.outfitMetal,
      'Glasses_Bridge'
    );
    bridge.position.set(0, 0.105, 0.118);
    head.add(bridge);
  } else if (config.headwear === 'oni-horns') {
    [-1, 1].forEach((side) => {
      const hornGeo = trackGeo(
        createTaperedStrand(
          [
            new THREE.Vector3(side * 0.055, 0.19, 0.05),
            new THREE.Vector3(side * 0.085, 0.245, 0.075),
            new THREE.Vector3(side * 0.07, 0.305, 0.065),
          ],
          0.018,
          0.002,
          12,
          8
        )
      );
      head.add(makeMesh(hornGeo, mats.accentGlow, `OniHorn_${side}`));
    });
  }

  // =========================================================
  // 5. ARMS & HANDS (Left & Right)
  // =========================================================
  const buildArm = (
    upperBone: THREE.Group,
    lowerBone: THREE.Group,
    handBone: THREE.Group,
    side: 1 | -1
  ) => {
    const r = 0.038 * limbT;
    const isKimono = config.outfit === 'cyber-kimono';
    const isHoodie = config.outfit === 'street-hoodie';

    // Shoulder cap / pauldron
    if (config.outfit === 'tactical-suit') {
      const pauldron = makeMesh(
        trackGeo(new THREE.SphereGeometry(0.056 * limbT, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.6)),
        mats.outfitMetal,
        `Shoulder_Pauldron_${side}`
      );
      pauldron.rotation.z = side * -0.4;
      pauldron.position.y = 0.01;
      upperBone.add(pauldron);
    }

    // Upper arm sleeve / bicep
    const upperGeo = trackGeo(
      new THREE.CylinderGeometry(
        isHoodie ? r * 1.28 : r * 1.05,
        isHoodie ? r * 1.18 : r * 0.92,
        0.24,
        14
      )
    );
    const upperMesh = makeMesh(
      upperGeo,
      isHoodie || isKimono ? mats.outfitPrimary : mats.outfitSecondary,
      `UpperArm_${side}`
    );
    upperMesh.position.y = -0.12;
    upperBone.add(upperMesh);

    // Forearm
    if (isKimono) {
      // Wide draped kimono sleeve
      const sleeveGeo = trackGeo(
        createExtrudedShape(
          [
            [-0.03, 0.02],
            [0.03, 0.02],
            [0.06, -0.22],
            [-0.05, -0.22],
          ],
          0.07,
          0.012
        )
      );
      const sleeve = makeMesh(sleeveGeo, mats.outfitPrimary, `Kimono_Sleeve_${side}`);
      sleeve.position.set(0, -0.11, -0.02);
      lowerBone.add(sleeve);
    } else {
      const lowerGeo = trackGeo(
        new THREE.CylinderGeometry(
          isHoodie ? r * 1.16 : r * 0.92,
          isHoodie ? r * 0.95 : r * 0.78,
          0.22,
          14
        )
      );
      const lowerMesh = makeMesh(
        lowerGeo,
        isHoodie ? mats.outfitPrimary : mats.outfitMetal,
        `LowerArm_${side}`
      );
      lowerMesh.position.y = -0.11;
      lowerBone.add(lowerMesh);

      // Glowing cuff ring
      const cuff = makeMesh(
        trackGeo(new THREE.TorusGeometry(r * 0.92, 0.006, 8, 16)),
        mats.accentGlow,
        `WristCuff_${side}`
      );
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.21;
      lowerBone.add(cuff);
    }

    // Hand (palm + thumb + finger cluster)
    const palm = makeMesh(
      trackGeo(new THREE.BoxGeometry(0.036, 0.068, 0.052)),
      mats.skin,
      `Hand_Palm_${side}`
    );
    palm.position.set(0, -0.036, 0);
    handBone.add(palm);

    const fingers = makeMesh(
      trackGeo(new THREE.BoxGeometry(0.032, 0.056, 0.048)),
      mats.skin,
      `Hand_Fingers_${side}`
    );
    fingers.position.set(side * -0.004, -0.088, 0);
    fingers.rotation.z = side * -0.12;
    handBone.add(fingers);

    const thumb = makeMesh(
      trackGeo(new THREE.CapsuleGeometry(0.008, 0.028, 4, 8)),
      mats.skin,
      `Hand_Thumb_${side}`
    );
    thumb.position.set(side * -0.01, -0.04, 0.032);
    thumb.rotation.x = 0.55;
    handBone.add(thumb);
  };

  buildArm(leftUpperArm, leftLowerArm, leftHand, 1);
  buildArm(rightUpperArm, rightLowerArm, rightHand, -1);

  // =========================================================
  // 6. LEGS & SHOES (Grounded at y = 0)
  // =========================================================
  const buildLeg = (
    upperBone: THREE.Group,
    lowerBone: THREE.Group,
    footBone: THREE.Group,
    side: 1 | -1
  ) => {
    const r = 0.054 * limbT;
    const isHoodie = config.outfit === 'street-hoodie';

    // Thigh
    const thighGeo = trackGeo(
      new THREE.CylinderGeometry(
        isHoodie ? r * 1.24 : r * 1.05,
        isHoodie ? r * 1.08 : r * 0.85,
        0.41,
        16
      )
    );
    const thighMat =
      config.outfit === 'cyber-kimono'
        ? mats.skin
        : isHoodie
        ? mats.outfitSecondary
        : mats.outfitPrimary;
    const thigh = makeMesh(thighGeo, thighMat, `Thigh_${side}`);
    thigh.position.y = -0.205;
    upperBone.add(thigh);

    // Thigh strap / knee armor
    const strap = makeMesh(
      trackGeo(new THREE.TorusGeometry(r * 1.04, 0.007, 8, 18)),
      mats.accentGlow,
      `Leg_Strap_${side}`
    );
    strap.rotation.x = Math.PI / 2;
    strap.position.y = -0.24;
    upperBone.add(strap);

    // Shin
    const shinGeo = trackGeo(
      new THREE.CylinderGeometry(
        isHoodie ? r * 1.06 : r * 0.84,
        isHoodie ? r * 0.92 : r * 0.68,
        0.39,
        16
      )
    );
    const shinMat =
      config.outfit === 'tactical-suit' ? mats.outfitMetal : mats.outfitSecondary;
    const shin = makeMesh(shinGeo, shinMat, `Shin_${side}`);
    shin.position.y = -0.195;
    lowerBone.add(shin);

    // Multi-part Sneaker / Cyber Boot (sole bottom at y = -0.06 relative to footBone -> world y = 0)
    const soleGeo = trackGeo(
      createExtrudedShape(
        [
          [-0.048, -0.06],
          [0.048, -0.06],
          [0.052, 0.08],
          [0.036, 0.125],
          [-0.036, 0.125],
          [-0.052, 0.08],
        ],
        0.022,
        0.006
      )
    );
    soleGeo.rotateX(Math.PI / 2);
    const sole = makeMesh(soleGeo, mats.shoeSole, `Shoe_Sole_${side}`);
    sole.position.set(0, -0.048, 0.035);
    footBone.add(sole);

    const upperShoe = makeMesh(
      trackGeo(new THREE.BoxGeometry(0.086, 0.058, 0.165)),
      mats.outfitPrimary,
      `Shoe_Upper_${side}`
    );
    upperShoe.position.set(0, -0.015, 0.032);
    footBone.add(upperShoe);

    const toeCap = makeMesh(
      trackGeo(new THREE.SphereGeometry(0.044, 14, 12)),
      mats.outfitSecondary,
      `Shoe_Toe_${side}`
    );
    toeCap.scale.set(0.96, 0.65, 1.15);
    toeCap.position.set(0, -0.02, 0.105);
    footBone.add(toeCap);

    const heelGlow = makeMesh(
      trackGeo(new THREE.BoxGeometry(0.072, 0.012, 0.018)),
      mats.accentGlow,
      `Shoe_HeelGlow_${side}`
    );
    heelGlow.position.set(0, -0.036, -0.046);
    footBone.add(heelGlow);
  };

  buildLeg(leftUpperLeg, leftLowerLeg, leftFoot, 1);
  buildLeg(rightUpperLeg, rightLowerLeg, rightFoot, -1);

  // =========================================================
  // 7. BACK ACCESSORIES (Tail / Holo Wings / Thruster Pack)
  // =========================================================
  const tailSegments: THREE.Group[] = [];
  let wingLeft: THREE.Group | null = null;
  let wingRight: THREE.Group | null = null;

  if (config.backAccessory === 'fox-tail') {
    const t1 = makeBone('Tail_01', 0, 0.02, -0.11, hips);
    const t2 = makeBone('Tail_02', 0, -0.06, -0.17, t1);
    const t3 = makeBone('Tail_03', 0, -0.02, -0.19, t2);
    tailSegments.push(t1, t2, t3);

    const seg1 = makeMesh(
      trackGeo(new THREE.CapsuleGeometry(0.048, 0.14, 6, 12)),
      mats.hair,
      'Tail_Seg1'
    );
    seg1.rotation.x = Math.PI * 0.38;
    seg1.position.set(0, -0.03, -0.085);
    t1.add(seg1);

    const seg2 = makeMesh(
      trackGeo(new THREE.CapsuleGeometry(0.075, 0.16, 8, 14)),
      mats.hair,
      'Tail_Seg2'
    );
    seg2.rotation.x = Math.PI * 0.48;
    seg2.position.set(0, -0.01, -0.095);
    t2.add(seg2);

    const seg3 = makeMesh(
      trackGeo(new THREE.ConeGeometry(0.078, 0.22, 14)),
      mats.hairInner,
      'Tail_Tip'
    );
    seg3.rotation.x = -Math.PI * 0.42;
    seg3.position.set(0, 0.04, -0.09);
    t3.add(seg3);
  } else if (config.backAccessory === 'holo-wings') {
    const buildWing = (side: 1 | -1) => {
      const pivot = makeBone(`HoloWing_${side}`, side * 0.07, 0.14, -0.115, chest);
      const bladeSpecs = [
        { len: 0.46, y: 0.14, rz: side * -0.45 },
        { len: 0.38, y: 0.05, rz: side * -0.78 },
        { len: 0.28, y: -0.03, rz: side * -1.12 },
      ];
      bladeSpecs.forEach((b, idx) => {
        const blade = makeMesh(
          trackGeo(
            createExtrudedShape(
              [
                [0, -0.018],
                [side * b.len, 0.025],
                [side * (b.len * 0.85), -0.032],
                [0, -0.042],
              ],
              0.008,
              0.002
            )
          ),
          mats.visorGlass,
          `HoloWing_Blade_${side}_${idx}`,
          false
        );
        blade.position.set(side * (b.len * 0.48), b.y, -0.04);
        blade.rotation.z = b.rz;
        blade.rotation.y = side * -0.28;
        blade.renderOrder = 3;
        pivot.add(blade);

        const spineGlow = makeMesh(
          trackGeo(new THREE.BoxGeometry(b.len * 0.85, 0.008, 0.01)),
          mats.accentGlow,
          `HoloWing_Spine_${side}_${idx}`,
          false
        );
        spineGlow.position.set(side * (b.len * 0.44), b.y + 0.012, -0.038);
        spineGlow.rotation.z = b.rz;
        spineGlow.rotation.y = side * -0.28;
        pivot.add(spineGlow);
      });
      return pivot;
    };
    wingLeft = buildWing(1);
    wingRight = buildWing(-1);
  } else if (config.backAccessory === 'thruster-pack') {
    const pack = makeMesh(
      trackGeo(new THREE.BoxGeometry(0.18, 0.2, 0.085)),
      mats.outfitMetal,
      'Thruster_Pack'
    );
    pack.position.set(0, 0.11, -0.125);
    chest.add(pack);

    [-0.06, 0.06].forEach((tx, idx) => {
      const nozzle = makeMesh(
        trackGeo(new THREE.CylinderGeometry(0.026, 0.038, 0.075, 14)),
        mats.outfitSecondary,
        `Thruster_Nozzle_${idx}`
      );
      nozzle.position.set(tx, 0.01, -0.145);
      nozzle.rotation.x = 0.28;
      chest.add(nozzle);

      const core = makeMesh(
        trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.014, 12)),
        mats.accentGlow,
        `Thruster_Core_${idx}`,
        false
      );
      core.position.set(tx, -0.022, -0.155);
      core.rotation.x = 0.28;
      chest.add(core);
    });
  }

  // Apply overall height scaling from bottom-center origin
  avatarGroup.scale.setScalar(config.heightScale);

  // =========================================================
  // 8. SKELETON GIZMO OVERLAY (For VRChat Rig Inspection)
  // =========================================================
  const skeletonOverlay = new THREE.Group();
  skeletonOverlay.name = 'SkeletonOverlay';
  skeletonOverlay.visible = false;
  root.add(skeletonOverlay);

  const bonePairs: [THREE.Object3D, THREE.Object3D][] = [
    [hips, spine],
    [spine, chest],
    [chest, neck],
    [neck, head],
    [chest, leftShoulder],
    [leftShoulder, leftUpperArm],
    [leftUpperArm, leftLowerArm],
    [leftLowerArm, leftHand],
    [chest, rightShoulder],
    [rightShoulder, rightUpperArm],
    [rightUpperArm, rightLowerArm],
    [rightLowerArm, rightHand],
    [hips, leftUpperLeg],
    [leftUpperLeg, leftLowerLeg],
    [leftLowerLeg, leftFoot],
    [hips, rightUpperLeg],
    [rightUpperLeg, rightLowerLeg],
    [rightLowerLeg, rightFoot],
  ];

  // Live updated geometry for bone lines
  const boneLinePositions = new Float32Array(bonePairs.length * 2 * 3);
  const boneLineGeo = trackGeo(new THREE.BufferGeometry());
  boneLineGeo.setAttribute('position', new THREE.BufferAttribute(boneLinePositions, 3));
  const boneLineMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    depthTest: false,
    transparent: true,
    opacity: 0.9,
  });
  const boneLines = new THREE.LineSegments(boneLineGeo, boneLineMat);
  boneLines.renderOrder = 10;
  boneLines.frustumCulled = false;
  skeletonOverlay.add(boneLines);

  const jointNodes = [
    hips,
    spine,
    chest,
    neck,
    head,
    leftShoulder,
    leftUpperArm,
    leftLowerArm,
    leftHand,
    rightShoulder,
    rightUpperArm,
    rightLowerArm,
    rightHand,
    leftUpperLeg,
    leftLowerLeg,
    leftFoot,
    rightUpperLeg,
    rightLowerLeg,
    rightFoot,
  ];
  const jointGeo = trackGeo(new THREE.OctahedronGeometry(0.018, 0));
  const jointMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    depthTest: false,
    transparent: true,
    opacity: 0.95,
  });
  const jointMarkers = jointNodes.map((node) => {
    const marker = new THREE.Mesh(jointGeo, jointMat);
    marker.renderOrder = 11;
    marker.userData.targetBone = node;
    skeletonOverlay.add(marker);
    return marker;
  });

  // =========================================================
  // 9. COMPUTE LIVE VRCHAT PERFORMANCE METRICS
  // =========================================================
  let triangles = 0;
  let vertices = 0;
  let meshes = 0;
  const materialIds = new Set<string>();

  avatarGroup.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      meshes += 1;
      const geo = mesh.geometry;
      if (geo) {
        const pos = geo.attributes.position;
        if (pos) vertices += pos.count;
        if (geo.index) {
          triangles += Math.floor(geo.index.count / 3);
        } else if (pos) {
          triangles += Math.floor(pos.count / 3);
        }
      }
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => materialIds.add(m.uuid));
      } else if (mesh.material) {
        materialIds.add(mesh.material.uuid);
      }
    }
  });

  const boneCount = jointNodes.length + tailSegments.length + (hairSwayLeft ? 1 : 0) + (hairSwayRight ? 1 : 0);
  const materialCount = materialIds.size;

  const metrics: AvatarPerformanceMetrics = {
    triangles,
    vertices,
    bones: boneCount,
    meshes,
    materials: materialCount,
    heightMeters: Number((1.66 * config.heightScale).toFixed(2)),
    pcRank: evaluateVRChatRank(triangles, boneCount, materialCount, meshes, 'pc'),
    questRank: evaluateVRChatRank(triangles, boneCount, materialCount, meshes, 'quest'),
  };

  return {
    root,
    avatarGroup,
    skeletonOverlay,
    bones: {
      hips,
      spine,
      chest,
      neck,
      head,
      leftShoulder,
      leftUpperArm,
      leftLowerArm,
      leftHand,
      rightShoulder,
      rightUpperArm,
      rightLowerArm,
      rightHand,
      leftUpperLeg,
      leftLowerLeg,
      leftFoot,
      rightUpperLeg,
      rightLowerLeg,
      rightFoot,
      tailSegments,
      hairSwayLeft,
      hairSwayRight,
      wingLeft,
      wingRight,
      earLeft,
      earRight,
    },
    face: {
      leftEyelid: leftEye.lid,
      rightEyelid: rightEye.lid,
      leftBrow: leftEye.brow,
      rightBrow: rightEye.brow,
      leftIris: leftEye.irisMesh,
      rightIris: rightEye.irisMesh,
      mouthMesh,
    },
    metrics,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      boneLineMat.dispose();
      jointMat.dispose();
    },
  };
}

// Pre-allocated vectors for zero-GC skeleton line updates
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();

export function updateAvatarRigAnimation(
  rig: AvatarRigHandles,
  elapsed: number,
  dt: number,
  pose: PosePreset,
  expression: ExpressionPreset,
  viseme: VisemeType,
  autoBlink: boolean
) {
  const b = rig.bones;
  const k = Math.min(1, 1 - Math.exp(-9 * dt));

  // Target joint Euler rotations
  let hipsY = 0.88;
  let hipsZ = 0;
  let hipsRotY = 0;
  let hipsRotX = 0;
  let spineRotX = 0;
  let spineRotZ = 0;
  let chestRotX = 0;
  let headRotX = 0;
  let headRotY = 0;
  let headRotZ = 0;

  let lUpperArmZ = 1.25; // natural relaxed ~72 deg down
  let lUpperArmX = 0.06;
  let lLowerArmX = -0.18;
  let lHandZ = 0;

  let rUpperArmZ = -1.25;
  let rUpperArmX = 0.06;
  let rLowerArmX = -0.18;
  let rHandZ = 0;

  let lUpperLegX = 0;
  let lUpperLegZ = 0.04;
  let lLowerLegX = 0;
  let lFootX = 0;

  let rUpperLegX = 0;
  let rUpperLegZ = -0.04;
  let rLowerLegX = 0;
  let rFootX = 0;

  const breath = Math.sin(elapsed * 2.1);

  if (pose === 'idle') {
    hipsY = 0.88 + breath * 0.006;
    chestRotX = breath * 0.025;
    headRotY = Math.sin(elapsed * 0.7) * 0.08;
    headRotZ = Math.sin(elapsed * 0.5) * 0.03;
    lUpperArmZ = 1.22 + breath * 0.02;
    rUpperArmZ = -1.22 - breath * 0.02;
    lLowerArmX = -0.22;
    rLowerArmX = -0.22;
  } else if (pose === 'wave') {
    hipsY = 0.88 + breath * 0.005;
    hipsRotY = 0.14;
    headRotZ = -0.08;
    headRotY = -0.12;
    lUpperArmZ = 1.25;
    lLowerArmX = -0.2;
    // Right arm raised high waving
    rUpperArmZ = 0.85;
    rUpperArmX = -0.2;
    rLowerArmX = -0.95;
    rHandZ = Math.sin(elapsed * 6.5) * 0.35;
    // Slight elbow wave
    rUpperArmZ += Math.sin(elapsed * 6.5) * 0.08;
  } else if (pose === 'tpose') {
    hipsY = 0.88;
    lUpperArmZ = 0;
    lUpperArmX = 0;
    lLowerArmX = 0;
    rUpperArmZ = 0;
    rUpperArmX = 0;
    rLowerArmX = 0;
    lUpperLegZ = 0;
    rUpperLegZ = 0;
  } else if (pose === 'apose') {
    hipsY = 0.88;
    lUpperArmZ = 0.82;
    lUpperArmX = 0;
    lLowerArmX = 0;
    rUpperArmZ = -0.82;
    rUpperArmX = 0;
    rLowerArmX = 0;
    lUpperLegZ = 0.08;
    rUpperLegZ = -0.08;
  } else if (pose === 'dance') {
    const beat = elapsed * 4.5;
    const bounce = Math.abs(Math.sin(beat));
    hipsY = 0.85 + bounce * 0.045;
    hipsZ = Math.sin(beat * 0.5) * 0.045;
    hipsRotY = Math.sin(beat * 0.5) * 0.22;
    spineRotZ = -Math.sin(beat * 0.5) * 0.09;
    headRotZ = Math.sin(beat * 0.5) * 0.08;
    headRotX = Math.sin(beat) * 0.08;

    lUpperArmZ = 0.65 + Math.sin(beat) * 0.35;
    lUpperArmX = -0.45 + Math.cos(beat) * 0.25;
    lLowerArmX = -0.75 + Math.sin(beat) * 0.3;

    rUpperArmZ = -0.65 - Math.cos(beat) * 0.35;
    rUpperArmX = -0.45 + Math.sin(beat) * 0.25;
    rLowerArmX = -0.75 + Math.cos(beat) * 0.3;

    lUpperLegX = -0.12 - bounce * 0.12;
    lLowerLegX = 0.22 + bounce * 0.22;
    rUpperLegX = -0.12 - (1 - bounce) * 0.12;
    rLowerLegX = 0.22 + (1 - bounce) * 0.22;
  } else if (pose === 'sit') {
    hipsY = 0.49;
    hipsRotX = -0.12;
    spineRotX = 0.08;
    headRotX = 0.05;
    lUpperLegX = -1.45;
    lLowerLegX = 1.45;
    lFootX = 0.12;
    rUpperLegX = -1.45;
    rLowerLegX = 1.45;
    rFootX = 0.12;
    lUpperArmZ = 1.15;
    lUpperArmX = -0.35;
    lLowerArmX = -0.7;
    rUpperArmZ = -1.15;
    rUpperArmX = -0.35;
    rLowerArmX = -0.7;
  }

  // Smooth exponential damping on all humanoid joints
  b.hips.position.y = THREE.MathUtils.lerp(b.hips.position.y, hipsY, k);
  b.hips.position.x = THREE.MathUtils.lerp(b.hips.position.x, hipsZ, k);
  b.hips.rotation.y = THREE.MathUtils.lerp(b.hips.rotation.y, hipsRotY, k);
  b.hips.rotation.x = THREE.MathUtils.lerp(b.hips.rotation.x, hipsRotX, k);

  b.spine.rotation.x = THREE.MathUtils.lerp(b.spine.rotation.x, spineRotX, k);
  b.spine.rotation.z = THREE.MathUtils.lerp(b.spine.rotation.z, spineRotZ, k);
  b.chest.rotation.x = THREE.MathUtils.lerp(b.chest.rotation.x, chestRotX, k);

  b.head.rotation.x = THREE.MathUtils.lerp(b.head.rotation.x, headRotX, k);
  b.head.rotation.y = THREE.MathUtils.lerp(b.head.rotation.y, headRotY, k);
  b.head.rotation.z = THREE.MathUtils.lerp(b.head.rotation.z, headRotZ, k);

  b.leftUpperArm.rotation.z = THREE.MathUtils.lerp(b.leftUpperArm.rotation.z, lUpperArmZ, k);
  b.leftUpperArm.rotation.x = THREE.MathUtils.lerp(b.leftUpperArm.rotation.x, lUpperArmX, k);
  b.leftLowerArm.rotation.x = THREE.MathUtils.lerp(b.leftLowerArm.rotation.x, lLowerArmX, k);
  b.leftHand.rotation.z = THREE.MathUtils.lerp(b.leftHand.rotation.z, lHandZ, k);

  b.rightUpperArm.rotation.z = THREE.MathUtils.lerp(b.rightUpperArm.rotation.z, rUpperArmZ, k);
  b.rightUpperArm.rotation.x = THREE.MathUtils.lerp(b.rightUpperArm.rotation.x, rUpperArmX, k);
  b.rightLowerArm.rotation.x = THREE.MathUtils.lerp(b.rightLowerArm.rotation.x, rLowerArmX, k);
  b.rightHand.rotation.z = THREE.MathUtils.lerp(b.rightHand.rotation.z, rHandZ, k);

  b.leftUpperLeg.rotation.x = THREE.MathUtils.lerp(b.leftUpperLeg.rotation.x, lUpperLegX, k);
  b.leftUpperLeg.rotation.z = THREE.MathUtils.lerp(b.leftUpperLeg.rotation.z, lUpperLegZ, k);
  b.leftLowerLeg.rotation.x = THREE.MathUtils.lerp(b.leftLowerLeg.rotation.x, lLowerLegX, k);
  b.leftFoot.rotation.x = THREE.MathUtils.lerp(b.leftFoot.rotation.x, lFootX, k);

  b.rightUpperLeg.rotation.x = THREE.MathUtils.lerp(b.rightUpperLeg.rotation.x, rUpperLegX, k);
  b.rightUpperLeg.rotation.z = THREE.MathUtils.lerp(b.rightUpperLeg.rotation.z, rUpperLegZ, k);
  b.rightLowerLeg.rotation.x = THREE.MathUtils.lerp(b.rightLowerLeg.rotation.x, rLowerLegX, k);
  b.rightFoot.rotation.x = THREE.MathUtils.lerp(b.rightFoot.rotation.x, rFootX, k);

  // Secondary PhysBone-style sway (tail, twin tails, wings, kemono ears)
  b.tailSegments.forEach((seg, idx) => {
    const phase = elapsed * 2.4 - idx * 0.65;
    seg.rotation.y = Math.sin(phase) * (0.14 + idx * 0.05);
    seg.rotation.x = Math.cos(phase * 0.8) * 0.05;
  });

  if (b.hairSwayLeft) {
    b.hairSwayLeft.rotation.z = Math.sin(elapsed * 2.2) * 0.04;
    b.hairSwayLeft.rotation.x = Math.cos(elapsed * 1.8) * 0.035;
  }
  if (b.hairSwayRight) {
    b.hairSwayRight.rotation.z = -Math.sin(elapsed * 2.2 + 0.4) * 0.04;
    b.hairSwayRight.rotation.x = Math.cos(elapsed * 1.8 + 0.4) * 0.035;
  }
  if (b.wingLeft && b.wingRight) {
    const flap = Math.sin(elapsed * 2.1) * 0.07;
    b.wingLeft.rotation.y = flap;
    b.wingRight.rotation.y = -flap;
  }
  if (b.earLeft && b.earRight) {
    const twitch = Math.sin(elapsed * 5.2) > 0.96 ? 0.14 : 0;
    b.earLeft.rotation.x = THREE.MathUtils.lerp(b.earLeft.rotation.x, 0.12 + twitch, k);
  }

  // Facial Expressions + Auto Blink
  const blinkCycle = elapsed % 4.2;
  const isBlinking = autoBlink && blinkCycle > 4.02;

  let lidLeftTarget = -Math.PI * 0.46;
  let lidRightTarget = -Math.PI * 0.46;
  let browLeftRot = -0.05;
  let browRightRot = 0.05;
  let browY = 0.034;
  let irisScaleY = 1.12;

  if (expression === 'happy') {
    lidLeftTarget = -0.1;
    lidRightTarget = -0.1;
    browY = 0.039;
  } else if (expression === 'wink') {
    lidLeftTarget = -Math.PI * 0.46;
    lidRightTarget = -0.08;
    browLeftRot = -0.12;
  } else if (expression === 'surprised') {
    lidLeftTarget = -Math.PI * 0.56;
    lidRightTarget = -Math.PI * 0.56;
    browY = 0.043;
    irisScaleY = 0.95;
  } else if (expression === 'smug') {
    lidLeftTarget = -Math.PI * 0.28;
    lidRightTarget = -Math.PI * 0.34;
    browLeftRot = 0.14;
    browRightRot = -0.06;
  } else if (expression === 'focused') {
    lidLeftTarget = -Math.PI * 0.32;
    lidRightTarget = -Math.PI * 0.32;
    browLeftRot = 0.18;
    browRightRot = -0.18;
    browY = 0.031;
  }

  if (isBlinking) {
    lidLeftTarget = -0.02;
    lidRightTarget = -0.02;
  }

  rig.face.leftEyelid.rotation.x = THREE.MathUtils.lerp(
    rig.face.leftEyelid.rotation.x,
    lidLeftTarget,
    0.35
  );
  rig.face.rightEyelid.rotation.x = THREE.MathUtils.lerp(
    rig.face.rightEyelid.rotation.x,
    lidRightTarget,
    0.35
  );
  rig.face.leftBrow.rotation.z = THREE.MathUtils.lerp(rig.face.leftBrow.rotation.z, browLeftRot, k);
  rig.face.rightBrow.rotation.z = THREE.MathUtils.lerp(rig.face.rightBrow.rotation.z, browRightRot, k);
  rig.face.leftBrow.position.y = THREE.MathUtils.lerp(rig.face.leftBrow.position.y, browY, k);
  rig.face.rightBrow.position.y = THREE.MathUtils.lerp(rig.face.rightBrow.position.y, browY, k);
  rig.face.leftIris.scale.y = THREE.MathUtils.lerp(rig.face.leftIris.scale.y, irisScaleY, k);
  rig.face.rightIris.scale.y = THREE.MathUtils.lerp(rig.face.rightIris.scale.y, irisScaleY, k);

  // VRChat Viseme mouth shaping
  let mouthSX = 1.05;
  let mouthSY = 0.22;
  if (expression === 'happy' && viseme === 'sil') {
    mouthSX = 1.35;
    mouthSY = 0.58;
  } else if (viseme === 'aa') {
    mouthSX = 1.15;
    mouthSY = 1.15;
  } else if (viseme === 'oh') {
    mouthSX = 0.72;
    mouthSY = 1.05;
  } else if (viseme === 'ee') {
    mouthSX = 1.45;
    mouthSY = 0.42;
  } else if (viseme === 'ch') {
    mouthSX = 1.2;
    mouthSY = 0.28;
  }

  rig.face.mouthMesh.scale.x = THREE.MathUtils.lerp(rig.face.mouthMesh.scale.x, mouthSX, 0.3);
  rig.face.mouthMesh.scale.y = THREE.MathUtils.lerp(rig.face.mouthMesh.scale.y, mouthSY, 0.3);

  // Update Skeleton Gizmo lines if visible
  if (rig.skeletonOverlay.visible) {
    rig.avatarGroup.updateMatrixWorld(true);
    const lineSegments = rig.skeletonOverlay.children[0] as THREE.LineSegments;
    const attr = lineSegments.geometry.attributes.position as THREE.BufferAttribute;

    const pairs: [THREE.Object3D, THREE.Object3D][] = [
      [b.hips, b.spine],
      [b.spine, b.chest],
      [b.chest, b.neck],
      [b.neck, b.head],
      [b.chest, b.leftShoulder],
      [b.leftShoulder, b.leftUpperArm],
      [b.leftUpperArm, b.leftLowerArm],
      [b.leftLowerArm, b.leftHand],
      [b.chest, b.rightShoulder],
      [b.rightShoulder, b.rightUpperArm],
      [b.rightUpperArm, b.rightLowerArm],
      [b.rightLowerArm, b.rightHand],
      [b.hips, b.leftUpperLeg],
      [b.leftUpperLeg, b.leftLowerLeg],
      [b.leftLowerLeg, b.leftFoot],
      [b.hips, b.rightUpperLeg],
      [b.rightUpperLeg, b.rightLowerLeg],
      [b.rightLowerLeg, b.rightFoot],
    ];

    for (let i = 0; i < pairs.length; i++) {
      pairs[i][0].getWorldPosition(_vA);
      pairs[i][1].getWorldPosition(_vB);
      attr.setXYZ(i * 2, _vA.x, _vA.y, _vA.z);
      attr.setXYZ(i * 2 + 1, _vB.x, _vB.y, _vB.z);
    }
    attr.needsUpdate = true;

    for (let i = 1; i < rig.skeletonOverlay.children.length; i++) {
      const marker = rig.skeletonOverlay.children[i];
      const bone = marker.userData.targetBone as THREE.Object3D | undefined;
      if (bone) {
        bone.getWorldPosition(_vA);
        marker.position.copy(_vA);
      }
    }
  }
}
