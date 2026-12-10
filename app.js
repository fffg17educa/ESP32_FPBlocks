/**
 * FPBlocks - Orquestador principal de la aplicación.
 * 1º CFGM IEA IES Justo Millan.
 */
(function (global) {
  'use strict';

  const FPBlocks = (global.FPBlocks = global.FPBlocks || {});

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
    const board = FPBlocks.Boards.getActiveBoard();
    FPBlocks.UI.Workspace.refreshVariableDropdowns();
    const warnings = FPBlocks.Validator ? FPBlocks.Validator.validateWorkspace(workspace) : [];
    const cppCode = FPBlocks.Generators.cpp.generate(workspace, board);
    const mpCode = FPBlocks.Generators.micropython.generate(workspace, board);
    FPBlocks.UI.CodePanel.setWarnings(warnings);
    FPBlocks.UI.CodePanel.update(cppCode, mpCode);
    FPBlocks.Guide.Assistant.evaluate(workspace);
    requestAnimationFrame(() => FPBlocks.UI.Workspace.resize());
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
      FPBlocks.UI.Workspace.resize();
    });

    window.addEventListener('mouseup', () => {
      if (!dragging) return;
      dragging = false;
      resizer.classList.remove('is-dragging');
      document.body.classList.remove('is-resizing');
      FPBlocks.UI.Workspace.resize();
    });
  }

  function syncGuidedButtonState() {
    const btn = document.getElementById('btn-guided');
    if (btn && FPBlocks.Guide && FPBlocks.Guide.Assistant) {
      btn.classList.toggle('is-open', FPBlocks.Guide.Assistant.isVisible());
    }
  }

  function initGuidedPracticeMenu() {
    const btn = document.getElementById('btn-guided');
    const menu = document.getElementById('guided-menu');
    if (!btn || !menu) return;

    function renderMenu() {
      const practices = FPBlocks.Guide.Assistant.getPractices();
      const isVisible = FPBlocks.Guide.Assistant.isVisible();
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
          FPBlocks.Guide.Assistant.open(practice.id);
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
          FPBlocks.Guide.Assistant.close();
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
      if (FPBlocks.UI.Workspace.hasUserWork()) {
        const ok = global.confirm(
          `¿Cargar "${preset.title}"? Se reemplazarán los bloques actuales del lienzo.`
        );
        if (!ok) return;
      }

      const board = FPBlocks.Boards.getActiveBoard();
      const state = FPBlocks.Examples.getState(preset.id, board);
      if (state) {
        FPBlocks.Guide.Assistant.resetFocus();
        FPBlocks.UI.Workspace.loadSerializedState(state);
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
      const presets = FPBlocks.Examples.getList();
      const unlocked = FPBlocks.Examples.isUnlocked();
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

          if (preset.requiresPassword && !FPBlocks.Examples.isUnlocked()) {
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
        if (FPBlocks.Examples.unlock(typed)) {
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
        const board = FPBlocks.Boards.getActiveBoard();
        const workspaceState = FPBlocks.UI.Workspace.saveSerializedState();
        const payload = {
          app: 'FPBlocks',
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
        a.download = `fpblocks_${board.id}.json`;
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
            if (FPBlocks.UI.Workspace.hasUserWork()) {
              const ok = global.confirm(
                '¿Abrir este archivo .json? Se reemplazarán los bloques actuales del lienzo.'
              );
              if (!ok) return;
            }
            if (parsed.boardId && FPBlocks.Boards.getBoardById(parsed.boardId)) {
              const board = FPBlocks.Boards.setActiveBoard(parsed.boardId);
              if (boardSelector) boardSelector.value = board.id;
              updateBoardBadge(board);
              FPBlocks.UI.Workspace.setBoard(board.id);
              FPBlocks.UI.PinModal.refresh();
            }
            FPBlocks.Guide.Assistant.resetFocus();
            FPBlocks.UI.Workspace.loadSerializedState(state);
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
      FPBlocks.Boards.getAll().forEach((board) => {
        const opt = document.createElement('option');
        opt.value = board.id;
        opt.textContent = board.label;
        boardSelector.appendChild(opt);
      });
      boardSelector.value = FPBlocks.Boards.getActiveBoard().id;
    }

    updateBoardBadge(FPBlocks.Boards.getActiveBoard());
    FPBlocks.UI.CodePanel.init();
    FPBlocks.UI.PinModal.init();
    FPBlocks.UI.TutorialModal.init();
    FPBlocks.Guide.Assistant.init(guidePanelEl, () => {
      syncGuidedButtonState();
      requestAnimationFrame(() => FPBlocks.UI.Workspace.resize());
    });
    FPBlocks.UI.Workspace.init(blocklyContainer, handleWorkspaceChange);
    initSplitResizer();
    initGuidedPracticeMenu();
    initExamplesDropdown();
    initJsonIO(boardSelector);
    syncGuidedButtonState();

    if (boardSelector) {
      boardSelector.addEventListener('change', (e) => {
        const selected = FPBlocks.Boards.setActiveBoard(e.target.value);
        updateBoardBadge(selected);
        FPBlocks.UI.Workspace.setBoard(selected.id);
        FPBlocks.UI.PinModal.refresh();
        FPBlocks.Guide.Assistant.evaluate(FPBlocks.UI.Workspace.getWorkspace());
      });
    }

    if (newBtn) {
      newBtn.addEventListener('click', () => {
        if (FPBlocks.UI.Workspace.hasUserWork()) {
          const confirmed = global.confirm(
            '¿Limpiar el lienzo y volver a empezar desde cero con "Iniciar" y "Bucle" vacíos?'
          );
          if (!confirmed) return;
        }
        FPBlocks.Guide.Assistant.close();
        FPBlocks.UI.Workspace.loadStarterBlocks();
      });
    }

    window.addEventListener('resize', () => {
      FPBlocks.UI.Workspace.resize();
    });
  });
})(window);
