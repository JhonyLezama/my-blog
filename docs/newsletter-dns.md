# Newsletter: correo y DNS

La newsletter envía el correo de confirmación con [Resend](https://resend.com) mediante el dominio propio. La verificación de DNS es **manual**: este repositorio no crea ni modifica registros.

## 1. Variables de entorno

Copia `.env.local.example` a `.env.local` y rellena:

- `RESEND_API_KEY`: clave de API de Resend (Dashboard → API Keys). En producción, añádela también en la plataforma de despliegue.
- `NEWSLETTER_FROM_EMAIL`: remitente verificado, por ejemplo `Aliento <newsletter@tu-dominio.com>`.
- `NEWSLETTER_SITE_URL`: origen canónico (`https://tu-dominio.com`) usado para construir los enlaces del correo. No se deriva de `Host`/`X-Forwarded-*`: esos headers los controla quien visita y los enlaces llevan tokens.
- `SUPABASE_SERVICE_ROLE_KEY`: clave `service_role` de Supabase, **solo servidor**. El RPC `newsletter_subscribe` devuelve tokens de confirmación y baja, así que no está granteado a `anon`; la acción lo invoca con esta clave. Nunca la expongas al cliente ni la incluyas en `NEXT_PUBLIC_*`.

Sin `RESEND_API_KEY` o sin `NEWSLETTER_SITE_URL` el alta se registra en la base de datos pero no se envía el correo de confirmación; se escribe un error en el log del servidor y la acción sigue respondiendo éxito al visitante.

## 2. Verificar el dominio en Resend

1. Entra en Resend → **Domains** → **Add Domain** y usa el dominio desde el que quieres enviar (p. ej. `tu-dominio.com` o `newsletter.tu-dominio.com`).
2. Resend mostrará los registros exactos que debes publicar. **Copia los valores del panel**: son específicos de tu cuenta y cambian si se regeneran.
3. Añade los registros en el proveedor de DNS:
   - **SPF**: registro TXT de Resend autorizando sus servidores de envío. Si el dominio ya tiene un TXT de SPF, fusiona los mecanismos en un único registro en lugar de crear dos SPF.
   - **DKIM**: registros TXT (selector + valor) que Resend genera para tu dominio.
   - **CNAME de devolución**: registro CNAME que Resend indica para gestionar rebotes y quejas.
4. **DMARC recomendado**: publica un TXT en `_dmarc.tu-dominio.com` con una política inicial de observación (`p=none`) y ajusta la política después de revisar los informes.
5. Pulsa **Verify** en Resend y espera a que el dominio aparezca como verificado. La propagación DNS puede tardar desde unos minutos hasta 48 horas.

No hay valores de registro "genéricos" documentados aquí: usa siempre los que muestra tu panel de Resend.

## 3. Comprobación

Con las utilidades del sistema (o la herramienta de tu proveedor DNS):

```powershell
dig +short TXT tu-dominio.com
dig +short TXT resend._domainkey.tu-dominio.com
dig +short CNAME resend.tu-dominio.com
```

En Windows puedes usar `nslookup -type=TXT tu-dominio.com`. Después de la verificación, envía un correo de prueba desde el panel de Resend y revisa la bandeja de entrada y la carpeta de spam.

## 4. Aplicación y prueba real

1. Aplica la migración `supabase/migrations/20261128000007_fase4_newsletter.sql` en el proyecto de Supabase (SQL Editor o CLI). La migración revoca el execute de `newsletter_subscribe` a `anon`/`authenticated` y lo concede a `service_role`; los RPC de confirmación y baja siguen públicos.
2. Configura las variables de entorno en local y en producción (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEWSLETTER_SITE_URL` y las dos de Resend).
3. Alta desde la portada o el footer → revisa el correo → abre **Confirmar suscripción** → debe aparecer `/es/newsletter/confirmed?status=ok`.
4. Desde el correo de confirmación, abre **Darse de baja** → debe aparecer `/es/newsletter/unsubscribed?status=ok`.
5. Comprueba `/es/admin/subscribers` con una sesión de administrador: los estados `pending`, `confirmed` y `unsubscribed` deben reflejarse correctamente.

Estos pasos 1–5 son manuales y dependen de credentials y DNS reales; la suite automatizada cubre la lógica, no el envío ni la propagación DNS.
