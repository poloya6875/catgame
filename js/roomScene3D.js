import * as THREE from '../vendor/three.module.min.js';

export function buildCozyRoom(scene) {
  const room = new THREE.Group();
  scene.add(room);

  // 1. Warm Sunlit Lighting (Nintendogs golden-hour cozy indoor feel)
  const hemi = new THREE.HemisphereLight('#fff7eb', '#c9a68a', 1.15);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#fff1d6', 1.75);
  sun.position.set(-3.2, 4.6, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 12;
  const d = 3.2;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0008;
  scene.add(sun);

  // Soft warm fill light from camera/lap side so cat's belly & face glow warmly in close-ups!
  const fill = new THREE.DirectionalLight('#ffe8dc', 0.68);
  fill.position.set(1.2, 2.2, 3.2);
  scene.add(fill);

  // 2. Oak Wood Plank Floor
  const floorTex = makeWoodFloorTexture();
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72, metalness: 0.04 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 7.0), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  room.add(floor);

  // 3. Cozy Cream & Pastel Walls + Baseboards
  const wallMat = new THREE.MeshStandardMaterial({ color: '#f7efe4', roughness: 0.92 });
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 4.0), wallMat);
  backWall.position.set(0, 2.0, -2.5);
  backWall.receiveShadow = true;
  room.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 4.0), wallMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-2.5, 2.0, 0);
  leftWall.receiveShadow = true;
  room.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 4.0), wallMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(2.5, 2.0, 0);
  rightWall.receiveShadow = true;
  room.add(rightWall);

  const trimMat = new THREE.MeshStandardMaterial({ color: '#e6d3be', roughness: 0.7 });
  const trimBack = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.11, 0.04), trimMat);
  trimBack.position.set(0, 0.055, -2.48);
  room.add(trimBack);

  // 4. Sunlit Window on Left Wall + Sun Patch on Floor
  const skyPane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.6),
    new THREE.MeshBasicMaterial({ color: '#dff3ff' })
  );
  skyPane.rotation.y = Math.PI / 2;
  skyPane.position.set(-2.48, 1.55, -0.45);
  room.add(skyPane);

  const frameMat = new THREE.MeshStandardMaterial({ color: '#c89d74', roughness: 0.65 });
  for (const [oy, oz, sy, sz] of [
    [0.8, 0, 0.07, 1.58], [-0.8, 0, 0.07, 1.58],
    [0, -0.76, 1.66, 0.07], [0, 0.76, 1.66, 0.07],
    [0, 0, 1.60, 0.04], [0, 0, 0.04, 1.54]
  ]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, sy, sz), frameMat);
    bar.position.set(-2.46, 1.55 + oy, -0.45 + oz);
    room.add(bar);
  }

  // Golden sunlight patch on floor
  const sunPatch = new THREE.Mesh(
    new THREE.PlaneGeometry(1.65, 1.35),
    new THREE.MeshBasicMaterial({ color: '#fff6d6', transparent: true, opacity: 0.24, depthWrite: false })
  );
  sunPatch.rotation.x = -Math.PI / 2;
  sunPatch.rotation.z = -0.18;
  sunPatch.position.set(-0.75, 0.012, -0.35);
  room.add(sunPatch);

  // 5. Plush Round Center Rug
  const rugTex = makeRugTexture();
  const rug = new THREE.Mesh(
    new THREE.CylinderGeometry(1.28, 1.30, 0.018, 48),
    new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.95 })
  );
  rug.position.set(0, 0.009, -0.25);
  rug.receiveShadow = true;
  room.add(rug);

  // 6. Multi-Tier Wooden Cat Tower (Back-Left)
  const tower = new THREE.Group();
  tower.position.set(-1.55, 0, -1.65);
  const plushMat = new THREE.MeshStandardMaterial({ color: '#f3e5d8', roughness: 0.92 });
  const sisalMat = new THREE.MeshStandardMaterial({ color: '#d4b48c', roughness: 0.95 });

  const tBase = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.76), plushMat);
  tBase.position.y = 0.03;
  tBase.castShadow = tBase.receiveShadow = true;
  tower.add(tBase);

  // Cute cat condo box
  const condo = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.42, 24), plushMat);
  condo.position.set(-0.12, 0.27, 0.10);
  condo.castShadow = true;
  tower.add(condo);
  const condoHole = new THREE.Mesh(new THREE.CircleGeometry(0.11, 18), new THREE.MeshBasicMaterial({ color: '#3b2b24' }));
  condoHole.position.set(-0.12, 0.25, 0.341);
  tower.add(condoHole);

  // Scratching posts & perches
  const post1 = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.85, 16), sisalMat);
  post1.position.set(0.20, 0.45, -0.14);
  post1.castShadow = true;
  tower.add(post1);

  const perch1 = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 24), plushMat);
  perch1.position.set(0.20, 0.88, -0.14);
  perch1.castShadow = true;
  tower.add(perch1);

  const post2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.55, 16), sisalMat);
  post2.position.set(-0.12, 0.75, -0.12);
  post2.castShadow = true;
  tower.add(post2);

  const perchTop = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.07, 24), plushMat);
  perchTop.position.set(-0.12, 1.05, -0.12);
  perchTop.castShadow = true;
  tower.add(perchTop);
  room.add(tower);

  // 7. Potted Cozy Plant (Back-Right) + Cute Pastel Wall Frame + Food Bowl
  const potGroup = new THREE.Group();
  potGroup.position.set(1.62, 0, -1.72);
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.20, 0.15, 0.34, 20),
    new THREE.MeshStandardMaterial({ color: '#e29578', roughness: 0.7 })
  );
  pot.position.y = 0.17;
  pot.castShadow = true;
  potGroup.add(pot);

  const leafMat = new THREE.MeshStandardMaterial({ color: '#5fa36b', roughness: 0.65 });
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), leafMat);
    leaf.scale.set(0.65, 0.22, 1.35);
    leaf.position.set(Math.sin(ang) * 0.18, 0.44 + (i % 2) * 0.10, Math.cos(ang) * 0.18);
    leaf.rotation.y = ang;
    leaf.rotation.x = 0.38;
    leaf.castShadow = true;
    potGroup.add(leaf);
  }
  room.add(potGroup);

  // Cute Cat Cushion Bed (Back-Center-Right)
  const bedGroup = new THREE.Group();
  bedGroup.position.set(0.85, 0, -1.45);
  const bedRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.085, 14, 28),
    new THREE.MeshStandardMaterial({ color: '#f7c6cf', roughness: 0.9 })
  );
  bedRim.rotation.x = Math.PI / 2;
  bedRim.position.y = 0.08;
  bedRim.castShadow = bedRim.receiveShadow = true;
  bedGroup.add(bedRim);
  const bedCenter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.26, 0.06, 24),
    new THREE.MeshStandardMaterial({ color: '#fff5f7', roughness: 0.92 })
  );
  bedCenter.position.y = 0.04;
  bedGroup.add(bedCenter);
  room.add(bedGroup);

  // Cute Food Bowl
  const bowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.14, 0.065, 20),
    new THREE.MeshStandardMaterial({ color: '#8ecae6', roughness: 0.45 })
  );
  bowl.position.set(1.38, 0.033, -0.45);
  bowl.castShadow = true;
  room.add(bowl);

  // 8. PLAYER'S COZY SOFA & QUILTED LAP BLANKET AT FOREGROUND (z = 1.88, behind room cameras so it never blocks Churu!)
  const lapGroup = new THREE.Group();
  lapGroup.position.set(0, 0, 1.88);

  const sofaBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.40, 0.92),
    new THREE.MeshStandardMaterial({ color: '#e6d7c8', roughness: 0.88 })
  );
  sofaBase.position.set(0, 0.20, 0.08);
  sofaBase.receiveShadow = true;
  lapGroup.add(sofaBase);

  // Quilted Lap Blanket Cushion where the cat hops up and lies belly-up!
  const quiltTex = makeQuiltBlanketTexture();
  const lapCushionGeo = new THREE.BoxGeometry(1.18, 0.10, 0.86, 12, 2, 12);
  // Soften top cushion curve
  const lp = lapCushionGeo.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    const x = lp.getX(i), y = lp.getY(i), z = lp.getZ(i);
    if (y > 0) {
      const dome = Math.cos((x / 0.65) * 1.1) * Math.cos((z / 0.48) * 1.1);
      lp.setY(i, y + Math.max(0, dome) * 0.035);
    }
  }
  lapCushionGeo.computeVertexNormals();

  const lapBlanket = new THREE.Mesh(
    lapCushionGeo,
    new THREE.MeshStandardMaterial({ map: quiltTex, roughness: 0.86 })
  );
  lapBlanket.position.set(0, 0.43, -0.02);
  lapBlanket.receiveShadow = true;
  lapBlanket.userData.isLapCushion = true;
  lapGroup.add(lapBlanket);

  // Soft sky-blue crumpled side blanket fold on the right (just like Kkami's photo!)
  const blueThrowGeo = new THREE.CapsuleGeometry(0.13, 0.66, 10, 18);
  blueThrowGeo.rotateX(Math.PI / 2);
  blueThrowGeo.scale(1.25, 0.55, 1.0);
  const blueThrow = new THREE.Mesh(
    blueThrowGeo,
    new THREE.MeshStandardMaterial({ color: '#b8d4e8', roughness: 0.88 })
  );
  blueThrow.position.set(0.36, 0.48, -0.02);
  blueThrow.rotation.y = -0.15;
  blueThrow.receiveShadow = true;
  lapGroup.add(blueThrow);

  room.add(lapGroup);

  // 9. Interactive 3D Yarn Ball Toy (🧶 털실공)
  const yarnTex = makeYarnTexture();
  const yarnBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 24, 20),
    new THREE.MeshStandardMaterial({ map: yarnTex, roughness: 0.85 })
  );
  yarnBall.position.set(0.65, 0.085, -0.15);
  yarnBall.castShadow = true;
  scene.add(yarnBall);

  // 10. Interactive 1st-Person 3D Churu Stick (🐟 선명한 핑크 츄르 스틱 + 크림 + 집사 손)
  const churuGroup = new THREE.Group();
  const churuTex = makeChuruPackTexture();

  // Flat-oval realistic Churu packet (local -Z points toward cat's mouth, +Z toward player's hand)
  const packGeo = new THREE.BoxGeometry(0.068, 0.022, 0.28);
  const packMat = new THREE.MeshStandardMaterial({ map: churuTex, roughness: 0.32, metalness: 0.08 });
  const packMesh = new THREE.Mesh(packGeo, packMat);
  packMesh.castShadow = true;
  churuGroup.add(packMesh);

  // Silver torn foil tip at the front (-Z)
  const tipMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.056, 0.016, 0.028),
    new THREE.MeshStandardMaterial({ color: '#e8edf2', roughness: 0.25, metalness: 0.65 })
  );
  tipMesh.position.set(0, 0, -0.148);
  churuGroup.add(tipMesh);

  // Creamy Churu puree dollop squeezed out at the tip!
  const pasteMat = new THREE.MeshStandardMaterial({ color: '#f4c892', roughness: 0.28 });
  const paste1 = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 14), pasteMat);
  paste1.scale.set(1.05, 0.85, 1.35);
  paste1.position.set(0, 0.005, -0.172);
  churuGroup.add(paste1);

  const paste2 = new THREE.Mesh(new THREE.SphereGeometry(0.016, 14, 12), pasteMat);
  paste2.position.set(0.005, 0.015, -0.162);
  churuGroup.add(paste2);

  // Stylized slim player fingers pinching the very back edge of the Churu packet (+Z)
  const skinMat = new THREE.MeshStandardMaterial({ color: '#f2c7a8', roughness: 0.68 });
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.055, 8, 12), skinMat);
  thumb.rotation.x = Math.PI * 0.46;
  thumb.rotation.z = 0.25;
  thumb.position.set(-0.016, 0.016, 0.135);
  churuGroup.add(thumb);

  const indexFinger = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.060, 8, 12), skinMat);
  indexFinger.rotation.x = Math.PI * 0.48;
  indexFinger.rotation.z = -0.20;
  indexFinger.position.set(0.016, -0.015, 0.138);
  churuGroup.add(indexFinger);

  churuGroup.visible = false;
  scene.add(churuGroup);

  return { room, lapBlanket, yarnBall, churuGroup };
}

function makeChuruPackTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');
  // Bright strawberry-salmon Churu gradient
  const grad = ctx.createLinearGradient(0, 0, 256, 512);
  grad.addColorStop(0, '#ff5d8f');
  grad.addColorStop(0.5, '#ff85a1');
  grad.addColorStop(1, '#ff477e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // White cute label band
  ctx.fillStyle = '#fff8f2';
  ctx.fillRect(16, 120, 224, 240);

  // Gold accent stripes
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(16, 108, 224, 12);
  ctx.fillRect(16, 360, 224, 12);

  // Bold "츄르" + tuna icon
  ctx.fillStyle = '#d93860';
  ctx.font = '900 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('츄르', 128, 232);
  ctx.fillStyle = '#ff7b54';
  ctx.font = '800 32px sans-serif';
  ctx.fillText('CHURU', 128, 290);
  ctx.font = '46px sans-serif';
  ctx.fillText('🐟', 128, 344);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWoodFloorTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d9b48c';
  ctx.fillRect(0, 0, S, S);

  const planks = 8;
  const pw = S / planks;
  for (let i = 0; i < planks; i++) {
    const shade = (i % 2 === 0 ? 4 : -5);
    ctx.fillStyle = `rgb(${217 + shade}, ${178 + shade}, ${138 + shade})`;
    ctx.fillRect(i * pw, 0, pw - 2, S);
    ctx.fillStyle = 'rgba(130, 88, 52, 0.28)';
    ctx.fillRect(i * pw + pw - 2, 0, 2, S);
    // Horizontal plank joint
    const jy = ((i * 173) % S);
    ctx.fillRect(i * pw, jy, pw, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

function makeRugTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fdf7f0';
  ctx.fillRect(0, 0, S, S);

  ctx.strokeStyle = '#f2d5c4';
  ctx.lineWidth = 22;
  ctx.beginPath(); ctx.arc(S / 2, S / 2, S * 0.42, 0, Math.PI * 2); ctx.stroke();

  ctx.fillStyle = 'rgba(242, 198, 178, 0.35)';
  ctx.beginPath(); ctx.arc(S / 2, S / 2, S * 0.18, 0, Math.PI * 2); ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeQuiltBlanketTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f7f6fb';
  ctx.fillRect(0, 0, S, S);

  // Soft diamond quilt stitching just like Kkami's real bed blanket!
  ctx.strokeStyle = 'rgba(198, 202, 218, 0.55)';
  ctx.lineWidth = 2;
  const step = 42;
  for (let i = -S; i < S * 2; i += step) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + S, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i, S); ctx.lineTo(i + S, 0); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeYarnTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ff7b9c';
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = '#e05277';
  ctx.lineWidth = 5;
  for (let i = 0; i < 40; i++) {
    ctx.beginPath();
    ctx.moveTo(0, i * 8);
    ctx.bezierCurveTo(S * 0.3, i * 8 + 25, S * 0.7, i * 8 - 25, S, i * 8);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
