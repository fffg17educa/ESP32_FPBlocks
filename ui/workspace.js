/**
 * FPBlocks - Gestión del lienzo de Blockly (Zelos, arranque en blanco Iniciar/Bucle,
 * resaltado para la guía, serialización JSON y cambio de placa).
 */
(function (global) {
  'use strict';

  const FPBlocks = (global.FPBlocks = global.FPBlocks || {});
  FPBlocks.UI = FPBlocks.UI || {};

  let workspace = null;
  let changeCallback = null;
  let debounceTimer = null;
  let highlightTimer = null;

  function getStarterWorkspaceState() {
    return {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'lab_setup',
            id: 'starter_setup',
            x: 36,
            y: 24,
          },
          {
            type: 'lab_loop',
            id: 'starter_loop',
            x: 36,
            y: 210,
          },
        ],
      },
    };
  }

  /**
   * Fuerza el refresco de todos los desplegables de pines en bloques existentes
   * al cambiar entre ESP32-S3 y ESP32-C6 sin perder el valor seleccionado.
   */
  function refreshPinDropdowns() {
    if (!workspace) return;
    const allBlocks = workspace.getAllBlocks(false);
    for (const block of allBlocks) {
      if (
        block.type === 'lab_pin_const' ||
        block.type === 'lab_pin_number' ||
        block.type === 'lab_adc_pin'
      ) {
        const field = block.getField('PIN');
        if (field && typeof field.getOptions === 'function') {
          const current = field.getValue();
          field.getOptions(false);
          field.setValue(current);
        }
      }
    }
  }

  function refreshVariableDropdowns() {
    if (!workspace) return;
    const allBlocks = workspace.getAllBlocks(false);
    for (const block of allBlocks) {
      if (block.type === 'lab_var_set' || block.type === 'lab_var_get') {
        const field = block.getField('NAME');
        if (field && typeof field.getOptions === 'function') {
          const current = field.getValue();
          field.getOptions(false);
          field.setValue(current);
        }
      }
    }
  }

  function scheduleUpdate() {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }
    debounceTimer = setTimeout(() => {
      if (typeof changeCallback === 'function' && workspace) {
        changeCallback(workspace);
      }
    }, 60);
  }

  FPBlocks.UI.Workspace = {
    init(containerEl, onWorkspaceChange, initialState) {
      const Blockly = global.Blockly;
      if (!Blockly) {
        throw new Error('Google Blockly no se ha cargado correctamente.');
      }

      changeCallback = onWorkspaceChange;
      FPBlocks.Blocks.initAll();

      const injectOptions = {
        toolbox: FPBlocks.Blocks.getToolboxConfig(),
        theme: FPBlocks.Theme,
        renderer: 'zelos',
        grid: {
          spacing: 24,
          length: 3,
          colour: '#E2E8F0',
          snap: true,
        },
        zoom: {
          controls: true,
          wheel: true,
          startScale: 0.95,
          maxScale: 1.8,
          minScale: 0.45,
          scaleSpeed: 1.15,
        },
        move: {
          scrollbars: {
            horizontal: true,
            vertical: true,
          },
          drag: true,
          wheel: false,
        },
        trashcan: true,
        sounds: false,
      };

      if (!global.FPBLOCKS_OFFLINE_MODE) {
        injectOptions.media = './vendor/blockly/media/';
      }

      workspace = Blockly.inject(containerEl, injectOptions);

      if (initialState && initialState.blocks) {
        this.loadSerializedState(initialState);
      } else {
        this.loadStarterBlocks();
      }

      workspace.addChangeListener((event) => {
        if (event.isUiEvent) return;
        scheduleUpdate();
      });

      return workspace;
    },

    loadStarterBlocks() {
      this.loadSerializedState(getStarterWorkspaceState());
    },

    loadSerializedState(state) {
      if (!workspace || !state) return;
      const Blockly = global.Blockly;
      Blockly.Events.disable();
      try {
        workspace.clear();
        Blockly.serialization.workspaces.load(state, workspace);
      } finally {
        Blockly.Events.enable();
      }
      if (typeof changeCallback === 'function') {
        changeCallback(workspace);
      }
    },

    saveSerializedState() {
      if (!workspace || !global.Blockly) return null;
      return global.Blockly.serialization.workspaces.save(workspace);
    },

    /**
     * Comprueba si el usuario ha añadido bloques dentro de Iniciar/Bucle o bloques adicionales.
     */
    hasUserWork() {
      if (!workspace) return false;
      const topBlocks = workspace.getTopBlocks(false);
      for (const block of topBlocks) {
        if (block.type !== 'lab_setup' && block.type !== 'lab_loop') {
          return true;
        }
        if (block.getInputTargetBlock('BODY')) {
          return true;
        }
      }
      return false;
    },

    /**
     * Abre una categoría de la paleta y resalta brevemente el bloque destino (`lab_setup` o `lab_loop`).
     */
    focusCategoryAndTarget(categoryIndex, targetBlockType) {
      if (!workspace) return;
      const toolbox = typeof workspace.getToolbox === 'function' ? workspace.getToolbox() : null;
      if (toolbox && typeof toolbox.selectItemByPosition === 'function' && categoryIndex >= 0) {
        try {
          toolbox.selectItemByPosition(categoryIndex);
        } catch (_) {
          // Ignorar si cambia la posicion del toolbox
        }
      }

      if (highlightTimer) {
        clearTimeout(highlightTimer);
        highlightTimer = null;
      }

      if (targetBlockType && typeof workspace.highlightBlock === 'function') {
        const targets = workspace.getBlocksByType(targetBlockType, false);
        if (targets.length > 0) {
          workspace.highlightBlock(targets[0].id);
          highlightTimer = setTimeout(() => {
            if (workspace) workspace.highlightBlock(null);
          }, 1800);
        }
      }
    },

    setBoard(boardId) {
      FPBlocks.Boards.setActiveBoard(boardId);
      if (!workspace) return;
      workspace.updateToolbox(FPBlocks.Blocks.getToolboxConfig());
      refreshPinDropdowns();
      if (typeof changeCallback === 'function') {
        changeCallback(workspace);
      }
    },

    refreshVariableDropdowns() {
      refreshVariableDropdowns();
    },

    setDarkTheme(isDark) {
      if (!workspace) return;
      const targetTheme = isDark && FPBlocks.DarkTheme ? FPBlocks.DarkTheme : FPBlocks.Theme;
      if (targetTheme && typeof workspace.setTheme === 'function') {
        workspace.setTheme(targetTheme);
      }
      const gridColor = isDark ? '#2A3441' : '#E2E8F0';
      const svg = typeof workspace.getParentSvg === 'function' ? workspace.getParentSvg() : null;
      if (svg) {
        svg.querySelectorAll('pattern[id*="blocklyGridPattern"] line').forEach((lineEl) => {
          lineEl.setAttribute('stroke', gridColor);
        });
      }
    },

    resize() {
      if (workspace && global.Blockly) {
        global.Blockly.svgResize(workspace);
      }
    },

    getWorkspace() {
      return workspace;
    },
  };
})(window);
