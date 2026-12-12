/**
 * FPBlocks - Tutorial visual bajo demanda para alumnado de 1º CFGM IEA IES Justo Millan.
 * Frases muy cortas, bloques exactos, categoría de color y qué comprobar en Wokwi.
 */
(function (global) {
  'use strict';

  const FPBlocks = (global.FPBlocks = global.FPBlocks || {});
  FPBlocks.UI = FPBlocks.UI || {};

  let modalEl = null;
  let bodyEl = null;
  let closeBtnEl = null;
  let lastFocusedEl = null;
  let activeTopicId = 'vars';

  function getTopics() {
    const d = FPBlocks.Boards.getActiveBoard().workshopDefaults;
    return [
      {
        id: 'vars',
        tabLabel: '1. Variables',
        title: '1. Crear una variable vs. cambiar su valor',
        catIndex: 0,
        catName: 'Estructura y variables',
        catColor: '#EA580C',
        cards: [
          {
            badge: 'Solo 1 vez al principio',
            block: 'Crear variable [tipo] [nombre] = [valor]',
            where: 'Colócalo FUERA de «Iniciar» y «Bucle» (a la izquierda del lienzo).',
            example: 'estadoPIR (int) = 0 · estadoBoya (int) = 1 · ultimoAvisoMs (unsigned long) = 0',
            check: 'En C++ verás las variables arriba del todo, antes de void setup().',
          },
          {
            badge: 'Para guardar o cambiar',
            block: 'Establecer variable [elige nombre] = [nuevo valor]',
            where: 'Úsalo DENTRO de «Iniciar» o «Bucle» todas las veces que quieras.',
            example: 'Establecer variable estadoPIR = Leer pin digital ...',
            check: 'NUNCA uses «Crear variable» dentro de «Bucle». Elige el nombre de la lista para no fallar mayúsculas (estadoBoya ≠ estadoboya).',
          },
        ],
      },
      {
        id: 'pullup',
        tabLabel: '2. Entradas e INPUT_PULLUP',
        title: '2. Leer sensores digitales y usar INPUT_PULLUP',
        catIndex: 1,
        catName: 'Entradas y salidas',
        catColor: '#2563EB',
        cards: [
          {
            badge: 'Sensor con señal propia (PIR)',
            block: 'Leer pin digital [GPIO ' + d.pir + '] modo [Entrada (INPUT)]',
            where: 'Encájalo a la derecha de «Establecer variable estadoPIR =».',
            example: 'En reposo marca BAJO (0). Cuando detecta movimiento marca ALTO (1).',
            check: 'En C++ verás: pinMode(' + d.pir + ', INPUT); y digitalRead(' + d.pir + ').',
          },
          {
            badge: 'Contacto / Boya / Pulsador a masa (GND)',
            block: 'Leer pin digital [GPIO ' + d.boya + '] modo [Pull-up interno (INPUT_PULLUP)]',
            where: 'Conecta el contacto entre GPIO ' + d.boya + ' y GND (sin resistencia externa).',
            example: 'Con INPUT_PULLUP: abierto = ALTO (1) · cerrado a GND = BAJO (0).',
            check: 'En Wokwi, el contacto cerrado se comprueba con «estadoBoya = BAJO (LOW / 0)».',
          },
        ],
      },
      {
        id: 'conds',
        tabLabel: '3. Condicionales Si',
        title: '3. Tomar decisiones con «Si» y «Si / Si no»',
        catIndex: 2,
        catName: 'Control y tiempo',
        catColor: '#7C3AED',
        cards: [
          {
            badge: 'Elegir bloque',
            block: 'Si [condición] entonces  /  Si [condición] entonces ... Si no ...',
            where: 'Colócalo dentro de «Bucle». Usa «Si / Si no» cuando hay dos opciones (ej. servo a 180° o a 0°).',
            example: 'Dentro del hueco de la condición encaja siempre una comparación (=, ≠, ≥).',
            check: 'Nunca dejes el hueco de «Si» vacío ni pongas una variable sola sin comparar.',
          },
          {
            badge: 'Comparar',
            block: '[variable] [= / ≥] [ALTO / BAJO o número]',
            where: 'Encaja esta pieza dentro de «Si [ ] entonces».',
            example: 'estadoPIR = ALTO (HIGH / 1)   ó   Tiempo pasado desde ultimoAvisoMs >= 8000',
            check: 'Si pones un bloque de tiempo a la izquierda, la derecha cambia sola a número (8000).',
          },
        ],
      },
      {
        id: 'millis',
        tabLabel: '4. Tiempo con millis()',
        title: '4. Temporizador de 8 segundos sin bloquear el bucle',
        catIndex: 2,
        catName: 'Control y tiempo',
        catColor: '#9333EA',
        cards: [
          {
            badge: 'Paso A: anotar la hora',
            block: 'Establecer variable [ultimoAvisoMs] = [Tiempo actual desde inicio (ms)]',
            where: 'Dentro de «Si estadoPIR = ALTO», cuando enciendas el relé.',
            example: 'Guarda el instante exacto (millis()) en la variable ultimoAvisoMs.',
            check: 'En C++ genera: ultimoAvisoMs = millis();',
          },
          {
            badge: 'Paso B: comprobar si pasaron 8 s',
            block: 'Si [Tiempo pasado desde (ultimoAvisoMs) (ms) ≥ 8000] entonces',
            where: 'Debajo en «Bucle», y dentro apagas el relé (BAJO / LOW).',
            example: 'El ESP32 sigue leyendo la boya y el servo al instante sin esperar 8 segundos parado.',
            check: 'Evita usar «Esperar 8000 ms» (delay): bloquea toda la placa durante 8 segundos.',
          },
        ],
      },
      {
        id: 'serial',
        tabLabel: '5. Puerto Serie limpio',
        title: '5. Enviar mensajes por Serie sin saturar Wokwi',
        catIndex: 3,
        catName: 'Comunicaciones y registro',
        catColor: '#059669',
        cards: [
          {
            badge: 'Arrancar una vez',
            block: 'Iniciar puerto serie a [115200] baudios',
            where: 'Al principio de «Iniciar» + «Registrar [INICIO] mensaje ...».',
            example: 'Así ves en el Monitor Serie que el ESP32 ha arrancado bien.',
            check: 'En C++ aparece Serial.begin(115200); dentro de void setup().',
          },
          {
            badge: 'No imprimir en cada vuelta',
            block: 'Registrar [EVENTO / SALIDA] dentro de un «Si» por cambio',
            where: 'Imprime solo cuando ocurra algo (o usa una variable booleana/anterior para no repetir).',
            example: 'Si imprimes fuera de un «Si», el Monitor Serie se llenará de cientos de líneas por segundo.',
            check: 'En Wokwi el Monitor Serie debe mostrar una línea clara cada vez que cambia el PIR, el relé o la boya.',
          },
        ],
      },
    ];
  }

  function render(focusActiveTab) {
    if (!bodyEl) return;
    const topics = getTopics();
    const active = topics.find((t) => t.id === activeTopicId) || topics[0];

    const tabsHtml = topics
      .map((t) => {
        const isActive = t.id === active.id;
        return `
        <button
          id="tutorial-tab-${t.id}"
          type="button"
          class="tutorial-tab ${isActive ? 'is-active' : ''}"
          data-topic-id="${t.id}"
          role="tab"
          aria-selected="${isActive ? 'true' : 'false'}"
          aria-controls="tutorial-panel-${t.id}"
          tabindex="${isActive ? '0' : '-1'}"
        >
          ${t.tabLabel}
        </button>`;
      })
      .join('');

    const cardsHtml = active.cards
      .map(
        (c) => `
        <div class="tutorial-card">
          <div class="tutorial-card-top">
            <span class="tutorial-pill" style="background:${active.catColor}">${active.catName}</span>
            <span class="tutorial-step-badge">${c.badge}</span>
          </div>
          <div class="tutorial-block-name">🧱 Bloque: <code>${c.block}</code></div>
          <ul class="tutorial-points">
            <li><strong>Dónde ponerlo:</strong> ${c.where}</li>
            <li><strong>Ejemplo:</strong> ${c.example}</li>
            <li><strong>Qué comprobar:</strong> ${c.check}</li>
          </ul>
        </div>`
      )
      .join('');

    bodyEl.innerHTML = `
      <p class="tutorial-intro">
        Guía rápida de consulta para <strong>1º CFGM IEA IES Justo Millán</strong>. Elige una duda para ver qué bloque usar y dónde encajarlo:
      </p>
      <div class="tutorial-tabs" role="tablist" aria-label="Temas del tutorial">${tabsHtml}</div>
      <div
        id="tutorial-panel-${active.id}"
        class="tutorial-panel"
        role="tabpanel"
        aria-labelledby="tutorial-tab-${active.id}"
      >
        <div class="tutorial-panel-head">
          <h3>${active.title}</h3>
          <button
            type="button"
            id="btn-tutorial-open-cat"
            class="btn btn-primary"
            data-cat-index="${active.catIndex}"
          >
            Abrir «${active.catName}» en bloques
          </button>
        </div>
        <div class="tutorial-cards">${cardsHtml}</div>
      </div>
    `;

    const tabButtons = Array.from(bodyEl.querySelectorAll('.tutorial-tab'));
    tabButtons.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        activeTopicId = btn.dataset.topicId;
        render(false);
      });
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          const nextIdx = (idx + (e.key === 'ArrowRight' ? 1 : -1) + tabButtons.length) % tabButtons.length;
          activeTopicId = tabButtons[nextIdx].dataset.topicId;
          render(true);
        }
      });
    });

    if (focusActiveTab) {
      const currentTab = bodyEl.querySelector(`#tutorial-tab-${active.id}`);
      if (currentTab) currentTab.focus();
    }

    const openCatBtn = bodyEl.querySelector('#btn-tutorial-open-cat');
    if (openCatBtn) {
      openCatBtn.addEventListener('click', () => {
        const catIndex = Number(openCatBtn.dataset.catIndex);
        closeModal(false);
        if (FPBlocks.UI && FPBlocks.UI.Workspace) {
          FPBlocks.UI.Workspace.focusCategoryAndTarget(catIndex, null);
        }
      });
    }
  }

  function openModal(topicId) {
    if (!modalEl) return;
    lastFocusedEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (topicId) activeTopicId = topicId;
    render(false);
    modalEl.hidden = false;
    if (closeBtnEl) {
      requestAnimationFrame(() => closeBtnEl.focus());
    }
  }

  function closeModal(restoreFocus = true) {
    if (!modalEl) return;
    modalEl.hidden = true;
    if (restoreFocus && lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
    }
    lastFocusedEl = null;
  }

  FPBlocks.UI.TutorialModal = {
    init() {
      modalEl = document.getElementById('tutorial-modal');
      bodyEl = document.getElementById('tutorial-modal-body');
      const openBtn = document.getElementById('btn-tutorial');
      closeBtnEl = document.getElementById('btn-tutorial-close');

      if (openBtn) {
        openBtn.addEventListener('click', () => openModal());
      }
      if (closeBtnEl) {
        closeBtnEl.addEventListener('click', () => closeModal(true));
      }
      if (modalEl) {
        modalEl.addEventListener('click', (e) => {
          if (e.target === modalEl) {
            closeModal();
          }
        });
      }
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modalEl && !modalEl.hidden) {
          closeModal();
        }
      });
    },

    open(topicId) {
      openModal(topicId);
    },

    close() {
      closeModal();
    },
  };
})(window);
