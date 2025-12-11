import "./style.css";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { VRMUtils, VRMLoaderPlugin } from "@pixiv/three-vrm";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// Globals
let renderer, scene, camera, controls;
let vrm = null;
let clock;
let raycaster, mouse;
let isModelHighlighted = false;
let baseColors = [];
let tooltipEl;
let currentDance = "idle";
let isHoverEnabled = true;
let isGlowEnabled = true;
let isTextVisible = false;
let isShadowsEnabled = true;


// Initialize
init();

function init() {
  const container = document.getElementById("canvas-container");
  const loadingOverlay = document.getElementById("loading-overlay");
  const progressFill = document.getElementById("progressFill");
  const loadingStatus = document.getElementById("loadingStatus");
  tooltipEl = document.getElementById("character-tooltip");
  

  // Setup UI Controls
  setupUIControls();

  // Initialize scene
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020617);
  scene.fog = new THREE.Fog(0x020617, 10, 25);

    // Calculate canvas width based on control panel
  const controlPanel = document.getElementById("control-panel");
  const panelWidth = controlPanel ? controlPanel.offsetWidth : 280; // Default width
  
  // Get available width (accounting for potential scrollbars)
  const availableWidth = window.innerWidth - panelWidth;
  const availableHeight = window.innerHeight;

  // Camera
  camera = new THREE.PerspectiveCamera(
    35,
    (container.clientWidth) / container.clientHeight,
    0.1,
    100
  );
  camera.position.set(0, 2.0, 5.5);
  console.log("camPos",camera.position);

  // Renderer
  renderer = new THREE.WebGLRenderer({ 
    antialias: true,
    alpha: true 
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;

  container.appendChild(renderer.domElement);

  // Enhanced Lighting
  setupEnhancedLighting();

  // Floor with grid
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    new THREE.MeshStandardMaterial({
      color: 0x0b1120,
      roughness: 0.8,
      metalness: 0.2,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Add grid helper
  const grid = new THREE.GridHelper(20, 20, 0x1e293b, 0x1e293b);
  grid.position.y = 0.01;
  scene.add(grid);

  // Controls
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.target.set(0, 1.5, 0);
  controls.minDistance = 1.5;
  controls.maxDistance = 10;

  // Helpers
  clock = new THREE.Clock();
  raycaster = new THREE.Raycaster();
  mouse = new THREE.Vector2();

  // Load VRM Model
  loadVRMModel(progressFill, loadingStatus, loadingOverlay);

  // Event Listeners
  renderer.domElement.addEventListener("mousemove", onPointerMove);
  renderer.domElement.addEventListener("click", onClick);
  window.addEventListener("resize", onWindowResize);
  
  // Start animation
  animate();
}


function setupUIControls() {
  // Dance Controls
  const idleBtn = document.getElementById("idleBtn");
  const hiphopBtn = document.getElementById("hiphopBtn");
  const waveBtn = document.getElementById("waveBtn");
  const resetBtn = document.getElementById("resetBtn");

  //info controls
  const orbitBtn = document.getElementById("orbitBtn");
  const zoomBtn = document.getElementById("zoomBtn");
  const panBtn = document.getElementById("panBtn");
  const interactBtn = document.getElementById("interactBtn");
  const resetCamBtn = document.getElementById("resetCamBtn");

  const danceButtons = [idleBtn, hiphopBtn, waveBtn, resetBtn];

 function activateInfoButton(btn) {
  [orbitBtn, zoomBtn, panBtn, interactBtn, resetCamBtn].forEach(b => b.classList.remove("active"));
  if (btn) btn.classList.add("active");
}
  
  danceButtons.forEach(btn => {
    if (btn) {
      btn.addEventListener("click", function() {
        // Remove active class from all buttons
        danceButtons.forEach(b => b && b.classList.remove("active"));
        // Add active to clicked button
        this.classList.add("active");
        
        // Set current dance
        if (this === idleBtn) currentDance = "idle";
        else if (this === hiphopBtn) currentDance = "hiphop";
        else if (this === waveBtn) currentDance = "wave";
        else if (this === resetBtn) {
          currentDance = "idle";
          resetPose();
        }
      });
    }
  });

  // Toggle Controls
  const hoverToggle = document.getElementById("hoverToggle");
  const glowToggle = document.getElementById("glowToggle");
  const labelsToggle = document.getElementById("labelsToggle");
  const shadowsToggle = document.getElementById("shadowsToggle");

  orbitBtn.addEventListener("click", () => {
  activateInfoButton(orbitBtn);
  controls.enableRotate = true;
  controls.enableZoom = false;
  controls.enablePan = false;
});

zoomBtn.addEventListener("click", () => {
  activateInfoButton(zoomBtn);
  controls.enableRotate = false;
  controls.enableZoom = true;
  controls.enablePan = false;

  // Optional: stronger zoom feel
  controls.zoomSpeed = 2.0;
});

panBtn.addEventListener("click", () => {
  activateInfoButton(panBtn);
  controls.enableRotate = false;
  controls.enableZoom = false;
  controls.enablePan = true;
});

interactBtn.addEventListener("click", () => {
  activateInfoButton(interactBtn);

  isModelHighlighted = !isModelHighlighted;
  if (isModelHighlighted) applyHighlight();
  else resetHighlight();
});

resetCamBtn.addEventListener("click", () => {
  activateInfoButton(resetCamBtn);

  // Reset orbit controls
  controls.enableRotate = true;
  controls.enableZoom = true;
  controls.enablePan = true;

  // Smooth camera animation
  const startPos = camera.position.clone();
  const targetPos = new THREE.Vector3(0, 2.0, 5.5);
  
  let t = 0;

  function animateReset() {
    t += 0.05;
    camera.position.lerpVectors(startPos, targetPos, t);

    if (t < 1) {
      requestAnimationFrame(animateReset);
    }
  }
  animateReset();

  // Reset camera focus
  controls.target.set(0, 1.4, 0);
  controls.update();
});

  if (hoverToggle) {
    hoverToggle.addEventListener("change", function(e) {
      isHoverEnabled = e.target.checked;
    });
  }

  if (glowToggle) {
    glowToggle.addEventListener("change", function(e) {
      isGlowEnabled = e.target.checked;
      // Reset highlight if glow is disabled
      if (!isGlowEnabled && isModelHighlighted) {
        resetHighlight();
      }
    });
  }

  if (labelsToggle) {
    labelsToggle.addEventListener("change", function(e) {
      isTextVisible = e.target.checked;
      // Toggle text labels (to be implemented)
      console.log("Text labels toggled:", isTextVisible);
    });
  }

  if (shadowsToggle) {
    shadowsToggle.addEventListener("change", function(e) {
      isShadowsEnabled = e.target.checked;
      renderer.shadowMap.enabled = isShadowsEnabled;
    });
  }
}

function setupEnhancedLighting() {
  // Ambient light
  scene.add(new THREE.AmbientLight(0xffffff, 0.3));

  // Main directional light
  const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
  dirLight.position.set(5, 8, 5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(4096, 4096);
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 50;
  dirLight.shadow.camera.left = -20;
  dirLight.shadow.camera.right = 20;
  dirLight.shadow.camera.top = 20;
  dirLight.shadow.camera.bottom = -20;
  dirLight.shadow.bias = -0.0001;
  scene.add(dirLight);

  // Rim light
  const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.8);
  rimLight.position.set(-5, 5, -5);
  scene.add(rimLight);

  // Fill light
  const fillLight = new THREE.DirectionalLight(0xf97316, 0.4);
  fillLight.position.set(-3, 4, 3);
  scene.add(fillLight);
}

function loadVRMModel(progressFill, loadingStatus, loadingOverlay) {
  const loader = new GLTFLoader();

  loader.register((parser) => new VRMLoaderPlugin(parser));

  loader.load(
    "/assets/Sample_Female.vrm",
    (gltf) => {
      vrm = gltf.userData.vrm;

      if (!vrm) {
        console.error("No VRM data found in gltf");
        hideLoading(loadingOverlay);
        return;
      }

      // Store base colors
      baseColors = [];
      vrm.scene.traverse((obj) => {
        if (!obj.isMesh) return;

        const materials = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];

        materials.forEach((mat) => {
          if (mat && mat.color) {
            baseColors.push(mat.color.clone());
          }
        });
      });

      VRMUtils.removeUnnecessaryVertices(gltf.scene);
      VRMUtils.combineSkeletons(gltf.scene);

      // Enable shadows and proper material handling
      vrm.scene.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;

          const materials = Array.isArray(obj.material)
            ? obj.material
            : [obj.material];

          obj.userData.originalMaterials = materials.map((m) => ({
            color: m.color?.clone(),
            emissive: m.emissive?.clone(),
            emissiveIntensity: m.emissiveIntensity ?? 0,
          }));
        }

        if (obj.isSkinnedMesh) {
          obj.frustumCulled = false;
        }
      });

      vrm.scene.rotation.y = Math.PI;
      vrm.scene.position.y = 0.0;

      scene.add(vrm.scene);

      // Update loading progress
      if (progressFill) progressFill.style.width = '100%';
      if (loadingStatus) loadingStatus.textContent = 'Model loaded! Finalizing...';

      setTimeout(() => {
        hideLoading(loadingOverlay);
        
        // Update status indicator
        const statusText = document.querySelector('.status-text');
        if (statusText) statusText.textContent = 'Ready';
        
        controls.target.set(0, 1.4, 0);
        controls.update();
      }, 500);

    },
    (progress) => {
      // Update loading progress
      if (progressFill && loadingStatus) {
        const percent = (progress.loaded / progress.total * 100).toFixed(0);
        progressFill.style.width = `${percent}%`;
        loadingStatus.textContent = `Loading model: ${percent}%`;
      }
    },
    (e) => {
      console.error("VRM load error:", e);
      if (loadingStatus) loadingStatus.textContent = 'Error loading model';
      if (progressFill) progressFill.style.background = '#ef4444';
      
      setTimeout(() => {
        hideLoading(loadingOverlay);
      }, 2000);
    }
  );
}

