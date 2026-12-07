import * as THREE from 'three';
import {
  createBrickWallTexture,
  createCafeSignTexture,
  createCobblePlazaTexture,
  createContactShadowTexture,
  createStripedAwningTexture,
  createWoodPlankTexture,
} from './textures';

function tagSurface(mesh, surfaceKind) {
  mesh.userData.placeableSurface = surfaceKind;
  return mesh;
}

function createWindowUnit(width, height, frameColor = 0x5c3620, warmGlow = 0xffcf77) {
  const group = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({
    color: frameColor,
    roughness: 0.55,
    metalness: 0.08,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffebb8,
    emissive: new THREE.Color(warmGlow),
    emissiveIntensity: 0.45,
    roughness: 0.18,
    metalness: 0.1,
  });

  const pane = new THREE.Mesh(new THREE.BoxGeometry(width - 0.14, height - 0.14, 0.05), glassMat);
  pane.position.z = -0.01;
  group.add(pane);

  // Outer trim
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(width, 0.08, 0.1), frameMat);
  topBar.position.y = height / 2 - 0.04;
  const botBar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.09, 0.14), frameMat);
  botBar.position.y = -height / 2 + 0.04;
  const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, height, 0.1), frameMat);
  leftBar.position.x = -width / 2 + 0.04;
  const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, height, 0.1), frameMat);
  rightBar.position.x = width / 2 - 0.04;
  const midMullion = new THREE.Mesh(new THREE.BoxGeometry(0.045, height - 0.12, 0.08), frameMat);

  group.add(topBar, botBar, leftBar, rightBar, midMullion);
  return group;
}

function createDoorUnit(frameColor = 0x5c3620) {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.52, metalness: 0.05 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffe4ad,
    emissive: new THREE.Color(0xffbe55),
    emissiveIntensity: 0.35,
    roughness: 0.2,
    metalness: 0.1,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a448, roughness: 0.25, metalness: 0.85 });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.85, 0.12), woodMat);
  frame.position.y = 0.925;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.02, 0.14), glassMat);
  glass.position.y = 1.24;
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.18, 10), brassMat);
  handle.position.set(0.35, 0.9, 0.08);
  group.add(frame, glass, handle);
  return group;
}

function createTree(x, z, scale = 1, canopyHex = 0x4f7d47) {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6f4e37, roughness: 0.85 });
  const leafMat = new THREE.MeshStandardMaterial({ color: canopyHex, roughness: 0.78 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 1.4, 8), trunkMat);
  trunk.position.y = 0.7;
  trunk.castShadow = true;

  const crown1 = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 10), leafMat);
  crown1.position.set(0, 1.75, 0);
  crown1.castShadow = true;
  const crown2 = new THREE.Mesh(new THREE.SphereGeometry(0.54, 12, 10), leafMat);
  crown2.position.set(0.36, 1.45, 0.18);
  const crown3 = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), leafMat);
  crown3.position.set(-0.34, 1.5, -0.14);

  group.add(trunk, crown1, crown2, crown3);
  group.position.set(x, 0, z);
  group.scale.setScalar(scale);
  return group;
}

function buildSignBoard(cafeName, subtitle, awningColor, maxAnisotropy) {
  const signTex = createCafeSignTexture(cafeName, subtitle, awningColor, maxAnisotropy);
  const signGroup = new THREE.Group();

  const backing = new THREE.Mesh(
    new THREE.BoxGeometry(3.25, 0.78, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x3b2619, roughness: 0.65 })
  );
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(3.08, 0.66),
    new THREE.MeshStandardMaterial({
      map: signTex,
      roughness: 0.35,
      emissive: new THREE.Color(0xfff5dc),
      emissiveIntensity: 0.14,
    })
  );
  face.position.z = 0.065;
  signGroup.add(backing, face);
  return signGroup;
}

