// Acceso por rol con Cloudflare Access y enlaces firmados (docs/acceso.md): el JWT se verifica
// con un par RSA propio, el rol sale del correo, x-actor del navegador se ignora, los enlaces
// valen solo para lo suyo y, sin configuración, el demo queda exactamente igual.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  estadoAcceso,
  leerRoles,
  resolverRol,
  rutaDelRol,
  verificarJwt,
  type ClaveJwk,
} from "../src/dominio/acceso.ts";
import {
  alcanceDeEnlace,
  firmarEnlacesDelTexto,
  firmarRuta,
  recursoDe,
  verificarEnlace,
} from "../src/dominio/enlaces.ts";
import { Gobernanza } from "../src/dominio/gobernanza.ts";
import { evaluarRequisitos } from "../src/dominio/requisitos.ts";
import { paginaGobernanza } from "../src/paginas/gobernanza.ts";
import {
  ajustarRespuesta,
  ENCABEZADO_ENLACE,
  olvidarClavesDeAcceso,
  resumenAcceso,
  revisarAcceso,
  type ConsultasAcceso,
  type Paso,
} from "../src/transporte/acceso.ts";
import { vistaGobernanza } from "../src/transporte/operacion.ts";
import { almacenEnMemoria } from "./apoyo.ts";
import { errorDeSintaxis, scriptsEnLinea } from "./sintaxis.ts";

const AHORA = new Date("2026-12-18T18:00:00Z");
const S = Math.floor(AHORA.getTime() / 1000);
const EQUIPO = "altamira.cloudflareaccess.com";
const AUD = "aud-de-prueba-123";
const SECRETO = "enlaces-de-prueba";
const ROLES = {
  "jefa@altamira.cl": "jefatura",
  "@altamira.cl": "ejecutivo",
  "@constructora-x.cl": "constructora",
};

// --- Un par RSA propio y JWT firmados como los de Access --------------------------------------

const ALGORITMO = {
  name: "RSASSA-PKCS1-v1_5",
  modulusLength: 2048,
  publicExponent: new Uint8Array([1, 0, 1]),
  hash: "SHA-256",
};

async function parDeClaves(kid: string) {
  const par = (await crypto.subtle.generateKey(ALGORITMO, true, [
    "sign",
    "verify",
  ])) as CryptoKeyPair;
  const jwk = (await crypto.subtle.exportKey("jwk", par.publicKey)) as JsonWebKey;
  const publica: ClaveJwk = { kid, kty: "RSA", n: jwk.n ?? "", e: jwk.e ?? "", alg: "RS256" };
  return { privada: par.privateKey, publica, kid };
}

function b64url(datos: string | ArrayBuffer): string {
  const bytes = typeof datos === "string" ? new TextEncoder().encode(datos) : new Uint8Array(datos);
  return Buffer.from(bytes).toString("base64url");
}

async function jwt(
  par: { privada: CryptoKey; kid: string },
  cambios: Record<string, unknown> = {},
): Promise<string> {
  const cabecera = b64url(JSON.stringify({ alg: "RS256", kid: par.kid, typ: "JWT" }));
  const datos = b64url(
    JSON.stringify({
      aud: [AUD],
      iss: `https://${EQUIPO}`,
      email: "jefa@altamira.cl",
      iat: S - 60,
      nbf: S - 60,
      exp: S + 3600,
      ...cambios,
    }),
  );
  const firma = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    par.privada,
    new TextEncoder().encode(`${cabecera}.${datos}`),
  );
  return `${cabecera}.${datos}.${b64url(firma)}`;
}

const PAR = await parDeClaves("clave-1");
const OTRO_PAR = await parDeClaves("clave-1");
const ESPERADO = { aud: AUD, equipo: EQUIPO };

