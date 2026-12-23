// Samplia · Navidad 2026 · Capítulo 2 · «Elige tu regalo»
// La máquina aterriza, se activa y deja delante los 4 regalos numerados (los mismos 01-04 del email).
// El cliente elige uno (en la tarjeta o tocando la caja), lo confirma y se avisa a su responsable de cuenta.
// three.js 0.170 va empaquetado en vendor/three-samplia.js (sin depender de ningún CDN)
const { THREE, GLTFLoader, RoomEnvironment, mergeGeometries } = window.SAMPLIA3D;
const CONFIG = window.SAMPLIA_CONFIG;

const REDUCIR = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s) => document.querySelector(s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const rnd = (a, b) => a + Math.random() * (b - a);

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

// "escenario": se desplaza según la maquetación; dentro, la máquina gira (pivote) y los regalos se quedan delante
const escenario = new THREE.Group();
scene.add(escenario);
const pivote = new THREE.Group();
escenario.add(pivote);
const suelo = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.17 }));
suelo.rotation.x = -Math.PI / 2;
suelo.receiveShadow = true;
escenario.add(suelo);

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
  size: 0.07, map: texturaCopo(), transparent: true, depthWrite: false, color: "#f6c7d2", opacity: 0.95,
}));
scene.add(copos);

// ---------------------------------------------------------------- estado
let maquina, gorro, remate, plantillas = {}, listo = false;
const SALIDA = new THREE.Vector3(-0.075, 0.56, 0.62);    // boca de salida (coordenadas de la máquina)
const ESCALA_REGALO = 2.8;
const G = -9.8;
const CLAVE_LS = "samplia_regalo_navidad_2026";
let seleccion = null;                                    // id "01".."04" elegido (aún sin confirmar)
let confirmado = null;
try { confirmado = JSON.parse(localStorage.getItem(CLAVE_LS)); } catch (e) { confirmado = null; }

// ---------------------------------------------------------------- carga del GLB
const manager = new THREE.LoadingManager();
const URL_GLB = window.SAMPLIA_GLB || "assets/maquina_samplia_navidad.glb";
new GLTFLoader(manager).load(URL_GLB, (gltf) => {
  const raiz = gltf.scene;
  raiz.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    // la plata necesita más reflejo del entorno para leerse como plata brillante y no como gris
    // en la web el metal sale más oscuro que en Blender: se aclara solo aquí (el render del email no cambia)
    if (/plata/.test(o.material.name)) {
      o.material.envMapIntensity = 2.6;
      o.material.color.multiplyScalar(1.4);
      o.material.metalness = Math.min(o.material.metalness, 0.7);
      o.material.roughness = Math.max(o.material.roughness, 0.3);
    }
  });
  maquina = raiz.getObjectByName("Maquina_Samplia");
  gorro = maquina.getObjectByName("Gorro_PapaNoel");
  maquina.traverse((o) => { if (o.isMesh && o.material.name === "Remate_nieve") remate = o.material; });
  pivote.add(maquina);
  luzSalida.position.copy(SALIDA).add(new THREE.Vector3(0, 0.05, 0.35));
  for (const [clave, nombre] of [["rojo", "Regalo_LazoDorado"], ["oro", "Regalo_Terciopelo"], ["negro", "Regalo_Negro"], ["plata", "Regalo_Plata"]]) {
    plantillas[clave] = fusionar(raiz.getObjectByName(nombre));
  }
  prepararRegalos();
  ponerNieve();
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

