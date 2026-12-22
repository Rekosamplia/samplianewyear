"""Genera index.html autocontenido (CSS, JS y modelo 3D dentro) a partir de index_dev.html.
Así la landing funciona también abriéndola con doble clic (file://), sin servidor.
Uso, desde la carpeta 03_SAMPLIA_Maquina_Navidad:  python3 herramientas/empaqueta.py
"""
import base64, pathlib
raiz = pathlib.Path(__file__).resolve().parent.parent
html = (raiz / "index_dev.html").read_text(encoding="utf-8")
css = (raiz / "estilos.css").read_text(encoding="utf-8")
js = (raiz / "app.js").read_text(encoding="utf-8")
tres = (raiz / "vendor/three-samplia.js").read_text(encoding="utf-8")
glb = base64.b64encode((raiz / "assets/maquina_samplia_navidad.glb").read_bytes()).decode()

def cambia(texto, viejo, nuevo):
    assert viejo in texto, f"No encuentro: {viejo}"
    return texto.replace(viejo, nuevo)

html = cambia(html, '<link rel="stylesheet" href="estilos.css">', "<style>\n" + css + "\n</style>")
html = cambia(html, '<script src="vendor/three-samplia.js"></script>\n', "<script>\n" + tres.replace("</script", "<\\/script") + "\n</script>\n")
html = cambia(html, '<script type="module" src="app.js"></script>',
              '<script>window.SAMPLIA_GLB="data:model/gltf-binary;base64,' + glb + '";</script>\n'
              '<script type="module">\n' + js.replace("</script", "<\\/script") + "\n</script>")
html = cambia(html, "Esta versión necesita servidor: abre index.html (la versión empaquetada) o sigue el LEEME.",
              "La máquina está tardando más de la cuenta. Revisa la conexión a internet y recarga.")
html = html.replace("<html lang=\"es\">", "<html lang=\"es\">\n<!-- GENERADO por herramientas/empaqueta.py desde index_dev.html: no editar a mano -->", 1)
(raiz / "index.html").write_text(html, encoding="utf-8")
print("index.html", round(len(html) / 1e6, 2), "MB")
