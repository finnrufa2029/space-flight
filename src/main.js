// Three.js Endless Space Runner Game
import * as THREE from 'three';

// --- Constants ---
const SPACESHIP_SPEED = 0.5;
const BOOST_MULTIPLIER = 2;
const ASTEROID_SPEED = 0.3;
const SPAWN_DISTANCE = 100;
const DESPAWN_DISTANCE = 20;
const COLLISION_DISTANCE = 2.5;
const ACCELERATION = 0.95;
const STAR_COUNT = 10000;
const STARFIELD_SIZE = 2000;

// --- Scene Setup ---
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x000033, 0.008);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 5, 15);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000011);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('app').appendChild(renderer.domElement);

// --- Lights ---
scene.add(new THREE.AmbientLight(0x404040, 1.2));
const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
dirLight.position.set(10, 20, 10);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 1024;
dirLight.shadow.mapSize.height = 1024;
dirLight.shadow.camera.near = 1;
dirLight.shadow.camera.far = 50;
scene.add(dirLight);

// --- Starfield ---
const starGeometry = new THREE.BufferGeometry();
const starPositions = new Float32Array(STAR_COUNT * 3);
for (let i = 0; i < STAR_COUNT; i++) {
  starPositions[i * 3] = (Math.random() - 0.5) * STARFIELD_SIZE;
  starPositions[i * 3 + 1] = (Math.random() - 0.5) * STARFIELD_SIZE;
  starPositions[i * 3 + 2] = (Math.random() - 0.5) * STARFIELD_SIZE;
}
starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
const starMaterial = new THREE.PointsMaterial({ color: 0x00ffff, size: 0.7 });
const starfield = new THREE.Points(starGeometry, starMaterial);
scene.add(starfield);

// --- Spaceship ---
const spaceship = new THREE.Group();
// Cone body
const body = new THREE.Mesh(
  new THREE.ConeGeometry(1, 4, 8),
  new THREE.MeshPhongMaterial({ color: 0x2222ff, emissive: 0x1111ff, shininess: 80 })
);
body.castShadow = true;
spaceship.add(body);
// Box wings
const wingMaterial = new THREE.MeshPhongMaterial({ color: 0x00ffff, emissive: 0x00ffff });
const leftWing = new THREE.Mesh(new THREE.BoxGeometry(4, 0.2, 2), wingMaterial);
leftWing.position.set(-2.5, 0, 0);
spaceship.add(leftWing);
const rightWing = new THREE.Mesh(new THREE.BoxGeometry(4, 0.2, 2), wingMaterial);
rightWing.position.set(2.5, 0, 0);
spaceship.add(rightWing);
// Cylinder engines
const engineMaterial = new THREE.MeshPhongMaterial({ color: 0x333333, emissive: 0x00ffff });
const engine1 = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 1, 16), engineMaterial);
engine1.position.set(-0.7, -2, 0.7);
engine1.rotation.x = Math.PI / 2;
spaceship.add(engine1);
const engine2 = engine1.clone();
engine2.position.set(0.7, -2, 0.7);
spaceship.add(engine2);
// Engine lights
const engineLight1 = new THREE.PointLight(0x00ffff, 1, 5);
engineLight1.position.copy(engine1.position);
spaceship.add(engineLight1);
const engineLight2 = new THREE.PointLight(0x00ffff, 1, 5);
engineLight2.position.copy(engine2.position);
spaceship.add(engineLight2);
spaceship.position.set(0, 0, 0);
scene.add(spaceship);

// --- Game State ---
let velocity = { x: 0, y: 0 };
let boost = false;
let health = 100;
let score = 0;
let gameOver = false;
let asteroidPool = [];
let asteroidSpawnTimer = 0;
let flashTimer = 0;

// --- UI Elements ---
const scoreEl = document.getElementById('score');
const healthEl = document.getElementById('health');
const gameOverEl = document.getElementById('game-over');
const finalScoreEl = document.getElementById('final-score');

// --- Keyboard Controls ---
const keys = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space') boost = true;
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'Space') boost = false;
});

// --- Asteroid System ---
function createAsteroid() {
  const size = 1 + Math.random() * 2;
  const geometry = new THREE.IcosahedronGeometry(size, 1);
  // Vertex displacement for irregular shape
  for (let i = 0; i < geometry.attributes.position.count; i++) {
    const v = geometry.attributes.position;
    v.setXYZ(i,
      v.getX(i) + (Math.random() - 0.5) * 0.5,
      v.getY(i) + (Math.random() - 0.5) * 0.5,
      v.getZ(i) + (Math.random() - 0.5) * 0.5
    );
  }
  geometry.computeVertexNormals();
  const material = new THREE.MeshPhongMaterial({ color: 0x888888, flatShading: true });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.position.set(
    (Math.random() - 0.5) * 50,
    (Math.random() - 0.5) * 30,
    -SPAWN_DISTANCE
  );
  mesh.rotationSpeed = {
    x: (Math.random() - 0.5) * 0.02,
    y: (Math.random() - 0.5) * 0.02,
    z: (Math.random() - 0.5) * 0.02
  };
  mesh.size = size;
  return mesh;
}

