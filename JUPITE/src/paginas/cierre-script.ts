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
    const otro = por.value === "";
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
    if (form.elements.resuelto.value) cuerpo.resuelto = form.elements.resuelto.value === "true";
    const boton = form.querySelector("[type=submit]");
    boton.disabled = true;
    try {
      const r = await fetch("/api/cierre", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) });
      const datos = await r.json();
      if (!datos.ok) throw new Error(datos.error || "No se pudo guardar");
      location.href = "/cierre?reclamo=" + encodeURIComponent(form.dataset.reclamo) + "#" + encodeURIComponent(form.dataset.reclamo);
    } catch (e) {
      error.textContent = e.message;
      boton.disabled = false;
    }
  });
}
`;
}