function hideLoading(loadingOverlay) {
  if (loadingOverlay) {
    loadingOverlay.style.opacity = '0';
    setTimeout(() => {
      loadingOverlay.style.display = 'none';
    }, 300);
  }
}

function resetPose() {
  if (!vrm) return;

  // Reset bone rotations
  const boneNames = [
    "hips", "spine", "chest",
    "leftUpperArm", "rightUpperArm",
    "leftLowerArm", "rightLowerArm",
    "leftUpperLeg", "rightUpperLeg"
  ];

  boneNames.forEach((name) => {
    const b = bone(name);
    if (b) b.rotation.set(0, 0, 0);
  });

  // Reset character rotation
  vrm.scene.rotation.set(0, Math.PI, 0);

  // Reset OrbitControls
  controls.target.set(0, 1.5, 0);
  controls.update();
}

const tempVec = new THREE.Vector3();

function onPointerMove(event) {
  if (!vrm || !isHoverEnabled) return;

  const rect = renderer.domElement.getBoundingClientRect();
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObject(vrm.scene, true);

  if (!hits.length) {
    tooltipEl.classList.remove("visible");
    return;
  }

  // Anchor tooltip to HEAD
  const head = vrm.humanoid?.getNormalizedBoneNode("head");
  if (!head) return;

  head.getWorldPosition(tempVec);
  tempVec.project(camera);

  const screenX = (tempVec.x * 0.5 + 0.5) * window.innerWidth;
  const screenY = (-tempVec.y * 0.5 + 0.5) * window.innerHeight;

  // Position tooltip to side
  const OFFSET_X = 120;
  const OFFSET_Y = -20;

  let x = screenX + OFFSET_X;
  let y = screenY + OFFSET_Y;

  // Flip if near screen edge
  const tooltipRect = tooltipEl.getBoundingClientRect();
  if (x + tooltipRect.width > window.innerWidth) {
    x = screenX - tooltipRect.width - OFFSET_X;
  }

if (!hits.length) {
    tooltipEl.classList.remove("visible");
    return;
}tooltipEl.classList.add("visible");
}