test("JWT de Access: válido, vencido, de otra aplicación, de otro equipo y con firma mala", async () => {
  const claves = [PAR.publica];
  const ok = await verificarJwt(await jwt(PAR), claves, ESPERADO, AHORA);
  assert.deepEqual(ok, { ok: true, correo: "jefa@altamira.cl", vence: S + 3600 });
  const conAudTexto = await verificarJwt(await jwt(PAR, { aud: AUD }), claves, ESPERADO, AHORA);
  assert.equal(conAudTexto.ok, true);

  const vencido = await verificarJwt(await jwt(PAR, { exp: S - 600 }), claves, ESPERADO, AHORA);
  assert.deepEqual(vencido, { ok: false, motivo: "El JWT venció" });
  const futuro = await verificarJwt(await jwt(PAR, { nbf: S + 600 }), claves, ESPERADO, AHORA);
  assert.equal(futuro.ok, false);
  const otraApp = await verificarJwt(await jwt(PAR, { aud: ["otra"] }), claves, ESPERADO, AHORA);
  assert.match(otraApp.ok ? "" : otraApp.motivo, /aud/);
  const otroEquipo = await verificarJwt(
    await jwt(PAR, { iss: "https://otro.cloudflareaccess.com" }),
    claves,
    ESPERADO,
    AHORA,
  );
  assert.match(otroEquipo.ok ? "" : otroEquipo.motivo, /iss/);

  // Mismo kid, otra clave privada: la firma no calza.
  const firmaMala = await verificarJwt(await jwt(OTRO_PAR), claves, ESPERADO, AHORA);
  assert.deepEqual(firmaMala, { ok: false, motivo: "Firma del JWT inválida" });
  // Datos cambiados después de firmar.
  const [h, , f] = (await jwt(PAR)).split(".");
  const cambiado = `${h ?? ""}.${b64url(JSON.stringify({ aud: [AUD], iss: `https://${EQUIPO}`, email: "intruso@altamira.cl", exp: S + 3600 }))}.${f ?? ""}`;
  assert.equal((await verificarJwt(cambiado, claves, ESPERADO, AHORA)).ok, false);

  const sinClave = await verificarJwt(await jwt(PAR), [], ESPERADO, AHORA);
  assert.equal(sinClave.ok ? false : sinClave.claveDesconocida, true);
  assert.equal((await verificarJwt("no.es.jwt", claves, ESPERADO, AHORA)).ok, false);
  const hs256 = `${b64url(JSON.stringify({ alg: "HS256", kid: "clave-1" }))}.${b64url("{}")}.x`;
  assert.equal((await verificarJwt(hs256, claves, ESPERADO, AHORA)).ok, false);
});

test("rol: el correo exacto gana al dominio, sin rol es null y las entradas malas no dan rol", () => {
  const { roles, errores } = leerRoles(JSON.stringify(ROLES));
  assert.deepEqual(errores, []);
  assert.equal(resolverRol("Jefa@Altamira.cl", roles), "jefatura");
  assert.equal(resolverRol("pedro@altamira.cl", roles), "ejecutivo");
  assert.equal(resolverRol("ana@constructora-x.cl", roles), "constructora");
  assert.equal(resolverRol("alguien@gmail.com", roles), null);
  assert.equal(resolverRol("pedro@sub.altamira.cl", roles), null);

  const malo = leerRoles({ "x@a.cl": "gerente", "sin-arroba": "jefatura", "@b.cl": "tecnico" });
  assert.equal(malo.roles.size, 1);
  assert.equal(malo.errores.length, 2);
  assert.deepEqual(leerRoles("{no es json").errores, ["ACCESO_ROLES no es JSON válido"]);
  assert.equal(leerRoles("").roles.size, 0);
});

test("configuración: sin variables es demo; con una sola, incompleta; con las dos, activa", () => {
  assert.deepEqual(estadoAcceso({}), { tipo: "demo" });
  assert.deepEqual(estadoAcceso({ ACCESO_EQUIPO: "", ACCESO_AUD: "" }), { tipo: "demo" });
  assert.equal(estadoAcceso({ ACCESO_EQUIPO: EQUIPO }).tipo, "incompleto");
  assert.equal(estadoAcceso({ ACCESO_AUD: AUD }).tipo, "incompleto");
  const activo = estadoAcceso({
    ACCESO_EQUIPO: `https://${EQUIPO}/`,
    ACCESO_AUD: AUD,
    ACCESO_ROLES: JSON.stringify(ROLES),
  });
  assert.equal(activo.tipo === "activo" ? activo.config.equipo : "", EQUIPO);
  assert.equal(rutaDelRol("jefatura", "/traza"), true);
  assert.equal(rutaDelRol("constructora", "/panel"), false);
  assert.equal(rutaDelRol("tecnico", "/orden/VIS-501"), true);
  assert.equal(rutaDelRol("agente", "/"), false);
});

// --- El portero del Worker ----------------------------------------------------------------

