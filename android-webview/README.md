# HomeDroid Chromium WebView (Android)

Este módulo es el cliente Android nativo para páginas que el navegador web ligero no puede mostrar dentro de un `iframe`. Utiliza `android.webkit.WebView`, cuyo motor Chromium lo proporciona el componente Android System WebView/Chrome instalado y actualizado en el dispositivo; **no descarga ni empaqueta un Chromium completo dentro del APK**.

## Integración y validación del código fuente

Requisitos: Android Studio/Android SDK 35 y JDK 17. Abrir esta carpeta como módulo Android/Gradle dentro del proyecto anfitrión que vaya a ejecutar el navegador nativo. Para validar el código Java sin generar un APK, ejecutar `:app:compileDebugJavaWithJavac` (también es lo que realiza el workflow de GitHub Actions). Este repositorio no publica ni entrega APK como parte de este cambio.

## Incluye

- JavaScript, DOM Storage, cookies de terceros y medios HTML5.
- Navegación atrás/adelante/recargar y barra de direcciones.
- Alternancia de User-Agent entre modo móvil y escritorio.
- Safe Browsing cuando el proveedor WebView del dispositivo lo soporta.
- Bloqueo de contenido mixto y acceso local a archivos deshabilitado.
- URLs no HTTP(S) delegadas al sistema Android.

## Limitaciones

El motor Chromium/WebView es el proveedor del sistema operativo. En Android TV/Mi Box S debe estar instalado y actualizado Android System WebView o un proveedor WebView compatible. Las capacidades DRM, códecs, geolocalización, permisos de cámara/micrófono, ventanas emergentes y autenticación dependen del proveedor y del dispositivo; este módulo no concede automáticamente permisos sensibles. Este cliente nativo es distinto del servicio Node.js desplegable desde HomeDroid Deployments.