function onClick() {
  if (!vrm || !isGlowEnabled) return;

  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObject(vrm.scene, true);
  if (hits.length === 0) return;

  isModelHighlighted = !isModelHighlighted;
  
  if (isModelHighlighted) {
    applyHighlight();
  } else {
    resetHighlight();
  }
}

function applyHighlight() {
  if (!vrm) return;
  
  const highlightColor = new THREE.Color(0xf97316);
  
  vrm.scene.traverse((obj) => {
    if (!obj.isMesh) return;

    const materials = Array.isArray(obj.material)
      ? obj.material
      : [obj.material];

    materials.forEach((mat, index) => {
      if (!mat || !mat.color) return;
      
      // Store original if not already stored
      if (!obj.userData.originalMaterials || !obj.userData.originalMaterials[index]) {
        obj.userData.originalMaterials = obj.userData.originalMaterials || [];
        obj.userData.originalMaterials[index] = {
          color: mat.color.clone(),
          emissive: mat.emissive?.clone() || new THREE.Color(0x000000),
          emissiveIntensity: mat.emissiveIntensity || 0
        };
      }
      
      // Apply highlight
      mat.color.lerp(highlightColor, 0.6);
      if (!mat.emissive) mat.emissive = new THREE.Color(0x000000);
      mat.emissive.set(0xf97316);
      mat.emissiveIntensity = 0.35;
    });
  });
}

