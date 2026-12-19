// Script del navegador de las páginas de operación (/gobernanza, /constructora, /incidentes):
// cada <form data-api data-accion> se envía como JSON con el actor elegido en el selector
// (encabezado x-actor). El servidor revisa el permiso: si no corresponde, muestra el error.
// Los campos «grupo.campo» se agrupan en un objeto; las casillas con el mismo nombre, en una lista.
//
// Va como texto dentro de una plantilla, así que no usa comillas invertidas ni ${} propios.

export function scriptOperacion(): string {
  return `
const selector = document.getElementById("actor");
// Con Cloudflare Access el selector viene fijo (deshabilitado) con el rol de quien entró.
if (selector && !selector.disabled) {
  const guardado = localStorage.getItem("atalaya_actor_" + selector.dataset.pagina);
  if (guardado) selector.value = guardado;
  selector.addEventListener("change", () => {
    localStorage.setItem("atalaya_actor_" + selector.dataset.pagina, selector.value);
  });
}

function leerFormulario(form) {
  const cuerpo = Object.assign({ accion: form.dataset.accion }, JSON.parse(form.dataset.campos || "{}"));
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === "checkbox") {
      if (!Array.isArray(cuerpo[el.name])) cuerpo[el.name] = [];
      if (el.checked) cuerpo[el.name].push(el.value);
      continue;
    }
    const partes = el.name.split(".");
    if (partes.length === 2) {
      cuerpo[partes[0]] = cuerpo[partes[0]] || {};
      if (el.value !== "") cuerpo[partes[0]][partes[1]] = el.value;
    } else {
      cuerpo[el.name] = el.value;
    }
  }
  return cuerpo;
}

for (const form of document.querySelectorAll("form[data-api]")) {
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const error = form.querySelector(".error");
    if (error) error.textContent = "";
    const boton = form.querySelector("[type=submit]");
    if (boton) boton.disabled = true;
    try {
      const r = await fetch(form.dataset.api, {
        method: "POST",
        headers: { "content-type": "application/json", "x-actor": selector ? selector.value : "" },
        body: JSON.stringify(leerFormulario(form)),
      });
      const datos = await r.json();
      if (!datos.ok) throw new Error((r.status === 403 ? "Sin permiso: " : "") + (datos.error || "No se pudo"));
      location.reload();
    } catch (e) {
      if (error) error.textContent = e.message;
      if (boton) boton.disabled = false;
    }
  });
}
`;
}