function entorno(extra: Record<string, string> = {}): Env {
  return {
    NOMBRE_INMOBILIARIA: "Inmobiliaria Altamira",
    ACCESO_EQUIPO: EQUIPO,
    ACCESO_AUD: AUD,
    ACCESO_ROLES: JSON.stringify(ROLES),
    ENLACES_SECRET: SECRETO,
    ...extra,
  } as unknown as Env;
}

/** Un fetch falso de /cdn-cgi/access/certs que cuenta cuántas veces lo llaman. */
function certs(claves: () => ClaveJwk[]) {
  const llamadas: string[] = [];
  const buscar = ((url: string) => {
    llamadas.push(url);
    return Promise.resolve(
      Response.json({ keys: claves(), public_cert: { kid: "x", cert: "..." } }),
    );
  }) as unknown as typeof fetch;
  return { buscar, llamadas };
}

const CONSULTAS: ConsultasAcceso = {
  fotoEn: (conversaciones, foto) =>
    Promise.resolve(conversaciones.includes("tecnico:rodrigo") && foto === "F-7"),
  visitaDe: (tecnico, visita) => Promise.resolve(tecnico === "rodrigo" && visita === "VIS-501"),
};

async function pasar(
  ruta: string,
  init: RequestInit = {},
  env = entorno(),
  buscar = certs(() => [PAR.publica]).buscar,
  ahora = AHORA,
): Promise<Paso> {
  const request = new Request(`https://postventa.example${ruta}`, init);
  return revisarAcceso(request, new URL(request.url), env, CONSULTAS, { ahora, buscar });
}

function estado(p: Paso): number {
  return p.tipo === "respuesta" ? p.respuesta.status : 200;
}

test("con Access, el actor sale del rol: x-actor del navegador se ignora", async () => {
  olvidarClavesDeAcceso();
  const token = await jwt(PAR, { email: "pedro@altamira.cl" });
  const p = await pasar("/api/gobernanza", {
    method: "POST",
    headers: { "cf-access-jwt-assertion": token, "x-actor": "jefatura" },
    body: JSON.stringify({ accion: "cambiar_modo", modo: "piloto", motivo: "prueba" }),
  });
  assert.equal(p.tipo, "pasa");
  assert.equal(p.pedido.headers.get("x-actor"), "ejecutivo");
  assert.deepEqual(p.identidad, { correo: "pedro@altamira.cl", actor: "ejecutivo" });
  // El cuerpo sigue entero para la ruta.
  assert.equal((await p.pedido.json<{ modo: string }>()).modo, "piloto");

  // En una ruta con bypass, el JWT llega en la cookie CF_Authorization.
  const porCookie = await pasar("/chat", { headers: { cookie: `CF_Authorization=${token}` } });
  assert.equal(porCookie.tipo === "pasa" ? porCookie.identidad?.actor : null, "ejecutivo");
});

test("con Access: sin JWT 401, correo sin rol 403, rol fuera de su página 403", async () => {
  olvidarClavesDeAcceso();
  const sinJwt = await pasar("/panel");
  assert.equal(estado(sinJwt), 401);
  const api = await pasar("/api/agenda");
  assert.equal(estado(api), 401);
  if (api.tipo === "respuesta")
    assert.equal((await api.respuesta.json<{ ok: boolean }>()).ok, false);

  const vencido = await pasar("/panel", {
    headers: { "cf-access-jwt-assertion": await jwt(PAR, { exp: S - 3600 }) },
  });
  assert.equal(estado(vencido), 401);
  if (vencido.tipo === "respuesta") assert.match(await vencido.respuesta.text(), /venció/);

  const sinRol = await pasar("/panel", {
    headers: { "cf-access-jwt-assertion": await jwt(PAR, { email: "x@gmail.com" }) },
  });
  assert.equal(estado(sinRol), 403);
  if (sinRol.tipo === "respuesta") {
    const html = await sinRol.respuesta.text();
    assert.match(html, /Tu correo no tiene rol/);
    assert.match(html, /x@gmail\.com/);
  }

  const constructora = {
    "cf-access-jwt-assertion": await jwt(PAR, { email: "ana@constructora-x.cl" }),
  };
  assert.equal(estado(await pasar("/panel", { headers: constructora })), 403);
  assert.equal(estado(await pasar("/constructora", { headers: constructora })), 200);
  // Su chat, sí; el de un cliente, no.
  assert.equal(
    estado(
      await pasar("/api/chat/conversacion?id=constructora:general", { headers: constructora }),
    ),
    200,
  );
  assert.equal(
    estado(await pasar("/api/chat/conversacion?id=cliente:REC-1001", { headers: constructora })),
    403,
  );
});