// ---------------------------------------------------------------- los 4 regalos numerados
// nieve acumulada en el suelo: una mancha suave y montoncitos alrededor de la máquina y de los regalos
function texturaMancha() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d"), gr = g.createRadialGradient(128, 128, 20, 128, 128, 128);
  gr.addColorStop(0, "rgba(255,255,255,.95)"); gr.addColorStop(0.55, "rgba(255,255,255,.75)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function ponerNieve() {
  const mancha = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: texturaMancha(), transparent: true, depthWrite: false }));
  mancha.rotation.x = -Math.PI / 2; mancha.position.set(SALIDA.x, 0.003, 0.35); mancha.scale.set(5.4, 3.4, 1);
  escenario.add(mancha);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, emissive: 0xf4eef0, emissiveIntensity: 0.25 });
  const geo = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const caja = new THREE.Box3().setFromObject(maquina);
  const dx = escenario.position.x;   // la caja sale en coordenadas de mundo; los montones van dentro del escenario
  const [x0, x1, z0, z1] = [caja.min.x - dx, caja.max.x - dx, caja.min.z, caja.max.z];
  // montones pegados a la base de la máquina (detrás y a los lados) y unos pocos sueltos
  const montones = [
    [x0 - 0.05, z0 + 0.15, 0.42, 0.16], [x0 - 0.1, z1 - 0.25, 0.34, 0.12], [x1 + 0.05, z0 + 0.2, 0.46, 0.18],
    [x1 + 0.08, z1 - 0.3, 0.3, 0.11], [(x0 + x1) / 2 - 0.3, z0 - 0.05, 0.5, 0.14], [(x0 + x1) / 2 + 0.35, z0 - 0.1, 0.4, 0.12],
    [x0 - 0.9, z0 + 0.1, 0.32, 0.09], [x1 + 1.0, z0 + 0.3, 0.36, 0.1], [x0 - 1.7, 0.2, 0.26, 0.07], [x1 + 1.8, 0.15, 0.24, 0.07],
  ];
  for (const [x, z, r, h] of montones) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, 0, z); m.scale.set(r, h, r * 0.8); m.rotation.y = rnd(0, Math.PI);
    m.receiveShadow = true; m.castShadow = true;
    escenario.add(m);
  }
}

// chapa roja con el número en blanco: el mismo distintivo que lleva el hero del email
function texturaChapa(txt) {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d");
  g.beginPath(); g.arc(128, 128, 112, 0, Math.PI * 2);
  g.fillStyle = "#EF3B50"; g.fill();
  g.lineWidth = 16; g.strokeStyle = "#fff"; g.stroke();
  g.fillStyle = "#fff"; g.font = "800 104px Raleway, 'Myriad Pro', Arial, sans-serif";
  g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, 128, 136);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const regalos = [];   // {id, obj, chapa, destino, v, T, salida, aterrizado, escala}
const DESTINOS = [[-1.2, 1.95, 0.35], [-0.38, 2.25, -0.2], [0.48, 2.25, 0.25], [1.3, 1.95, -0.3]];
const ALTO_CHAPA = 0.62 * ESCALA_REGALO / 2;   // la chapa flota sobre la caja
function prepararRegalos() {
  CONFIG.regalos.forEach((cfg, i) => {
    const obj = (plantillas[cfg.acabado] || plantillas.rojo).clone();
    obj.scale.setScalar(ESCALA_REGALO);
    obj.visible = false;
    obj.userData.id = cfg.id;
    obj.traverse((m) => { m.userData.id = cfg.id; });
    escenario.add(obj);
    const chapa = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaChapa(cfg.id), transparent: true, depthWrite: false }));
    chapa.scale.setScalar(0.52);
    chapa.visible = false;
    chapa.renderOrder = 2;
    escenario.add(chapa);
    const [dx, dz, yaw] = DESTINOS[i];
    const destino = new THREE.Vector3(SALIDA.x + dx, 0, dz);
    const T = 0.85 + i * 0.04;
    const v = destino.clone().sub(SALIDA).sub(new THREE.Vector3(0, 0.5 * G * T * T, 0)).divideScalar(T);
    regalos.push({ id: cfg.id, obj, chapa, destino, yaw, v, T, salida: null, aterrizado: false, escala: 1, eje: new THREE.Vector3(rnd(-1, 1), 1, rnd(-1, 1)).normalize() });
  });
}
function soltarRegalo(r, ahora) {
  // sale por la boca de la máquina, esté como esté girada
  r.origen = SALIDA.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), pivote.rotation.y);
  r.v = r.destino.clone().sub(r.origen).sub(new THREE.Vector3(0, 0.5 * G * r.T * r.T, 0)).divideScalar(r.T);
  r.salida = ahora; r.obj.visible = true; pulso = 1; gorroImpulso += 0.12; temblor = 0.6;
}
const _p = new THREE.Vector3();
function actualizarRegalos(ahora, dt) {
  for (const r of regalos) {
    if (r.salida === null) continue;
    const t = ahora - r.salida;
    if (REDUCIR || t >= r.T) {
      if (!r.aterrizado) { r.aterrizado = true; r.tAterriza = ahora; }
      const ta = ahora - r.tAterriza;
      const elegido = r.id === (confirmado ? confirmado.id : seleccion);
      // pequeño bote al aterrizar y, si es el elegido, saltitos alegres
      let y = REDUCIR ? 0 : Math.max(0, Math.sin(Math.min(ta, 0.32) / 0.32 * Math.PI) * 0.12 * Math.exp(-ta * 4));
      if (elegido && !REDUCIR) y += Math.abs(Math.sin(ahora * 4.2)) * 0.16;
      // de vez en cuando, cada regalo da un saltito moderado a su ritmo (nunca todos a la vez)
      let giro = 0;
      if (!elegido && !REDUCIR && ta > 1.5) {
        const n = parseInt(r.id, 10);
        const periodo = 3.6 + n * 0.85, dur = 0.5;
        const fase = (ta + n * 1.37) % periodo;
        if (fase < dur) {
          const k = fase / dur;
          y += Math.sin(k * Math.PI) * 0.11;   // ~11 cm (≈ medio regalo a escala web)
          giro = Math.sin(k * Math.PI * 2) * 0.12;
        }
      }
      r.obj.position.set(r.destino.x, y, r.destino.z);
      r.obj.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r.yaw + giro + (elegido && !REDUCIR ? Math.sin(ahora * 2.1) * 0.25 : 0));
    } else {
      _p.copy(r.origen).addScaledVector(r.v, t); _p.y += 0.5 * G * t * t;
      r.obj.position.copy(_p);
      r.obj.quaternion.setFromAxisAngle(r.eje, t * 9);
    }
    // tamaño: el elegido crece, los demás se apartan un poco
    const hayEleccion = !!(confirmado || seleccion);
    const elegido = r.id === (confirmado ? confirmado.id : seleccion);
    const escObj = !hayEleccion ? 1 : elegido ? 1.22 : 0.86;
    r.escala = lerp(r.escala, escObj, 1 - Math.exp(-dt * 8));
    r.obj.scale.setScalar(ESCALA_REGALO * r.escala);
    r.chapa.visible = r.aterrizado;
    r.chapa.position.set(r.obj.position.x, r.obj.position.y + ALTO_CHAPA * r.escala, r.obj.position.z);
    r.chapa.material.opacity = lerp(r.chapa.material.opacity, !hayEleccion || elegido ? 1 : 0.45, 1 - Math.exp(-dt * 8));
    r.chapa.scale.setScalar(0.52 * (elegido ? 1.15 : 1));
  }
}

