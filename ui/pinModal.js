/**
 * FPBlocks - Modal "Esquema de pines" por placa (ESP32-S3 y ESP32-C6).
 * Muestra las conexiones recomendadas del taller 1º CFGM IEA IES Justo Millan y avisos de seguridad.
 */
(function (global) {
  'use strict';

  const FPBlocks = (global.FPBlocks = global.FPBlocks || {});
  FPBlocks.UI = FPBlocks.UI || {};

  let modalEl = null;
  let bodyEl = null;
  let titleEl = null;
  let closeBtnEl = null;
  let lastFocusedEl = null;

  function renderContent() {
    if (!bodyEl || !titleEl) return;
    const board = FPBlocks.Boards.getActiveBoard();

    titleEl.textContent = `Esquema de pines · ${board.label}`;

    const rowsHtml = (board.workshopWiring || [])
      .map(
        (item) => `
        <tr>
          <td><strong>${item.element}</strong></td>
          <td><code class="pin-chip">${item.pin}</code></td>
          <td>${item.mode}</td>
          <td class="pin-notes">${item.notes}</td>
        </tr>`
      )
      .join('');

    const warningsHtml = (board.warnings || [])
      .map((w) => `<li>${w}</li>`)
      .join('');

    const adcSummary = board.adcPins.map((p) => `GPIO ${p.pin}`).join(', ');

    bodyEl.innerHTML = `
      <div class="pin-modal-summary">
        <div><strong>Placa Wokwi:</strong> <code>${board.wokwiBoard}</code></div>
        <div><strong>Bus I2C por defecto:</strong> SDA = <code>GPIO ${board.i2c.sda}</code> · SCL = <code>GPIO ${board.i2c.scl}</code></div>
        <div><strong>Canales ADC1 seguros (3.3 V máx.):</strong> ${adcSummary}</div>
      </div>

      <h3 class="pin-section-title">Montaje recomendado del taller (1º CFGM IEA)</h3>
      <div class="pin-table-wrap" tabindex="0" role="region" aria-label="Tabla de montaje recomendado del taller">
        <table class="pin-table">
          <thead>
            <tr>
              <th>Elemento del taller</th>
              <th>Pin recomendado</th>
              <th>Modo</th>
              <th>Notas de conexión</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>

      <div class="pin-warnings">
        <h4>⚠ Pines reservados y avisos importantes en ${board.shortName}</h4>
        <ul>${warningsHtml}</ul>
      </div>
    `;
  }

  function openModal() {
    if (!modalEl) return;
    lastFocusedEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    renderContent();
    modalEl.hidden = false;
    if (closeBtnEl) {
      requestAnimationFrame(() => closeBtnEl.focus());
    }
  }

  function closeModal() {
    if (!modalEl) return;
    modalEl.hidden = true;
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
    }
    lastFocusedEl = null;
  }

  FPBlocks.UI.PinModal = {
    init() {
      modalEl = document.getElementById('pins-modal');
      bodyEl = document.getElementById('pins-modal-body');
      titleEl = document.getElementById('pins-modal-title');
      const openBtn = document.getElementById('btn-pins');
      closeBtnEl = document.getElementById('btn-pins-close');

      if (openBtn) {
        openBtn.addEventListener('click', openModal);
      }
      if (closeBtnEl) {
        closeBtnEl.addEventListener('click', closeModal);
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

    refresh() {
      if (modalEl && !modalEl.hidden) {
        renderContent();
      }
    },
  };
})(window);
