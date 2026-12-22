// Samplia · Navidad 2026 · «Le hemos copiado una idea»
// Máquina 3D (GLB exportado de Blender) que aterriza, gira con el scroll, suelta regalos y se puede jugar.
// three.js 0.170 va empaquetado en vendor/three-samplia.js (sin depender de ningún CDN)
const { THREE, GLTFLoader, RoomEnvironment, mergeGeometries } = window.SAMPLIA3D;

const REDUCIR = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s) => document.querySelector(s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const rnd = (a, b) => a + Math.random() * (b - a);
// generador determinista para el reparto con scroll (siempre el mismo dibujo)
let seed = 2412;
const srnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + ((seed - 1) / 2147483646) * (b - a); };

// ---------------------------------------------------------------- escena
const canvas = $("#escena");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
const camTarget = new THREE.Vector3(0, 1.45, 0);

scene.add(new THREE.HemisphereLight(0xffffff, 0xf1d8de, 1.1));
const sol = new THREE.DirectionalLight(0xffffff, 2.2);
sol.position.set(4, 9, 7);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
Object.assign(sol.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
sol.shadow.bias = -0.0004;
sol.shadow.radius = 6;
scene.add(sol);

// "escenario": se desplaza a izquierda/derecha según la maquetación; dentro, la máquina gira
const escenario = new THREE.Group();
scene.add(escenario);
const pivote = new THREE.Group();          // gira con el scroll
escenario.add(pivote);
const suelo = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.17 }));
suelo.rotation.x = -Math.PI / 2;
suelo.receiveShadow = true;
escenario.add(suelo);

// luz cálida en la boca de salida (se enciende al repartir)
const luzSalida = new THREE.PointLight(0xffe7d6, 0, 3, 1.5);
pivote.add(luzSalida);

