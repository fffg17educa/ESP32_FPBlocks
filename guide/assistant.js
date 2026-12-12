/**
 * FPBlocks - Asistente guiado paso a paso (1º CFGM IEA IES Justo Millan).
 * Detecta el estado actual del lienzo (variables, Iniciar y Bucle), marca los 6 pasos
 * básicos y orienta qué bloque añadir a continuación con explicación y resaltado visual.
 */
(function (global) {
  'use strict';

  const FPBlocks = (global.FPBlocks = global.FPBlocks || {});
  FPBlocks.Guide = FPBlocks.Guide || {};

  let containerEl = null;
  let visible = false; // Modo libre por defecto: el panel permanece oculto hasta abrir una práctica guiada
  let collapsed = false;
  let activePracticeId = 'p302';
  let focusedStepId = null;
  let lastWorkspace = null;
  let onLayoutChangeCallback = null;

  const PRACTICES = [
    {
      id: 'p302',
      title: 'P3.02 · PIR + Boya + Relé 8 s + Servo',
      description: 'Guía paso a paso de 6 pasos para Iniciar y Bucle.',
    },
  ];

  /**
   * Recoge todos los bloques descendientes de un bloque raíz dado (incluyéndolo).
   */
  function collectDescendants(rootBlock) {
    if (!rootBlock) return [];
    if (typeof rootBlock.getDescendants === 'function') {
      return rootBlock.getDescendants(false);
    }
    return [rootBlock];
  }

  function collectByType(workspace, type) {
    return workspace ? workspace.getBlocksByType(type, false) : [];
  }

  function hasBlockType(blocks, type) {
    return blocks.some((b) => b.type === type);
  }

  function hasSerialOutput(blocks) {
    return blocks.some(
      (b) =>
        b.type === 'lab_serial_print' ||
        b.type === 'lab_serial_event' ||
        b.type === 'lab_serial_event_value' ||
        b.type === 'lab_serial_csv'
    );
  }

  function hasOutputState(blocks, state) {
    return blocks.some(
      (b) =>
        (b.type === 'lab_digital_write' && b.getFieldValue('STATE') === state) ||
        (b.type === 'lab_actuator_relay' && b.getFieldValue('STATE') === state)
    );
  }

  function hasSensorRead(blocks) {
    return blocks.some(
      (b) =>
        b.type === 'lab_digital_read' ||
        b.type === 'lab_sensor_pir' ||
        b.type === 'lab_sensor_contact'
    );
  }

  function hasPullupRead(blocks) {
    return blocks.some(
      (b) =>
        (b.type === 'lab_digital_read' && b.getFieldValue('MODE') === 'INPUT_PULLUP') ||
        b.type === 'lab_sensor_contact'
    );
  }

  /**
   * Construye la definición de los 6 pasos adaptada a los pines de la placa activa.
   */
  function getStepDefinitions(board) {
    const d = board.workshopDefaults;
    return [
      {
        id: 'step_1',
        number: 1,
        section: 'setup',
        title: 'Crear variables básicas',
        shortDesc: 'Crea estadoPIR, estadoBoya y ultimoAvisoMs con su valor inicial.',
        categoryIndex: 0,
        targetBlockType: null,
        hint: `Abre la categoría "Estructura y variables", arrastra 3 bloques "Crear variable" a la parte superior del lienzo (fuera de Iniciar/Bucle) y nómbralos estadoPIR (int = 0), estadoBoya (int = 1) y ultimoAvisoMs (unsigned long = 0). También puedes añadir constantes de pin (PIR=${d.pir}, Boya=${d.boya}, Relé=${d.rele}, Servo=${d.servo}).`,
      },
      {
        id: 'step_2',
        number: 2,
        section: 'setup',
        title: 'Iniciar puerto serie (115200)',
        shortDesc: 'Arranca Serial a 115200 baudios y envía un mensaje [INICIO].',
        categoryIndex: 3,
        targetBlockType: 'lab_setup',
        hint: 'En "Comunicaciones y registro", mete dentro de "▶ Iniciar" el bloque "Iniciar puerto serie a 115200 baudios" y debajo "Registrar [INICIO] mensaje Sistema listo".',
      },
      {
        id: 'step_3',
        number: 3,
        section: 'setup',
        title: 'Salidas en reposo y lectura inicial',
        shortDesc: `Pon el relé (GPIO ${d.rele}) en BAJO, el servo (GPIO ${d.servo}) a 0° y lee PIR/boya.`,
        categoryIndex: 1,
        targetBlockType: 'lab_setup',
        hint: `Dentro de "▶ Iniciar", añade "Escribir pin digital" (${d.rele} en BAJO), "Mover servomotor SG90" (${d.servo} a 0°) y guarda la lectura inicial de PIR (GPIO ${d.pir}, INPUT) y boya (GPIO ${d.boya}, INPUT_PULLUP).`,
      },
      {
        id: 'step_4',
        number: 4,
        section: 'loop',
        title: 'PIR + Relé + guardar millis()',
        shortDesc: `Lee PIR (GPIO ${d.pir}); si está ALTO, activa relé (${d.rele}), guarda ultimoAvisoMs y registra evento.`,
        categoryIndex: 2,
        targetBlockType: 'lab_loop',
        hint: `Dentro de "↻ Bucle", actualiza estadoPIR leyendo GPIO ${d.pir}. Añade "Si estadoPIR = ALTO entonces": enciende el relé (GPIO ${d.rele} en ALTO), guarda "Tiempo actual desde inicio (ms)" en ultimoAvisoMs y añade "Registrar [EVENTO]".`,
      },
      {
        id: 'step_5',
        number: 5,
        section: 'loop',
        title: 'Temporizador 8000 ms sin bloqueo',
        shortDesc: 'Comprueba si Tiempo pasado desde ultimoAvisoMs >= 8000 ms para apagar el relé.',
        categoryIndex: 2,
        targetBlockType: 'lab_loop',
        hint: `En "↻ Bucle", añade "Si [Tiempo pasado desde ultimoAvisoMs (ms) >= 8000] entonces" y dentro pon el relé (GPIO ${d.rele}) en BAJO. Así el bucle sigue respondiendo sin usar delay() largos.`,
      },
      {
        id: 'step_6',
        number: 6,
        section: 'loop',
        title: 'Boya (INPUT_PULLUP) + Servo + serie',
        shortDesc: `Lee contacto/boya (GPIO ${d.boya}), mueve servo (${d.servo}) entre 0° y 180° y registra.`,
        categoryIndex: 1,
        targetBlockType: 'lab_loop',
        hint: `En "↻ Bucle", lee GPIO ${d.boya} con modo INPUT_PULLUP en estadoBoya. Con "Si / Si no", mueve el servo (GPIO ${d.servo}) a 180° si está activada o a 0° si no, registrando el cambio por serie.`,
      },
    ];
  }

  /**
   * Evalúa los 6 pasos contra el estado real de los bloques en el lienzo.
   */
  function evaluateSteps(workspace) {
    const board = FPBlocks.Boards.getActiveBoard();
    const defs = getStepDefinitions(board);
    if (!workspace) {
      return defs.map((d) => ({ ...d, done: false }));
    }

    const varDecls = collectByType(workspace, 'lab_var_declare');
    const setupBlocks = collectByType(workspace, 'lab_setup').flatMap(collectDescendants);
    const loopBlocks = collectByType(workspace, 'lab_loop').flatMap(collectDescendants);

    const status = {
      step_1: varDecls.length >= 2,
      step_2: hasBlockType(setupBlocks, 'lab_serial_begin') && hasSerialOutput(setupBlocks),
      step_3:
        hasOutputState(setupBlocks, 'LOW') &&
        hasBlockType(setupBlocks, 'lab_servo_write') &&
        hasSensorRead(setupBlocks),
      step_4:
        hasSensorRead(loopBlocks) &&
        (hasBlockType(loopBlocks, 'lab_if') || hasBlockType(loopBlocks, 'lab_if_else')) &&
        hasOutputState(loopBlocks, 'HIGH') &&
        hasBlockType(loopBlocks, 'lab_millis') &&
        hasSerialOutput(loopBlocks),
      step_5:
        (hasBlockType(loopBlocks, 'lab_elapsed_ms') || hasBlockType(loopBlocks, 'lab_millis')) &&
        hasOutputState(loopBlocks, 'LOW'),
      step_6:
        hasPullupRead(loopBlocks) &&
        hasBlockType(loopBlocks, 'lab_servo_write') &&
        hasSerialOutput(loopBlocks),
    };

    return defs.map((d) => ({
      ...d,
      done: Boolean(status[d.id]),
    }));
  }

  function render() {
    if (!containerEl) return;

    if (!visible) {
      containerEl.hidden = true;
      containerEl.replaceChildren();
      return;
    }

    containerEl.hidden = false;
    const practice = PRACTICES.find((p) => p.id === activePracticeId) || PRACTICES[0];
    const steps = evaluateSteps(lastWorkspace);
    const completedCount = steps.filter((s) => s.done).length;
    const totalCount = steps.length;
    const pct = Math.round((completedCount / totalCount) * 100);

    const nextPending = steps.find((s) => !s.done) || null;
    let activeStep = steps.find((s) => s.id === focusedStepId) || nextPending || steps[steps.length - 1];
    if (!focusedStepId && nextPending) {
      activeStep = nextPending;
    }

    const setupSteps = steps.filter((s) => s.section === 'setup');
    const loopSteps = steps.filter((s) => s.section === 'loop');

    const renderList = (items) =>
      items
        .map((step) => {
          const isCurrent = activeStep && activeStep.id === step.id;
          return `
            <button
              type="button"
              class="guide-step ${step.done ? 'is-done' : ''} ${isCurrent ? 'is-current' : ''}"
              data-step-id="${step.id}"
              ${isCurrent ? 'aria-current="step"' : ''}
              title="${step.shortDesc}"
            >
              <span class="guide-step-check" aria-hidden="true">${step.done ? '✓' : step.number}</span>
              <span class="guide-step-title">${step.title}</span>
            </button>
          `;
        })
        .join('');

    const recommendationHtml =
      completedCount === totalCount
        ? `
          <div class="guide-next is-complete">
            <div class="guide-next-text">
              <strong>¡Montaje básico completado (6 / 6)!</strong>
              <span>Tu programa ya tiene variables, configuración en <em>Iniciar</em> y lógica sin bloqueo en <em>Bucle</em>. Copia el código a Wokwi o sigue experimentando.</span>
            </div>
          </div>
        `
        : `
          <div class="guide-next">
            <div class="guide-next-text">
              <strong>Siguiente paso (${activeStep.number}/6): ${activeStep.title}</strong>
              <span>${activeStep.hint}</span>
            </div>
            <button
              type="button"
              id="btn-guide-highlight"
              class="btn btn-guide"
              data-step-id="${activeStep.id}"
            >
              Explicar / Resaltar bloque
            </button>
          </div>
        `;

    containerEl.innerHTML = `
      <div class="guide-header">
        <div class="guide-header-left">
          <span class="guide-badge">Práctica guiada ${practice.id.toUpperCase()}</span>
          <span class="guide-subtitle">1º CFGM IEA IES Justo Millan</span>
        </div>
        <div class="guide-header-right">
          <span id="guide-progress-text" class="guide-progress-text">${completedCount} / ${totalCount} pasos</span>
          <div class="guide-progress-bar" aria-hidden="true">
            <div class="guide-progress-fill" style="width: ${pct}%"></div>
          </div>
          <button
            type="button"
            id="btn-guide-collapse"
            class="guide-collapse-btn"
            aria-expanded="${collapsed ? 'false' : 'true'}"
            title="${collapsed ? 'Mostrar pasos de la práctica' : 'Plegar pasos temporalmente'}"
          >
            ${collapsed ? '▼ Ver pasos' : '▲ Plegar'}
          </button>
          <button
            type="button"
            id="btn-guide-close"
            class="btn-guide-close"
            title="Cerrar la guía y volver al modo libre"
          >
            Cerrar guía ✕
          </button>
        </div>
      </div>

      <div class="guide-body ${collapsed ? 'is-collapsed' : ''}">
        <div class="guide-columns">
          <div class="guide-group">
            <div class="guide-group-title">▶ En «Iniciar» (preparación)</div>
            <div class="guide-steps-list">${renderList(setupSteps)}</div>
          </div>
          <div class="guide-group">
            <div class="guide-group-title">↻ En «Bucle» (funcionamiento)</div>
            <div class="guide-steps-list">${renderList(loopSteps)}</div>
          </div>
        </div>
        ${recommendationHtml}
      </div>
    `;

    // Listeners
    const closeBtn = containerEl.querySelector('#btn-guide-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        FPBlocks.Guide.Assistant.close();
      });
    }

    const collapseBtn = containerEl.querySelector('#btn-guide-collapse');
    if (collapseBtn) {
      collapseBtn.addEventListener('click', () => {
        thisSetCollapsed(!collapsed);
      });
    }

    containerEl.querySelectorAll('.guide-step').forEach((btn) => {
      btn.addEventListener('click', () => {
        focusedStepId = btn.dataset.stepId;
        render();
        if (typeof onLayoutChangeCallback === 'function') {
          onLayoutChangeCallback();
        }
      });
    });

    const highlightBtn = containerEl.querySelector('#btn-guide-highlight');
    if (highlightBtn) {
      highlightBtn.addEventListener('click', () => {
        const stepId = highlightBtn.dataset.stepId;
        const step = steps.find((s) => s.id === stepId) || activeStep;
        if (step && FPBlocks.UI && FPBlocks.UI.Workspace) {
          FPBlocks.UI.Workspace.focusCategoryAndTarget(
            step.categoryIndex,
            step.targetBlockType
          );
        }
      });
    }
  }

  function thisSetCollapsed(value) {
    collapsed = Boolean(value);
    render();
    if (typeof onLayoutChangeCallback === 'function') {
      onLayoutChangeCallback();
    }
  }

  FPBlocks.Guide.Assistant = {
    init(el, onLayoutChange) {
      containerEl = el;
      onLayoutChangeCallback = onLayoutChange;
      render();
    },

    getPractices() {
      return PRACTICES.slice();
    },

    open(practiceId) {
      if (practiceId) activePracticeId = practiceId;
      visible = true;
      collapsed = false;
      focusedStepId = null;
      render();
      if (typeof onLayoutChangeCallback === 'function') {
        onLayoutChangeCallback();
      }
    },

    close() {
      visible = false;
      focusedStepId = null;
      render();
      if (typeof onLayoutChangeCallback === 'function') {
        onLayoutChangeCallback();
      }
    },

    isVisible() {
      return Boolean(visible);
    },

    getActivePracticeId() {
      return activePracticeId;
    },

    evaluate(workspace) {
      lastWorkspace = workspace;
      if (!visible) return [];
      const steps = evaluateSteps(workspace);
      // Si el paso seleccionado manualmente ya se completó, avanzamos automáticamente al siguiente pendiente
      if (focusedStepId) {
        const focused = steps.find((s) => s.id === focusedStepId);
        if (focused && focused.done) {
          focusedStepId = null;
        }
      }
      render();
      return steps;
    },

    resetFocus() {
      focusedStepId = null;
      render();
    },

    setCollapsed(value) {
      thisSetCollapsed(value);
    },

    isCollapsed() {
      return collapsed;
    },

    toggle() {
      thisSetCollapsed(!collapsed);
    },
  };
})(window);