export function buildEnvironmentBackdrop({ skyMood, maxAnisotropy }) {
  const group = new THREE.Group();
  const isNight = skyMood === 'NIGHT_MARKET';

  // Extended natural ground plaza + street apron (no floating void edges)
  const lawnMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0x1e2c26 : 0x86a374,
    roughness: 0.92,
  });
  const outerGround = new THREE.Mesh(new THREE.CircleGeometry(36, 48), lawnMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.02;
  outerGround.receiveShadow = true;
  group.add(outerGround);

  // Cobble café patio & sidewalk terrace
  const cobbleTex = createCobblePlazaTexture(maxAnisotropy);
  const terrace = new THREE.Mesh(
    new THREE.BoxGeometry(10.4, 0.08, 7.6),
    new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.85 })
  );
  terrace.position.set(0, -0.04, 0.5);
  terrace.receiveShadow = true;
  tagSurface(terrace, 'ground');
  group.add(terrace);

  // Curb edge
  const curb = new THREE.Mesh(
    new THREE.BoxGeometry(10.6, 0.06, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xb7aa96, roughness: 0.88 })
  );
  curb.position.set(0, 0.01, 4.25);
  curb.receiveShadow = true;
  group.add(curb);

  // Soft contact shadow directly beneath the cafe footprint
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 4.2),
    new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.008, -0.3);
  group.add(contactShadow);

  // Natural perimeter trees flanking the café courtyard
  const treeSpecs = [
    [-4.9, -2.1, 1.05, isNight ? 0x2f533a : 0x54834b],
    [4.8, -2.4, 1.15, isNight ? 0x2c4b36 : 0x4b7743],
    [-6.1, 1.2, 0.85, isNight ? 0x355c40 : 0x629055],
    [6.0, 0.8, 0.92, isNight ? 0x2b4d37 : 0x52804a],
  ];
  treeSpecs.forEach(([tx, tz, sc, col]) => group.add(createTree(tx, tz, sc, col)));

  // Starfield instanced mesh in night mode
  const animatedRefs = [];
  if (isNight) {
    const starCount = 48;
    const starGeo = new THREE.OctahedronGeometry(0.06, 0);
    const starMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
    const stars = new THREE.InstancedMesh(starGeo, starMat, starCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < starCount; i++) {
      dummy.position.set(
        Math.sin(i * 19.7) * 14,
        4.5 + ((i * 7) % 10) * 0.45,
        -6 - ((i * 5) % 8)
      );
      dummy.scale.setScalar(0.6 + (i % 4) * 0.25);
      dummy.updateMatrix();
      stars.setMatrixAt(i, dummy.matrix);
    }
    stars.computeBoundingSphere();
    group.add(stars);
    animatedRefs.push({ kind: 'stars', mesh: stars });
  }

  return { group, animatedRefs };
}

