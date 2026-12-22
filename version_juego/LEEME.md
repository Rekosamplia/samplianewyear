# 03 · SAMPLIA · «Le hemos copiado una idea» · Landing con la máquina 3D

Es el capítulo 2 del «Informe de competencia» de la felicitación por email. Samplia ha estudiado a Papá Noel, el mayor experto en sampling, y ha metido su método en una máquina. La máquina Samplia aparece vestida de Navidad, con gorro, y reparte regalos.

```
03_SAMPLIA_Maquina_Navidad/
├── index.html                               ← landing EMPAQUETADA: todo dentro, se abre con doble clic y sin internet
├── index_dev.html · estilos.css · app.js    ← fuentes de la landing (lo que se edita)
├── vendor/three-samplia.js                  ← three.js 0.170 empaquetado (sin CDN)
├── assets/
│   ├── maquina_samplia_navidad.glb           ← máquina + gorro + 2 regalos (2 MB, textura 4K incluida)
│   └── logo/iso.png, imagotipo.png           ← logotipo oficial extraído en vectorial del Manual de Identidad
├── blender/maquina_samplia_navidad.blend     ← escena montada (luces y cámara de render incluidas)
├── textura/
│   ├── texturas_NAVIDAD_SAMPLIA_2026.psb     ← el PSB original con el grupo «NAVIDAD SAMPLIA 2026 · Vinilo máquina»
│   ├── capas/                                ← las 9 capas del vinilo en PNG de 8192 px
│   ├── textura_maquina_navidad_8k.png / _4k.jpg
│   └── cara_regalo.jpg                       ← cara del regalo con la S
├── render/                                   ← renders de Blender (3/4, lateral, trasera, regalos)
└── herramientas/                             ← scripts para regenerar todo (vinilo, PSB, escena Blender)
```

## Cómo verla
Abre `index.html` con doble clic: lleva dentro los estilos, el código, three.js y el modelo 3D, así que funciona sin servidor y sin conexión (solo la tipografía Raleway viene de Google Fonts; sin internet se usa la del sistema). Para publicarla basta con subir la carpeta (o solo `index.html` y `assets/logo/`) a cualquier hosting estático.

**Si cambias algo** en `index_dev.html`, `estilos.css`, `app.js` o el GLB, vuelve a generar la versión empaquetada:
```bash
python3 herramientas/empaqueta.py
```
Para trabajar en las fuentes, `index_dev.html` necesita servidor (`python3 -m http.server 8417` en esta carpeta y abrir http://localhost:8417/index_dev.html).

## La experiencia
1. **Aterrizaje:** la máquina cae del cielo, se aplasta al tocar el suelo y levanta una nube de nieve. Después se activa (se iluminan el remate y la boca de salida) y suelta los primeros regalos.
2. **Scroll:** la máquina gira y se detiene en cada una de sus cuatro caras, sincronizada con 4 bloques de texto que reutilizan el argumento del email (segmentación, «el tío sabe de sampling», ¡Feliz Navidad!, expediente 24/12).
3. **Final del scroll:** la máquina tiembla y suelta 30 regalos, que caen en arco a su alrededor. La animación se puede rebobinar con el scroll.
4. **Juego «Modo Papá Noel»:** al pulsar la máquina sale un regalo, que hay que atrapar al vuelo antes de que toque el suelo. El de lazo blanco vale 1 punto y el dorado, 3. La ronda dura 30 segundos y termina con un «informe de rendimiento» de 4 niveles (de *Elfo en prácticas* a *Nivel Papá Noel*).

Funciona en móvil (la máquina arriba y el texto abajo) y respeta *reducir movimiento*.

## Vinilo (texturas.psb)
- **Frontal:** imagotipo en blanco, «EDICIÓN POLO NORTE · Nº 24/12», «Le hemos *copiado* una idea.» y «TU REGALO SALE POR AQUÍ» sobre la salida.
- **Lateral derecho:** «Hay que reconocer que *el tío* sabe de sampling.» y el isotipo.
- **Trasera:** «¡Feliz *Navidad!*» y «Seguiremos intentando superarle en 2027».
- **Lateral izquierdo:** Expediente Nº 24/12 con las 5 claves y el sello IDENTIFICADO.
- **Toda la vuelta:** cinta de regalo satinada con «PRUEBA GRATIS · HO HO HO · EDICIÓN POLO NORTE».
- **Fondo:** rojo con el corte diagonal del isotipo, la *trama* del manual convertida en nevada, copos y nieve acumulada en la base y el techo.
- En el PSB, el diseño anterior (crackers) queda oculto como referencia y la capa «UV» sirve de guía. Las capas del vinilo son de píxeles: para cambiar un texto, edita `herramientas/genera_vinilo.py` y vuelve a generar, o retócalo directamente en Photoshop.

## Branding (Manual de Identidad Samplia)
Rojo del isotipo #EF3B50 / #F05367, rojo intenso #C73346, rosas #DC97AD y #F1D8DE, gris #F2F2F2 y tinta #222021. La tipografía es **Raleway**. El logotipo sale del PDF del manual en vectorial, sin redibujar.

## Regenerar
```bash
python3 herramientas/genera_vinilo.py textura assets/logo
```
```bash
python3 herramientas/genera_cara_regalo.py assets/logo/iso.png textura/cara_regalo.jpg
```
```bash
/Applications/Blender.app/Contents/MacOS/Blender -b -P herramientas/monta_escena_blender.py -- "$PWD" "$PWD/../../MATERIAL/MAQUINA SAMPLIA/source/SAMBA_06_SKETCHFAB.fbx"
```
`herramientas/monta_psb.jsx` vuelve a montar las capas en el PSB desde Photoshop.

## Notas técnicas
- En el GLB solo va la carcasa: el interior de la máquina del FBX (bandejas, espirales, unos 1 M de polígonos) no se ve con la carcasa cerrada y se ha quitado para que la web vaya ligera.
- La escala de los regalos se ha duplicado en la web (unos 26 cm) para que se lean bien junto a la máquina.
- three.js 0.170 se carga desde jsDelivr. Si la landing tiene que funcionar sin conexión externa, hay que descargar esos módulos dentro de la carpeta.
