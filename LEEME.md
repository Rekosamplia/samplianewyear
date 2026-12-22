# 03 · SAMPLIA · «Elige tu regalo» · Landing con la máquina 3D

Landing del capítulo 2 («Le hemos copiado una idea», briefing pp. 7-9). Es el destino del CTA «Elige tu regalo» del email `../05_SAMPLIA_Email_Elige_tu_regalo/`.
Mecánica del briefing: **cada cliente elige un único regalo** en la máquina Samplia virtual, lo confirma y se avisa a su responsable de cuenta.
La versión anterior (historia de 4 caras + juego «Modo Papá Noel») está guardada en `version_juego/`.

```
03_SAMPLIA_Maquina_Navidad/
├── index.html                               ← landing EMPAQUETADA: todo dentro, se abre con doble clic y sin internet
├── index_dev.html · estilos.css · app.js    ← fuentes de la landing (lo que se edita)
├── vendor/three-samplia.js                  ← three.js 0.170 empaquetado (sin CDN)
├── version_juego/                           ← la landing anterior con el juego, archivada para recuperarla
├── assets/
│   ├── maquina_samplia_navidad.glb           ← máquina + gorro + 2 regalos (2 MB, textura 4K incluida)
│   └── logo/iso.png, imagotipo.png           ← logotipo oficial extraído en vectorial del Manual de Identidad
├── blender/maquina_samplia_navidad.blend     ← escena montada (luces y cámara de render incluidas)
├── textura/
│   ├── texturas_NAVIDAD_SAMPLIA_2026.psb     ← el PSB original con el grupo «NAVIDAD SAMPLIA 2026 · Vinilo máquina»
│   ├── capas/                                ← las 9 capas del vinilo en PNG de 8192 px
│   ├── textura_maquina_navidad_8k.png / _4k.jpg
│   └── cara_regalo.jpg                       ← cara del regalo con la S
├── render/                                   ← renders de Blender (3/4, lateral, trasera, regalos, hero del email)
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
1. **Aterrizaje = match con el email.** Mismo titular que el CTA («Elige tu *regalo.*») y la misma escena que el hero del email: la máquina cae, se aplasta, se enciende y suelta **4 regalos numerados 01-04** que quedan en fila delante de ella. La página siempre abre arriba, en este punto.
2. **Elegir.** Los 4 regalos aparecen como tarjetas (número, título, texto). Se elige pulsando la tarjeta **o la caja en 3D**: la elegida crece y da saltitos, las demás se apartan. Debajo aparece «Has elegido el 0X» con *Confirmar mi regalo* y *Ver los otros*. En móvil, esa barra queda fija abajo.
3. **Confirmar.** Ventana con nombre, empresa, email de trabajo, contacto en Samplia (opcional) y permiso de privacidad. Al enviar: «¡Hecho! Tu regalo 0X ya es tuyo» y la landing queda bloqueada en ese regalo (también al volver a entrar, desde ese navegador).
4. **Por qué (scroll).** La máquina gira a su lateral («Hay que reconocer que *el tío* sabe de sampling») y a su trasera («Papá Noel volverá en diciembre. *Nosotros estamos aquí todo el año.*»).
5. **Cierre:** ¡Feliz Navidad! · El equipo de Samplia.

Sin precios, porcentajes ni nada que suene a rebajas, como pide el briefing (p. 9). Respeta *reducir movimiento*.

## Configuración (en `index_dev.html`, bloque `SAMPLIA_CONFIG`)
- **`regalos`:** títulos y textos de los 4 regalos. Son los del briefing p. 8, que están «pendientes de validación».
- **`tally: "Vp8Z9a"`:** las elecciones se recogen en el formulario de Tally **«Confirma tu regalo»** (espacio de trabajo *Campañas*).
  - Formulario público: https://tally.so/r/Vp8Z9a
  - Edición: https://tally.so/forms/Vp8Z9a/edit
  - Al pulsar *Confirmar mi regalo*, el formulario se abre dentro de la landing con el regalo ya puesto en los campos ocultos `regalo_id` y `regalo`, y también los `utm` del email.
  - Pide nombre, empresa, email de trabajo, contacto en Samplia (opcional) y aceptación de privacidad.
  - **Admite una sola respuesta por email.**
  - Cada respuesta llega por email al propietario de la cuenta de Tally.
  - Al enviarlo, la landing muestra «¡Hecho! Tu regalo 0X ya es tuyo» y queda bloqueada en ese regalo.
  - Logo y favicon del formulario: el isotipo de Samplia (`assets/logo/iso.png` publicado en GitHub Pages). Banner de portada: `assets/tally/banner-tally.jpg`, 2000×400 con el mensaje centrado, generado con `python3 herramientas/compone_banner_tally.py render/email_render_transparente.png assets/logo/iso.png assets/tally/banner-tally.jpg`.
  - Para avisar a cada responsable de cuenta: en Tally → *Integrations*, conecta Google Sheets / Excel / Slack o añade más destinatarios a la notificación.
- **`endpoint`** (alternativa, solo si `tally` está vacío): URL que recibe cada elección en JSON por POST y responde **409** si esa empresa ya eligió. Si tampoco hay `endpoint`, se abre un email ya redactado hacia `emailAviso`.
- Después de cambiar la configuración: `python3 herramientas/empaqueta.py`.

## Vinilo (texturas.psb)
- **Frontal:** imagotipo en blanco, «EDICIÓN POLO NORTE · Nº 24/12», «Le hemos *copiado* una idea.» y «TU REGALO SALE POR AQUÍ» sobre la salida.
- **Lateral derecho:** «Hay que reconocer que *el tío* sabe de sampling.» y el isotipo.
- **Trasera:** «¡Feliz *Navidad!*», «Papá Noel volverá en diciembre.» y «*Nosotros estamos aquí todo el año.*» (cierre del capítulo 2).
- **Lateral izquierdo:** Expediente Nº 24/12 con las 5 claves y el sello IDENTIFICADO.
- **Toda la vuelta:** cinta de regalo satinada con «PRUEBA GRATIS · HO HO HO», una vez y centrado en cada cara.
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

Hero del email (render en Blender con fondo transparente + composición con los números 01-04):
```bash
/Applications/Blender.app/Contents/MacOS/Blender -b blender/maquina_samplia_navidad.blend -P herramientas/render_email.py -- "$PWD/render/email_render_transparente.png" "$PWD/render/email_posiciones.json"
```
```bash
python3 herramientas/compone_email_hero.py render/email_render_transparente.png render/email_posiciones.json ../05_SAMPLIA_Email_Elige_tu_regalo/images/samplia-elige-tu-regalo-hero.jpg
```

## Notas técnicas
- En el GLB solo va la carcasa: el interior de la máquina del FBX (bandejas, espirales, unos 1 M de polígonos) no se ve con la carcasa cerrada y se ha quitado para que la web vaya ligera.
- La escala de los regalos se ha duplicado en la web (unos 26 cm) para que se lean bien junto a la máquina.
- three.js 0.170 va empaquetado en `vendor/three-samplia.js`: la landing no depende de ningún CDN.
- La trasera de la carcasa tenía una franja de 15 cm mapeada aparte en la plantilla; `monta_escena_blender.py` re-mapea la cara trasera entera para que el diseño la cubra de esquina a esquina.