function resetHighlight() {
  if (!vrm) return;
  
  vrm.scene.traverse((obj) => {
    if (!obj.isMesh || !obj.userData.originalMaterials) return;

    const materials = Array.isArray(obj.material)
      ? obj.material
      : [obj.material];

    materials.forEach((mat, index) => {
      const original = obj.userData.originalMaterials?.[index];
      if (!original || !mat) return;
      
      mat.color.copy(original.color);
      if (original.emissive) mat.emissive.copy(original.emissive);
      mat.emissiveIntensity = original.emissiveIntensity;
    });
  });
  
  isModelHighlighted = false;
}

function bone(name) {
  return vrm?.humanoid?.getNormalizedBoneNode(name);
}


function updateWaveAnimation(time) {
  if (!vrm) return;

  const rUpperArm = bone("rightUpperArm");
  const rLowerArm = bone("rightLowerArm");
  const rHand = bone("rightHand");
  const head = bone("neck");
  
  // Continuous waving - no pauses
  const waveSpeed = 4; // Speed of the main wave
  const wave = Math.sin(time * waveSpeed);
  
  // Add subtle variations to make it look natural
  const slowWave = Math.sin(time * 0.5) * 0.3; // Very slow variation
  const microMovement = Math.sin(time * 10) * 0.05; // Small jitter for realism
  
  // Main continuous wave motion
  if (rUpperArm) {
    // Arm is always up and waving
    rUpperArm.rotation.x = -0.4 + slowWave * 0.1; // Arm raised with slight variation
    rUpperArm.rotation.y = -0.15 + microMovement; // Slightly forward
    rUpperArm.rotation.z = 1.0 + wave * 0.35 + slowWave * 0.1; // Continuous side-to-side wave
  }
  
  if (rLowerArm) {
    // Elbow bent at waving angle with slight variations
    rLowerArm.rotation.x = 1.2 + wave * 0.2 + microMovement * 0.5;
    rLowerArm.rotation.z = wave * 0.1; // Additional rotation
  }
  
  if (rHand) {
    // Continuous wrist movement
    rHand.rotation.x = 0.1 + wave * 0.08;
    rHand.rotation.z = wave * 0.05; // Small rotation for natural look
  }
  
  // Optional: Very subtle head movement to make it look alive
  if (head) {
    head.rotation.z = wave * 0.03; // Tiny head tilt with wave
  }
}

function updateDanceAnimation(time) {
  if (!vrm) return;

  const spine = bone("spine");
  const chest = bone("chest");
  const leftArm = bone("leftUpperArm");
  const rightArm = bone("rightUpperArm");
  const leftLeg = bone("leftUpperLeg");
  const rightLeg = bone("rightUpperLeg");

  const beat = Math.sin(time * 4.0);
  const fastBeat = Math.sin(time * 8.0);

  // Upper body groove
  if (spine) spine.rotation.y = beat * 0.25;
  if (chest) chest.rotation.z = beat * 0.2;

  const hips = bone("hips");
  if (hips) hips.rotation.x = Math.abs(beat) * 0.05;

  // Arms dancing
  if (leftArm) leftArm.rotation.z = 0.8 + fastBeat * 0.4;
  if (rightArm) rightArm.rotation.z = -0.8 - fastBeat * 0.4;

  // Legs
  if (leftLeg) leftLeg.rotation.x = Math.max(0, -beat) * 0.35;
  if (rightLeg) rightLeg.rotation.x = Math.max(0, beat) * 0.35;
}

function updateRotateAnimation(delta) {
  if (!vrm) return;
  vrm.scene.rotation.y += delta * 1.5;
}

function updateIdle(time) {
  if (!vrm) return;
  
  // Subtle breathing animation
  const chest = bone("chest");
  if (chest) {
    chest.rotation.x = Math.sin(time * 0.5) * 0.02;
  }
}

function animate() {
  requestAnimationFrame(animate);

  const delta = clock.getDelta();
  const elapsed = clock.getElapsedTime();

  if (vrm) {
    vrm.update(delta);

    switch (currentDance) {
      case "hiphop":
        updateDanceAnimation(elapsed);
        break;
      case "wave":
        updateWaveAnimation(elapsed);
        break;
      case "idle":
      default:
        updateIdle(elapsed);
        break;
    }
  }

  controls.update();
  renderer.render(scene, camera);
}

function onWindowResize() {
  const container = document.getElementById("canvas-container");

  const width = container.clientWidth;
  const height = container.clientHeight;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  renderer.setSize(width, height);
}
