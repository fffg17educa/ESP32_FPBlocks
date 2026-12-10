/**
 * LabBlocks - Validador en vivo para prevenir errores comunes de 1º CFGM IEA:
 * - Redeclaración o sombreado de variables (usar "Crear variable" dentro de Iniciar/Bucle)
 * - Errores de mayúsculas/minúsculas (ej. estadoboya vs estadoBoya)
 * - Intento de modificar una constante de pin
 * - Condiciones Si / Si no vacías
 */
(function (global) {
  'use strict';

  const LabBlocks = (global.LabBlocks = global.LabBlocks || {});

  function addWarning(list, block, message, level) {
    list.push({
      level: level || 'warning',
      message,
      blockId: block ? block.id : null,
    });
    if (block && typeof block.setWarningText === 'function') {
      const prev = block.getWarningText ? block.getWarningText() : '';
      block.setWarningText(prev ? `${prev}\n${message}` : message);
    }
  }

  LabBlocks.Validator = {
    validateWorkspace(workspace) {
      const warnings = [];
      if (!workspace) return warnings;

      const { sanitizeIdentifier } = LabBlocks.Utils;
      const allBlocks = workspace.getAllBlocks(false);

      for (const b of allBlocks) {
        if (typeof b.setWarningText === 'function') {
          b.setWarningText(null);
        }
      }

      const globalVarsExact = new Set();
      const globalPinsExact = new Set();
      const lowerToCanonical = new Map(); // lower -> { name, kind: 'var' | 'pin', block }

      // 1. Recoger declaraciones globales en el nivel raíz (fuera de Iniciar y Bucle)
      const topBlocks = workspace.getTopBlocks(true);
      for (const top of topBlocks) {
        if (top.type === 'lab_setup' || top.type === 'lab_loop') continue;
        let cursor = top;
        while (cursor) {
          if (cursor.type === 'lab_pin_const') {
            const name = sanitizeIdentifier(cursor.getFieldValue('NAME'), 'PIN_SENSOR');
            const lower = name.toLowerCase();
            if (lowerToCanonical.has(lower)) {
              const prev = lowerToCanonical.get(lower);
              addWarning(
                warnings,
                cursor,
                `Nombre duplicado: "${name}" ya existe arriba como "${prev.name}".`
              );
            } else {
              globalPinsExact.add(name);
              lowerToCanonical.set(lower, { name, kind: 'pin', block: cursor });
            }
          } else if (cursor.type === 'lab_var_declare') {
            const name = sanitizeIdentifier(cursor.getFieldValue('NAME'), 'miVariable');
            const lower = name.toLowerCase();
            if (lowerToCanonical.has(lower)) {
              const prev = lowerToCanonical.get(lower);
              addWarning(
                warnings,
                cursor,
                `Variable repetida: "${name}" ya está declarada como "${prev.name}". Elimina la copia repetida.`
              );
            } else {
              globalVarsExact.add(name);
              lowerToCanonical.set(lower, { name, kind: 'var', block: cursor });
            }
          }
          cursor = cursor.getNextBlock();
        }
      }

      // 2. Revisar bloques dentro de Iniciar, Bucle o sueltos
      for (const block of allBlocks) {
        const root = block.getRootBlock();
        const insideRoutine = root && (root.type === 'lab_setup' || root.type === 'lab_loop');

        if (block.type === 'lab_var_declare' && insideRoutine) {
          const name = sanitizeIdentifier(block.getFieldValue('NAME'), 'miVariable');
          const lower = name.toLowerCase();
          const existing = lowerToCanonical.get(lower);
          if (existing) {
            addWarning(
              warnings,
              block,
              `"${existing.name}" ya está creada arriba. Para cambiar su valor usa «Establecer variable ${existing.name} = ...» en lugar de «Crear variable» (se evita sombreado en C++).`
            );
          } else {
            addWarning(
              warnings,
              block,
              `Coloca «Crear variable ${name}» fuera de Iniciar/Bucle (a la izquierda) y usa «Establecer variable» dentro.`
            );
          }
        } else if (block.type === 'lab_var_set') {
          const rawName = sanitizeIdentifier(block.getFieldValue('NAME'), 'miVariable');
          const existing = lowerToCanonical.get(rawName.toLowerCase());
          if (existing) {
            if (existing.kind === 'pin') {
              addWarning(
                warnings,
                block,
                `"${existing.name}" es una constante de pin y no se puede modificar.`
              );
            } else if (existing.name !== rawName) {
              addWarning(
                warnings,
                block,
                `Revisa mayúsculas/minúsculas: escribiste "${rawName}", pero la variable declarada es "${existing.name}".`
              );
            }
          } else if (insideRoutine) {
            addWarning(
              warnings,
              block,
              `La variable "${rawName}" no está creada arriba con «Crear variable».`
            );
          }
        } else if (block.type === 'lab_var_get') {
          const rawName = sanitizeIdentifier(block.getFieldValue('NAME'), 'miVariable');
          const existing = lowerToCanonical.get(rawName.toLowerCase());
          if (existing && existing.name !== rawName) {
            addWarning(
              warnings,
              block,
              `Revisa mayúsculas/minúsculas: escribiste "${rawName}", pero arriba se llama "${existing.name}".`
            );
          } else if (!existing && insideRoutine) {
            addWarning(
              warnings,
              block,
              `"${rawName}" no está creada arriba. Créala primero con «Crear variable» o «Constante pin».`
            );
          }
        } else if ((block.type === 'lab_if' || block.type === 'lab_if_else') && insideRoutine) {
          const cond = block.getInputTargetBlock('COND');
          if (!cond) {
            addWarning(
              warnings,
              block,
              'El bloque "Si" tiene la condición vacía: encaja una comparación (ej. estadoPIR = ALTO).'
            );
          }
        }
      }

      return warnings;
    },
  };
})(window);
