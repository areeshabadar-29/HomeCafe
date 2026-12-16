import * as THREE from 'three';
import { createChalkboardTexture, createNeonSignTexture } from './textures';

function buildHangingLantern(item, index) {
  const group = new THREE.Group();
  const defaultLanternPalette = ['#FF3B6B', '#06B6D4', '#A855F7', '#F97316', '#10B981'];
  const glowHex = item.color || defaultLanternPalette[index % defaultLanternPalette.length];
  const cordMat = new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.4, metalness: 0.8 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a448, roughness: 0.28, metalness: 0.82 });
  const paperMat = new THREE.MeshStandardMaterial({
    color: glowHex,
    emissive: new THREE.Color(glowHex),
    emissiveIntensity: 0.65,
    roughness: 0.38,
    toneMapped: false,
  });

  // Cord anchored at local origin top so swaying pivots cleanly from hook
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 8, 14), brassMat);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 8), cordMat);
  cord.position.y = -0.12;

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.06, 14), brassMat);
  cap.position.y = -0.25;

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), paperMat);
  bulb.scale.set(1, 1.25, 1);
  bulb.position.y = -0.43;

  // Decorative gold ribs around lantern body so color & shape pop clearly
  const midRing = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.01, 8, 18), brassMat);
  midRing.rotation.x = Math.PI / 2;
  midRing.position.y = -0.43;

  const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.05, 14), brassMat);
  botCap.position.y = -0.6;

  const tassel = new THREE.Mesh(
    new THREE.ConeGeometry(0.038, 0.13, 8),
    new THREE.MeshStandardMaterial({ color: glowHex, roughness: 0.6 })
  );
  tassel.position.y = -0.68;

  const swayPivot = new THREE.Group();
  swayPivot.add(cord, cap, bulb, midRing, botCap, tassel);
  group.add(hook, swayPivot);

  return {
    group,
    animated: {
      kind: 'sway',
      target: swayPivot,
      seed: index * 1.37,
      amplitude: 0.09,
      speed: 1.5,
      emissiveMat: paperMat,
    },
  };
}

function buildFairyLights(item, index) {
  const group = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.3, 0, 0),
    new THREE.Vector3(-1.15, -0.22, 0.06),
    new THREE.Vector3(0, -0.08, 0.02),
    new THREE.Vector3(1.15, -0.22, 0.06),
    new THREE.Vector3(2.3, 0, 0),
  ]);
  const wire = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 24, 0.016, 6, false),
    new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6 })
  );
  group.add(wire);

  const bulbMats = [];
  // Rich, festive multicolor bulb palette (toneMapped: false prevents whitewash!)
  const palette = [
    '#FF2E63', // vibrant crimson pink
    '#FF9F1C', // warm tangerine orange
    '#22C55E', // bright emerald green
    '#06B6D4', // vivid turquoise cyan
    '#A855F7', // royal violet
    '#FACC15', // sunny gold
    '#3B82F6', // electric cobalt blue
    '#EC4899', // hot magenta
    '#EF4444', // festive ruby red
  ];
  const socketMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5 });

  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const pt = curve.getPoint(t);
    const col = palette[i % palette.length];
    const mat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: new THREE.Color(col),
      emissiveIntensity: 0.95,
      roughness: 0.22,
      toneMapped: false,
    });

    const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.04, 8), socketMat);
    socket.position.copy(pt).add(new THREE.Vector3(0, -0.02, 0));
    group.add(socket);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 12), mat);
    bulb.position.copy(pt).add(new THREE.Vector3(0, -0.075, 0));
    group.add(bulb);

    // Soft colored halo around each bulb so the festive colors stand out clearly
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.105, 10, 10),
      new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        toneMapped: false,
      })
    );
    halo.position.copy(bulb.position);
    group.add(halo);

    bulbMats.push(mat);
  }

  return {
    group,
    animated: { kind: 'twinkle', mats: bulbMats, seed: index * 0.9 },
  };
}

