// Script del navegador para /cierre: envía el formulario a /api/cierre y recarga la página, que
// ya muestra el cierre con su auditoría. «Usar ejemplo» llena datos ficticios para la demo.
//
// Va como texto dentro de una plantilla, así que no usa comillas invertidas ni ${} propios.

export function scriptCierre(ejemplo: {
  causa: string;
  resuelto: boolean;
  comentario: string;
}): string {
  return `
const EJEMPLO = ${JSON.stringify(ejemplo)};

// Después de guardar, la página vuelve con ?guardado: se avisa una vez y se limpia la dirección.
const parametros = new URLSearchParams(location.search);
if (parametros.has("guardado")) {
  const aviso = document.createElement("div");
  aviso.className = "aviso-flotante";
  aviso.setAttribute("role", "status");
  aviso.textContent = "Cierre de " + (parametros.get("reclamo") || "la visita") + " guardado. Ya cuenta en la agenda y en el panel.";
  document.body.appendChild(aviso);
  setTimeout(() => aviso.remove(), 6000);
  parametros.delete("guardado");
  history.replaceState(null, "", location.pathname + "?" + parametros + location.hash);
}

for (const form of document.querySelectorAll("form[data-reclamo]")) {
  const por = form.elements.por;
  const sub = form.elements.subcontratista;
  const error = form.querySelector(".error");
  const alternar = () => { sub.hidden = por.value !== ""; };
  por.addEventListener("change", alternar);
  alternar();

  form.querySelector("[data-ejemplo]").addEventListener("click", () => {
    form.elements.causa.value = EJEMPLO.causa;
    form.elements.resuelto.value = String(EJEMPLO.resuelto);
    form.elements.comentario.value = EJEMPLO.comentario;
  });

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    error.textContent = "";
    if (!form.elements.resuelto.value) {
      error.textContent = "Marca si quedó resuelto o si hay que volver.";
      form.querySelector("[name=resuelto]").focus();
      return;
    }
    const otro = por.value === "";
    if (otro && !sub.value.trim()) {
      error.textContent = "Escribe el nombre del subcontratista que fue.";
      sub.focus();
      return;
    }
    const partes = por.value.split("|");
    const cuerpo = {
      reclamo_id: form.dataset.reclamo,
      por_tipo: otro ? "subcontratista" : partes[0],
      por_nombre: otro ? sub.value : partes.slice(1).join("|"),
      categoria: form.elements.categoria.value,
      causa: form.elements.causa.value,
      comentario: form.elements.comentario.value,
    };
    if (form.elements.partida_id) cuerpo.partida_id = form.elements.partida_id.value;
    cuerpo.resuelto = form.elements.resuelto.value === "true";
    const boton = form.querySelector("[type=submit]");
    boton.disabled = true;
    boton.setAttribute("aria-busy", "true");
    boton.textContent = "Guardando";
    try {
      const r = await fetch("/api/cierre", { method: "POST", headers: { "content-type": "application/json", "x-actor": "tecnico" }, body: JSON.stringify(cuerpo) });
      const datos = await r.json();
      if (!datos.ok) throw new Error(datos.error || "No se pudo guardar");
      location.href = "/cierre?reclamo=" + encodeURIComponent(form.dataset.reclamo) + "&guardado=" + Date.now() + "#" + encodeURIComponent(form.dataset.reclamo);
    } catch (e) {
      error.textContent = e instanceof TypeError ? "No se pudo guardar: revisa la conexión y vuelve a intentar." : e.message;
      boton.disabled = false;
      boton.removeAttribute("aria-busy");
      boton.textContent = "Guardar cierre";
    }
  });
}
`;
}