// ---------------------------------------------------------------- maquetación responsive
let movil = false;
const camV = { dist: 10.2, y: 2.2 };   // encuadre de la cámara en vertical (ver encuadreVertical)
function maquetar() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  movil = w < 820;
  camera.fov = camera.aspect < 0.8 ? 40 : 32;
  camera.updateProjectionMatrix();
  encuadreVertical();
}
// en vertical, la máquina con sus regalos (de -0.3 a 3.4 m) se encaja en la franja libre bajo el titular,
// sea cual sea el alto del móvil (320×568, 375×812, 430×932…)
function encuadreVertical() {
  const txt = document.querySelector(".entradilla");
  if (!txt) return;
  const f = clamp((txt.getBoundingClientRect().bottom + scrollY + 8) / innerHeight, 0.25, 0.7);   // donde acaba el texto
  // la franja acaba donde empiezan las tarjetas o, tras participar, el resumen del regalo confirmado
  const sel = [document.querySelector("#selector:not([hidden]) .opcion"), document.querySelector("#elegido:not([hidden])")].find(Boolean);
  const fin = sel ? clamp((sel.getBoundingClientRect().top + scrollY - 14) / innerHeight, f + 0.25, 0.94) : 0.94;
  const banda = fin - f, t2 = 2 * Math.tan((camera.fov * Math.PI) / 360);
  const porAlto = 4.1 / banda / t2;                               // que quepa de alto (máquina + gorro + regalos)
  const porAncho = 3.7 / (camera.aspect * t2);                    // y de ancho (los 4 regalos con sus chapas)
  camV.dist = clamp(Math.max(porAlto, porAncho), 7.5, 15);
  const altoReal = 2 * camV.dist * Math.tan((camera.fov * Math.PI) / 360);
  camV.y = 0.98 + ((f + fin) / 2 - 0.5) * altoReal;               // el centro de la franja cae sobre la máquina
}
addEventListener("resize", maquetar);
if (document.fonts) document.fonts.ready.then(encuadreVertical);
maquetar();

