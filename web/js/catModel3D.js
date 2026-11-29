import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/addons/GLTFLoader.js';

// Shared GLB loader & breed texture cache so switching cats is instant!
const gltfLoader = new GLTFLoader();
const texLoader = new THREE.TextureLoader();
const _breedTexCache = new Map();

function getBreedUvTexture(breedId) {
  if (_breedTexCache.has(breedId)) return _breedTexCache.get(breedId);
  const tex = texLoader.load(`art/cat3d/${breedId}_uv.jpg`);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  _breedTexCache.set(breedId, tex);
  return tex;
}

export class RealisticCat3D {
  constructor(breed) {
    this.breed = breed;
    this.root = new THREE.Group();
    this.modelPivot = new THREE.Group();
    this.root.add(this.modelPivot);

    this.hitMeshes = [];
    this.poseMode = 'sit'; // 'walk' | 'trot' | 'sit' | 'groom' | 'eat' | 'jump' | 'lap_belly'
    this.headLookTarget = null;
    this.happyEyeAmount = 0;
    this.angryBrowAmount = 0;
    this.airplaneEars = 0;
    this.mouthOpen = 0;
    this.purrAmount = 0;

    this.loaded = false;
    this.mixer = null;
    this.groomAction = null;
    this.bones = {};
    this.restQuats = {};
    this.restPos = {};
    this.walkPhase = 0;
    this.elapsed = 0;
    this.blinkTimer = 0;
    this.nextBlinkAt = 2.4;

    // Immediate invisible raycast hitbox so tapping works right away
    const hitBody = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBody.position.set(0, 0.22, 0);
    hitBody.userData.zone = 'belly';
    this.root.add(hitBody);
    this.hitMeshes.push(hitBody);

    this._loadModel();
  }

  _loadModel() {
    const uvTex = getBreedUvTexture(this.breed.id);
    gltfLoader.load('models/an_animated_cat.glb', (gltf) => {
      const scene = gltf.scene;
      scene.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.frustumCulled = false;

          const mat = obj.material ? obj.material.clone() : null;
          if (mat) {
            if (mat.name === 'Material_81' || mat.name === 'Material_105') {
              mat.map = uvTex;
              mat.roughness = this.breed.isHairless ? 0.62 : 0.76;
              mat.metalness = 0.0;
              mat.needsUpdate = true;
            } else if (mat.name === 'Material_93') {
              mat.transparent = true;
              mat.alphaTest = 0.14;
              mat.side = THREE.DoubleSide;
              mat.depthWrite = false;
              mat.needsUpdate = true;
            }
            obj.material = mat;
          }
          obj.userData.zone = 'belly';
          this.hitMeshes.push(obj);
        }
        if (obj.isBone) {
          this.bones[obj.name] = obj;
          this.restQuats[obj.name] = obj.quaternion.clone();
          this.restPos[obj.name] = obj.position.clone();
        }
      });

      // Setup built-in grooming animation FIRST so SkinnedMesh pose & bounding box are exact!
      this.mixer = new THREE.AnimationMixer(scene);
      if (gltf.animations && gltf.animations[0]) {
        this.groomAction = this.mixer.clipAction(gltf.animations[0]);
        this.groomAction.play();
        this.mixer.setTime(0.35);
      }

      // Measure posed scene in pure local space (before adding to modelPivot) so cat stands squarely at (0, 0, 0)!
      scene.rotation.y = -Math.PI * 0.5;
      scene.updateMatrixWorld(true);
      const rawBox = new THREE.Box3().setFromObject(scene);
      const rawSize = rawBox.getSize(new THREE.Vector3());
      const normScale = 0.58 / Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
      scene.scale.setScalar(normScale);
      scene.updateMatrixWorld(true);

      const finalBox = new THREE.Box3().setFromObject(scene);
      const finalCenter = finalBox.getCenter(new THREE.Vector3());
      scene.position.set(-finalCenter.x, -finalBox.min.y + 0.01, -finalCenter.z);

