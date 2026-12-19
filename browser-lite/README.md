# Browser Lite

Navegador Android ligero basado en el WebView del sistema. No incorpora Chromium ni descarga un motor de navegador propio.

## Objetivo
- Android 7.0 (API 24) o superior.
- Compatible con teléfonos, Android TV y Xiaomi Mi Box S mediante navegación táctil o control remoto.
- Java 11 y Android Gradle Plugin 8.7.3.
- Barra de direcciones, navegación atrás/adelante, recarga e inicio.
- Soporte de HTTP/HTTPS, incluidos servicios locales de la red.

## Compilar
Abre `browser-lite/` con Android Studio (JDK 17 para Gradle) y ejecuta `:app:assembleDebug`. El APK se genera en `app/build/outputs/apk/debug/`.

También existe un workflow de GitHub Actions que compila el APK de depuración y lo publica como artefacto.

## Consideraciones
El motor WebView y su consumo de memoria dependen de Android System WebView/Chrome instalado en el dispositivo. La aplicación no puede garantizar un límite fijo de RAM de 200 MB en todos los equipos.