function buildHangingFlowerBasket(item, index) {
  const group = new THREE.Group();
  const bloomColors = [
    item.color || '#FF2E63',
    '#FACC15',
    '#A855F7',
    '#FF7A00',
    '#EC4899',
  ];
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2c3330, roughness: 0.4, metalness: 0.78 });
  const potMat = new THREE.MeshStandardMaterial({ color: 0xc26a45, roughness: 0.8 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b7a3e, roughness: 0.75 });

  const pivot = new THREE.Group();
  for (let a = 0; a < 3; a++) {
    const angle = (a * Math.PI * 2) / 3;
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 6), ironMat);
    chain.position.set(Math.cos(angle) * 0.1, -0.17, Math.sin(angle) * 0.1);
    chain.rotation.z = Math.cos(angle) * 0.28;
    chain.rotation.x = -Math.sin(angle) * 0.28;
    pivot.add(chain);
  }

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.12, 0.18, 14), potMat);
  bowl.position.y = -0.4;
  pivot.add(bowl);

  for (let i = 0; i < 5; i++) {
    const ang = (i * Math.PI * 2) / 5;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), leafMat);
    leaf.position.set(Math.cos(ang) * 0.14, -0.32, Math.sin(ang) * 0.14);
    pivot.add(leaf);

    const flowerMat = new THREE.MeshStandardMaterial({
      color: bloomColors[i % bloomColors.length],
      roughness: 0.45,
    });
    const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), flowerMat);
    bloom.position.set(Math.cos(ang + 0.3) * 0.18, -0.28, Math.sin(ang + 0.3) * 0.18);
    pivot.add(bloom);
  }

  group.add(pivot);
  return {
    group,
    animated: { kind: 'sway', target: pivot, seed: index * 2.1, amplitude: 0.07, speed: 1.2 },
  };
}

function buildPottedPlant() {
  const group = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({ color: 0xb95c39, roughness: 0.78 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.95 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.85 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f7a49, roughness: 0.72 });

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.17, 0.38, 14), potMat);
  pot.position.y = 0.19;
  pot.castShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 8, 18), potMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.37;
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 14), soilMat);
  soil.position.y = 0.36;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.55, 8), stemMat);
  trunk.position.y = 0.62;
  group.add(pot, rim, soil, trunk);

  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const frond = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), leafMat);
    frond.scale.set(1.2, 0.7, 1.2);
    frond.position.set(Math.cos(a) * 0.16, 0.86 + (i % 2) * 0.14, Math.sin(a) * 0.16);
    frond.castShadow = true;
    group.add(frond);
  }
  return { group };
}

function buildChalkboardMenu(item, maxAnisotropy) {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5f3a21, roughness: 0.65 });
  const boardTex = createChalkboardTexture(item.label || "TODAY'S SPECIAL", maxAnisotropy);
  const faceMat = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.85 });

  const frontFrame = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.78, 0.04), woodMat);
  frontFrame.position.set(0, 0.41, 0.1);
  frontFrame.rotation.x = -0.18;
  frontFrame.castShadow = true;

  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.66), faceMat);
  face.position.set(0, 0.41, 0.125);
  face.rotation.x = -0.18;

  const backLeg = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.76, 0.04), woodMat);
  backLeg.position.set(0, 0.4, -0.1);
  backLeg.rotation.x = 0.18;
  backLeg.castShadow = true;

  group.add(frontFrame, face, backLeg);
  return { group };
}

function buildBistroTable(item, index) {
  const group = new THREE.Group();
  const accent = item.color || '#C84B31';
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x29302e, roughness: 0.38, metalness: 0.8 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x9c6137, roughness: 0.48 });
  const cupMat = new THREE.MeshStandardMaterial({ color: 0xfff8ee, roughness: 0.25 });
  const chairAccent = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.6 });

  // Pedestal round table
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 0.06, 14), ironMat);
  base.position.y = 0.03;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.66, 10), ironMat);
  stem.position.y = 0.36;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 20), woodMat);
  top.position.y = 0.7;
  top.castShadow = true;
  group.add(base, stem, top);

  // Two chairs
  [-0.52, 0.52].forEach((cx) => {
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 14), chairAccent);
    seat.position.set(cx, 0.42, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.42, 8), ironMat);
    leg.position.set(cx, 0.21, 0);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.36, 0.26), chairAccent);
    back.position.set(cx + (cx > 0 ? 0.14 : -0.14), 0.6, 0);
    group.add(seat, leg, back);
  });

  // Two porcelain mugs with rising steam puffs
  const steamPuffs = [];
  [-0.14, 0.14].forEach((mx) => {
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.1, 10), cupMat);
    mug.position.set(mx, 0.77, 0.04);
    group.add(mug);

    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.48 })
    );
    puff.position.set(mx, 0.88, 0.04);
    group.add(puff);
    steamPuffs.push(puff);
  });

  return {
    group,
    animated: { kind: 'steam', puffs: steamPuffs, baseY: 0.86, seed: index * 1.1 },
  };
}

function buildStreetLamp(item = {}, index = 0) {
  const group = new THREE.Group();
  const lampHex = item.color || '#F59E0B';
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x202c27, roughness: 0.35, metalness: 0.82 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: lampHex,
    emissive: new THREE.Color(lampHex),
    emissiveIntensity: 0.85,
    roughness: 0.2,
    toneMapped: false,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 0.35, 12), ironMat);
  base.position.y = 0.175;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 2.25, 10), ironMat);
  pole.position.y = 1.45;
  pole.castShadow = true;
  const lanternHead = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.3, 6), bulbMat);
  lanternHead.position.y = 2.68;
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 12),
    new THREE.MeshBasicMaterial({
      color: lampHex,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      toneMapped: false,
    })
  );
  halo.position.y = 2.68;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.16, 6), ironMat);
  roof.position.y = 2.9;

  group.add(base, pole, lanternHead, halo, roof);
  return {
    group,
    animated: {
      kind: 'pulseGlow',
      mat: bulbMat,
      baseIntensity: 0.85,
      seed: index * 1.15,
    },
  };
}