function spawnAsteroid() {
  const asteroid = createAsteroid();
  scene.add(asteroid);
  asteroidPool.push(asteroid);
}

function updateAsteroids(delta) {
  for (let i = asteroidPool.length - 1; i >= 0; i--) {
    const asteroid = asteroidPool[i];
    asteroid.position.z += ASTEROID_SPEED * delta * 60;
    asteroid.rotation.x += asteroid.rotationSpeed.x * delta * 60;
    asteroid.rotation.y += asteroid.rotationSpeed.y * delta * 60;
    asteroid.rotation.z += asteroid.rotationSpeed.z * delta * 60;
    // Despawn
    if (asteroid.position.z > DESPAWN_DISTANCE) {
      scene.remove(asteroid);
      asteroidPool.splice(i, 1);
    }
  }
}

// --- Collision Detection ---
function checkCollisions() {
  for (let i = asteroidPool.length - 1; i >= 0; i--) {
    const asteroid = asteroidPool[i];
    const dx = asteroid.position.x - spaceship.position.x;
    const dy = asteroid.position.y - spaceship.position.y;
    const dz = asteroid.position.z - spaceship.position.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist < COLLISION_DISTANCE + asteroid.size * 0.5) {
      // Collision!
      health -= 20;
      flashTimer = 0.2;
      asteroid.position.z = DESPAWN_DISTANCE + 1; // Remove asteroid
      score = Math.max(0, score - 10);
      updateUI();
      if (health <= 0) {
        health = 0;
        endGame();
      }
    } else if (asteroid.position.z > spaceship.position.z && !asteroid.scored) {
      score += 10;
      asteroid.scored = true;
      updateUI();
    }
  }
}

// --- UI Update ---
function updateUI() {
  scoreEl.textContent = score;
  healthEl.textContent = health;
  if (health > 60) {
    healthEl.style.color = '#fff';
  } else if (health > 30) {
    healthEl.style.color = '#ff9900';
  } else {
    healthEl.style.color = '#ff2222';
  }
}

function endGame() {
  gameOver = true;
  gameOverEl.style.display = 'flex';
  finalScoreEl.textContent = score;
}

// --- Game Loop ---
const clock = new THREE.Clock();
function animate() {
  if (gameOver) return;
  const delta = clock.getDelta();

  // Starfield parallax
  starfield.rotation.y += 0.0002 * delta * 60;

  // Spaceship movement
  let moveX = 0, moveY = 0;
  if (keys['ArrowLeft'] || keys['KeyA']) moveX -= 1;
  if (keys['ArrowRight'] || keys['KeyD']) moveX += 1;
  if (keys['ArrowUp'] || keys['KeyW']) moveY += 1;
  if (keys['ArrowDown'] || keys['KeyS']) moveY -= 1;

  let speed = SPACESHIP_SPEED * (boost ? BOOST_MULTIPLIER : 1);
  velocity.x = velocity.x * ACCELERATION + moveX * speed * (1 - ACCELERATION);
  velocity.y = velocity.y * ACCELERATION + moveY * speed * (1 - ACCELERATION);

  spaceship.position.x += velocity.x;
  spaceship.position.y += velocity.y;

  // Constrain within bounds
  spaceship.position.x = Math.max(-25, Math.min(25, spaceship.position.x));
  spaceship.position.y = Math.max(-15, Math.min(15, spaceship.position.y));

  // Spaceship tilt
  spaceship.rotation.z = -velocity.x * 0.2;
  spaceship.rotation.x = velocity.y * 0.1;

  // Asteroids
  asteroidSpawnTimer -= delta;
  let spawnRate = Math.max(0.02, 0.05 - score * 0.0001);
  if (asteroidSpawnTimer <= 0) {
    spawnAsteroid();
    asteroidSpawnTimer = spawnRate;
  }
  updateAsteroids(delta);
  checkCollisions();

  // Flash red on collision
  if (flashTimer > 0) {
    renderer.setClearColor(0x330000);
    flashTimer -= delta;
  } else {
    renderer.setClearColor(0x000011);
  }

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

// --- Window Resize ---
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Start Game ---
updateUI();
gameOverEl.style.display = 'none';
animate();
