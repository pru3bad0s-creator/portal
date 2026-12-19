# HomeDroid Browser Service

Servicio web ligero para desplegar desde **HomeDroid → Deployments**. Sustituye el proyecto Android anterior: no genera APK, no instala Chromium y no necesita Docker, root ni dependencias npm externas.

## Crear el Deployment

En HomeDroid → Deployments → New deployment:

| Campo | Valor |
|---|---|
| Source | Git |
| Repository | `https://github.com/pru3bad0s-creator/portal.git` |
| Branch | `main` |
| Working directory (if the form offers it) | `browser-lite` |
| Runtime | `Node.js` |
| Build command | *(vacío)* |
| Start command | `cd browser-lite && node server.js` (if working directory is repository root) |
| Port | `$PORT` / puerto asignado por HomeDroid |

Guarda y pulsa **Deploy / Start**. El proceso escucha en `0.0.0.0:$PORT`, como requiere el sistema de Deployments de HomeDroid.

## Verificación

- Página principal: `http://<IP-HOMEDROID>:<PUERTO>/`
- Health check: `http://<IP-HOMEDROID>:<PUERTO>/healthz` (responde JSON con `ok: true` y el estado de protección antimalware).
- Logs: el proceso informa el puerto de escucha en stdout.

## Funciones
- Historial persistente local de hasta 200 direcciones, con opción para borrarlo.
- Protección de navegación mediante comprobación de dominios contra el feed público URLhaus; actualización cada 6 horas.
- La protección antimalware es una capa de reputación de dominios conocidos, no sustituye un antivirus, DNS seguro ni la protección del sistema operativo.


- Barra de direcciones y búsqueda web.
- Atrás, adelante, recargar, inicio y abrir en otra pestaña.
- Interfaz adaptable a móvil, tablet y Android TV; controles utilizables con teclado/control remoto.
- Servidor Node.js sin paquetes externos; archivos estáticos servidos desde `public/`.

## Cookies y privacidad
- El historial se guarda en el `localStorage` del navegador cliente y no se envía al servidor.
- Las cookies de las páginas visitadas las administra el navegador del dispositivo. Por el aislamiento de seguridad entre dominios, la aplicación no puede leer ni administrar las cookies de otros sitios desde un iframe.
- No se guardan contraseñas ni contenido de páginas.

## Límites técnicos

El servicio es una interfaz web de navegación basada en un `iframe`; los sitios se cargan desde el navegador cliente. Algunos sitios bloquean la visualización integrada mediante políticas `X-Frame-Options` o CSP. Para esos sitios, usa **↗ Abrir en otra pestaña**. No es un proxy web ni incorpora un motor Chromium propio. El consumo depende del navegador del dispositivo cliente.