function buildNeonOpenSign(item, index, maxAnisotropy) {
  const group = new THREE.Group();
  const colorHex = item.color || '#F59E0B';
  const signTex = createNeonSignTexture(item.label || 'HOT & FRESH', colorHex, maxAnisotropy);
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.44, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x16192c, roughness: 0.35, metalness: 0.5 })
  );
  const faceMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissiveMap: signTex,
    emissive: new THREE.Color(colorHex),
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.38), faceMat);
  face.position.z = 0.035;
  group.add(frame, face);

  return {
    group,
    animated: { kind: 'pulseGlow', mat: faceMat, baseIntensity: 0.9, seed: index * 1.4 },
  };
}

function buildSteamingCupSticker(item, index) {
  const group = new THREE.Group();
  const accent = item.color || '#E5A93C';
  const medallion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.05, 24),
    new THREE.MeshStandardMaterial({ color: 0xfff8ec, roughness: 0.35, metalness: 0.1 })
  );
  medallion.rotation.x = Math.PI / 2;

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.035, 10, 26),
    new THREE.MeshStandardMaterial({ color: accent, roughness: 0.3, metalness: 0.75 })
  );

  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.1, 0.2, 14),
    new THREE.MeshStandardMaterial({ color: 0xc84b31, roughness: 0.35 })
  );
  cup.position.set(0, -0.04, 0.06);

  const steamPuffs = [];
  [-0.04, 0.04].forEach((sx) => {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfffbf5, transparent: true, opacity: 0.7 })
    );
    puff.position.set(sx, 0.12, 0.08);
    group.add(puff);
    steamPuffs.push(puff);
  });

  group.add(medallion, rim, cup);
  return {
    group,
    animated: { kind: 'steam', puffs: steamPuffs, baseY: 0.1, seed: index * 0.8 },
  };
}

function buildStarGarland(item, index) {
  const group = new THREE.Group();
  const starColor = item.color || '#FBBF24';
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.35, 0, 0),
    new THREE.Vector3(-1.1, -0.28, 0.08),
    new THREE.Vector3(0, -0.1, 0.04),
    new THREE.Vector3(1.1, -0.28, 0.08),
    new THREE.Vector3(2.35, 0, 0),
  ]);
  const stringMesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 24, 0.012, 6, false),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45 })
  );
  group.add(stringMesh);

  const stars = [];
  for (let i = 0; i < 7; i++) {
    const pt = curve.getPoint(i / 6);
    const starMat = new THREE.MeshStandardMaterial({
      color: starColor,
      emissive: new THREE.Color(starColor),
      emissiveIntensity: 0.65,
      roughness: 0.22,
      metalness: 0.7,
    });
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), starMat);
    star.position.copy(pt).add(new THREE.Vector3(0, -0.07, 0));
    group.add(star);
    stars.push(star);
  }

  return {
    group,
    animated: { kind: 'spinStars', stars, seed: index * 1.2 },
  };
}

function buildChefHatSticker(item, index) {
  const group = new THREE.Group();
  const ringMat = new THREE.MeshStandardMaterial({
    color: item.color || '#F59E0B',
    roughness: 0.25,
    metalness: 0.85,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42 });

  const plaque = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.032, 10, 24), ringMat);
  const backDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.27, 0.04, 24),
    new THREE.MeshStandardMaterial({ color: 0x143a30, roughness: 0.5 })
  );
  backDisc.rotation.x = Math.PI / 2;

  const hatPivot = new THREE.Group();
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 14), whiteMat);
  const puff = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), whiteMat);
  puff.position.y = 0.09;
  hatPivot.add(band, puff);
  hatPivot.position.z = 0.07;

  group.add(backDisc, plaque, hatPivot);
  return {
    group,
    animated: { kind: 'spinFloat', target: hatPivot, seed: index * 1.3 },
  };
}

