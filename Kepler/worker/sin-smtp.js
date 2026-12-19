// Reemplazo de nodemailer en Cloudflare (ver "alias" en wrangler.jsonc): los Workers no abren
// conexiones SMTP con nodemailer. Para enviar correo desde Cloudflare usa un proveedor por HTTP.

const sinSmtp = () => {
  throw new Error('El envío por SMTP no está disponible en Cloudflare Workers: configura un proveedor de correo por HTTP.');
};
export default { createTransport: sinSmtp };
export const createTransport = sinSmtp;