// ---------------------------------------------------------------- scroll
const historia = $("#historia");
const cierre = $(".cierre"), nieveFinal = $("#nieve-final");
// cierre: 0 mientras la sección final está por debajo de la pantalla, 1 cuando ya ocupa la pantalla
const progresoCierre = () => clamp((innerHeight - cierre.getBoundingClientRect().top) / (innerHeight * 0.85));
function progreso(el, iniVh, finVh) {
  const r = el.getBoundingClientRect(), h = innerHeight;
  return clamp((h * iniVh - r.top) / (r.height - h * (1 - finVh) + h * (iniVh - finVh) + 1e-6));
}
const io = new IntersectionObserver((ents) => ents.forEach((e) => e.isIntersecting && e.target.classList.add("visible")), { threshold: 0.2 });
document.querySelectorAll(".tarjeta").forEach((t) => io.observe(t));

// ---------------------------------------------------------------- intro: aterriza, se activa y suelta los 4 regalos
let inicioIntro = 0, soltados = 0, pulso = 0, gorroImpulso = 0, gorroAng = 0, gorroVel = 0, temblor = 0;
function intro(t, ahora) {
  if (REDUCIR) {
    while (soltados < regalos.length) soltarRegalo(regalos[soltados++], ahora);
    return { y: 0, sq: 1 };
  }
  const caida = 1.05;
  if (t < caida) { const k = t / caida; return { y: 8 * (1 - k * k), sq: 1.04 }; }
  const tt = t - caida;
  if (tt < 0.5) {
    if (!intro.golpe) { intro.golpe = true; gorroImpulso += 0.5; soplo(); }
    return { y: 0, sq: 1 - 0.09 * Math.exp(-tt * 9) * Math.cos(tt * 28) };
  }
  const tl = tt - 0.7;
  if (tl > 0 && soltados < regalos.length && tl > soltados * 0.42) soltarRegalo(regalos[soltados++], ahora);
  return { y: 0, sq: 1 };
}
function soplo() {
  for (let i = 0; i < N_COPOS; i += 4) {
    const a = rnd(0, Math.PI * 2), d = rnd(0.6, 2.2);
    coposPos[i * 3] = escenario.position.x + Math.cos(a) * d;
    coposPos[i * 3 + 1] = rnd(0, 0.8);
    coposPos[i * 3 + 2] = Math.sin(a) * d;
    coposVel[i] = -rnd(0.8, 2.2);
  }
}

