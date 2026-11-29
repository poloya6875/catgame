import * as THREE from '../vendor/three.module.min.js';
import { getCatTextures } from './catBreeds.js';

export class Cat3D {
  constructor(breed) {
    this.breed = breed;
    this.textures = getCatTextures(breed);

    this.root = new THREE.Group();
    this.root.name = 'CatRoot';

    // Master body carrier (handles roll onto back, jump pitch, crouch height)
    this.bodyRig = new THREE.Group();
    this.root.add(this.bodyRig);

    // Interactive hit meshes for Raycaster (each has mesh.userData.petZone)
    this.hitMeshes = [];

    // Animation state variables
    this.animTime = 0;
    this.poseMode = 'stand'; // 'stand' | 'walk' | 'trot' | 'sit' | 'groom' | 'eat' | 'jump' | 'lap_belly' | 'lap_watch' | 'lap_bite'
    this.walkSpeed = 1.0;
    this.breathPhase = 0;
    this.purrAmount = 0;      // 0..1
    this.blinkAmount = 0;     // 0..1
    this.happyEyeAmount = 0;  // 0..1
    this.angryBrowAmount = 0; // 0..1
    this.airplaneEars = 0;    // 0..1
    this.mouthOpen = 0;       // 0..1
    this.headLookTarget = null; // THREE.Vector3 in world space or null
    this.petLean = new THREE.Vector2(0, 0); // chin/cheek lean when scratched
    this.bellyJiggle = 0;

    this._nextBlink = 2.4;
    this._blinkDur = 0;
    this._nextEarTwitch = 3.1;
    this._earTwitchTimer = 0;

    this._buildMaterials();
    this._buildSkeletonAndTorso();
    this._buildHead();
    this._buildLimbs();
    this._buildTail();
  }

