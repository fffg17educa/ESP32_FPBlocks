(function (global) {
  'use strict';

  const FPBlocks = (global.FPBlocks = global.FPBlocks || {});

  const PBKDF2_ITERATIONS = 100000;
  const ENCRYPTED_SOLUTIONS = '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';
  const SESSION_SOLUTIONS_KEY = 'fpblocks_examples_decrypted_v1';

  let memorySolutions = null;

  function pinConst(id, name, pin, x, y) {
    const obj = {
      type: 'lab_pin_const',
      id,
      fields: { NAME: name, PIN: String(pin) },
    };
    if (x !== null && y !== null) {
      obj.x = x;
      obj.y = y;
    }
    return obj;
  }

  function varDeclare(id, type, name, valueBlock, x, y) {
    const obj = {
      type: 'lab_var_declare',
      id,
      fields: { TYPE: type, NAME: name },
      inputs: {
        VALUE: { block: valueBlock },
      },
    };
    if (x !== null && y !== null) {
      obj.x = x;
      obj.y = y;
    }
    return obj;
  }

  function num(id, val) {
    return { type: 'lab_number', id, fields: { NUM: val } };
  }

  function bool(id, isTrue) {
    return { type: 'lab_boolean', id, fields: { VAL: isTrue ? 'TRUE' : 'FALSE' } };
  }

  function txt(id, val) {
    return { type: 'lab_text', id, fields: { TEXT: val } };
  }

  function varGet(id, name) {
    return { type: 'lab_var_get', id, fields: { NAME: name } };
  }

  function digState(id, state) {
    return { type: 'lab_digital_state', id, fields: { STATE: state } };
  }

  function chain(blocks) {
    for (let i = 0; i < blocks.length - 1; i += 1) {
      blocks[i].next = { block: blocks[i + 1] };
    }
    return blocks[0];
  }

  function buildReferenceButtonRelayExample(board) {
    const d = board.workshopDefaults;

    const pinStack = chain([
      pinConst('ref_c1', 'PIN_PULSADOR', d.boya, 24, 24),
      pinConst('ref_c2', 'PIN_RELE', d.rele, null, null),
    ]);

    const varStack = chain([
      varDeclare('ref_v1', 'INT', 'estadoPulsador', num('ref_v1_n', 1), 24, 140),
      varDeclare('ref_v2', 'BOOL', 'releActivo', bool('ref_v2_b', false), null, null),
      varDeclare('ref_v3', 'ULONG', 'inicioReleMs', num('ref_v3_n', 0), null, null),
    ]);

    const setupBody = chain([
      {
        type: 'lab_serial_begin',
        id: 'ref_s1',
        fields: { BAUD: '115200' },
      },
      {
        type: 'lab_serial_event',
        id: 'ref_s2',
        fields: { TAG: '[INICIO]' },
        inputs: { TEXT: { block: txt('ref_s2_t', 'Ejemplo libre listo') } },
      },
      {
        type: 'lab_digital_write',
        id: 'ref_s3',
        fields: { STATE: 'LOW' },
        inputs: { PIN: { block: varGet('ref_s3_p', 'PIN_RELE') } },
      },
      {
        type: 'lab_var_set',
        id: 'ref_s4',
        fields: { NAME: 'releActivo' },
        inputs: { VALUE: { block: bool('ref_s4_b', false) } },
      },
    ]);

    const loopBody = chain([
      {
        type: 'lab_var_set',
        id: 'ref_l1',
        fields: { NAME: 'estadoPulsador' },
        inputs: {
          VALUE: {
            block: {
              type: 'lab_digital_read',
              id: 'ref_l1_r',
              fields: { MODE: 'INPUT_PULLUP' },
              inputs: { PIN: { block: varGet('ref_l1_p', 'PIN_PULSADOR') } },
            },
          },
        },
      },
      {
        type: 'lab_if',
        id: 'ref_l2',
        inputs: {
          COND: {
            block: {
              type: 'lab_compare',
              id: 'ref_l2_cmp',
              fields: { OP: 'EQ' },
              inputs: {
                A: { block: varGet('ref_l2_a', 'estadoPulsador') },
                B: { block: digState('ref_l2_b', 'LOW') },
              },
            },
          },
          DO: {
            block: chain([
              {
                type: 'lab_var_set',
                id: 'ref_l2_ms',
                fields: { NAME: 'inicioReleMs' },
                inputs: { VALUE: { block: { type: 'lab_millis', id: 'ref_l2_m' } } },
              },
              {
                type: 'lab_if',
                id: 'ref_l2_edge',
                inputs: {
                  COND: {
                    block: {
                      type: 'lab_logic_not',
                      id: 'ref_l2_not',
                      inputs: { A: { block: varGet('ref_l2_ra', 'releActivo') } },
                    },
                  },
                  DO: {
                    block: chain([
                      {
                        type: 'lab_digital_write',
                        id: 'ref_l2_w',
                        fields: { STATE: 'HIGH' },
                        inputs: { PIN: { block: varGet('ref_l2_wp', 'PIN_RELE') } },
                      },
                      {
                        type: 'lab_var_set',
                        id: 'ref_l2_setr',
                        fields: { NAME: 'releActivo' },
                        inputs: { VALUE: { block: bool('ref_l2_rb', true) } },
                      },
                      {
                        type: 'lab_serial_event',
                        id: 'ref_l2_log',
                        fields: { TAG: '[EVENTO]' },
                        inputs: {
                          TEXT: { block: txt('ref_l2_lt', 'Pulsador cerrado -> Rele 3 s') },
                        },
                      },
                    ]),
                  },
                },
              },
            ]),
          },
        },
      },
      {
        type: 'lab_if',
        id: 'ref_l3',
        inputs: {
          COND: {
            block: {
              type: 'lab_logic_op',
              id: 'ref_l3_and',
              fields: { OP: 'AND' },
              inputs: {
                A: { block: varGet('ref_l3_ra', 'releActivo') },
                B: {
                  block: {
                    type: 'lab_compare',
                    id: 'ref_l3_cmp',
                    fields: { OP: 'GTE' },
                    inputs: {
                      A: {
                        block: {
                          type: 'lab_elapsed_ms',
                          id: 'ref_l3_el',
                          inputs: { SINCE: { block: varGet('ref_l3_s', 'inicioReleMs') } },
                        },
                      },
                      B: { block: num('ref_l3_n', 3000) },
                    },
                  },
                },
              },
            },
          },
          DO: {
            block: chain([
              {
                type: 'lab_digital_write',
                id: 'ref_l3_w',
                fields: { STATE: 'LOW' },
                inputs: { PIN: { block: varGet('ref_l3_wp', 'PIN_RELE') } },
              },
              {
                type: 'lab_var_set',
                id: 'ref_l3_setr',
                fields: { NAME: 'releActivo' },
                inputs: { VALUE: { block: bool('ref_l3_rb', false) } },
              },
              {
                type: 'lab_serial_event',
                id: 'ref_l3_log',
                fields: { TAG: '[SALIDA]' },
                inputs: { TEXT: { block: txt('ref_l3_lt', 'Rele apagado tras 3 s') } },
              },
            ]),
          },
        },
      },
      {
        type: 'lab_delay_ms',
        id: 'ref_l4',
        inputs: { MS: { block: num('ref_l4_n', 50) } },
      },
    ]);

    return {
      blocks: {
        languageVersion: 0,
        blocks: [
          pinStack,
          varStack,
          {
            type: 'lab_setup',
            id: 'ref_setup',
            x: 470,
            y: 24,
            inputs: { BODY: { block: setupBody } },
          },
          {
            type: 'lab_loop',
            id: 'ref_loop',
            x: 470,
            y: 260,
            inputs: { BODY: { block: loopBody } },
          },
        ],
      },
    };
  }

  function base64ToBytes(base64) {
    const binary = global.atob(base64.trim());
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  async function decryptSolutionsPayload(password) {
    const cryptoApi = global.crypto && global.crypto.subtle;
    if (!cryptoApi) {
      throw new Error('Este navegador requiere HTTPS o localhost para descifrar en local.');
    }

    const combined = base64ToBytes(ENCRYPTED_SOLUTIONS);
    const salt = combined.slice(0, 16);
    const iv = combined.slice(16, 28);
    const ciphertext = combined.slice(28);

    const enc = new TextEncoder();
    const keyMaterial = await cryptoApi.importKey(
      'raw',
      enc.encode(password),
      'PBKDF2',
      false,
      ['deriveKey']
    );

    const key = await cryptoApi.deriveKey(
      { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );

    const plainBuffer = await cryptoApi.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
    const plainText = new TextDecoder().decode(plainBuffer);
    return JSON.parse(plainText);
  }

  function getCachedSolutions() {
    if (memorySolutions) return memorySolutions;
    try {
      if (!global.sessionStorage) return null;
      const raw = global.sessionStorage.getItem(SESSION_SOLUTIONS_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        memorySolutions = parsed;
        return memorySolutions;
      }
    } catch (_) {
      return null;
    }
    return null;
  }

  function applyBoardPins(templateState, board) {
    const d = board.workshopDefaults;
    const raw = JSON.stringify(templateState)
      .replace(/__PIN_PIR__/g, String(d.pir))
      .replace(/__PIN_BOYA__/g, String(d.boya))
      .replace(/__PIN_RELE__/g, String(d.rele))
      .replace(/__PIN_SERVO__/g, String(d.servo))
      .replace(/__PIN_ANALOG__/g, String(d.analog));
    return JSON.parse(raw);
  }

  const PRESETS = [
    {
      id: 'ref_button_relay',
      title: 'Referencia libre: Pulsador (INPUT_PULLUP) + Relé 3 s + Serie',
      description: 'Estructura base con Iniciar, Bucle, INPUT_PULLUP y millis() sin resolver P3.02.',
      requiresPassword: false,
      build: buildReferenceButtonRelayExample,
    },
    {
      id: 'basic_1cfgm',
      title: 'Solución P3.02: PIR + Boya + Relé 8 s + Servo',
      description: 'Plantilla completa de la práctica P3.02 protegida con clave docente.',
      requiresPassword: true,
    },
    {
      id: 'workshop_log',
      title: 'Taller: Lectura y registro de sensores (CSV)',
      description: 'Lee PIR, boya y entrada analógica como Tiempo ; Sensor ; Estado.',
      requiresPassword: true,
    },
  ];

  FPBlocks.Examples = {
    isUnlocked() {
      return Boolean(getCachedSolutions());
    },

    async unlock(candidate) {
      const password = String(candidate || '').trim();
      if (!password) {
        return { ok: false, error: 'Introduce una contraseña.' };
      }

      try {
        const decrypted = await decryptSolutionsPayload(password);
        memorySolutions = decrypted;
        try {
          if (global.sessionStorage) {
            global.sessionStorage.setItem(SESSION_SOLUTIONS_KEY, JSON.stringify(memorySolutions));
          }
        } catch (_) {
          // Respaldo en memoria ya activado
        }
        return { ok: true };
      } catch (err) {
        const msg =
          err && err.message && err.message.indexOf('HTTPS') !== -1
            ? err.message
            : 'Contraseña incorrecta. Inténtalo de nuevo.';
        return { ok: false, error: msg };
      }
    },

    getList() {
      return PRESETS.map(({ id, title, description, requiresPassword }) => ({
        id,
        title,
        description,
        requiresPassword: Boolean(requiresPassword),
      }));
    },

    getState(id, board) {
      const activeBoard = board || FPBlocks.Boards.getActiveBoard();
      const preset = PRESETS.find((p) => p.id === id);
      if (!preset) return null;

      if (!preset.requiresPassword && typeof preset.build === 'function') {
        return preset.build(activeBoard);
      }

      const cached = getCachedSolutions();
      if (!cached || !cached[id]) return null;
      return applyBoardPins(cached[id], activeBoard);
    },
  };
})(window);
