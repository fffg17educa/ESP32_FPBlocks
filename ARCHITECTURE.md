# Arquitectura y empaquetado de LabBlocks

Documento técnico de referencia para mantener el código fuente, regenerar el paquete offline en `dist/` y publicar nuevas versiones preliminares en GitHub bajo los estándares de **fffg17educa**.

---

## 1. Estructura de carpetas y responsabilidades

```text
ESP32_LabBlocks/
├── index.html                      # Entrada modular (carga CSS, vendor/blockly y módulos LabBlocks)
├── app.js                          # Orquestador principal (placas, menús, modales, JSON y eventos)
├── LICENSE                         # Licencia CC BY-NC-SA 4.0 (fffg17educa) + aviso Apache 2.0 Blockly
├── README.md                       # Documentación de aula, uso offline y licencia
├── ARCHITECTURE.md                 # Este documento técnico
├── .gitignore                      # Exclusión de binarios pesados, borradores y temporales
├── css/
│   └── styles.css                  # Hoja de estilos única de la aplicación y modales
├── vendor/
│   └── blockly/                    # Copia local de Google Blockly v11.2.2 (sin dependencias CDN)
│       ├── blockly_compressed.js
│       ├── msg/es.js
│       └── media/sprites.png
├── boards/
│   └── pins.js                     # Perfiles ESP32-S3-DevKitC-1 y ESP32-C6-WROOM-1, pines y utilidades
├── blocks/
│   ├── structure.js                # Iniciar, Bucle, constantes, variables tipadas y FieldLabVar
│   ├── io.js                       # Lectura/escritura digital (INPUT/INPUT_PULLUP), SG90 y ADC1
│   ├── control.js                  # Condicionales, comparaciones (auto-número), lógica y millis()
│   ├── serial.js                   # Puerto serie (115200), eventos y filas CSV
│   ├── sensors.js                  # Sensores y actuadores del taller (PIR, boya, DHT22, I2C, etc.)
│   └── toolbox.js                  # Tema visual LabBlocksTheme (Zelos) y paleta JSON en español
├── generators/
│   ├── cpp.js                      # Generador C++ (Arduino Core ESP32 v3.x: ledcAttach/ledcWrite)
│   └── micropython.js              # Generador MicroPython (machine.Pin, PWM.duty_u16, ticks_ms)
├── examples/
│   └── presets.js                  # Referencia libre y soluciones protegidas por EXAMPLES_PASSWORD
├── guide/
│   ├── validator.js                # Validador en vivo (sombreado, mayúsculas, condiciones vacías)
│   └── assistant.js                # Práctica guiada opcional (P3.02) oculta en modo libre
├── ui/
│   ├── workspace.js                # Inyección de Blockly, modo libre, resaltado y refresco
│   ├── codePanel.js                # Visor lateral C++/MicroPython, avisos, copiar y descargar
│   ├── pinModal.js                 # Modal «Esquema de pines» por placa
│   └── tutorialModal.js            # Modal «Tutorial» transversal para 1º CFGM IEA
├── scripts/
│   └── build_dist.py               # Empaquetador Python 3 hacia dist/LabBlocks_1CFGM_IEA.html
└── dist/
    └── LabBlocks_1CFGM_IEA.html    # Aplicación 100 % autocontenida y offline (archivo único)
```

Todos los módulos JS usan el espacio de nombres `window.LabBlocks` mediante IIFE (`'use strict'`), evitando módulos ES para funcionar sin errores CORS al abrirse directamente con `file://`.

---

## 2. Cómo funciona el empaquetado en `dist/`

El script [`scripts/build_dist.py`](scripts/build_dist.py) utiliza únicamente la biblioteca estándar de Python 3:

1. **Estilos:** lee `css/styles.css`, escapa cualquier `</style` interno (`<\/style`) y lo incrusta dentro de `<style>...</style>` en el `<head>`.
2. **Blockly 100 % offline:**
   - Lee `vendor/blockly/blockly_compressed.js` y `vendor/blockly/msg/es.js`.
   - Convierte `vendor/blockly/media/sprites.png` a Data URI (`data:image/png;base64,...`) y parchea la copia incrustada de Blockly para sustituir la URL por defecto y las referencias a cursores `.cur` externos, evitando cualquier petición de red.
   - Define `window.LABBLOCKS_OFFLINE_MODE = true` antes de cargar los módulos de UI.
3. **Orden estricto de scripts:** incrusta los 19 archivos JS dentro de bloques `<script>...</script>` al final del `<body>` en el orden exacto definido en `JS_ORDER`, escapando cualquier `</script` literal (`<\/script`).
4. **Verificación automática:** comprueba que no quede ninguna referencia a CDN externos (`cdn.jsdelivr.net`, `unpkg.com`, `blockly-demo.appspot.com`), que las etiquetas `<style>` y `<script>` estén balanceadas 1:1 y que no haya cierres sin escapar dentro de su contenido.

Para regenerar el archivo tras cualquier cambio:

```bash
python3 scripts/build_dist.py
```

---

## 3. Versionado y publicación de Pre-releases (`v0.1.0-alpha.x`)

Se sigue el flujo semántico de versiones preliminares en la rama `main`:

1. **Actualizar versión visible** si procede (por ejemplo en `index.html`, `README.md` y etiqueta del release).
2. **Regenerar y verificar el paquete offline:**
   ```bash
   python3 scripts/build_dist.py
   ```
3. **Confirmar estado y subir cambios a GitHub:**
   ```bash
   git status
   git add .
   git commit -m "Descripción clara del cambio"
   git push origin main
   ```
4. **Publicar o actualizar el pre-release adjuntando el HTML:**
   ```bash
   # Nuevo pre-release
   gh release create v0.1.0-alpha.2 dist/LabBlocks_1CFGM_IEA.html \
     --title "v0.1.0-alpha.2 - Versión preliminar" \
     --notes "Cambios de la versión preliminar (CC BY-NC-SA 4.0 - fffg17educa)." \
     --prerelease

   # O reemplazar el adjunto en un pre-release existente
   gh release upload v0.1.0-alpha.1 dist/LabBlocks_1CFGM_IEA.html --clobber
   ```