  _buildMaterials() {
    const b = this.breed;
    const t = this.textures;

    const addVelvetRim = (mat, rimStrength, rimHex) => {
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uRimColor = { value: new THREE.Color(rimHex) };
        shader.uniforms.uRimPower = { value: b.isHairless ? 3.2 : 2.1 };
        shader.uniforms.uRimStrength = { value: rimStrength };
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <common>',
          `#include <common>
           uniform vec3 uRimColor;
           uniform float uRimPower;
           uniform float uRimStrength;`
        ).replace(
          '#include <dithering_fragment>',
          `float fresnel = pow(1.0 - saturate(dot(normalize(vNormal), normalize(vViewPosition))), uRimPower);
           gl_FragColor.rgb += uRimColor * fresnel * uRimStrength;
           #include <dithering_fragment>`
        );
      };
    };

    this.bodyMat = new THREE.MeshStandardMaterial({
      map: t.bodyTex,
      bumpMap: t.bumpTex,
      bumpScale: b.isHairless ? 0.003 : 0.012,
      roughness: b.isHairless ? 0.62 : 0.84,
      metalness: 0.02
    });
    addVelvetRim(this.bodyMat, b.isHairless ? 0.18 : 0.34, '#fff2e6');

    this.headMat = new THREE.MeshStandardMaterial({
      map: t.headTex,
      bumpMap: t.bumpTex,
      bumpScale: b.isHairless ? 0.003 : 0.010,
      roughness: b.isHairless ? 0.60 : 0.82,
      metalness: 0.02
    });
    addVelvetRim(this.headMat, b.isHairless ? 0.18 : 0.34, '#fff2e6');

    // Accent limb/ear/tail coat color matching breed
    let limbColor = '#faf6f0';
    let pawSockColor = '#ffffff';
    if (b.id === 'kkami') { limbColor = '#4a484e'; pawSockColor = '#565258'; }
    else if (b.id === 'ragdoll') { limbColor = '#93857b'; pawSockColor = '#fcfaf7'; }
    else if (b.id === 'sphynx') { limbColor = '#f3cabd'; pawSockColor = '#f6d4c9'; }
    else if (b.id === 'ksh') { limbColor = '#e8983c'; pawSockColor = '#fcfaf5'; }
    else if (b.id === 'persian') { limbColor = '#fbfafd'; pawSockColor = '#ffffff'; }

    this.limbMat = new THREE.MeshStandardMaterial({
      color: limbColor,
      bumpMap: t.bumpTex,
      bumpScale: b.isHairless ? 0.002 : 0.010,
      roughness: b.isHairless ? 0.62 : 0.85
    });
    addVelvetRim(this.limbMat, b.isHairless ? 0.16 : 0.30, '#fff2e6');

    this.pawMat = new THREE.MeshStandardMaterial({
      color: pawSockColor,
      roughness: 0.78
    });

    this.padMat = new THREE.MeshStandardMaterial({
      color: b.pawPadColor,
      roughness: 0.55
    });

    this.noseMat = new THREE.MeshStandardMaterial({
      color: b.noseColor,
      roughness: 0.38
    });

    this.innerEarMat = new THREE.MeshStandardMaterial({
      color: b.innerEarColor,
      roughness: 0.72
    });

    this.eyeMat = new THREE.MeshPhysicalMaterial({
      map: t.irisNormal,
      roughness: 0.06,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04
    });

    this.mouthInMat = new THREE.MeshStandardMaterial({ color: '#561822', roughness: 0.7 });
    this.tongueMat = new THREE.MeshStandardMaterial({ color: '#f2798f', roughness: 0.45 });
    this.fangMat = new THREE.MeshStandardMaterial({ color: '#fffcf5', roughness: 0.25 });
    this.whiskerMat = new THREE.MeshBasicMaterial({ color: '#fffaf4', transparent: true, opacity: 0.72 });
  }

  _registerHit(mesh, zone) {
    mesh.userData.petZone = zone;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.hitMeshes.push(mesh);
    return mesh;
  }

  _buildSkeletonAndTorso() {
    // 4-bone articulated spine: pelvis (z=-0.20) -> spineMid (z=-0.03) -> chest (z=+0.13) -> neck (z=+0.24)
    this.pelvisBone = new THREE.Bone();
    this.pelvisBone.position.set(0, 0.27, -0.20);

    this.spineMidBone = new THREE.Bone();
    this.spineMidBone.position.set(0, 0.0, 0.17); // world z = -0.03
    this.pelvisBone.add(this.spineMidBone);

    this.chestBone = new THREE.Bone();
    this.chestBone.position.set(0, 0.015, 0.16); // world z = +0.13
    this.spineMidBone.add(this.chestBone);

    this.neckBone = new THREE.Bone();
    this.neckBone.position.set(0, 0.065, 0.10); // world z = +0.23, y = 0.35
    this.chestBone.add(this.neckBone);

    this.bodyRig.add(this.pelvisBone);

    // Build smooth continuous lofted torso geometry in bodyRig space, then bind to skeleton!
    const rings = 52;
    const segs = 36;
    const positions = [];
    const uvs = [];
    const skinIndices = [];
    const skinWeights = [];
    const indices = [];

    const chub = this.breed.chubbyBelly * this.breed.fluffScale;
    const zStart = -0.33;
    const zEnd = 0.25;

    for (let ir = 0; ir <= rings; ir++) {
      const t = ir / rings; // 0 = rear rump cap, 1 = front neck collar
      const z = zStart + (zEnd - zStart) * t;

      // Smooth organic feline silhouette profile!
      let cap = 1.0;
      if (t < 0.13) cap = Math.sin((t / 0.13) * (Math.PI * 0.5));
      else if (t > 0.88) cap = 0.52 + 0.48 * Math.cos(((t - 0.88) / 0.12) * (Math.PI * 0.5));

      const bellyFactor = Math.sin(Math.pow(t, 0.85) * Math.PI); // peaks in mid-tummy
      const rx = (0.118 + 0.038 * bellyFactor * chub) * cap;
      const ryTop = (0.112 + 0.025 * Math.sin(t * Math.PI)) * cap;
      const ryBot = (0.118 + 0.056 * bellyFactor * chub) * cap;
      const centerY = 0.275 + 0.035 * Math.pow(t, 2.2) - 0.018 * bellyFactor;

      // Smooth 4-bone blend weights along t in [0..1]
      const c0 = Math.max(0, 1 - Math.abs(t - 0.12) / 0.36);
      const c1 = Math.max(0, 1 - Math.abs(t - 0.44) / 0.34);
      const c2 = Math.max(0, 1 - Math.abs(t - 0.75) / 0.32);
      const c3 = Math.max(0, 1 - Math.abs(t - 0.98) / 0.24);
      const wSum = (c0 + c1 + c2 + c3) || 1;

      for (let is = 0; is <= segs; is++) {
        const s = is / segs;
        // theta = -PI/2 at s = 0.5 (ventral belly centerline!)
        const theta = (s - 0.5) * Math.PI * 2 - Math.PI * 0.5;
        const cs = Math.cos(theta);
        const sn = Math.sin(theta);
        const ry = sn < 0 ? ryBot : ryTop;

        const vx = cs * rx;
        const vy = centerY + sn * ry;
        const vz = z;

        positions.push(vx, vy, vz);
        uvs.push(s, t);
        skinIndices.push(0, 1, 2, 3);
        skinWeights.push(c0 / wSum, c1 / wSum, c2 / wSum, c3 / wSum);
      }
    }

    const stride = segs + 1;
    for (let ir = 0; ir < rings; ir++) {
      for (let is = 0; is < segs; is++) {
        const a = ir * stride + is;
        const b = a + stride;
        const c = a + 1;
        const d = b + 1;
        indices.push(a, c, b, c, d, b);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    this.torsoMesh = new THREE.SkinnedMesh(geo, this.bodyMat);
    this.bodyRig.add(this.torsoMesh);
    // CRITICAL: Compute world matrices of bones BEFORE creating Skeleton so boneInverses match rest pose!
    this.root.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton([this.pelvisBone, this.spineMidBone, this.chestBone, this.neckBone]);
    this.torsoMesh.bind(skeleton);
    this._registerHit(this.torsoMesh, 'belly');

    // Smooth neck bridge sphere so steep chin-tuck angles never show a gap under the head!
    const neckBridge = new THREE.Mesh(new THREE.SphereGeometry(0.118, 18, 14), this.limbMat);
    neckBridge.position.set(0, 0.01, 0.01);
    this.neckBone.add(neckBridge);

    // Fluffy chest ruff / mane for long-haired breeds (Ragdoll, Persian)
    if (!this.breed.isHairless && this.breed.fluffScale > 1.15) {
      const ruffGeo = new THREE.SphereGeometry(0.135 * this.breed.fluffScale, 24, 18);
      ruffGeo.scale(1.08, 0.92, 0.82);
      const ruff = new THREE.Mesh(ruffGeo, this.pawMat);
      ruff.position.set(0, -0.02, 0.05);
      this.neckBone.add(ruff);
      this._registerHit(ruff, 'chin');
    }
  }

  _buildHead() {
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0, 0.085, 0.055);
    this.neckBone.add(this.headPivot);

    // Main cute plump Nintendogs cat cranium!
    // Rotate SphereGeometry so UV seam is at -Z (back of head) and u=0.5 faces +Z (front nose)!
    const headGeo = new THREE.SphereGeometry(0.162, 36, 28);
    headGeo.rotateY(-Math.PI * 0.5);
    // Sculpt baby-cat cheek puffiness & forehead dome directly on vertices!
    const hp = headGeo.attributes.position;
    for (let i = 0; i < hp.count; i++) {
      let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
      x *= 1.13; // wide cute cheeks
      y *= 0.97;
      z *= 0.96 * this.breed.muzzleFlat;
      // Extra adorable lower-cheek puff (y in [-0.09..0.02], z > -0.02)
      if (y < 0.03 && y > -0.12 && z > -0.04) {
        const puff = Math.exp(-((y + 0.04) ** 2) / 0.004);
        x *= 1.0 + 0.12 * puff * this.breed.fluffScale;
        z += 0.014 * puff;
      }
      hp.setXYZ(i, x, y, z);
    }
    headGeo.computeVertexNormals();

    this.headMesh = new THREE.Mesh(headGeo, this.headMat);
    this.headPivot.add(this.headMesh);
    this._registerHit(this.headMesh, 'head');

    // Invisible chin hit sphere under jaw for super easy chin-scratching!
    const chinHit = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 12, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    chinHit.position.set(0, -0.09, 0.11);
    this.headPivot.add(chinHit);
    this._registerHit(chinHit, 'chin');

    // Cute puffy ω whisker pads (use clean soft solid muzzle material so UV spots don't tile weirdly)
    const mf = this.breed.muzzleFlat;
    const muzzleColor = this.breed.id === 'kkami' ? '#49454b'
      : (this.breed.id === 'sphynx' ? '#f7d8ce' : '#fcfaf7');
    const muzzleMat = new THREE.MeshStandardMaterial({ color: muzzleColor, roughness: 0.72 });
    for (const side of [-1, 1]) {
      const wpGeo = new THREE.SphereGeometry(0.043, 20, 16);
      wpGeo.scale(1.12, 0.85, 0.92);
      const wp = new THREE.Mesh(wpGeo, muzzleMat);
      wp.position.set(side * 0.033, -0.036, 0.140 * mf);
      this.headPivot.add(wp);
      this._registerHit(wp, 'chin');
    }

    // Cute 3D Cat Nose (rounded inverted triangle)
    const noseGeo = new THREE.SphereGeometry(0.020, 16, 14);
    noseGeo.scale(1.25, 0.82, 0.85);
    const nose = new THREE.Mesh(noseGeo, this.noseMat);
    nose.position.set(0, -0.016, 0.168 * mf);
    this.headPivot.add(nose);

    // Articulated Lower Jaw + Open Mouth + Pink Tongue + Cute White Fangs!
    this.jawPivot = new THREE.Group();
    this.jawPivot.position.set(0, -0.056, 0.095 * mf);
    this.headPivot.add(this.jawPivot);

    const chinGeo = new THREE.SphereGeometry(0.040, 18, 14);
    chinGeo.scale(1.12, 0.62, 1.22);
    const chinMesh = new THREE.Mesh(chinGeo, muzzleMat);
    chinMesh.position.set(0, -0.014, 0.038);
    this.jawPivot.add(chinMesh);

    // Oral cavity & tongue & fangs (visible when jawPivot rotates down!)
    this.mouthGroup = new THREE.Group();
    const cavity = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 12), this.mouthInMat);
    cavity.scale.set(1.05, 0.55, 1.0);
    cavity.position.set(0, -0.046, 0.132 * mf);
    this.headPivot.add(cavity);

    this.tongueMesh = new THREE.Mesh(new THREE.SphereGeometry(0.024, 14, 12), this.tongueMat);
    this.tongueMesh.scale.set(0.95, 0.35, 1.35);
    this.tongueMesh.position.set(0, 0.004, 0.042);
    this.jawPivot.add(this.tongueMesh);

    // Two upper adorable white cat canines!
    const fangGeo = new THREE.ConeGeometry(0.0065, 0.022, 10);
    fangGeo.rotateX(Math.PI); // point downward!
    for (const side of [-1, 1]) {
      const fang = new THREE.Mesh(fangGeo, this.fangMat);
      fang.position.set(side * 0.022, -0.044, 0.150 * mf);
      this.headPivot.add(fang);
    }

    // Expressive 3D Glossy Cat Eyes + 3D Animated Eyelids + Brow Ridges!
    this.eyes = [];
    for (const side of [-1, 1]) {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.068, 0.024, 0.130 * mf);
      eyeGroup.rotation.y = side * 0.24;
      eyeGroup.rotation.x = -0.06;
      this.headPivot.add(eyeGroup);

      // Eyeball oriented so UV center (iris + pupil) faces +Z!
      const eyeGeo = new THREE.SphereGeometry(0.038, 24, 20, 0, Math.PI * 2, 0, Math.PI * 0.55);
      eyeGeo.rotateX(Math.PI * 0.5);
      eyeGeo.scale(1.06, 0.98, 0.65);
      const eyeMesh = new THREE.Mesh(eyeGeo, this.eyeMat);
      eyeGroup.add(eyeMesh);

      // Upper 3D Eyelid dome (rotates around X to blink or squint!)
      const lidMat = new THREE.MeshStandardMaterial({
        color: this.breed.id === 'kkami' ? '#3d3b41' : (this.breed.id === 'ragdoll' ? '#8b7e75' : (this.breed.id === 'ksh' ? '#e59438' : (this.breed.id === 'sphynx' ? '#f2c6b8' : '#faf8fc'))),
        roughness: 0.75
      });
      const lidGeo = new THREE.SphereGeometry(0.0425, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
      lidGeo.scale(1.10, 1.02, 0.78);
      const upperLid = new THREE.Mesh(lidGeo, lidMat);
      upperLid.rotation.x = -1.12; // fully open resting position!
      eyeGroup.add(upperLid);

      // Lower 3D Eyelid dome (rises during happy ^ ^ smile!)
      const lowerLid = new THREE.Mesh(lidGeo, lidMat);
      lowerLid.rotation.z = Math.PI;
      lowerLid.rotation.x = 1.12;
      eyeGroup.add(lowerLid);

      // Expressive Brow Ridge bar (only visible during Watch/Bite glare!)
      const browGeo = new THREE.CapsuleGeometry(0.008, 0.050, 6, 10);
      browGeo.rotateZ(Math.PI * 0.5);
      const brow = new THREE.Mesh(browGeo, lidMat);
      brow.position.set(0, 0.034, 0.022);
      brow.visible = false;
      eyeGroup.add(brow);

      this.eyes.push({ side, eyeGroup, eyeMesh, upperLid, lowerLid, brow });
    }

    // Sculpted 3D Cat Ears (left & right)
    this.earL = this._createEar(1);
    this.earR = this._createEar(-1);
    this.headPivot.add(this.earL, this.earR);

    // 3D Curved Whiskers
    for (const side of [-1, 1]) {
      for (let w = 0; w < 3; w++) {
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(side * 0.052, -0.030 + (w - 1) * 0.011, 0.145 * mf),
          new THREE.Vector3(side * 0.135, -0.026 + (w - 1) * 0.016, 0.140 * mf),
          new THREE.Vector3(side * 0.210, -0.042 + (w - 1) * 0.022, 0.115 * mf)
        );
        const wGeo = new THREE.TubeGeometry(curve, 8, 0.0016, 5, false);
        this.headPivot.add(new THREE.Mesh(wGeo, this.whiskerMat));
      }
    }
  }

  _createEar(side) {
    const es = this.breed.earScale;
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.095, 0.118, 0.015);
    pivot.userData.baseRotZ = -side * 0.34;
    pivot.userData.baseRotX = 0.14;
    pivot.rotation.set(pivot.userData.baseRotX, side * 0.18, pivot.userData.baseRotZ);

    // Smooth organic rounded-cone cat ear!
    const earH = 0.135 * es;
    const earR = 0.064 * es;
    const outerGeo = new THREE.ConeGeometry(earR, earH, 24, 10);
    outerGeo.translate(0, earH * 0.45, 0);
    outerGeo.scale(1.0, 1.0, 0.58);
    // Soften tip slightly
    const ep = outerGeo.attributes.position;
    for (let i = 0; i < ep.count; i++) {
      const y = ep.getY(i);
      if (y > earH * 0.85) ep.setY(i, earH * 0.85 + (y - earH * 0.85) * 0.45);
    }
    outerGeo.computeVertexNormals();

    const outer = new THREE.Mesh(outerGeo, this.limbMat);
    pivot.add(outer);
    this._registerHit(outer, 'head');

    const innerGeo = outerGeo.clone();
    innerGeo.scale(0.68, 0.82, 0.55);
    const inner = new THREE.Mesh(innerGeo, this.innerEarMat);
    inner.position.set(0, 0.004, 0.016);
    pivot.add(inner);

    return pivot;
  }

  _buildLimbs() {
    const createLeg = (isFront, side) => {
      const hip = new THREE.Group();
      const xOff = side * (isFront ? 0.088 : 0.096);
      if (isFront) {
        hip.position.set(xOff, -0.04, 0.04);
        this.chestBone.add(hip);
      } else {
        hip.position.set(xOff, -0.02, -0.04);
        this.pelvisBone.add(hip);
      }

      // Upper leg
      const upLen = isFront ? 0.125 : 0.135;
      const upGeo = new THREE.CapsuleGeometry(isFront ? 0.040 : 0.048, upLen, 10, 16);
      upGeo.translate(0, -upLen * 0.5, 0);
      const upMesh = new THREE.Mesh(upGeo, this.limbMat);
      hip.add(upMesh);
      this._registerHit(upMesh, isFront ? 'frontpaws' : 'hindpaws');

      // Knee / Elbow joint
      const knee = new THREE.Group();
      knee.position.set(0, -upLen, 0);
      hip.add(knee);

      const lowLen = isFront ? 0.105 : 0.115;
      const lowGeo = new THREE.CapsuleGeometry(0.033, lowLen, 10, 16);
      lowGeo.translate(0, -lowLen * 0.5, 0);
      const lowMesh = new THREE.Mesh(lowGeo, this.limbMat);
      knee.add(lowMesh);
      this._registerHit(lowMesh, isFront ? 'frontpaws' : 'hindpaws');

      // Rounded cute Paw + 3D Pink/Dark Toe Beans on underside!
      const ankle = new THREE.Group();
      ankle.position.set(0, -lowLen, 0.012);
      knee.add(ankle);

      const pawGeo = new THREE.SphereGeometry(0.044, 18, 14);
      pawGeo.scale(1.06, 0.68, 1.28);
      const pawMesh = new THREE.Mesh(pawGeo, this.pawMat);
      pawMesh.position.set(0, -0.012, 0.015);
      ankle.add(pawMesh);
      this._registerHit(pawMesh, isFront ? 'frontpaws' : 'hindpaws');

      // Central metacarpal pad + 4 tiny toe beans on bottom of paw!
      // Special detail for Kkami: mixed pink & dark charcoal jelly beans just like her real photo!
      const pinkPadMat = new THREE.MeshStandardMaterial({ color: '#f29aa8', roughness: 0.55 });
      const mainPad = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), this.padMat);
      mainPad.scale.set(1.15, 0.45, 1.0);
      mainPad.position.set(0, -0.028, 0.008);
      ankle.add(mainPad);

      for (let tb = 0; tb < 4; tb++) {
        const ang = -0.65 + (tb / 3) * 1.30;
        const usePink = (this.breed.id === 'kkami') && ((tb === 0 && side > 0) || (tb === 2 && side < 0));
        const bean = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), usePink ? pinkPadMat : this.padMat);
        bean.scale.set(0.95, 0.55, 1.15);
        bean.position.set(Math.sin(ang) * 0.028, -0.026, 0.022 + Math.cos(ang) * 0.022);
        ankle.add(bean);
      }

      return { hip, knee, ankle, side, isFront };
    };

    this.legFL = createLeg(true, 1);
    this.legFR = createLeg(true, -1);
    this.legBL = createLeg(false, 1);
    this.legBR = createLeg(false, -1);
    this.allLegs = [this.legFL, this.legFR, this.legBL, this.legBR];
  }

  _buildTail() {
    // 5-bone smooth skinned whip tail attached to pelvisBone!
    this.tailBones = [];
    const segLen = 0.095;
    for (let i = 0; i < 5; i++) {
      const b = new THREE.Bone();
      if (i === 0) {
        b.position.set(0, 0.03, -0.12);
        this.pelvisBone.add(b);
      } else {
        b.position.set(0, 0, -segLen);
        this.tailBones[i - 1].add(b);
      }
      this.tailBones.push(b);
    }

    const rings = 30;
    const segs = 16;
    const totalLen = segLen * 4.6;
    const positions = [];
    const uvs = [];
    const sIdx = [];
    const sWgt = [];
    const indices = [];
    const thick = this.breed.tailThickness;

    for (let ir = 0; ir <= rings; ir++) {
      const t = ir / rings; // 0 = base at pelvis, 1 = tip
      const z = -0.12 - t * totalLen;
      const tipRound = t > 0.88 ? Math.cos(((t - 0.88) / 0.12) * Math.PI * 0.5) : 1.0;
      const plushMid = this.breed.fluffScale > 1.2 ? (1.0 + 0.35 * Math.sin(t * Math.PI)) : (1.0 - 0.35 * t);
      const r = 0.028 * thick * plushMid * Math.max(0.08, tipRound);

      const bf = t * 4.0;
      const b0 = Math.min(4, Math.floor(bf));
      const b1 = Math.min(4, b0 + 1);
      const frac = bf - b0;

      for (let is = 0; is <= segs; is++) {
        const s = is / segs;
        const th = s * Math.PI * 2;
        positions.push(Math.cos(th) * r, 0.30 + Math.sin(th) * r, -0.20 + z);
        uvs.push(s, t);
        sIdx.push(b0, b1, 0, 0);
        sWgt.push(1 - frac, frac, 0, 0);
      }
    }

    const stride = segs + 1;
    for (let ir = 0; ir < rings; ir++) {
      for (let is = 0; is < segs; is++) {
        const a = ir * stride + is;
        const b = a + stride;
        const c = a + 1;
        const d = b + 1;
        indices.push(a, c, b, c, d, b);
      }
    }

    const tGeo = new THREE.BufferGeometry();
    tGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    tGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    tGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sIdx, 4));
    tGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sWgt, 4));
    tGeo.setIndex(indices);
    tGeo.computeVertexNormals();

    this.tailMesh = new THREE.SkinnedMesh(tGeo, this.limbMat);
    this.bodyRig.add(this.tailMesh);
    this.root.updateMatrixWorld(true);
    this.tailMesh.bind(new THREE.Skeleton(this.tailBones));
    this._registerHit(this.tailMesh, 'tail');
  }

  setIrisMode(mode) {
    // 'normal' | 'watch' | 'happy'
    const map = mode === 'watch'
      ? this.textures.irisWatch
      : (mode === 'happy' ? this.textures.irisHappy : this.textures.irisNormal);
    if (this.eyeMat.map !== map) {
      this.eyeMat.map = map;
      this.eyeMat.needsUpdate = true;
    }
  }

  update(dt) {
    this.animTime += dt;
    const t = this.animTime;

    // 1. Natural blinking & ear twitching
    if (this._blinkDur > 0) {
      this._blinkDur -= dt;
      this.blinkAmount = Math.sin(Math.max(0, this._blinkDur / 0.18) * Math.PI);
    } else {
      this.blinkAmount = 0;
      this._nextBlink -= dt;
      if (this._nextBlink <= 0 && this.poseMode !== 'lap_watch' && this.poseMode !== 'lap_bite') {
        this._blinkDur = 0.18;
        this._nextBlink = 2.6 + Math.random() * 3.8;
      }
    }

    if (this._earTwitchTimer > 0) {
      this._earTwitchTimer -= dt;
    } else {
      this._nextEarTwitch -= dt;
      if (this._nextEarTwitch <= 0) {
        this._earTwitchTimer = 0.24;
        this._nextEarTwitch = 2.8 + Math.random() * 4.5;
      }
    }

    // 2. Breathing
    const breathSpeed = 2.2 + this.purrAmount * 2.0;
    this.breathPhase += dt * breathSpeed;
    const breath = Math.sin(this.breathPhase);
    this.bellyJiggle = Math.max(0, this.bellyJiggle - dt * 4.0);

    // Reset baseline rig transforms for smooth blending
    let rigPosY = 0;
    let rigRotX = 0, rigRotY = 0, rigRotZ = 0;
    let pelvisRotX = 0, spineMidRotX = 0, chestRotX = 0, neckRotX = 0, neckRotY = 0;
    let headRotX = 0, headRotY = 0, headRotZ = 0;

    // Leg angles [hipX, kneeX, ankleX, hipZ]
    const legPoses = {
      FL: [0.08, -0.16, 0.08, 0],
      FR: [0.08, -0.16, 0.08, 0],
      BL: [-0.14, 0.28, -0.14, 0],
      BR: [-0.14, 0.28, -0.14, 0]
    };

    // Tail curve defaults (graceful upward '?' hook!)
    let tailBasePitch = 0.95;
    let tailCurlPitch = 0.22;
    let tailWagSpeed = 2.2;
    let tailWagAmp = 0.16;

    if (this.poseMode === 'walk' || this.poseMode === 'trot') {
      const spd = this.poseMode === 'trot' ? 9.5 : 5.6;
      const amp = this.poseMode === 'trot' ? 0.52 : 0.36;
      const ph = t * spd;

      rigPosY = Math.abs(Math.sin(ph)) * (this.poseMode === 'trot' ? 0.026 : 0.012);
      pelvisRotX = Math.sin(ph * 2) * 0.04;
      spineMidRotX = -Math.sin(ph * 2) * 0.04;
      headRotX = -0.05 + Math.sin(ph * 2) * 0.04;

      const step = (offset) => {
        const s = Math.sin(ph + offset);
        const lift = Math.max(0, Math.cos(ph + offset));
        return [s * amp, -lift * 0.55 - 0.12, lift * 0.25, 0];
      };
      // Diagonal feline gait
      legPoses.FL = step(0);
      legPoses.BR = step(0.4);
      legPoses.FR = step(Math.PI);
      legPoses.BL = step(Math.PI + 0.4);

      tailBasePitch = this.poseMode === 'trot' ? 1.32 : 1.08; // happy high '?' tail when trotting to you!
      tailCurlPitch = this.poseMode === 'trot' ? -0.22 : 0.12;
      tailWagSpeed = 4.5;
      tailWagAmp = 0.20;
    } else if (this.poseMode === 'sit' || this.poseMode === 'groom') {
      rigPosY = -0.065;
      pelvisRotX = -0.68;
      spineMidRotX = 0.28;
      chestRotX = 0.26;
      neckRotX = 0.16;
      headRotX = -0.18;

      legPoses.BL = [-0.85, 1.45, -0.55, 0.08];
      legPoses.BR = [-0.85, 1.45, -0.55, -0.08];
      legPoses.FL = [0.52, -0.15, -0.25, 0];
      legPoses.FR = [0.52, -0.15, -0.25, 0];

      if (this.poseMode === 'groom') {
        // Lift right front paw to cheek & lick rhythmically!
        const lick = Math.sin(t * 6.5);
        legPoses.FR = [1.45 + lick * 0.12, -1.15, 0.4, 0.28];
        headRotZ = 0.22;
        headRotX = 0.12 + lick * 0.08;
        this.mouthOpen = 0.25 + 0.20 * Math.max(0, lick);
      }

      tailBasePitch = 0.20;
      tailWagSpeed = 1.8;
      tailWagAmp = 0.22;
    } else if (this.poseMode === 'eat') {
      // Crouched forward happily licking Churu!
      rigPosY = -0.04;
      pelvisRotX = -0.12;
      chestRotX = 0.22;
      neckRotX = 0.24;
      const lick = Math.sin(t * 10.5);
      headRotX = 0.16 + lick * 0.06;
      this.mouthOpen = 0.32 + 0.25 * Math.max(0, lick);
      tailBasePitch = 1.25;
      tailWagSpeed = 5.5;
      tailWagAmp = 0.28;
    } else if (this.poseMode === 'jump') {
      rigRotX = -0.35;
      spineMidRotX = -0.22;
      legPoses.FL = [0.75, -0.45, 0, 0];
      legPoses.FR = [0.75, -0.45, 0, 0];
      legPoses.BL = [-0.75, 0.45, 0, 0];
      legPoses.BR = [-0.75, 0.45, 0, 0];
      tailBasePitch = 0.4;
    } else if (this.poseMode === 'lap_belly' || this.poseMode === 'lap_watch' || this.poseMode === 'lap_bite') {
      // NATURAL 3D RECLINED BELLY-UP LAP POSE!
      // Cat reclines onto its back (rigRotX = -2.02 rad): belly faces UP & toward camera (+Y/+Z),
      // head is at top-center with chin tucked forward (+neckRotX/+headRotX) so ears point UP and eyes gaze right at you!
      rigPosY = 0.34;
      rigRotX = -2.02;
      rigRotZ = Math.sin(t * 1.5) * 0.05 * (1 + this.purrAmount);

      spineMidRotX = 0.14 + breath * 0.03;
      chestRotX = 0.22;
      neckRotX = 0.78;
      headRotX = 0.74 - this.petLean.y * 0.32;
      headRotY = this.petLean.x * 0.42;
      headRotZ = -this.petLean.x * 0.22;

      // Curled adorable front paws ("식빵 젤리손") on chest + cute hind toe-bean paws facing camera!
      const knead = Math.sin(t * 4.4) * (0.07 + 0.16 * this.purrAmount);
      legPoses.FL = [0.82 + knead, -1.58, 0.55, -0.18];
      legPoses.FR = [0.82 - knead, -1.58, 0.55, 0.18];
      legPoses.BL = [-0.42, 1.05, 0.72, -0.30];
      legPoses.BR = [-0.42, 1.05, 0.72, 0.30];

      tailBasePitch = 0.55;
      tailCurlPitch = 0.28;
      tailWagSpeed = 2.2 + this.angryBrowAmount * 6.5;
      tailWagAmp = 0.18 + this.angryBrowAmount * 0.38;

      if (this.poseMode === 'lap_watch') {
        // Bossy cat sits its upper chest & head forward to glare straight into your soul! ("집중해서 쓰다듬어라!!")
        rigRotX = -1.82;
        chestRotX = 0.32;
        neckRotX = 0.74;
        headRotX = 0.68;
        legPoses.FL = [1.05, -1.25, 0.45, -0.12];
        legPoses.FR = [1.05, -1.25, 0.45, 0.12];
        tailWagSpeed = 7.8;
        tailWagAmp = 0.36;
      } else if (this.poseMode === 'lap_bite') {
        // Rapid feisty forward lunge toward camera + open jaw & raised front paws grabbing your hand!!
        const chompOsc = Math.sin(t * 26) * 0.12;
        rigPosY = 0.40;
        rigRotX = -1.48;
        chestRotX = 0.38;
        neckRotX = 0.58;
        headRotX = 0.48 + chompOsc;
        legPoses.FL = [1.55, -0.45, 0.15, -0.06];
        legPoses.FR = [1.55, -0.45, 0.15, 0.06];
        tailWagSpeed = 12.5;
        tailWagAmp = 0.48;
      }
    }

    // Smoothly damp transforms onto bones
    const damp = (cur, target, speed = 10) => cur + (target - cur) * Math.min(1, dt * speed);

    this.bodyRig.position.y = damp(this.bodyRig.position.y, rigPosY, 10);
    this.bodyRig.rotation.x = damp(this.bodyRig.rotation.x, rigRotX, 9);
    this.bodyRig.rotation.y = damp(this.bodyRig.rotation.y, rigRotY, 9);
    this.bodyRig.rotation.z = damp(this.bodyRig.rotation.z, rigRotZ, 7);

    // Breathing + tummy rub squish scale on spineMidBone
    const breathScale = 1.0 + (0.025 + 0.025 * this.purrAmount) * breath + this.bellyJiggle * Math.sin(t * 22) * 0.04;
    this.spineMidBone.scale.set(breathScale, breathScale, 1.0);

    this.pelvisBone.rotation.x = damp(this.pelvisBone.rotation.x, pelvisRotX, 10);
    this.spineMidBone.rotation.x = damp(this.spineMidBone.rotation.x, spineMidRotX, 10);
    this.chestBone.rotation.x = damp(this.chestBone.rotation.x, chestRotX, 10);
    this.neckBone.rotation.x = damp(this.neckBone.rotation.x, neckRotX, 10);
    this.neckBone.rotation.y = damp(this.neckBone.rotation.y, neckRotY, 10);

    // Optional world-space head look-at when standing/sitting in room
    if (this.headLookTarget && (this.poseMode === 'stand' || this.poseMode === 'sit')) {
      const localTarget = this.neckBone.worldToLocal(this.headLookTarget.clone());
      headRotY += THREE.MathUtils.clamp(Math.atan2(localTarget.x, Math.max(0.1, localTarget.z)) * 0.65, -0.65, 0.65);
      headRotX += THREE.MathUtils.clamp(-Math.atan2(localTarget.y - 0.08, Math.max(0.1, localTarget.z)) * 0.55, -0.45, 0.45);
    }

    this.headPivot.rotation.x = damp(this.headPivot.rotation.x, headRotX, 11);
    this.headPivot.rotation.y = damp(this.headPivot.rotation.y, headRotY, 11);
    this.headPivot.rotation.z = damp(this.headPivot.rotation.z, headRotZ, 11);

    // Jaw open animation (meow, eat, or bite!)
    this.jawPivot.rotation.x = damp(this.jawPivot.rotation.x, this.mouthOpen * 0.62, 18);

    // Eyelids & Brow animation
    const closeAmt = Math.max(this.blinkAmount, this.happyEyeAmount);
    for (const e of this.eyes) {
      const targetUpperX = THREE.MathUtils.lerp(-1.12 + this.angryBrowAmount * 0.48, 0.88, closeAmt);
      const targetLowerX = THREE.MathUtils.lerp(1.12, -0.10, this.happyEyeAmount);
      e.upperLid.rotation.x = damp(e.upperLid.rotation.x, targetUpperX, 20);
      e.lowerLid.rotation.x = damp(e.lowerLid.rotation.x, targetLowerX, 16);

      // Furrowed angry/watch brow!
      e.brow.visible = this.angryBrowAmount > 0.08;
      e.brow.rotation.z = damp(e.brow.rotation.z, -e.side * this.angryBrowAmount * 0.42, 14);
      e.brow.position.y = damp(e.brow.position.y, 0.034 - this.angryBrowAmount * 0.010, 14);
    }

    // Ears (perk + independent twitch + airplane ears!)
    const twitchL = this._earTwitchTimer > 0 ? Math.sin(t * 42) * 0.22 : 0;
    const plane = this.airplaneEars;
    this.earL.rotation.z = damp(this.earL.rotation.z, this.earL.userData.baseRotZ - plane * 0.78 + twitchL, 14);
    this.earR.rotation.z = damp(this.earR.rotation.z, this.earR.userData.baseRotZ + plane * 0.78, 14);
    this.earL.rotation.x = damp(this.earL.rotation.x, this.earL.userData.baseRotX - plane * 0.38, 14);
    this.earR.rotation.x = damp(this.earR.rotation.x, this.earR.userData.baseRotX - plane * 0.38, 14);

    // Legs
    const applyLeg = (leg, arr) => {
      leg.hip.rotation.x = damp(leg.hip.rotation.x, arr[0], 14);
      leg.knee.rotation.x = damp(leg.knee.rotation.x, arr[1], 14);
      leg.ankle.rotation.x = damp(leg.ankle.rotation.x, arr[2], 14);
      leg.hip.rotation.z = damp(leg.hip.rotation.z, arr[3], 12);
    };
    applyLeg(this.legFL, legPoses.FL);
    applyLeg(this.legFR, legPoses.FR);
    applyLeg(this.legBL, legPoses.BL);
    applyLeg(this.legBR, legPoses.BR);

    // 5-Bone Sinusoidal Tail (curls adorably around hip when lying belly-up on lap!)
    const isLap = (this.poseMode === 'lap_belly' || this.poseMode === 'lap_watch' || this.poseMode === 'lap_bite');
    for (let i = 0; i < this.tailBones.length; i++) {
      const tb = this.tailBones[i];
      const pitch = i === 0 ? tailBasePitch : tailCurlPitch;
      const sideCurl = isLap ? (-0.32 - i * 0.12) : 0;
      const wag = sideCurl + Math.sin(t * tailWagSpeed - i * 0.65) * tailWagAmp * (0.45 + i * 0.22);
      tb.rotation.x = damp(tb.rotation.x, pitch, 10);
      tb.rotation.y = damp(tb.rotation.y, wag, 14);
    }
  }
}
