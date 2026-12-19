/**
 * FPBlocks - Orquestador principal de la aplicación.
 * 1º CFGM IEA IES Justo Millán.
 */
(function (global) {
  'use strict';

  const FPBlocks = (global.FPBlocks = global.FPBlocks || {});
  FPBlocks.APP_VERSION = 'v0.1.0-alpha.5';
  FPBlocks.STATE_SCHEMA_VERSION = 1;

  const STORAGE_KEY = 'esp32_fpblocks_app_v1';
  const THEME_STORAGE_KEY = 'esp32_fpblocks_theme_v1';

  let saveTimer = null;
  let isBootstrapping = false;

  function announceStatus(message) {
    const liveEl = document.getElementById('app-status-live');
    if (!liveEl) return;
    liveEl.textContent = '';
    requestAnimationFrame(() => {
      liveEl.textContent = String(message || '');
    });
  }

  FPBlocks.announceStatus = announceStatus;

  function getDefaultAppState() {
    return {
      appVersion: FPBlocks.APP_VERSION,
      schemaVersion: FPBlocks.STATE_SCHEMA_VERSION,
      boardId: 'esp32s3',
      activeLang: 'cpp',
      guideOpen: false,
      guidePracticeId: 'p302',
      workspace: null,
    };
  }

  /**
   * Migra de forma no destructiva estados guardados en localStorage o archivos .json
   * exportados en versiones previas (aunque falten appVersion o schemaVersion).
   */
  function migrateState(raw) {
    const base = getDefaultAppState();
    if (!raw || typeof raw !== 'object') {
      return base;
    }

    const workspaceState =
      raw.workspace && typeof raw.workspace === 'object' && raw.workspace.blocks
        ? raw.workspace
        : raw.blocks && typeof raw.blocks === 'object'
        ? raw
        : null;

    const boardId =
      typeof raw.boardId === 'string' && FPBlocks.Boards && FPBlocks.Boards.getBoardById(raw.boardId)
        ? raw.boardId
        : base.boardId;

    const activeLang = raw.activeLang === 'micropython' ? 'micropython' : base.activeLang;
    const guideOpen = Boolean(raw.guideOpen);
    const guidePracticeId =
      typeof raw.guidePracticeId === 'string' && raw.guidePracticeId ? raw.guidePracticeId : base.guidePracticeId;

    return {
      ...base,
      boardId,
      activeLang,
      guideOpen,
      guidePracticeId,
      workspace: workspaceState,
    };
  }

  function readSavedState() {
    try {
      if (!global.localStorage) return null;
      const rawText = global.localStorage.getItem(STORAGE_KEY);
      if (!rawText) return null;
      return migrateState(JSON.parse(rawText));
    } catch (_) {
      return null;
    }
  }

  function persistAppStateNow() {
    if (isBootstrapping) return;
    try {
      if (!global.localStorage || !FPBlocks.UI || !FPBlocks.UI.Workspace) return;
      const board = FPBlocks.Boards.getActiveBoard();
      const workspaceState = FPBlocks.UI.Workspace.saveSerializedState();
      if (!workspaceState || !workspaceState.blocks) return;

      const payload = {
        app: 'FPBlocks',
        appVersion: FPBlocks.APP_VERSION,
        schemaVersion: FPBlocks.STATE_SCHEMA_VERSION,
        boardId: board ? board.id : 'esp32s3',
        activeLang: FPBlocks.UI.CodePanel ? FPBlocks.UI.CodePanel.getActiveLang() : 'cpp',
        guideOpen: FPBlocks.Guide && FPBlocks.Guide.Assistant ? FPBlocks.Guide.Assistant.isVisible() : false,
        guidePracticeId:
          FPBlocks.Guide && FPBlocks.Guide.Assistant ? FPBlocks.Guide.Assistant.getActivePracticeId() : 'p302',
        savedAt: new Date().toISOString(),
        workspace: workspaceState,
      };
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {
      // Ignorar si el navegador restringe almacenamiento local
    }
  }

  function schedulePersistAppState() {
    if (isBootstrapping) return;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(persistAppStateNow, 180);
  }

  function syncVersionLabels() {
    const pill = document.getElementById('app-version-pill');
    const footerVersion = document.getElementById('footer-version');
    if (pill) {
      pill.textContent = FPBlocks.APP_VERSION;
    }
    if (footerVersion) {
      footerVersion.textContent = `FPBlocks ${FPBlocks.APP_VERSION}`;
    }
  }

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
    schedulePersistAppState();
    requestAnimationFrame(() => FPBlocks.UI.Workspace.resize());
  }

  function initTheme() {
    const toggleBtn = document.getElementById('btn-theme-toggle');
    const themeMeta = document.querySelector('meta[name="theme-color"]');

    let savedTheme = 'light';
    try {
      if (global.localStorage && global.localStorage.getItem(THEME_STORAGE_KEY) === 'dark') {
        savedTheme = 'dark';
      }
    } catch (_) {
      savedTheme = 'light';
    }

    function applyTheme(theme, persist) {
      const isDark = theme === 'dark';
      document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
      if (themeMeta) {
        themeMeta.setAttribute('content', isDark ? '#161B22' : '#16365C');
      }
      if (toggleBtn) {
        toggleBtn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
        const iconEl = toggleBtn.querySelector('.theme-toggle-icon');
        const labelEl = toggleBtn.querySelector('.theme-toggle-label');
        if (iconEl) iconEl.textContent = isDark ? '☀️' : '🌙';
        if (labelEl) labelEl.textContent = isDark ? 'Modo claro' : 'Modo oscuro';
      }
      if (FPBlocks.UI && FPBlocks.UI.Workspace && typeof FPBlocks.UI.Workspace.setDarkTheme === 'function') {
        FPBlocks.UI.Workspace.setDarkTheme(isDark);
      }
      if (persist) {
        try {
          if (global.localStorage) {
            global.localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
          }
        } catch (_) {
          // Ignorar si localStorage no está disponible
        }
      }
    }

    applyTheme(savedTheme, false);

    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        const currentlyDark = document.documentElement.dataset.theme === 'dark';
        const nextTheme = currentlyDark ? 'light' : 'dark';
        applyTheme(nextTheme, true);
        announceStatus(nextTheme === 'dark' ? 'Modo oscuro activado.' : 'Modo claro activado.');
      });
    }
  }

  function initPwa() {
    if (global.FPBLOCKS_OFFLINE_MODE) return;
    if (!('serviceWorker' in navigator)) return;

    const { protocol, hostname } = global.location;
    const isAllowedOrigin =
      protocol === 'https:' || hostname === 'localhost' || hostname === '127.0.0.1';
    if (!isAllowedOrigin) return;

    const banner = document.getElementById('pwa-update-banner');
    const updateBtn = document.getElementById('btn-pwa-update');
    const dismissBtn = document.getElementById('btn-pwa-dismiss');
    let waitingWorker = null;
    let refreshing = false;

    function showUpdateBanner(worker) {
      waitingWorker = worker;
      if (banner) {
        banner.hidden = false;
      }
    }

    if (dismissBtn && banner) {
      dismissBtn.addEventListener('click', () => {
        banner.hidden = true;
      });
    }

    if (updateBtn) {
      updateBtn.addEventListener('click', () => {
        if (waitingWorker) {
          updateBtn.disabled = true;
          waitingWorker.postMessage({ type: 'SKIP_WAITING' });
        }
      });
    }

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      global.location.reload();
    });

    navigator.serviceWorker
      .register('./sw.js', { scope: './', updateViaCache: 'none' })
      .then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) {
          showUpdateBanner(reg.waiting);
        }

        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              showUpdateBanner(installing);
            }
          });
        });
      })
      .catch(() => {
        // Ignorar fallo de registro SW sin interrumpir la app
      });
  }

  function initMobileCodeToggle() {
    const toggleBtn = document.getElementById('btn-toggle-code');
    if (!toggleBtn) return;

    function syncToggleButton() {
      const showingCode = document.body.classList.contains('mobile-view-code');
      toggleBtn.setAttribute('aria-expanded', showingCode ? 'true' : 'false');
      toggleBtn.textContent = showingCode ? '🧱 Ver bloques' : '💻 Ver código';
    }

    syncToggleButton();

    toggleBtn.addEventListener('click', () => {
      document.body.classList.toggle('mobile-view-code');
      syncToggleButton();
      requestAnimationFrame(() => FPBlocks.UI.Workspace.resize());
    });
  }

  function initSplitResizer() {
    const resizer = document.getElementById('split-resizer');
    const layout = document.getElementById('main-content');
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

    function closeMenu(restoreFocus) {
      if (menu.hidden) return;
      menu.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      if (restoreFocus) btn.focus();
    }

    function renderMenu() {
      const practices = FPBlocks.Guide.Assistant.getPractices();
      const isVisible = FPBlocks.Guide.Assistant.isVisible();
      menu.replaceChildren();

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
          closeMenu(false);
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
          closeMenu(false);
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
        closeMenu(false);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !menu.hidden) {
        closeMenu(true);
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
    let lastFocusedEl = null;

    function closeExamplesMenu(restoreFocus) {
      if (menu.hidden) return;
      menu.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      if (restoreFocus) btn.focus();
    }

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
        announceStatus(`Ejemplo cargado: ${preset.title}`);
      }
    }

    function clearPasswordValidation() {
      if (pwdError) pwdError.hidden = true;
      if (pwdInput) {
        pwdInput.removeAttribute('aria-invalid');
        pwdInput.classList.remove('field-invalid');
      }
    }

    function closePasswordModal(restoreFocus = true) {
      if (!pwdModal) return;
      pwdModal.hidden = true;
      pendingPreset = null;
      clearPasswordValidation();
      if (pwdInput) pwdInput.value = '';
      if (restoreFocus && lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
        lastFocusedEl.focus();
      }
      lastFocusedEl = null;
    }

    function openPasswordModal(preset) {
      if (!pwdModal || !pwdInput) return;
      lastFocusedEl = document.activeElement instanceof HTMLElement ? document.activeElement : btn;
      pendingPreset = preset;
      if (pwdTargetName) {
        pwdTargetName.textContent = preset.title;
      }
      clearPasswordValidation();
      pwdInput.value = '';
      pwdModal.hidden = false;
      requestAnimationFrame(() => pwdInput.focus());
    }

    function renderExamplesMenu() {
      const presets = FPBlocks.Examples.getList();
      const unlocked = FPBlocks.Examples.isUnlocked();
      menu.replaceChildren();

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
          closeExamplesMenu(false);

          if (preset.requiresPassword && !FPBlocks.Examples.isUnlocked()) {
            openPasswordModal(preset);
            return;
          }
          loadPresetConfirmed(preset);
        });
        menu.appendChild(item);
      });
    }

    if (pwdInput) {
      pwdInput.addEventListener('input', clearPasswordValidation);
    }

    if (pwdForm) {
      pwdForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const typed = pwdInput ? pwdInput.value : '';
        const pwdSubmitBtn = document.getElementById('btn-password-submit');
        clearPasswordValidation();

        const originalSubmitText = pwdSubmitBtn ? pwdSubmitBtn.textContent : '';
        if (pwdSubmitBtn) {
          pwdSubmitBtn.disabled = true;
          pwdSubmitBtn.textContent = 'Comprobando...';
        }

        try {
          const result = await FPBlocks.Examples.unlock(typed);
          if (result && result.ok) {
            const target = pendingPreset;
            closePasswordModal(false);
            renderExamplesMenu();
            if (target) {
              loadPresetConfirmed(target);
            }
          } else {
            if (pwdError) {
              pwdError.textContent =
                (result && result.error) || 'Contraseña incorrecta. Inténtalo de nuevo.';
              pwdError.hidden = false;
            }
            if (pwdInput) {
              pwdInput.setAttribute('aria-invalid', 'true');
              pwdInput.classList.add('field-invalid');
              pwdInput.focus();
              pwdInput.select();
            }
          }
        } finally {
          if (pwdSubmitBtn) {
            pwdSubmitBtn.disabled = false;
            pwdSubmitBtn.textContent = originalSubmitText;
          }
        }
      });
    }

    if (pwdCloseBtn) pwdCloseBtn.addEventListener('click', () => closePasswordModal(true));
    if (pwdCancelBtn) pwdCancelBtn.addEventListener('click', () => closePasswordModal(true));
    if (pwdModal) {
      pwdModal.addEventListener('click', (e) => {
        if (e.target === pwdModal) closePasswordModal(true);
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (pwdModal && !pwdModal.hidden) {
          closePasswordModal(true);
        } else if (!menu.hidden) {
          closeExamplesMenu(true);
        }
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
        closeExamplesMenu(false);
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
          appVersion: FPBlocks.APP_VERSION,
          schemaVersion: FPBlocks.STATE_SCHEMA_VERSION,
          course: '1º CFGM IEA IES Justo Millán',
          boardId: board.id,
          activeLang: FPBlocks.UI.CodePanel ? FPBlocks.UI.CodePanel.getActiveLang() : 'cpp',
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
        announceStatus(`Proyecto exportado para ${board.shortName}.`);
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
            const migrated = migrateState(parsed);
            if (!migrated.workspace || !migrated.workspace.blocks) {
              throw new Error('Formato de proyecto no válido.');
            }
            if (FPBlocks.UI.Workspace.hasUserWork()) {
              const ok = global.confirm(
                '¿Abrir este archivo .json? Se reemplazarán los bloques actuales del lienzo.'
              );
              if (!ok) return;
            }
            if (parsed.boardId && FPBlocks.Boards.getBoardById(migrated.boardId)) {
              const board = FPBlocks.Boards.setActiveBoard(migrated.boardId);
              if (boardSelector) boardSelector.value = board.id;
              updateBoardBadge(board);
              FPBlocks.UI.Workspace.setBoard(board.id);
              FPBlocks.UI.PinModal.refresh();
            }
            if (parsed.activeLang && FPBlocks.UI.CodePanel) {
              FPBlocks.UI.CodePanel.setActiveLang(migrated.activeLang);
            }
            FPBlocks.Guide.Assistant.resetFocus();
            FPBlocks.UI.Workspace.loadSerializedState(migrated.workspace);
            persistAppStateNow();
            announceStatus('Proyecto JSON cargado correctamente.');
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
      <div class="fallback-error" role="alert">
        <h2>No se pudo cargar Google Blockly</h2>
        <p>${message}</p>
        <p>Comprueba que la carpeta local <code>vendor/blockly/</code> está disponible o recarga la página.</p>
      </div>
    `;
  }

  document.addEventListener('DOMContentLoaded', () => {
    syncVersionLabels();

    if (!global.Blockly) {
      showDependencyError('El script de Blockly no está disponible en este momento.');
      return;
    }

    const savedState = readSavedState();
    isBootstrapping = true;

    const boardSelector = document.getElementById('board-selector');
    const newBtn = document.getElementById('btn-new');
    const guidePanelEl = document.getElementById('guide-panel');
    const blocklyContainer = document.getElementById('blockly-div');

    if (savedState && savedState.boardId && FPBlocks.Boards.getBoardById(savedState.boardId)) {
      FPBlocks.Boards.setActiveBoard(savedState.boardId);
    }

    // Poblar selector de placas
    if (boardSelector) {
      boardSelector.replaceChildren();
      FPBlocks.Boards.getAll().forEach((board) => {
        const opt = document.createElement('option');
        opt.value = board.id;
        opt.textContent = board.label;
        boardSelector.appendChild(opt);
      });
      boardSelector.value = FPBlocks.Boards.getActiveBoard().id;
    }

    updateBoardBadge(FPBlocks.Boards.getActiveBoard());
    FPBlocks.UI.CodePanel.init({
      onLangChange: () => schedulePersistAppState(),
    });
    if (savedState && savedState.activeLang) {
      FPBlocks.UI.CodePanel.setActiveLang(savedState.activeLang);
    }
    FPBlocks.UI.PinModal.init();
    FPBlocks.UI.TutorialModal.init();
    FPBlocks.Guide.Assistant.init(guidePanelEl, () => {
      syncGuidedButtonState();
      schedulePersistAppState();
      requestAnimationFrame(() => FPBlocks.UI.Workspace.resize());
    });
    FPBlocks.UI.Workspace.init(
      blocklyContainer,
      handleWorkspaceChange,
      savedState ? savedState.workspace : null
    );
    if (savedState && savedState.guideOpen) {
      FPBlocks.Guide.Assistant.open(savedState.guidePracticeId);
    }

    initTheme();
    initSplitResizer();
    initMobileCodeToggle();
    initGuidedPracticeMenu();
    initExamplesDropdown();
    initJsonIO(boardSelector);
    syncGuidedButtonState();
    initPwa();

    isBootstrapping = false;
    persistAppStateNow();

    if (boardSelector) {
      boardSelector.addEventListener('change', (e) => {
        const selected = FPBlocks.Boards.setActiveBoard(e.target.value);
        updateBoardBadge(selected);
        FPBlocks.UI.Workspace.setBoard(selected.id);
        FPBlocks.UI.PinModal.refresh();
        FPBlocks.Guide.Assistant.evaluate(FPBlocks.UI.Workspace.getWorkspace());
        schedulePersistAppState();
        announceStatus(`Placa cambiada a ${selected.shortName}.`);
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
        persistAppStateNow();
        announceStatus('Lienzo reiniciado con bloques Iniciar y Bucle.');
      });
    }

    window.addEventListener('resize', () => {
      FPBlocks.UI.Workspace.syncResponsiveLayout();
    });
  });
})(window);
