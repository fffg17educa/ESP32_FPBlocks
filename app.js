/**
 * LabBlocks - Orquestador principal de la aplicación.
 * 1º CFGM IEA IES Justo Millan.
 */
(function (global) {
  'use strict';

  const LabBlocks = (global.LabBlocks = global.LabBlocks || {});

  function updateBoardBadge(board) {
    const badgeEl = document.getElementById('board-badge');
    const footerBoardEl = document.getElementById('footer-board');
    if (badgeEl) {
      badgeEl.textContent = board.badge;
    }
    if (footerBoardEl) {
      footerBoardEl.textContent = board.shortName;
    }
  }

  function handleWorkspaceChange(workspace) {
    const board = LabBlocks.Boards.getActiveBoard();
    LabBlocks.UI.Workspace.refreshVariableDropdowns();
    const warnings = LabBlocks.Validator ? LabBlocks.Validator.validateWorkspace(workspace) : [];
    const cppCode = LabBlocks.Generators.cpp.generate(workspace, board);
    const mpCode = LabBlocks.Generators.micropython.generate(workspace, board);
    LabBlocks.UI.CodePanel.setWarnings(warnings);
    LabBlocks.UI.CodePanel.update(cppCode, mpCode);
    LabBlocks.Guide.Assistant.evaluate(workspace);
    requestAnimationFrame(() => LabBlocks.UI.Workspace.resize());
  }

  function initSplitResizer() {
    const resizer = document.getElementById('split-resizer');
    const layout = document.getElementById('split-layout');
    const leftPane = document.getElementById('workspace-pane');
    const rightPane = document.getElementById('code-pane');
    if (!resizer || !layout || !leftPane || !rightPane) return;

    let dragging = false;

    resizer.addEventListener('mousedown', (e) => {
      if (window.innerWidth < 900) return;
      dragging = true;
      resizer.classList.add('is-dragging');
      document.body.classList.add('is-resizing');
      e.preventDefault();
    });

    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      const rect = layout.getBoundingClientRect();
      const minLeft = 360;
      const minRight = 320;
      let leftWidth = e.clientX - rect.left;
      if (leftWidth < minLeft) leftWidth = minLeft;
      if (rect.width - leftWidth - resizer.offsetWidth < minRight) {
        leftWidth = rect.width - minRight - resizer.offsetWidth;
      }
      const leftPct = (leftWidth / rect.width) * 100;
      leftPane.style.flex = `0 0 ${leftPct.toFixed(2)}%`;
      rightPane.style.flex = '1 1 auto';
      LabBlocks.UI.Workspace.resize();
    });

    window.addEventListener('mouseup', () => {
      if (!dragging) return;
      dragging = false;
      resizer.classList.remove('is-dragging');
      document.body.classList.remove('is-resizing');
      LabBlocks.UI.Workspace.resize();
    });
  }

  function syncGuidedButtonState() {
    const btn = document.getElementById('btn-guided');
    if (btn && LabBlocks.Guide && LabBlocks.Guide.Assistant) {
      btn.classList.toggle('is-open', LabBlocks.Guide.Assistant.isVisible());
    }
  }

  function initGuidedPracticeMenu() {
    const btn = document.getElementById('btn-guided');
    const menu = document.getElementById('guided-menu');
    if (!btn || !menu) return;

    function renderMenu() {
      const practices = LabBlocks.Guide.Assistant.getPractices();
      const isVisible = LabBlocks.Guide.Assistant.isVisible();
      menu.innerHTML = '';

      practices.forEach((practice) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'dropdown-item';
        item.setAttribute('role', 'menuitem');
        item.dataset.practiceId = practice.id;
        item.innerHTML = `
          <span class="dropdown-item-title">${practice.title}</span>
          <span class="dropdown-item-desc">${practice.description}</span>
        `;
        item.addEventListener('click', () => {
          menu.hidden = true;
          btn.setAttribute('aria-expanded', 'false');
          LabBlocks.Guide.Assistant.open(practice.id);
        });
        menu.appendChild(item);
      });

      if (isVisible) {
        const closeItem = document.createElement('button');
        closeItem.type = 'button';
        closeItem.className = 'dropdown-item dropdown-item-danger';
        closeItem.setAttribute('role', 'menuitem');
        closeItem.innerHTML = `
          <span class="dropdown-item-title">✕ Cerrar guía y volver al modo libre</span>
          <span class="dropdown-item-desc">Oculta el panel de pasos para trabajar libremente.</span>
        `;
        closeItem.addEventListener('click', () => {
          menu.hidden = true;
          btn.setAttribute('aria-expanded', 'false');
          LabBlocks.Guide.Assistant.close();
        });
        menu.appendChild(closeItem);
      }
    }

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = menu.hidden;
      if (willOpen) {
        renderMenu();
      }
      menu.hidden = !willOpen;
      btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });

    document.addEventListener('click', (e) => {
      if (!menu.hidden && !menu.contains(e.target) && e.target !== btn) {
        menu.hidden = true;
        btn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  function initExamplesDropdown() {
    const btn = document.getElementById('btn-examples');
    const menu = document.getElementById('examples-menu');
    const pwdModal = document.getElementById('password-modal');
    const pwdForm = document.getElementById('password-form');
    const pwdInput = document.getElementById('input-examples-password');
    const pwdError = document.getElementById('password-error');
    const pwdTargetName = document.getElementById('password-target-name');
    const pwdCloseBtn = document.getElementById('btn-password-close');
    const pwdCancelBtn = document.getElementById('btn-password-cancel');
    if (!btn || !menu) return;

    let pendingPreset = null;

    function loadPresetConfirmed(preset) {
      if (LabBlocks.UI.Workspace.hasUserWork()) {
        const ok = global.confirm(
          `¿Cargar "${preset.title}"? Se reemplazarán los bloques actuales del lienzo.`
        );
        if (!ok) return;
      }

      const board = LabBlocks.Boards.getActiveBoard();
      const state = LabBlocks.Examples.getState(preset.id, board);
      if (state) {
        LabBlocks.Guide.Assistant.resetFocus();
        LabBlocks.UI.Workspace.loadSerializedState(state);
      }
    }

    function closePasswordModal() {
      if (!pwdModal) return;
      pwdModal.hidden = true;
      pwdModal.setAttribute('aria-hidden', 'true');
      pendingPreset = null;
      if (pwdError) pwdError.hidden = true;
      if (pwdInput) pwdInput.value = '';
    }

    function openPasswordModal(preset) {
      if (!pwdModal || !pwdInput) return;
      pendingPreset = preset;
      if (pwdTargetName) {
        pwdTargetName.textContent = preset.title;
      }
      if (pwdError) pwdError.hidden = true;
      pwdInput.value = '';
      pwdModal.hidden = false;
      pwdModal.setAttribute('aria-hidden', 'false');
      requestAnimationFrame(() => pwdInput.focus());
    }

    function renderExamplesMenu() {
      const presets = LabBlocks.Examples.getList();
      const unlocked = LabBlocks.Examples.isUnlocked();
      menu.innerHTML = '';

      presets.forEach((preset) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'dropdown-item';
        item.setAttribute('role', 'menuitem');
        item.dataset.exampleId = preset.id;

        const badgeClass = !preset.requiresPassword
          ? 'example-badge-free'
          : unlocked
          ? 'example-badge-unlocked'
          : 'example-badge-locked';
        const badgeText = !preset.requiresPassword
          ? 'Libre'
          : unlocked
          ? '🔓 Desbloqueado'
          : '🔒 Clave docente';

        item.innerHTML = `
          <span class="dropdown-item-head">
            <span class="dropdown-item-title">${preset.title}</span>
            <span class="example-badge ${badgeClass}">${badgeText}</span>
          </span>
          <span class="dropdown-item-desc">${preset.description}</span>
        `;
        item.addEventListener('click', () => {
          menu.hidden = true;
          btn.setAttribute('aria-expanded', 'false');

          if (preset.requiresPassword && !LabBlocks.Examples.isUnlocked()) {
            openPasswordModal(preset);
            return;
          }
          loadPresetConfirmed(preset);
        });
        menu.appendChild(item);
      });
    }

    if (pwdForm) {
      pwdForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const typed = pwdInput ? pwdInput.value : '';
        if (LabBlocks.Examples.unlock(typed)) {
          const target = pendingPreset;
          closePasswordModal();
          renderExamplesMenu();
          if (target) {
            loadPresetConfirmed(target);
          }
        } else {
          if (pwdError) pwdError.hidden = false;
          if (pwdInput) {
            pwdInput.focus();
            pwdInput.select();
          }
        }
      });
    }

    if (pwdCloseBtn) pwdCloseBtn.addEventListener('click', closePasswordModal);
    if (pwdCancelBtn) pwdCancelBtn.addEventListener('click', closePasswordModal);
    if (pwdModal) {
      pwdModal.addEventListener('click', (e) => {
        if (e.target === pwdModal) closePasswordModal();
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && pwdModal && !pwdModal.hidden) {
        closePasswordModal();
      }
    });

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = menu.hidden;
      if (willOpen) {
        renderExamplesMenu();
      }
      menu.hidden = !willOpen;
      btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });

    document.addEventListener('click', (e) => {
      if (!menu.hidden && !menu.contains(e.target) && e.target !== btn) {
        menu.hidden = true;
        btn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  function initJsonIO(boardSelector) {
    const exportBtn = document.getElementById('btn-export-json');
    const importBtn = document.getElementById('btn-import-json');
    const fileInput = document.getElementById('input-import-json');

    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        const board = LabBlocks.Boards.getActiveBoard();
        const workspaceState = LabBlocks.UI.Workspace.saveSerializedState();
        const payload = {
          app: 'LabBlocks',
          course: '1º CFGM IEA IES Justo Millan',
          boardId: board.id,
          exportedAt: new Date().toISOString(),
          workspace: workspaceState,
        };
        const json = JSON.stringify(payload, null, 2);
        const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `labblocks_${board.id}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      });
    }

    if (importBtn && fileInput) {
      importBtn.addEventListener('click', () => {
        fileInput.value = '';
        fileInput.click();
      });

      fileInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result || ''));
            const state = parsed.workspace ? parsed.workspace : parsed;
            if (!state || !state.blocks) {
              throw new Error('Formato de proyecto no válido.');
            }
            if (LabBlocks.UI.Workspace.hasUserWork()) {
              const ok = global.confirm(
                '¿Abrir este archivo .json? Se reemplazarán los bloques actuales del lienzo.'
              );
              if (!ok) return;
            }
            if (parsed.boardId && LabBlocks.Boards.getBoardById(parsed.boardId)) {
              const board = LabBlocks.Boards.setActiveBoard(parsed.boardId);
              if (boardSelector) boardSelector.value = board.id;
              updateBoardBadge(board);
              LabBlocks.UI.Workspace.setBoard(board.id);
              LabBlocks.UI.PinModal.refresh();
            }
            LabBlocks.Guide.Assistant.resetFocus();
            LabBlocks.UI.Workspace.loadSerializedState(state);
          } catch (err) {
            global.alert(`No se pudo abrir el proyecto JSON: ${err.message}`);
          }
        };
        reader.readAsText(file, 'utf-8');
      });
    }
  }

  function showDependencyError(message) {
    const blocklyDiv = document.getElementById('blockly-div');
    if (!blocklyDiv) return;
    blocklyDiv.innerHTML = `
      <div class="fallback-error">
        <h2>No se pudo cargar Google Blockly</h2>
        <p>${message}</p>
        <p>Comprueba tu conexión a internet para cargar Blockly desde CDN.</p>
      </div>
    `;
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!global.Blockly) {
      showDependencyError('El script de Blockly no está disponible en este momento.');
      return;
    }

    const boardSelector = document.getElementById('board-selector');
    const newBtn = document.getElementById('btn-new');
    const guidePanelEl = document.getElementById('guide-panel');
    const blocklyContainer = document.getElementById('blockly-div');

    // Poblar selector de placas
    if (boardSelector) {
      boardSelector.innerHTML = '';
      LabBlocks.Boards.getAll().forEach((board) => {
        const opt = document.createElement('option');
        opt.value = board.id;
        opt.textContent = board.label;
        boardSelector.appendChild(opt);
      });
      boardSelector.value = LabBlocks.Boards.getActiveBoard().id;
    }

    updateBoardBadge(LabBlocks.Boards.getActiveBoard());
    LabBlocks.UI.CodePanel.init();
    LabBlocks.UI.PinModal.init();
    LabBlocks.UI.TutorialModal.init();
    LabBlocks.Guide.Assistant.init(guidePanelEl, () => {
      syncGuidedButtonState();
      requestAnimationFrame(() => LabBlocks.UI.Workspace.resize());
    });
    LabBlocks.UI.Workspace.init(blocklyContainer, handleWorkspaceChange);
    initSplitResizer();
    initGuidedPracticeMenu();
    initExamplesDropdown();
    initJsonIO(boardSelector);
    syncGuidedButtonState();

    if (boardSelector) {
      boardSelector.addEventListener('change', (e) => {
        const selected = LabBlocks.Boards.setActiveBoard(e.target.value);
        updateBoardBadge(selected);
        LabBlocks.UI.Workspace.setBoard(selected.id);
        LabBlocks.UI.PinModal.refresh();
        LabBlocks.Guide.Assistant.evaluate(LabBlocks.UI.Workspace.getWorkspace());
      });
    }

    if (newBtn) {
      newBtn.addEventListener('click', () => {
        if (LabBlocks.UI.Workspace.hasUserWork()) {
          const confirmed = global.confirm(
            '¿Limpiar el lienzo y volver a empezar desde cero con "Iniciar" y "Bucle" vacíos?'
          );
          if (!confirmed) return;
        }
        LabBlocks.Guide.Assistant.close();
        LabBlocks.UI.Workspace.loadStarterBlocks();
      });
    }

    window.addEventListener('resize', () => {
      LabBlocks.UI.Workspace.resize();
    });
  });
})(window);