      this._debugInfo = {
        rawMin: rawBox.min.toArray(), rawMax: rawBox.max.toArray(),
        rawSize: rawSize.toArray(), normScale,
        finalMin: finalBox.min.toArray(), finalMax: finalBox.max.toArray(),
        scenePos: scene.position.toArray()
      };
      this.modelPivot.add(scene);
      window.__cat3DInst = this;
      this.loaded = true;
    }, undefined, (err) => {
      console.error('[RealisticCat3D] Failed to load GLB:', err);
    });
  }

  setIrisMode(_mode) {
    // Eye color & eyelids are handled via 63-bone eyelid rig + high-res iris UV
  }

  setBreed(breed) {
    this.breed = breed;
    const uvTex = getBreedUvTexture(breed.id);
    this.modelPivot.traverse((obj) => {
      if (obj.isMesh && obj.material && (obj.material.name === 'Material_81' || obj.material.name === 'Material_105')) {
        obj.material.map = uvTex;
        obj.material.roughness = breed.isHairless ? 0.62 : 0.76;
        obj.material.needsUpdate = true;
      }
    });
  }

  update(dt, _now) {
    if (!this.loaded || !this.mixer) return;
    const safeDt = Number.isFinite(dt) ? dt : 0.016;
    this.elapsed += safeDt;
    const t = this.elapsed;

    // 1. Advance or hold built-in realistic grooming animation
    if (this.poseMode === 'groom') {
      this.mixer.update(dt * 0.92);
    } else if (this.poseMode === 'sit') {
      // Gentle breathing idle on sitting frame
      this.mixer.setTime(0.35 + Math.sin(t * 1.1) * 0.12);
    } else if (this.poseMode === 'eat') {
      // Hold attentive sitting frame while licking Churu
      this.mixer.setTime(0.25);
    } else if (this.poseMode === 'walk' || this.poseMode === 'trot') {
      this.mixer.setTime(0.12);
    } else if (this.poseMode === 'jump') {
      this.mixer.setTime(0.08);
    } else {
      this.mixer.update(dt * 0.25);
    }

    // 2. Expressive 63-bone procedural layering (head lift, tail wag, ears, jaw/tongue, walking bounce!)
    const b = this.bones;
    const neck = b['j_neck_1_07_18'];
    const head = b['j_head_08_19'];
    const jaw = b['j_jaw_09_20'];
    const tongue1 = b['j_tongue_back_010_21'];
    const tongue2 = b['j_tongue_mid_011_22'];
    const tongue3 = b['j_tongue_tip_012_23'];
    const earL = b['j_l_ear_020_31'];
    const earR = b['j_r_ear_027_38'];
    const lidUL = b['j_l_upper_eyelid_015_26'];
    const lidUR = b['j_r_upper_eyelid_022_33'];
    const spine2 = b['j_spine_2_03_14'];
    const spine3 = b['j_spine_3_04_15'];
    const lHum = b['j_l_humerous_031_42'];
    const rHum = b['j_r_humerous_037_48'];
    const lElbow = b['j_l_elbow_032_43'];
    const rElbow = b['j_r_elbow_038_49'];
    const lFem = b['j_l_femur_050_61'];
    const rFem = b['j_r_femur_055_66'];

    // Reset dynamic pivot transforms
    let pivotY = 0;
    let pivotPitch = 0;
    let pivotRoll = 0;

    if (this.poseMode === 'walk' || this.poseMode === 'trot') {
      const spd = this.poseMode === 'trot' ? 11.5 : 6.8;
      this.walkPhase += dt * spd;
      const s = Math.sin(this.walkPhase);
      const c = Math.cos(this.walkPhase);

      // Lively realistic cat stride & body bounce
      pivotY = Math.abs(s) * (this.poseMode === 'trot' ? 0.032 : 0.016);
      pivotPitch = -0.14 + c * 0.05;
      pivotRoll = s * 0.04;

      // Lift head alertly while walking/trotting!
      if (neck) neck.rotation.z += 0.36;
      if (head) head.rotation.z += 0.42;

      // Uncurl spine slightly & swing all 4 legs in alternating quadruped gait
      if (spine2) spine2.rotation.z -= 0.16;
      if (spine3) spine3.rotation.z -= 0.14;
      const amp = this.poseMode === 'trot' ? 0.48 : 0.32;
      if (lHum) lHum.rotation.z += s * amp;
      if (rHum) rHum.rotation.z -= s * amp;
      if (lElbow) lElbow.rotation.z += Math.max(0, -s) * 0.35;
      if (rElbow) rElbow.rotation.z += Math.max(0, s) * 0.35;
      if (lFem) lFem.rotation.z -= s * amp * 0.85;
      if (rFem) rFem.rotation.z += s * amp * 0.85;
    } else if (this.poseMode === 'sit') {
      // Lift head gracefully to look up at you (Nintendogs eye contact!)
      if (neck) neck.rotation.z += 0.34 + Math.sin(t * 1.4) * 0.03;
      if (head) {
        head.rotation.z += 0.42;
        head.rotation.x += Math.sin(t * 0.9) * 0.08;
      }
    } else if (this.poseMode === 'eat') {
      // Happy rhythmic Churu licking! Lift head toward the Churu stick + wiggle 3-bone pink tongue!
      const lick = Math.sin(t * 13.5);
      const lickPos = Math.max(0, lick);
      if (neck) neck.rotation.z += 0.36 + lick * 0.06;
      if (head) head.rotation.z += 0.44 + lick * 0.08;
      if (jaw) jaw.rotation.z -= 0.12 + lickPos * 0.24;
      if (tongue1) tongue1.rotation.z -= 0.15 + lickPos * 0.30;
      if (tongue2) tongue2.rotation.z -= 0.10 + lickPos * 0.28;
      if (tongue3) tongue3.rotation.z -= 0.12 + lickPos * 0.32;
      // Happy squinted eyes while eating Churu!
      if (lidUL) lidUL.rotation.z += 0.32;
      if (lidUR) lidUR.rotation.z += 0.32;
    } else if (this.poseMode === 'jump') {
      pivotPitch = -0.32;
      if (neck) neck.rotation.z += 0.35;
      if (head) head.rotation.z += 0.35;
      if (lHum) lHum.rotation.z += 0.55;
      if (rHum) rHum.rotation.z += 0.55;
      if (lFem) lFem.rotation.z -= 0.55;
      if (rFem) rFem.rotation.z -= 0.55;
    }

    // Gentle breathing scale on spine + realistic 6-bone tail swish!
    const breath = Math.sin(t * 2.4) * 0.012;
    this.modelPivot.position.y = pivotY;
    this.modelPivot.rotation.x = pivotPitch;
    this.modelPivot.rotation.z = pivotRoll;
    this.modelPivot.scale.set(1 + breath, 1 + breath * 0.7, 1);

    const tailAmp = (this.poseMode === 'trot' || this.poseMode === 'eat') ? 0.22 : 0.13;
    const tailFreq = (this.poseMode === 'trot' || this.poseMode === 'eat') ? 4.8 : 2.3;
    for (let i = 1; i <= 6; i++) {
      const tb = b[`j_tail_${i}_0${42 + i}_${53 + i}`];
      if (tb) {
        tb.rotation.y += Math.sin(t * tailFreq - i * 0.45) * tailAmp;
        if (this.poseMode === 'trot') tb.rotation.z += 0.12; // happy upright tail!
      }
    }

    // Natural ear twitches
    const earTwitch = Math.sin(t * 3.1) > 0.94 ? Math.sin(t * 28) * 0.16 : 0;
    if (earL) earL.rotation.z += earTwitch;
    if (earR) earR.rotation.z -= earTwitch * 0.7;

    // Periodic natural eye blink
    this.nextBlinkAt -= dt;
    if (this.nextBlinkAt <= 0) {
      this.blinkTimer = 0.16;
      this.nextBlinkAt = 2.6 + Math.random() * 3.4;
    }
    if (this.blinkTimer > 0) {
      this.blinkTimer = Math.max(0, this.blinkTimer - dt);
      const bAmt = Math.sin((this.blinkTimer / 0.16) * Math.PI) * 0.52;
      if (lidUL) lidUL.rotation.z += bAmt;
      if (lidUR) lidUR.rotation.z += bAmt;
    }
  }
}

export { RealisticCat3D as Cat3D };
export function createCatModel3D(breed) {
  return new RealisticCat3D(breed);
}