function buildHeartSticker(item, index) {
  const group = new THREE.Group();
  const heartColor = item.color || '#C84B31';
  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, -0.14);
  heartShape.bezierCurveTo(0.18, -0.02, 0.22, 0.16, 0.1, 0.2);
  heartShape.bezierCurveTo(0.03, 0.22, 0, 0.16, 0, 0.12);
  heartShape.bezierCurveTo(0, 0.16, -0.03, 0.22, -0.1, 0.2);
  heartShape.bezierCurveTo(-0.22, 0.16, -0.18, -0.02, 0, -0.14);

  const heartGeo = new THREE.ExtrudeGeometry(heartShape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 3,
  });
  heartGeo.computeVertexNormals();

  const heartMat = new THREE.MeshStandardMaterial({
    color: heartColor,
    emissive: new THREE.Color(heartColor),
    emissiveIntensity: 0.25,
    roughness: 0.3,
  });
  const heart = new THREE.Mesh(heartGeo, heartMat);
  heart.position.z = 0.03;

  const badge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.26, 0.04, 24),
    new THREE.MeshStandardMaterial({ color: 0xfff8ec, roughness: 0.45 })
  );
  badge.rotation.x = Math.PI / 2;

  group.add(badge, heart);
  return {
    group,
    animated: { kind: 'spinFloat', target: heart, seed: index * 1.5 },
  };
}

export function buildDecorationProp(item, index, { isSelected = false, maxAnisotropy = 4 } = {}) {
  let built;
  switch (item.type) {
    case 'HANGING_LANTERN':
      built = buildHangingLantern(item, index);
      break;
    case 'FAIRY_LIGHTS':
      built = buildFairyLights(item, index);
      break;
    case 'HANGING_FLOWER_BASKET':
      built = buildHangingFlowerBasket(item, index);
      break;
    case 'POTTED_PLANT':
      built = buildPottedPlant();
      break;
    case 'CHALKBOARD_MENU':
      built = buildChalkboardMenu(item, maxAnisotropy);
      break;
    case 'BISTRO_TABLE':
      built = buildBistroTable(item, index);
      break;
    case 'STREET_LAMP':
      built = buildStreetLamp(item, index);
      break;
    case 'NEON_OPEN_SIGN':
      built = buildNeonOpenSign(item, index, maxAnisotropy);
      break;
    case 'STEAMING_CUP_STICKER':
      built = buildSteamingCupSticker(item, index);
      break;
    case 'STAR_GARLAND':
      built = buildStarGarland(item, index);
      break;
    case 'CHEF_HAT_STICKER':
      built = buildChefHatSticker(item, index);
      break;
    case 'HEART_STICKER':
      built = buildHeartSticker(item, index);
      break;
    default:
      built = buildHangingLantern(item, index);
  }

  built.group.position.set(item.x || 0, item.y || 0, item.z || 0);
  built.group.scale.setScalar(item.scale || 1);
  built.group.userData.decorationId = item.id;
  built.group.userData.decorationType = item.type;
  built.group.traverse((child) => {
    if (child.isMesh) {
      child.userData.decorationId = item.id;
      child.userData.decorationType = item.type;
    }
  });

  if (isSelected) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.38, 28),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    built.group.add(ring);
  }

  return built;
}

export function updateAnimatedProps(animatedRefs, elapsed) {
  for (let i = 0; i < animatedRefs.length; i++) {
    const anim = animatedRefs[i];
    if (anim.kind === 'sway') {
      anim.target.rotation.z = Math.sin(elapsed * anim.speed + anim.seed) * anim.amplitude;
      anim.target.rotation.x = Math.cos(elapsed * (anim.speed * 0.7) + anim.seed) * (anim.amplitude * 0.45);
      if (anim.emissiveMat) {
        anim.emissiveMat.emissiveIntensity = 0.55 + Math.sin(elapsed * 2.8 + anim.seed) * 0.22;
      }
    } else if (anim.kind === 'twinkle') {
      anim.mats.forEach((m, idx) => {
        m.emissiveIntensity = 0.72 + Math.sin(elapsed * 3.4 + idx * 0.85 + anim.seed) * 0.32;
      });
    } else if (anim.kind === 'steam') {
      anim.puffs.forEach((p, idx) => {
        const phase = ((elapsed * 0.55 + idx * 0.42 + anim.seed) % 1);
        p.position.y = anim.baseY + phase * 0.28;
        p.material.opacity = (1 - phase) * 0.65;
        p.scale.setScalar(0.75 + phase * 0.7);
      });
    } else if (anim.kind === 'pulseGlow') {
      anim.mat.emissiveIntensity = anim.baseIntensity + Math.sin(elapsed * 2.5 + anim.seed) * 0.35;
    } else if (anim.kind === 'spinStars') {
      anim.stars.forEach((s, idx) => {
        s.rotation.y = elapsed * 1.4 + idx * 0.6;
        s.position.y += Math.sin(elapsed * 2.0 + idx) * 0.0004;
      });
    } else if (anim.kind === 'spinFloat') {
      anim.target.rotation.y = Math.sin(elapsed * 1.6 + anim.seed) * 0.45;
    } else if (anim.kind === 'stars') {
      anim.mesh.rotation.y = Math.sin(elapsed * 0.06) * 0.04;
    }
  }
}