test("las claves se guardan en memoria y se bajan de nuevo si llega un kid desconocido", async () => {
  olvidarClavesDeAcceso();
  const nuevo = await parDeClaves("clave-2");
  let vigentes = [PAR.publica];
  const { buscar, llamadas } = certs(() => vigentes);
  const cab = async (par: typeof PAR) => ({ "cf-access-jwt-assertion": await jwt(par) });
  assert.equal(estado(await pasar("/", { headers: await cab(PAR) }, entorno(), buscar)), 200);
  assert.equal(estado(await pasar("/", { headers: await cab(PAR) }, entorno(), buscar)), 200);
  assert.deepEqual(llamadas, [`https://${EQUIPO}/cdn-cgi/access/certs`]);
  // Access rotó la clave: el kid nuevo obliga a bajarlas otra vez (pasados 30 s).
  vigentes = [PAR.publica, nuevo.publica];
  const despues = new Date(AHORA.getTime() + 60_000);
  assert.equal(
    estado(await pasar("/", { headers: await cab(nuevo) }, entorno(), buscar, despues)),
    200,
  );
  assert.equal(llamadas.length, 2);
  // Un kid inventado no hace bajar las claves en cada pedido.
  const falso = await parDeClaves("inventado");
  assert.equal(
    estado(await pasar("/", { headers: await cab(falso) }, entorno(), buscar, despues)),
    401,
  );
  assert.equal(llamadas.length, 2);
});

test("/tools/* y el webhook quedan fuera de Access; Access a medias falla cerrado", async () => {
  olvidarClavesDeAcceso();
  assert.equal(estado(await pasar("/tools/buscar-reclamo", { method: "POST", body: "{}" })), 200);
  assert.equal(estado(await pasar("/webhooks/elevenlabs", { method: "POST", body: "{}" })), 200);
  const medias = entorno({ ACCESO_AUD: "" });
  assert.equal(estado(await pasar("/panel", {}, medias)), 500);
});

test("enlace firmado: válido, vencido, de otra orden y la cookie que acota la API", async () => {
  olvidarClavesDeAcceso();
  const enlace = await firmarRuta("/orden/VIS-501", SECRETO, AHORA);
  assert.match(enlace, /^\/orden\/VIS-501\?vence=\d+&firma=[\w-]+$/);
  const ok = await pasar(enlace);
  assert.equal(ok.tipo, "pasa");
  assert.equal(ok.identidad, null);
  assert.equal(ok.pedido.headers.get(ENCABEZADO_ENLACE), "orden:VIS-501");
  assert.match(
    ok.cookie ?? "",
    /^atalaya_orden=.+; Path=\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Lax$/,
  );

  // La misma firma en otra orden no vale.
  assert.equal(estado(await pasar(enlace.replace("VIS-501", "VIS-502"))), 401);
  // Vencido: 31 días después.
  const tarde = new Date(AHORA.getTime() + 31 * 86_400_000);
  const vencido = await pasar(enlace, {}, entorno(), undefined, tarde);
  assert.equal(estado(vencido), 401);
  if (vencido.tipo === "respuesta") assert.match(await vencido.respuesta.text(), /venció/);
  // Sin ENLACES_SECRET no hay enlaces que valgan.
  assert.equal(estado(await pasar(enlace, {}, entorno({ ENLACES_SECRET: "" }))), 401);

  // La cookie abre el .json y el .ics de esa orden, nada más.
  const cookie = (ok.cookie ?? "").split(";")[0] ?? "";
  assert.equal(estado(await pasar("/api/orden/VIS-501.json", { headers: { cookie } })), 200);
  assert.equal(estado(await pasar("/orden/VIS-501.ics", { headers: { cookie } })), 200);
  assert.equal(estado(await pasar("/orden/VIS-502", { headers: { cookie } })), 401);
  assert.equal(estado(await pasar("/panel", { headers: { cookie } })), 401);
});