// ---------------------------------------------------------------- selector y confirmación
const porId = Object.fromEntries(CONFIG.regalos.map((r) => [r.id, r]));
const selector = $("#selector");
for (const r of CONFIG.regalos) {
  const b = document.createElement("button");
  b.type = "button"; b.className = "opcion"; b.dataset.id = r.id;
  b.setAttribute("role", "radio"); b.setAttribute("aria-checked", "false");
  b.innerHTML = `<span class="n">${r.id}</span><span class="t"><b></b><small></small></span>`;
  b.querySelector("b").textContent = r.titulo;
  b.querySelector("small").textContent = r.texto;
  b.addEventListener("click", () => elegir(r.id));
  selector.appendChild(b);
}
function elegir(id) {
  if (confirmado) return;
  seleccion = id;
  temblor = 0.7; pulso = 1; gorroImpulso += 0.15;
  pintarEstado();
  abrirFicha();
}
// ficha centrada con el regalo elegido: número, qué es, condiciones y confirmar
const ORDEN = CONFIG.regalos.map((r) => r.id);
function abrirFicha() {
  const r = porId[seleccion], i = ORDEN.indexOf(r.id);
  $("#ficha-num").textContent = r.id; $("#ficha-pos").textContent = i + 1;
  $("#ficha-titulo").textContent = r.titulo; $("#ficha-texto").textContent = r.texto;
  $("#conf-ficha").hidden = false; form.hidden = true; tallyBox.hidden = true; $("#conf-ok").hidden = true;
  dlg.setAttribute("aria-labelledby", "ficha-titulo");
  const ficha = $("#conf-ficha");
  ficha.classList.remove("entra"); void ficha.offsetWidth; ficha.classList.add("entra");
  if (!dlg.open) dlg.showModal();
  $("#btn-confirmar").focus();
}
function pasarRegalo(paso) {
  const i = (ORDEN.indexOf(seleccion) + paso + ORDEN.length) % ORDEN.length;
  seleccion = ORDEN[i]; temblor = 0.4; pulso = 0.8;
  pintarEstado(); abrirFicha();
}
function pintarEstado() {
  const id = confirmado ? confirmado.id : seleccion;
  selector.querySelectorAll(".opcion").forEach((b) => {
    const on = b.dataset.id === id;
    b.classList.toggle("on", on);
    b.setAttribute("aria-checked", on ? "true" : "false");
    b.disabled = !!confirmado;
  });
  $("#elegido").hidden = !confirmado;
  selector.hidden = !!confirmado;
  document.querySelectorAll('a[href="#hero"]').forEach((a) => { a.textContent = confirmado ? "Ver mi regalo" : "Elige tu regalo"; });
  if (confirmado) { $("#elegido-num").textContent = confirmado.id; $("#elegido-titulo").textContent = porId[confirmado.id].titulo; }
  encuadreVertical();   // el resumen ocupa otro alto que las 4 tarjetas: reencuadrar la máquina
}
const dlg = $("#confirmar"), form = $("#form-regalo");
const tallyBox = $("#conf-tally"), tallyFrame = $("#tally-frame");
$("#btn-cambiar").addEventListener("click", () => dlg.close());
$("#btn-cerrar-ficha").addEventListener("click", () => dlg.close());
$("#ficha-prev").addEventListener("click", () => pasarRegalo(-1));
$("#ficha-next").addEventListener("click", () => pasarRegalo(1));
dlg.addEventListener("keydown", (ev) => {
  if ($("#conf-ficha").hidden) return;
  if (ev.key === "ArrowLeft") pasarRegalo(-1);
  if (ev.key === "ArrowRight") pasarRegalo(1);
});
// clic fuera de la ventana = cerrar
dlg.addEventListener("click", (ev) => { if (ev.target === dlg) dlg.close(); });
// al cerrar sin confirmar se suelta la elección y el foco vuelve a su tarjeta
dlg.addEventListener("close", () => {
  if (confirmado) return;
  const antes = seleccion; seleccion = null; tallyRegalo = null; pintarEstado();
  const b = antes && selector.querySelector(`.opcion[data-id="${antes}"]`);
  if (b) b.focus({ preventScroll: true });
});
let tallyRegalo = null;
$("#btn-confirmar").addEventListener("click", () => {
  const r = porId[seleccion];
  $("#conf-ok").hidden = true; $("#form-error").hidden = true;
  if (CONFIG.tally) {
    // formulario de Tally dentro de la ventana, con el regalo ya rellenado en sus campos ocultos
    tallyRegalo = r;
    const q = new URLSearchParams(location.search);
    const url = new URLSearchParams({
      hideTitle: "1", transparentBackground: "1", alignLeft: "1", dynamicHeight: "1",
      regalo_id: r.id, regalo: r.titulo,
      utm_source: q.get("utm_source") || "", utm_content: q.get("utm_content") || "",
    });
    $("#tally-num").textContent = r.id; $("#tally-regalo").textContent = r.titulo;
    tallyFrame.style.height = "";
    tallyFrame.src = `https://tally.so/embed/${CONFIG.tally}?${url}`;
    form.hidden = true; $("#conf-ficha").hidden = true; tallyBox.hidden = false;
    dlg.setAttribute("aria-labelledby", "tally-regalo");
    if (!dlg.open) dlg.showModal();
    return;
  }
  $("#conf-num").textContent = seleccion; $("#conf-regalo").textContent = r.titulo;
  form.hidden = false; tallyBox.hidden = true; $("#conf-ficha").hidden = true;
  dlg.setAttribute("aria-labelledby", "conf-titulo");
  if (!dlg.open) dlg.showModal();
  form.querySelector("input").focus();
});
$("#btn-cerrar-tally").addEventListener("click", () => dlg.close());
dlg.addEventListener("close", () => { if (!tallyBox.hidden) tallyFrame.src = "about:blank"; });

function regaloConfirmado(r, texto) {
  confirmado = { id: r.id, fecha: new Date().toISOString() };
  try { localStorage.setItem(CLAVE_LS, JSON.stringify(confirmado)); } catch (e) { /* modo privado */ }
  seleccion = null;
  $("#ok-num").textContent = r.id; $("#ok-texto").textContent = texto;
  form.hidden = true; tallyBox.hidden = true; $("#conf-ficha").hidden = true; $("#conf-ok").hidden = false;
  pulso = 1.4; temblor = 1; gorroImpulso += 0.3;
  pintarEstado();
}

