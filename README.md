# FPBlocks · 1º CFGM IEA IES Justo Millán

> **Versión preliminar (`v0.1.0-alpha.5`)** en desarrollo con fines docentes y formativos.

Aplicación web educativa de programación visual por bloques (basada en **Google Blockly**, estilo Scratch) pensada para alumnado de **1º CFGM de Instalaciones Eléctricas y Automáticas (IEA)** del **IES Justo Millán**, compatible con **ESP32-S3 (`ESP32-S3-DevKitC-1`)** y **ESP32-C6 (`ESP32-C6-WROOM-1`)**.

Permite construir programas de forma libre y generar en tiempo real código limpio y listo para copiar en **Wokwi** tanto en **C++ (Arduino)** (`sketch.ino`) como en **MicroPython** (`main.py`).

---

## Descarga y uso 100 % offline (`dist/FPBlocks_1CFGM_IEA.html`)

No necesitas instalar nada ni tener conexión a internet en el aula:

1. Descarga el archivo único **`dist/FPBlocks_1CFGM_IEA.html`** (desde la sección **Releases** de GitHub o desde la carpeta [`dist/`](dist/FPBlocks_1CFGM_IEA.html)).
2. Haz doble clic para abrirlo directamente en tu navegador (Chrome, Edge o Firefox) mediante `file://`, o sírvelo en local.
3. Todo el núcleo de Google Blockly, estilos, sprites y generadores va incrustado en ese único archivo HTML.

---

## Características principales

- **Modo libre por defecto + «Práctica guiada» opcional:** al abrir o pulsar **Nuevo / Limpiar lienzo**, el espacio de trabajo arranca limpio con `▶ Iniciar` y `↻ Bucle` vacíos. El botón **🎯 Práctica guiada** permite abrir la guía de 6 pasos de **P3.02** cuando se desee y cerrarla con **`Cerrar guía ✕`**.
- **Tutorial transversal (`📖 Tutorial`):** consulta rápida accesible en todo momento con frases cortas y tarjetas visuales sobre variables, `INPUT_PULLUP`, condicionales `Si / Si no`, temporizadores con `millis()` y puerto serie sin saturar.
- **Ejemplos editables con protección docente:**
  - **Referencia libre:** `Pulsador (INPUT_PULLUP) + Relé 3 s + Serie`, abierta sin clave para ilustrar la estructura base.
  - **Soluciones y taller protegidos por clave docente** (cifrado local AES-GCM con PBKDF2 en `examples/presets.js`: la clave no figura en el código y las soluciones solo se descifran en el navegador al introducirla; desbloqueo recordado durante la sesión en `sessionStorage`).
- **Prevención de errores frecuentes:** selector inteligente de variables (`FieldLabVar`), detección en vivo de redeclaración/sombreado dentro de `Iniciar`/`Bucle`, aviso por diferencias de mayúsculas/minúsculas (`estadoboya` vs. `estadoBoya`) y cambio automático a comparación numérica con `millis()`.
- **Compatibilidad ESP32-S3 y ESP32-C6 + Wokwi:** PWM nativo a 50 Hz para servomotores SG90 (`ledcAttach` / `ledcWrite` en C++ y `PWM.duty_u16` en MicroPython), **Esquema de pines** por placa y guardar/abrir proyectos `.json` (compatibles con versiones previas mediante migración no destructiva).
- **PWA instalable + autoguardado local:** instalable como aplicación web progresiva (`manifest.webmanifest` + `sw.js` con aviso de actualización controlada), autoguardado automático en `localStorage` (`esp32_fpblocks_app_v1`) y modo oscuro opcional en el pie de página (`esp32_fpblocks_theme_v1`, arranque siempre en claro).

---

## Despliegue web independiente (Cloudflare Workers y Firebase Hosting)

Este repositorio incluye su propia configuración independiente (sin compartir proyecto ni recursos con `mtd-jccm`):

- **Cloudflare Workers Assets:** [`wrangler.jsonc`](wrangler.jsonc), [`_headers`](_headers) y [`.assetsignore`](.assetsignore) configurados para el Worker `esp32-fpblocks` sirviendo la raíz `.`.
- **Firebase Hosting:** [`firebase.json`](firebase.json), [`.firebaserc`](.firebaserc) y [`.github/workflows/firebase-hosting-merge.yml`](.github/workflows/firebase-hosting-merge.yml) configurados para un proyecto independiente (`esp32-fpblocks`; si al crearlo en Firebase se asigna otro ID único, actualiza `.firebaserc`, el `projectId` del workflow y el secreto `FIREBASE_SERVICE_ACCOUNT_ESP32_FPBLOCKS` en GitHub).

---

## Ejecución en modo desarrollo

Si quieres modificar el código fuente y regenerar el paquete offline:

```bash
# Servir la versión modular en local
python3 -m http.server 8000

# Regenerar dist/FPBlocks_1CFGM_IEA.html tras editar archivos
python3 scripts/build_dist.py
```

Consulta [`ARCHITECTURE.md`](ARCHITECTURE.md) para ver el detalle técnico de los módulos y el flujo de empaquetado.

---

## Autoría y Licencia

- **Autoría:** **ffgeduca**
- **Licencia:** [Creative Commons Atribución-NoComercial-CompartirIgual 4.0 Internacional (CC BY-NC-SA 4.0)](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.es) — consulta el archivo [`LICENSE`](LICENSE).
- **Componentes de terceros:** Google Blockly v11.2.2 (Apache License 2.0) incluido localmente en `vendor/blockly/` y en el paquete `dist/`.