export function buildCafeStructure({
  theme = 'PARISIAN_AWNING',
  awningColor = '#C84B31',
  cafeName = 'HomeCafe',
  signSubtitle = '',
  maxAnisotropy = 4,
}) {
  const root = new THREE.Group();
  const animatedRefs = [];

  const wallColor = theme === 'NIGHT_STALL' ? 0xa35a2a : theme === 'COURTYARD_TEA_HOUSE' ? 0xf2dfc4 : 0xf9eedb;
  const trimColor = theme === 'COZY_COFFEE_BAR' ? 0x243b33 : 0x613a23;

  // 1. Primary Structure Body
  const wallMat =
    theme === 'COZY_COFFEE_BAR'
      ? new THREE.MeshStandardMaterial({
          map: createBrickWallTexture('#C9866A', '#EFE2D1', maxAnisotropy),
          roughness: 0.82,
        })
      : theme === 'NIGHT_STALL'
        ? new THREE.MeshStandardMaterial({
            map: createWoodPlankTexture('#9A5B32', maxAnisotropy),
            roughness: 0.72,
          })
        : new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.78 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.75, 2.2), wallMat);
  body.position.set(0, 1.375, -0.5);
  body.castShadow = true;
  body.receiveShadow = true;
  tagSurface(body, 'wall');
  root.add(body);

  // Base plinth
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(5.38, 0.24, 2.34),
    new THREE.MeshStandardMaterial({ color: 0x8d8173, roughness: 0.85 })
  );
  plinth.position.set(0, 0.12, -0.5);
  plinth.receiveShadow = true;
  root.add(plinth);

  // Corner pilasters for depth
  const pilasterMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.62 });
  [-2.56, 2.56].forEach((px) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.8, 0.14), pilasterMat);
    pil.position.set(px, 1.4, 0.6);
    pil.castShadow = true;
    root.add(pil);
  });

  // 2. Doors, Windows & Serving Counter
  if (theme === 'NIGHT_STALL') {
    // Open counter stall + warm glowing interior recess + 3 bar stools
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.14, 0.75),
      new THREE.MeshStandardMaterial({ map: createWoodPlankTexture('#6E3B1D', maxAnisotropy), roughness: 0.45 })
    );
    counter.position.set(0, 1.02, 0.74);
    counter.castShadow = true;
    root.add(counter);

    const interiorGlow = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 1.15, 0.18),
      new THREE.MeshStandardMaterial({
        color: 0xffd78c,
        emissive: new THREE.Color(0xffb347),
        emissiveIntensity: 0.65,
        roughness: 0.3,
      })
    );
    interiorGlow.position.set(0, 1.65, 0.56);
    root.add(interiorGlow);

    // 3 café counter stools
    [-1.25, 0, 1.25].forEach((sx) => {
      const stool = new THREE.Group();
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.08, 0.68, 10),
        new THREE.MeshStandardMaterial({ color: 0x3b4248, roughness: 0.35, metalness: 0.75 })
      );
      leg.position.y = 0.34;
      const seat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.08, 16),
        new THREE.MeshStandardMaterial({ color: awningColor, roughness: 0.5 })
      );
      seat.position.y = 0.7;
      stool.add(leg, seat);
      stool.position.set(sx, 0, 1.15);
      stool.castShadow = true;
      root.add(stool);
    });
  } else {
    const door = createDoorUnit(trimColor);
    door.position.set(0, 0.02, 0.6);
    root.add(door);

    const leftWin = createWindowUnit(1.38, 1.4, trimColor);
    leftWin.position.set(-1.55, 1.22, 0.61);
    tagSurface(leftWin.children[0], 'wall');
    const rightWin = createWindowUnit(1.38, 1.4, trimColor);
    rightWin.position.set(1.55, 1.22, 0.61);
    tagSurface(rightWin.children[0], 'wall');
    root.add(leftWin, rightWin);
  }

  // 3. Striped Awning / Pitched Roof Accent
  if (theme === 'NIGHT_STALL' || theme === 'COURTYARD_TEA_HOUSE') {
    const roofMat = new THREE.MeshStandardMaterial({
      color: theme === 'COURTYARD_TEA_HOUSE' ? 0xb45309 : awningColor,
      roughness: 0.62,
    });
    const leftSlope = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 3.15), roofMat);
    leftSlope.position.set(-1.42, 3.15, -0.2);
    leftSlope.rotation.z = 0.28;
    leftSlope.castShadow = true;
    tagSurface(leftSlope, 'awning');

    const rightSlope = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 3.15), roofMat);
    rightSlope.position.set(1.42, 3.15, -0.2);
    rightSlope.rotation.z = -0.28;
    rightSlope.castShadow = true;
    tagSurface(rightSlope, 'awning');

    // Front gable fascia
    const eaveBeam = new THREE.Mesh(
      new THREE.BoxGeometry(5.5, 0.14, 0.18),
      new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.55 })
    );
    eaveBeam.position.set(0, 2.48, 1.28);
    tagSurface(eaveBeam, 'awning');
    root.add(leftSlope, rightSlope, eaveBeam);
  } else {
    // Parisian / Bistro Striped Sloped Awning + scalloped front valance
    const awningTex = createStripedAwningTexture(awningColor, maxAnisotropy);
    const awningMat = new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.72 });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.95, 0.1, 1.35), awningMat);
    canopy.position.set(0, 2.28, 1.08);
    canopy.rotation.x = 0.36;
    canopy.castShadow = true;
    tagSurface(canopy, 'awning');
    root.add(canopy);

    // Scalloped front fringe
    const valance = new THREE.Mesh(new THREE.BoxGeometry(4.95, 0.22, 0.06), awningMat);
    valance.position.set(0, 1.98, 1.66);
    tagSurface(valance, 'awning');
    root.add(valance);

    // Top roof cornice + decorative rooftop leafy planter box (from screenshot 1!)
    const cornice = new THREE.Mesh(
      new THREE.BoxGeometry(5.45, 0.2, 2.38),
      new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.58 })
    );
    cornice.position.set(0, 2.85, -0.5);
    cornice.castShadow = true;
    root.add(cornice);

    const roofBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.28, 0.55),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 })
    );
    roofBox.position.set(1.45, 3.08, 0.2);
    root.add(roofBox);
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x4f7d47, roughness: 0.8 });
    [-0.4, 0, 0.42].forEach((bx, idx) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.28 + (idx % 2) * 0.08, 10, 8), bushMat);
      puff.position.set(1.45 + bx, 3.3, 0.2);
      root.add(puff);
    });
  }

  // 4. Café Signboard mounted prominently on upper facade
  const signBoard = buildSignBoard(cafeName, signSubtitle, awningColor, maxAnisotropy);
  signBoard.position.set(0, 2.88, 0.72);
  root.add(signBoard);

  return { group: root, animatedRefs };
}