test("enlace del chat del técnico: su conversación, sus fotos y sus fichas; nada más", async () => {
  olvidarClavesDeAcceso();
  const enlace = await firmarRuta("/chat/tecnico?id=rodrigo", SECRETO, AHORA);
  const pagina = await pasar(enlace);
  assert.equal(pagina.tipo, "pasa");
  const cookie = (pagina.cookie ?? "").split(";")[0] ?? "";
  const post = (cuerpo: unknown) => ({
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  assert.equal(
    estado(await pasar("/api/chat/conversacion?id=tecnico:rodrigo", { headers: { cookie } })),
    200,
  );
  assert.equal(
    estado(
      await pasar(
        "/api/chat/mensaje",
        post({ conversacion: "tecnico:rodrigo", de: "persona", texto: "hola" }),
      ),
    ),
    200,
  );
  // No escribe como postventa ni en otra conversación, ni ve la bandeja.
  assert.equal(
    estado(
      await pasar(
        "/api/chat/mensaje",
        post({ conversacion: "tecnico:rodrigo", de: "postventa", texto: "x" }),
      ),
    ),
    401,
  );
  assert.equal(
    estado(
      await pasar(
        "/api/chat/mensaje",
        post({ conversacion: "cliente:REC-1001", de: "persona", texto: "x" }),
      ),
    ),
    401,
  );
  assert.equal(
    estado(
      await pasar(
        "/api/chat/ficha",
        post({ conversacion: "tecnico:rodrigo", visita_id: "VIS-501" }),
      ),
    ),
    401,
  );
  assert.equal(estado(await pasar("/api/chat/contactos", { headers: { cookie } })), 401);
  // Fotos y fichas: solo las suyas (lo mira en los datos).
  assert.equal(estado(await pasar("/api/chat/foto/F-7", { headers: { cookie } })), 200);
  assert.equal(estado(await pasar("/api/chat/foto/F-8", { headers: { cookie } })), 401);
  assert.equal(estado(await pasar("/orden/VIS-501.md", { headers: { cookie } })), 200);
  assert.equal(estado(await pasar("/orden/VIS-777", { headers: { cookie } })), 401);
  // El cliente con su enlace: su reclamo, no el de otro.
  const cliente = await firmarRuta("/chat/cliente?reclamo=REC-1001", SECRETO, AHORA);
  assert.equal(estado(await pasar(cliente)), 200);
  assert.equal(estado(await pasar(cliente.replace("REC-1001", "REC-1002"))), 401);
});

test("dominio de enlaces: recurso, firma, alcance y la firma de los enlaces de un texto", async () => {
  const p = (ruta: string) => new URL(ruta, "https://x.cl");
  assert.equal(recursoDe("/orden/VIS-501.md", new URLSearchParams()), "orden:VIS-501");
  assert.equal(recursoDe("/chat/cliente", p("/c?reclamo=1001").searchParams), "cliente:REC-1001");
  assert.equal(recursoDe("/panel", new URLSearchParams()), null);
  const u = p(await firmarRuta("/orden/VIS-501", SECRETO, AHORA));
  const vence = u.searchParams.get("vence") ?? "";
  const firma = u.searchParams.get("firma") ?? "";
  assert.equal((await verificarEnlace("orden:VIS-501", vence, firma, SECRETO, AHORA)).ok, true);
  assert.equal((await verificarEnlace("orden:VIS-501", vence, firma, "otro", AHORA)).ok, false);
  assert.equal((await verificarEnlace("orden:VIS-502", vence, firma, SECRETO, AHORA)).ok, false);
  const pedido = { metodo: "GET", ruta: "/panel", params: new URLSearchParams(), cuerpo: null };
  assert.deepEqual(alcanceDeEnlace("orden:VIS-501", pedido), { tipo: "no" });

  const texto = "Versión imprimible: https://postventa.example/orden/VIS-501. Gracias";
  const firmado = await firmarEnlacesDelTexto(texto, SECRETO, AHORA);
  assert.match(
    firmado,
    /https:\/\/postventa\.example\/orden\/VIS-501\?vence=\d+&firma=[\w-]+\. Gracias$/,
  );
  assert.equal(await firmarEnlacesDelTexto(texto, "", AHORA), texto);
  assert.equal(await firmarRuta("/panel", SECRETO, AHORA), "/panel");
});

test("sin ACCESO_EQUIPO ni ACCESO_AUD el demo queda intacto: pasa el mismo pedido, sin cambios", async () => {
  const env = { NOMBRE_INMOBILIARIA: "Demo" } as unknown as Env;
  for (const ruta of ["/panel", "/api/gobernanza", "/orden/VIS-501", "/chat/cliente?reclamo=1"]) {
    const request = new Request(`https://postventa.example${ruta}`, {
      headers: { "x-actor": "jefatura" },
    });
    const p = await revisarAcceso(request, new URL(request.url), env, CONSULTAS, { ahora: AHORA });
    assert.equal(p.tipo, "pasa");
    assert.equal(p.pedido, request);
    assert.equal(p.identidad, null);
    const respuesta = new Response("<p>hola</p>", { headers: { "content-type": "text/html" } });
    assert.equal(await ajustarRespuesta(respuesta, p), respuesta);
  }
  // Nadie se hace pasar por un enlace firmado en el demo.
  const marcado = new Request("https://postventa.example/chat/cliente?reclamo=1", {
    headers: { [ENCABEZADO_ENLACE]: "cliente:REC-1" },
  });
  const p = await revisarAcceso(marcado, new URL(marcado.url), env, CONSULTAS, { ahora: AHORA });
  assert.equal(p.tipo === "pasa" ? p.pedido.headers.has(ENCABEZADO_ENLACE) : true, false);
  assert.deepEqual(resumenAcceso(env), {
    configurado: false,
    detalle: "Sin ACCESO_EQUIPO ni ACCESO_AUD",
  });
});

test("la cabecera de operación muestra quién entró y su rol, con el selector fijo y JS válido", async () => {
  const almacen = almacenEnMemoria();
  const demo = paginaGobernanza("Inmobiliaria Altamira", await vistaGobernanza(almacen, AHORA));
  assert.match(demo, /Actuar como/);
  const paso: Paso = {
    tipo: "pasa",
    pedido: new Request("https://postventa.example/gobernanza"),
    identidad: { correo: "jefa@altamira.cl", actor: "jefatura" },
    cookie: null,
  };
  const respuesta = await ajustarRespuesta(
    new Response(demo, { headers: { "content-type": "text/html; charset=utf-8" } }),
    paso,
  );
  const html = await respuesta.text();
  assert.match(html, /Entraste como <b>jefa@altamira\.cl<\/b> · Jefatura de postventa/);
  assert.ok(!html.includes("Actuar como"));
  assert.match(
    html,
    /<select id="actor" data-pagina="gobernanza" disabled hidden><option value="jefatura" selected>/,
  );
  for (const codigo of scriptsEnLinea(html)) assert.equal(errorDeSintaxis(codigo), "");
});

test("requisito «Acceso por rol configurado»: pendiente en demo, bloqueado fuera de demo sin Access", () => {
  const base = { telefonia_verificada: false, pausas: [] };
  const de = (l: ReturnType<typeof evaluarRequisitos>, id: string) => l.find((r) => r.id === id);
  const demo = evaluarRequisitos({ gobernanza: { ...base, modo: "demo" }, importado: {} });
  assert.equal(de(demo, "acceso_configurado")?.estado, "pendiente");
  const piloto = evaluarRequisitos({ gobernanza: { ...base, modo: "piloto" }, importado: {} });
  assert.equal(de(piloto, "acceso_configurado")?.estado, "bloqueado");
  assert.match(de(piloto, "acceso_configurado")?.evidencia ?? "", /sin Cloudflare Access/);
  const acceso = resumenAcceso(entorno());
  assert.equal(acceso.configurado, true);
  const conAccess = evaluarRequisitos({
    gobernanza: { ...base, modo: "observacion" },
    importado: {},
    acceso,
  });
  assert.equal(de(conAccess, "acceso_configurado")?.estado, "cumplido");
  assert.equal(de(conAccess, "proteccion_paneles")?.estado, "cumplido");
  // ACCESO_ROLES con errores no cuenta como configurado.
  assert.equal(resumenAcceso(entorno({ ACCESO_ROLES: "{malo" })).configurado, false);
});

test("Gobernanza sigue revisando el permiso con el actor del rol", async () => {
  // El rol ejecutivo no puede cambiar el modo aunque el navegador diga jefatura.
  const g = new Gobernanza(almacenEnMemoria());
  await assert.rejects(
    g.cambiarModo("ejecutivo", { modo: "piloto", motivo: "prueba" }, AHORA),
    /no puede cambiar modo/,
  );
});