// ---------------------------------------------------------------- nieve
function texturaCopo() {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d"); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.45, "rgba(255,255,255,.85)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const N_COPOS = REDUCIR ? 250 : 900;
const coposPos = new Float32Array(N_COPOS * 3);
const coposVel = new Float32Array(N_COPOS);
for (let i = 0; i < N_COPOS; i++) {
  coposPos.set([rnd(-9, 9), rnd(0, 10), rnd(-7, 5)], i * 3);
  coposVel[i] = rnd(0.25, 0.7);
}
const coposGeo = new THREE.BufferGeometry();
coposGeo.setAttribute("position", new THREE.BufferAttribute(coposPos, 3));
const copos = new THREE.Points(coposGeo, new THREE.PointsMaterial({
  size: 0.07, map: texturaCopo(), transparent: true, depthWrite: false, color: 0xffffff, opacity: 0.95,
}));
// sobre fondo blanco la nieve blanca no se ve: un toque rosado del manual
copos.material.color.set("#f6c7d2");
scene.add(copos);

// ---------------------------------------------------------------- estado
let maquina, gorro, remate, plantillas = {}, listo = false;
const SALIDA = new THREE.Vector3(-0.075, 0.56, 0.62);    // boca de salida (coordenadas de la máquina)
const ESCALA_REGALO = 2.0;
const G = -9.8;

// ---------------------------------------------------------------- carga del GLB
const manager = new THREE.LoadingManager();
// En la versión empaquetada (index.html) el modelo viaja dentro de la página
const URL_GLB = window.SAMPLIA_GLB || "assets/maquina_samplia_navidad.glb";
new GLTFLoader(manager).load(URL_GLB, (gltf) => {
  const raiz = gltf.scene;
  raiz.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  maquina = raiz.getObjectByName("Maquina_Samplia");
  gorro = maquina.getObjectByName("Gorro_PapaNoel");
  maquina.traverse((o) => { if (o.isMesh && o.material.name === "Remate_nieve") remate = o.material; });
  pivote.add(maquina);
  luzSalida.position.copy(SALIDA).add(new THREE.Vector3(0, 0.05, 0.35));
  for (const [clave, nombre] of [["blanco", "Regalo_LazoBlanco"], ["dorado", "Regalo_LazoDorado"]]) {
    plantillas[clave] = fusionar(raiz.getObjectByName(nombre));
  }
  prepararReparto();
  listo = true;
  inicioIntro = performance.now() / 1000;
  $("#cargando").classList.add("fuera");
}, (xhr) => {
  if (xhr.total) $("#carga-pct").textContent = Math.round((xhr.loaded / xhr.total) * 100) + " %";
}, (err) => {
  console.error(err);
  $("#cargando p").textContent = "No se ha podido cargar la máquina. Recarga la página o revisa la conexión.";
});

// Une todas las piezas de un regalo en una malla por material (menos llamadas de dibujo)
function fusionar(obj) {
  obj.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert();
  const grupos = new Map();
  obj.traverse((m) => {
    if (!m.isMesh) return;
    const g = m.geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k);
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    const lista = grupos.get(m.material) || []; lista.push(g); grupos.set(m.material, lista);
  });
  const out = new THREE.Group();
  for (const [mat, geos] of grupos) {
    const usaUV = !!mat.map;
    for (const g of geos) {
      if (!usaUV && g.attributes.uv) g.deleteAttribute("uv");
      if (usaUV && !g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    out.add(mesh);
  }
  obj.removeFromParent();
  return out;
}
function nuevoRegalo(tipo) {
  const r = plantillas[tipo].clone();
  r.scale.setScalar(ESCALA_REGALO);
  r.userData.tipo = tipo;
  escenario.add(r);
  return r;
}

// ---------------------------------------------------------------- regalos con física (intro y juego)
const vivos = [];   // {obj, v, w, enSuelo, rebotes, atrapado, t}
function lanzar(tipo, opts = {}) {
  const obj = nuevoRegalo(tipo);
  const p = SALIDA.clone();
  p.applyAxisAngle(new THREE.Vector3(0, 1, 0), pivote.rotation.y);
  obj.position.copy(p);
  obj.quaternion.setFromEuler(new THREE.Euler(rnd(-1, 1), rnd(0, 6.28), rnd(-1, 1)));
  const v = opts.v || new THREE.Vector3(rnd(-1.7, 1.7), rnd(4.8, 6.6), rnd(1.1, 1.9));
  const w = new THREE.Vector3(rnd(-6, 6), rnd(-6, 6), rnd(-6, 6));
  const r = { obj, v, w, enSuelo: false, rebotes: 0, atrapado: false, t: 0 };
  vivos.push(r);
  pulso = 1;
  gorroImpulso += 0.09;
  if (vivos.length > 60) quitar(vivos[0]);
  return r;
}
function quitar(r) {
  r.obj.removeFromParent();
  vivos.splice(vivos.indexOf(r), 1);
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
function fisica(dt) {
  for (const r of [...vivos]) {
    r.t += dt;
    if (r.atrapado) {             // animación de "atrapado": sube, crece y desaparece
      r.obj.scale.multiplyScalar(1 + dt * 4);
      r.obj.position.y += dt * 2;
      if (r.t > 0.35) quitar(r);
      continue;
    }
    if (r.enSuelo) continue;
    r.v.y += G * dt;
    r.obj.position.addScaledVector(r.v, dt);
    _q.setFromEuler(_e.set(r.w.x * dt, r.w.y * dt, r.w.z * dt));
    r.obj.quaternion.premultiply(_q);
    if (r.obj.position.y <= 0) {
      r.obj.position.y = 0;
      if (r.rebotes < 1 && r.v.y < -2) {
        r.v.y *= -0.32; r.v.x *= 0.5; r.v.z *= 0.5; r.w.multiplyScalar(0.4); r.rebotes++;
      } else {
        r.enSuelo = true;
        // se asienta plano, conservando el giro en Y
        _e.setFromQuaternion(r.obj.quaternion, "YXZ");
        r.obj.quaternion.setFromEuler(new THREE.Euler(0, _e.y, 0, "YXZ"));
        if (juego.activo && !r.contado) { r.contado = true; }
      }
    }
  }
}

// ---------------------------------------------------------------- reparto final con scroll (determinista)
const reparto = [];
function prepararReparto() {
  const N = 30;
  for (let i = 0; i < N; i++) {
    const tipo = srnd(0, 1) < 0.3 ? "dorado" : "blanco";
    const obj = nuevoRegalo(tipo);
    obj.visible = false;
    const ang = srnd(-1.25, 1.25);
    const rad = srnd(1.2, 3.4);
    const destino = new THREE.Vector3(SALIDA.x + Math.sin(ang) * rad, 0, SALIDA.z + Math.cos(ang) * rad * 0.8);
    const T = srnd(0.75, 1.15);
    const v = destino.clone().sub(SALIDA).sub(new THREE.Vector3(0, 0.5 * G * T * T, 0)).divideScalar(T);
    reparto.push({
      obj, destino, T, v, ini: (i / N) * 0.72,
      eje: new THREE.Vector3(srnd(-1, 1), srnd(-1, 1), srnd(-1, 1)).normalize(), giro: srnd(5, 11),
      yaw: srnd(-0.8, 0.8),
    });
  }
}
const _p = new THREE.Vector3();
function actualizarReparto(prog, visible) {
  for (const r of reparto) {
    const tau = (prog - r.ini) * 2.6;            // segundos "virtuales" de vuelo
    if (!visible || tau <= 0) { r.obj.visible = false; continue; }
    r.obj.visible = true;
    if (tau < r.T) {
      _p.copy(SALIDA).addScaledVector(r.v, tau); _p.y += 0.5 * G * tau * tau;
      r.obj.position.copy(_p);
      r.obj.quaternion.setFromAxisAngle(r.eje, r.giro * tau);
    } else {
      r.obj.position.copy(r.destino);
      r.obj.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r.yaw);
    }
  }
}

// ---------------------------------------------------------------- maquetación responsive
let movil = false;
function maquetar() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  movil = w < 820;
  const vertical = camera.aspect < 0.8;
  camera.fov = vertical ? 40 : 32;
  camera.updateProjectionMatrix();
}
addEventListener("resize", maquetar);
maquetar();

// ---------------------------------------------------------------- scroll
const historia = $("#historia"), secReparto = $("#reparto"), secJuego = $("#juego");
function progreso(el, iniVh, finVh) {
  const r = el.getBoundingClientRect(), h = innerHeight;
  return clamp((h * iniVh - r.top) / (r.height - h * (1 - finVh) + h * (iniVh - finVh) + 1e-6));
}
const tarjetas = document.querySelectorAll(".tarjeta");
const io = new IntersectionObserver((ents) => ents.forEach((e) => e.isIntersecting && e.target.classList.add("visible")), { threshold: 0.25 });
tarjetas.forEach((t) => io.observe(t));

// ---------------------------------------------------------------- intro: aterriza y se activa
let inicioIntro = 0, introGiftsLanzados = 0, pulso = 0, gorroImpulso = 0, gorroAng = 0, gorroVel = 0, temblor = 0;
function intro(t) {
  if (REDUCIR) return { y: 0, sq: 1 };
  const caida = 1.05;
  if (t < caida) { const k = t / caida; return { y: 8 * (1 - k * k), sq: 1.04 }; }
  const tt = t - caida;
  if (tt < 0.5) {                                   // aterrizaje: aplastamiento y rebote
    if (!intro.golpe) { intro.golpe = true; gorroImpulso += 0.5; soplo(); }
    const sq = 1 - 0.09 * Math.exp(-tt * 9) * Math.cos(tt * 28);
    return { y: 0, sq };
  }
  // activación: se enciende y empieza a repartir
  const tl = tt - 0.75;
  if (tl > 0 && introGiftsLanzados < 6 && tl > introGiftsLanzados * 0.28) {
    const lado = introGiftsLanzados % 2 ? 1 : -1;
    lanzar(introGiftsLanzados % 3 === 2 ? "dorado" : "blanco", {
      v: new THREE.Vector3(lado * rnd(0.35, 1.1), rnd(3.4, 4.2), rnd(0.9, 1.6)),
    });
    introGiftsLanzados++;
  }
  return { y: 0, sq: 1 };
}
// nube de nieve al aterrizar
function soplo() {
  for (let i = 0; i < N_COPOS; i += 4) {
    const a = rnd(0, Math.PI * 2), d = rnd(0.6, 2.2);
    coposPos[i * 3] = escenario.position.x + Math.cos(a) * d;
    coposPos[i * 3 + 1] = rnd(0, 0.8);
    coposPos[i * 3 + 2] = Math.sin(a) * d;
    coposVel[i] = -rnd(0.8, 2.2);   // suben un momento y vuelven a caer
  }
}

// ---------------------------------------------------------------- juego
const juego = { activo: false, fin: 0, puntos: 0, atrapados: 0, ultimo: 0 };
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
function empezar() {
  for (const r of [...vivos]) quitar(r);
  Object.assign(juego, { activo: true, fin: performance.now() / 1000 + 30, puntos: 0, atrapados: 0 });
  document.body.classList.add("jugando");
  $("#hud").hidden = false; $("#juego-ayuda").hidden = false; $("#resultado").hidden = true;
  secJuego.scrollIntoView({ behavior: REDUCIR ? "auto" : "smooth", block: "start" });
  actualizarHUD();
}
function terminar() {
  juego.activo = false;
  document.body.classList.remove("jugando");
  $("#juego-ayuda").hidden = true;
  const p = juego.puntos;
  const [titulo, texto] =
    p >= 35 ? ["Nivel Papá Noel", `${p} puntos. Ya está: sabes de sampling. Te esperamos en Samplia para la campaña de 2027.`]
    : p >= 20 ? ["Jefe de reparto del Polo Norte", `${p} puntos. Producto adecuado, persona adecuada. Te falta solo la barba.`]
    : p >= 8 ? ["Elfo senior de logística", `${p} puntos. Buen ritmo de entrega. Con un poco más de segmentación, llegas a todos.`]
    : ["Elfo en prácticas", `${p} puntos. Todo el mundo empieza por algún sitio. Incluso él, en el siglo IV.`];
  $("#res-titulo").textContent = titulo; $("#res-texto").textContent = texto;
  $("#resultado").hidden = false;
}
function actualizarHUD() {
  $("#hud-tiempo").textContent = Math.max(0, Math.ceil(juego.fin - performance.now() / 1000));
  $("#hud-puntos").textContent = juego.puntos;
  $("#hud-atrapados").textContent = juego.atrapados;
}
function flotante(x, y, txt, oro) {
  const d = document.createElement("div");
  d.className = "flotante" + (oro ? " oro" : ""); d.textContent = txt;
  d.style.left = x + "px"; d.style.top = y + "px";
  $("#flotantes").appendChild(d); setTimeout(() => d.remove(), 900);
}
$("#btn-empezar").addEventListener("click", empezar);
$("#btn-otra").addEventListener("click", empezar);

const _v = new THREE.Vector3();
canvas.addEventListener("pointerdown", (ev) => {
  if (!juego.activo || !listo) return;
  ev.preventDefault();
  const x = ev.clientX, y = ev.clientY;
  // 1) ¿has atrapado un regalo en el aire?
  let mejor = null, dmin = Infinity;
  for (const r of vivos) {
    if (r.enSuelo || r.atrapado || r.t < 0.25 || r.obj.position.y < 0.15) continue;
    _v.set(0, 0.16 * ESCALA_REGALO, 0).add(r.obj.position);
    escenario.localToWorld(_v); _v.project(camera);
    const sx = (_v.x * 0.5 + 0.5) * innerWidth, sy = (-_v.y * 0.5 + 0.5) * innerHeight;
    const d = Math.hypot(sx - x, sy - y);
    if (d < Math.max(52, innerWidth * 0.045) && d < dmin) { dmin = d; mejor = { r, sx, sy }; }
  }
  if (mejor) {
    const oro = mejor.r.obj.userData.tipo === "dorado";
    mejor.r.atrapado = true; mejor.r.t = 0;
    juego.puntos += oro ? 3 : 1; juego.atrapados++;
    flotante(mejor.sx, mejor.sy, oro ? "+3" : "+1", oro);
    actualizarHUD();
    return;
  }
  // 2) ¿has pulsado la máquina? → sale un regalo
  ptr.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  if (ray.intersectObject(maquina, true).length) {
    const ahora = performance.now();
    if (ahora - juego.ultimo < 110) return;
    juego.ultimo = ahora;
    lanzar(Math.random() < 0.25 ? "dorado" : "blanco");
    temblor = 1;
  }
});

// ---------------------------------------------------------------- bucle
const reloj = new THREE.Clock();
let rotSuave = 0, xSuave = null, camY = 1.45;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(reloj.getDelta(), 0.05);
  const ahora = performance.now() / 1000;

  // nieve
  for (let i = 0; i < N_COPOS; i++) {
    coposVel[i] = coposVel[i] < 0 ? coposVel[i] + dt * 3 : coposVel[i];
    coposPos[i * 3 + 1] -= Math.abs(coposVel[i]) * dt * (coposVel[i] < 0 ? -1 : 1);
    coposPos[i * 3] += Math.sin(ahora * 0.6 + i) * dt * 0.08;
    if (coposPos[i * 3 + 1] < 0) { coposPos[i * 3 + 1] = 10; coposVel[i] = rnd(0.25, 0.7); }
  }
  coposGeo.attributes.position.needsUpdate = true;

  if (listo) {
    // progreso de cada tramo
    const pHist = progreso(historia, 0.55, 0.55);
    const pRep = progreso(secReparto, 0.6, 0.25);
    const rj = secJuego.getBoundingClientRect();
    const enJuego = rj.top < innerHeight * 0.55;

    // giro: se queda en cada cara y gira entre bloques (frontal → dcha → trasera → izda → frontal)
    const s = pHist * 4, k = Math.min(3, Math.floor(s)), f = s - k;
    let rot = -Math.PI / 2 * (k + easeInOut(clamp((f - 0.55) / 0.45)));
    if (pHist >= 1) rot = -Math.PI * 2;
    rotSuave = lerp(rotSuave, rot, 1 - Math.exp(-dt * 8));
    pivote.rotation.y = rotSuave;

    // posición lateral: a la derecha mientras hay texto a la izquierda; al centro en reparto y juego
    const centrada = movil || juego.activo;
    const xObj = centrada ? 0 : 1.55;
    xSuave = xSuave === null ? xObj : lerp(xSuave, xObj, 1 - Math.exp(-dt * 4));
    escenario.position.x = xSuave;

    // intro (aterrizaje)
    const it = intro(ahora - inicioIntro);
    maquina.position.y = it.y;
    maquina.scale.set(1 + (1 - it.sq) * 0.6, it.sq, 1 + (1 - it.sq) * 0.6);

    // reparto con scroll: la máquina tiembla y escupe regalos
    actualizarReparto(pRep, !juego.activo && !enJuego);
    if (pRep > 0 && pRep < 0.8 && !enJuego) { temblor = Math.max(temblor, 0.5); pulso = Math.max(pulso, 0.7); }
    if (enJuego && !juego.activo) { /* escaparate del juego: máquina quieta */ }

    // temblor de la máquina y gorro con muelle
    temblor *= Math.exp(-dt * 6);
    maquina.rotation.z = Math.sin(ahora * 40) * 0.012 * temblor;
    gorroVel += (-gorroAng * 60 - gorroVel * 6) * dt + gorroImpulso; gorroImpulso = 0;
    gorroAng += gorroVel * dt;
    if (gorro) gorro.rotation.x = gorroAng * 0.6;

    // la máquina "se activa": remate luminoso y luz de la salida
    const activa = ahora - inicioIntro > 1.6 || REDUCIR;
    pulso *= Math.exp(-dt * 3);
    if (remate) remate.emissiveIntensity = (activa ? 0.8 : 0.1) + Math.sin(ahora * 3) * 0.15 + pulso * 1.4;
    luzSalida.intensity = activa ? 1.5 + pulso * 6 : 0;

    fisica(dt);

    // juego: cuenta atrás
    if (juego.activo) { actualizarHUD(); if (ahora >= juego.fin) terminar(); }

    // cámara
    const vertical = camera.aspect < 0.8;
    const yObj = vertical ? (enJuego ? 1.1 : 0.55) : (enJuego && juego.activo ? 1.55 : 1.45);
    camY = lerp(camY, yObj, 1 - Math.exp(-dt * 3));
    const dist = vertical ? 14.5 : (juego.activo ? 9.2 : 10.5);
    camera.position.set(0, camY + 1.3, dist);
    camTarget.set(0, camY, 0);
    camera.lookAt(camTarget);
  } else {
    camera.position.set(0, 2.75, 10.5); camera.lookAt(camTarget);
  }
  renderer.render(scene, camera);
}
frame();