// mensajes del formulario de Tally: altura y envío
addEventListener("message", (ev) => {
  if (!/(^|\.)tally\.so$/.test(new URL(ev.origin || "null", location.href).hostname || "")) return;
  let m = ev.data;
  if (typeof m === "string") { try { m = JSON.parse(m); } catch (e) { return; } }
  if (!m || typeof m.event !== "string") return;
  const h = m.payload && Number(m.payload.height);
  if (h > 0) tallyFrame.style.height = Math.ceil(h) + "px";
  if (m.event === "Tally.FormSubmitted" && tallyRegalo) {
    regaloConfirmado(tallyRegalo, "Tu responsable de cuenta te escribirá en los próximos días para activarlo en tu campaña de 2027.");
    tallyRegalo = null;
  }
});
$("#btn-cerrar").addEventListener("click", () => dlg.close());
$("#btn-ok").addEventListener("click", () => { dlg.close(); scrollTo({ top: 0, behavior: REDUCIR ? "auto" : "smooth" }); });

form.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const err = $("#form-error");
  const datos = Object.fromEntries(new FormData(form));
  if (!form.checkValidity()) {
    err.textContent = !datos.privacidad && datos.nombre && datos.empresa && datos.email
      ? "Necesitamos tu permiso para gestionar el regalo."
      : "Revisa los campos: nombre, empresa y un email válido.";
    err.hidden = false; return;
  }
  const r = porId[seleccion];
  const params = new URLSearchParams(location.search);
  const envio = {
    campana: "Navidad 2026 · Capítulo 2 · Elige tu regalo",
    regalo_id: r.id, regalo: r.titulo,
    nombre: datos.nombre.trim(), empresa: datos.empresa.trim(), email: datos.email.trim(),
    responsable_samplia: (datos.responsable || "").trim(),
    fecha: new Date().toISOString(),
    utm_source: params.get("utm_source") || "", utm_content: params.get("utm_content") || "",
  };
  const btn = $("#btn-enviar"); btn.disabled = true; btn.textContent = "Enviando…";
  let texto = "Tu responsable de cuenta te escribirá en los próximos días para activarlo en tu campaña de 2027.";
  try {
    if (CONFIG.endpoint) {
      const res = await fetch(CONFIG.endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(envio) });
      if (res.status === 409) throw Object.assign(new Error("ya"), { ya: true });
      if (!res.ok) throw new Error("HTTP " + res.status);
    } else {
      // sin endpoint: se abre un email ya redactado hacia Samplia (el cliente solo tiene que enviarlo)
      const asunto = `Mi regalo de Navidad: ${r.id} · ${r.titulo} · ${envio.empresa}`;
      const cuerpo = `Hola, equipo de Samplia:\n\nHe elegido el regalo ${r.id} · ${r.titulo}.\n\nNombre: ${envio.nombre}\nEmpresa: ${envio.empresa}\nEmail: ${envio.email}\nMi contacto en Samplia: ${envio.responsable_samplia || "-"}\n\n¡Feliz Navidad!`;
      location.href = `mailto:${CONFIG.emailAviso}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
      texto = "Se ha abierto un email ya redactado: envíalo y tu responsable de cuenta se pondrá en contacto contigo para activarlo en 2027.";
    }
    regaloConfirmado(r, texto);
  } catch (e) {
    err.textContent = e.ya
      ? "Tu empresa ya había elegido un regalo. Si quieres cambiarlo, escríbenos a " + CONFIG.emailAviso + "."
      : "No hemos podido enviarlo. Inténtalo de nuevo en un momento o escríbenos a " + CONFIG.emailAviso + ".";
    err.hidden = false;
  } finally {
    btn.disabled = false; btn.textContent = "Confirmar mi regalo";
  }
});
pintarEstado();

// cabecera con fondo de vidrio en cuanto hay scroll
const cabecera = $(".cabecera");
const fondoCabecera = () => cabecera && cabecera.classList.toggle("con-fondo", scrollY > 24);
addEventListener("scroll", fondoCabecera, { passive: true }); fondoCabecera();

// tocar una caja en 3D también la elige
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
function regaloBajo(ev) {
  if (!listo) return null;
  ptr.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const hits = ray.intersectObjects(regalos.filter((r) => r.aterrizado).flatMap((r) => [r.obj, r.chapa]), true);
  return hits.length ? hits[0].object.userData.id || hits[0].object.parent.userData.id : null;
}
canvas.addEventListener("pointermove", (ev) => { canvas.style.cursor = !confirmado && regaloBajo(ev) ? "pointer" : ""; });
canvas.addEventListener("click", (ev) => {
  const id = regaloBajo(ev);
  if (id) elegir(id);
});
regalos.forEach((r) => { r.chapa.userData.id = r.id; });

// ---------------------------------------------------------------- bucle
const reloj = new THREE.Clock();
let rotSuave = 0, xSuave = null, camY = 1.45;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(reloj.getDelta(), 0.05);
  const ahora = performance.now() / 1000;

  for (let i = 0; i < N_COPOS; i++) {
    coposVel[i] = coposVel[i] < 0 ? coposVel[i] + dt * 3 : coposVel[i];
    coposPos[i * 3 + 1] -= Math.abs(coposVel[i]) * dt * (coposVel[i] < 0 ? -1 : 1);
    coposPos[i * 3] += Math.sin(ahora * 0.6 + i) * dt * 0.08;
    if (coposPos[i * 3 + 1] < 0) { coposPos[i * 3 + 1] = 10; coposVel[i] = rnd(0.25, 0.7); }
  }
  coposGeo.attributes.position.needsUpdate = true;

  if (listo) {
    regalos.forEach((r) => { if (!r.chapa.userData.id) r.chapa.userData.id = r.id; });
    // giro con el scroll: frontal (aterrizaje) → lateral derecho («el tío») → trasera («todo el año»)
    const s = progreso(historia, 0.75, 0.4) * 2;
    // cierre: la máquina sigue girando hacia la derecha y se desliza fuera de escena; el fondo queda blanco de nieve
    const pc = progresoCierre();
    const fuera = easeInOut(clamp((pc - 0.05) / 0.6));
    const blanco = clamp((pc - 0.4) / 0.45);
    nieveFinal.style.opacity = blanco.toFixed(3);
    const rot = -Math.PI / 2 * (easeInOut(clamp(s / 0.45)) + easeInOut(clamp((s - 0.85) / 0.45))) - fuera * Math.PI * 0.75;
    rotSuave = lerp(rotSuave, rot, 1 - Math.exp(-dt * 8));
    pivote.rotation.y = rotSuave;

    // a la derecha cuando hay texto a la izquierda; centrada en móvil
    const xObj = movil ? 0 : 1.75;
    xSuave = xSuave === null ? xObj : lerp(xSuave, xObj, 1 - Math.exp(-dt * 4));
    const mitadAncho = camera.position.z * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
    escenario.position.x = lerp(xSuave, mitadAncho + 2.6, fuera);   // fuera por la derecha, con regalos y nieve

    const it = intro(ahora - inicioIntro, ahora);
    maquina.position.y = it.y;
    maquina.scale.set(1 + (1 - it.sq) * 0.6, it.sq, 1 + (1 - it.sq) * 0.6);
    actualizarRegalos(ahora, dt);

    temblor *= Math.exp(-dt * 6);
    maquina.rotation.z = Math.sin(ahora * 40) * 0.012 * temblor;
    gorroVel += (-gorroAng * 60 - gorroVel * 6) * dt + gorroImpulso; gorroImpulso = 0;
    gorroAng += gorroVel * dt;
    if (gorro) gorro.rotation.x = gorroAng * 0.6;

    const activa = ahora - inicioIntro > 1.6 || REDUCIR;
    pulso *= Math.exp(-dt * 3);
    if (remate) remate.emissiveIntensity = (activa ? 0.8 : 0.1) + Math.sin(ahora * 3) * 0.15 + pulso * 1.4;
    luzSalida.intensity = activa ? 1.5 + pulso * 6 : 0;

    const vertical = camera.aspect < 0.8;
    // móvil: la máquina ocupa la franja central de la pantalla (entre el titular y las tarjetas)
    const yObj = vertical ? camV.y : 1.45;
    camY = lerp(camY, yObj, 1 - Math.exp(-dt * 3));
    const dist = vertical ? camV.dist : 10.4;
    camera.position.set(0, camY + (vertical ? 0.6 : 1.3), dist);
    camTarget.set(0, camY, 0);
    camera.lookAt(camTarget);
  } else {
    camera.position.set(0, 2.65, 10.5); camera.lookAt(camTarget);
  }
  renderer.render(scene, camera);
}
frame();
