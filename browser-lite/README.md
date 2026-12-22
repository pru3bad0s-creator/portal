# HomeDroid Browser Service

Servicio web ligero para desplegar desde **HomeDroid → Deployments**. Sustituye el proyecto Android anterior: no genera APK para el servicio web ni necesita Docker, root o dependencias npm externas. El proyecto también incluye el código fuente de un cliente Android nativo basado en Android System WebView (Chromium).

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


- Barra de direcciones y búsqueda web con agregación de Bing, DuckDuckGo y Wikipedia; fallback de Bing HTML si RSS devuelve pocos elementos, deduplicación y paginación (hasta 20 resultados por proveedor y página, sujeto a disponibilidad de cada motor).
- Botón para alternar entre vista móvil simulada (390 × 844 aprox.) y vista escritorio adaptable; no modifica el user-agent del navegador.
- Iframe con permisos multimedia/pantalla completa y aviso tras 12 segundos de espera, con opción de abrir la página completa. En páginas SENAMHI se muestra además un aviso por sus paneles meteorológicos anidados/interactivos.
- Aviso de espera prolongada y acceso directo para abrir el sitio en el navegador completo.
- Atrás, adelante, recargar, inicio, historial y abrir en otra pestaña.
- Interfaz adaptable a móvil, tablet y Android TV; controles utilizables con teclado/control remoto.
- Servidor Node.js sin paquetes externos; archivos estáticos servidos desde `public/`.

## Cookies y privacidad
- El historial se guarda en el `localStorage` del navegador cliente y no se envía al servidor.
- Las cookies de las páginas visitadas las administra el navegador del dispositivo. Por el aislamiento de seguridad entre dominios, la aplicación no puede leer ni administrar las cookies de otros sitios desde un iframe.
- No se guardan contraseñas ni contenido de páginas.

## Límites técnicos

El servicio es una interfaz web de navegación basada en un `iframe`; los sitios se cargan y ejecutan en el motor del navegador cliente. Se habilitaron permisos HTML5 habituales (autoplay, medios cifrados, pantalla completa y picture-in-picture), pero esto no sustituye un motor Chromium propio. Un sitio puede impedir por diseño su inserción mediante `X-Frame-Options` o CSP `frame-ancestors`; ningún atributo del iframe puede anular esas políticas. En esos casos debe abrirse con **↗ Abrir en otra pestaña** o **Abrir página completa**. SENAMHI presenta contenido de pronóstico y paneles insertados; la vista exterior puede cargar mientras sus marcos internos siguen sujetos a las políticas del propio portal y de sus proveedores. Para garantizar compatibilidad equivalente a Chrome con cualquier web dinámica, el cliente tendría que usar un WebView/Chromium nativo en Android, no un iframe dentro de esta interfaz web.


## Cliente Android con motor Chromium

El servicio Node mantiene el modo iframe como compatibilidad web. Para una navegación completa en Android, el mismo repositorio incluye el módulo fuente `android-webview/`, que utiliza Android System WebView (motor Chromium actualizado por el sistema), JavaScript, DOM Storage, cookies de terceros, medios HTML5, navegación y cambio real de user-agent entre móvil y escritorio. Este módulo es código fuente del proyecto; no se entrega ni se incorpora un APK al servicio Node. Debe integrarse/ejecutarse como cliente Android para que la navegación use el motor Chromium nativo. El workflow **Validate Android WebView source** comprueba la compilación Java sin publicar un APK.

El pronóstico de SENAMHI contiene paneles meteorológicos insertados (iframes) y recursos externos. El WebView nativo ofrece un entorno más completo que el iframe del portal, aunque el contenido de terceros y las políticas del propio SENAMHI siguen dependiendo de sus servidores y del WebView instalado en el dispositivo.
