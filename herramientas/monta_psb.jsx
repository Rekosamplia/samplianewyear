// Añade el vinilo navideño como grupo de capas sobre la plantilla UV original y guarda una copia PSB
app.displayDialogs = DialogModes.NO;
var src = new File("/Users/rekosamplia/Desktop/CLAUDE PROJECTS/FELICITACION NAVIDAD SAMPLIA/SAMPLIAXMAS/03_SAMPLIA_Maquina_Navidad/../../MATERIAL/TEXTURAS/texturas.psb");
var outF = new File("/Users/rekosamplia/Desktop/CLAUDE PROJECTS/FELICITACION NAVIDAD SAMPLIA/SAMPLIAXMAS/03_SAMPLIA_Maquina_Navidad/textura/texturas_NAVIDAD_SAMPLIA_2026.psb");
var capas = new Folder("/Users/rekosamplia/Desktop/CLAUDE PROJECTS/FELICITACION NAVIDAD SAMPLIA/SAMPLIAXMAS/03_SAMPLIA_Maquina_Navidad/textura/capas").getFiles("*.png");
capas.sort();
var doc = app.open(src);
// ocultar el diseño anterior (crackers) para que quede como referencia
for (var i = 0; i < doc.layers.length; i++) { try { doc.layers[i].visible = false; } catch (e) {} }
var grp = doc.layerSets.add(); grp.name = "NAVIDAD SAMPLIA 2026 · Vinilo máquina";
grp.move(doc.layers[0], ElementPlacement.PLACEBEFORE);
for (var k = 0; k < capas.length; k++) {
  var d2 = app.open(capas[k]);
  var nm = decodeURI(capas[k].name).replace(/\.png$/, "").replace(/^\d\d_/, "").replace(/_/g, " ");
  d2.activeLayer.duplicate(doc, ElementPlacement.PLACEATBEGINNING);
  d2.close(SaveOptions.DONOTSAVECHANGES);
  app.activeDocument = doc;
  var l = doc.activeLayer; l.name = nm;
  l.move(grp, ElementPlacement.PLACEATBEGINNING);
}
grp.visible = true;
// guardar como PSB (formato grande) vía ActionManager
var desc = new ActionDescriptor(); var o = new ActionDescriptor();
o.putBoolean(stringIDToTypeID("maximizeCompatibility"), true);
desc.putObject(charIDToTypeID("As  "), stringIDToTypeID("largeDocumentFormat"), o);
desc.putPath(charIDToTypeID("In  "), outF);
desc.putBoolean(charIDToTypeID("Cpy "), true);
executeAction(charIDToTypeID("save"), desc, DialogModes.NO);
doc.close(SaveOptions.DONOTSAVECHANGES);
"OK";
