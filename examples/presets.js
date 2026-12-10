/**
 * LabBlocks - Ejemplos precargados opcionales y 100% editables en el lienzo de Blockly.
 * 1º CFGM IEA IES Justo Millan.
 * Todas las constantes y variables se colocan ordenadas fuera (a la izquierda) de Iniciar y Bucle.
 */
(function (global) {
  'use strict';

  const LabBlocks = (global.LabBlocks = global.LabBlocks || {});

  // Contraseña configurable para desbloquear las plantillas de solución docente en "Ejemplos"
  const EXAMPLES_PASSWORD = 'IEA2026';
  const SESSION_KEY = 'labblocks_examples_unlocked';
  let memoryUnlocked = false;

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

  /**
   * Ejemplo 1: Básico 1º CFGM IEA — PIR + Contacto/Boya + Relé temporizado 8 s + Servo SG90.
   * Sin redeclaraciones, con INPUT_PULLUP correcto y registro por cambio de estado (sin saturar Serie).
   */
  function buildBasic1CfgmExample(board) {
    const d = board.workshopDefaults;

    const pinStack = chain([
      pinConst('ex1_c1', 'PIN_PIR', d.pir, 24, 24),
      pinConst('ex1_c2', 'PIN_BOYA', d.boya, null, null),
      pinConst('ex1_c3', 'PIN_RELE', d.rele, null, null),
      pinConst('ex1_c4', 'PIN_SERVO', d.servo, null, null),
    ]);

    const varStack = chain([
      varDeclare('ex1_v1', 'INT', 'estadoPIR', num('ex1_v1_n', 0), 24, 195),
      varDeclare('ex1_v2', 'INT', 'estadoBoya', num('ex1_v2_n', 1), null, null),
      varDeclare('ex1_v3', 'INT', 'estadoBoyaAnterior', num('ex1_v3_n', 1), null, null),
      varDeclare('ex1_v4', 'BOOL', 'releActivo', bool('ex1_v4_b', false), null, null),
      varDeclare('ex1_v5', 'ULONG', 'ultimoAvisoMs', num('ex1_v5_n', 0), null, null),
    ]);

    const setupBody = chain([
      {
        type: 'lab_serial_begin',
        id: 'ex1_s1',
        fields: { BAUD: '115200' },
      },
      {
        type: 'lab_serial_event',
        id: 'ex1_s2',
        fields: { TAG: '[INICIO]' },
        inputs: { TEXT: { block: txt('ex1_s2_t', 'Sistema 1º CFGM IEA listo') } },
      },
      {
        type: 'lab_digital_write',
        id: 'ex1_s3',
        fields: { STATE: 'LOW' },
        inputs: { PIN: { block: varGet('ex1_s3_p', 'PIN_RELE') } },
      },
      {
        type: 'lab_var_set',
        id: 'ex1_s3b',
        fields: { NAME: 'releActivo' },
        inputs: { VALUE: { block: bool('ex1_s3b_v', false) } },
      },
      {
        type: 'lab_servo_write',
        id: 'ex1_s4',
        inputs: {
          PIN: { block: varGet('ex1_s4_p', 'PIN_SERVO') },
          ANGLE: { block: num('ex1_s4_a', 0) },
        },
      },
      {
        type: 'lab_var_set',
        id: 'ex1_s5',
        fields: { NAME: 'estadoPIR' },
        inputs: {
          VALUE: {
            block: {
              type: 'lab_digital_read',
              id: 'ex1_s5_r',
              fields: { MODE: 'INPUT' },
              inputs: { PIN: { block: varGet('ex1_s5_p', 'PIN_PIR') } },
            },
          },
        },
      },
      {
        type: 'lab_var_set',
        id: 'ex1_s6',
        fields: { NAME: 'estadoBoya' },
        inputs: {
          VALUE: {
            block: {
              type: 'lab_digital_read',
              id: 'ex1_s6_r',
              fields: { MODE: 'INPUT_PULLUP' },
              inputs: { PIN: { block: varGet('ex1_s6_p', 'PIN_BOYA') } },
            },
          },
        },
      },
      {
        type: 'lab_var_set',
        id: 'ex1_s7',
        fields: { NAME: 'estadoBoyaAnterior' },
        inputs: { VALUE: { block: varGet('ex1_s7_v', 'estadoBoya') } },
      },
    ]);

    const loopBody = chain([
      // 1. Leer sensor PIR
      {
        type: 'lab_var_set',
        id: 'ex1_l1',
        fields: { NAME: 'estadoPIR' },
        inputs: {
          VALUE: {
            block: {
              type: 'lab_digital_read',
              id: 'ex1_l1_r',
              fields: { MODE: 'INPUT' },
              inputs: { PIN: { block: varGet('ex1_l1_p', 'PIN_PIR') } },
            },
          },
        },
      },
      // 2. Si PIR activo -> actualizar ultimoAvisoMs (sin redeclarar) y encender relé si estaba apagado
      {
        type: 'lab_if',
        id: 'ex1_l2',
        inputs: {
          COND: {
            block: {
              type: 'lab_compare',
              id: 'ex1_l2_cmp',
              fields: { OP: 'EQ' },
              inputs: {
                A: { block: varGet('ex1_l2_a', 'estadoPIR') },
                B: { block: digState('ex1_l2_b', 'HIGH') },
              },
            },
          },
          DO: {
            block: chain([
              {
                type: 'lab_var_set',
                id: 'ex1_l2_ms',
                fields: { NAME: 'ultimoAvisoMs' },
                inputs: { VALUE: { block: { type: 'lab_millis', id: 'ex1_l2_m' } } },
              },
              {
                type: 'lab_if',
                id: 'ex1_l2_edge',
                inputs: {
                  COND: {
                    block: {
                      type: 'lab_logic_not',
                      id: 'ex1_l2_not',
                      inputs: { A: { block: varGet('ex1_l2_ra', 'releActivo') } },
                    },
                  },
                  DO: {
                    block: chain([
                      {
                        type: 'lab_digital_write',
                        id: 'ex1_l2_w',
                        fields: { STATE: 'HIGH' },
                        inputs: { PIN: { block: varGet('ex1_l2_wp', 'PIN_RELE') } },
                      },
                      {
                        type: 'lab_var_set',
                        id: 'ex1_l2_setr',
                        fields: { NAME: 'releActivo' },
                        inputs: { VALUE: { block: bool('ex1_l2_rb', true) } },
                      },
                      {
                        type: 'lab_serial_event',
                        id: 'ex1_l2_log',
                        fields: { TAG: '[EVENTO]' },
                        inputs: {
                          TEXT: { block: txt('ex1_l2_lt', 'PIR activo -> Rele encendido 8 s') },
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
      // 3. Temporizador no bloqueante de 8000 ms para apagar relé (solo una vez al cumplirse)
      {
        type: 'lab_if',
        id: 'ex1_l3',
        inputs: {
          COND: {
            block: {
              type: 'lab_logic_op',
              id: 'ex1_l3_and',
              fields: { OP: 'AND' },
              inputs: {
                A: { block: varGet('ex1_l3_ra', 'releActivo') },
                B: {
                  block: {
                    type: 'lab_compare',
                    id: 'ex1_l3_cmp',
                    fields: { OP: 'GTE' },
                    inputs: {
                      A: {
                        block: {
                          type: 'lab_elapsed_ms',
                          id: 'ex1_l3_el',
                          inputs: { SINCE: { block: varGet('ex1_l3_s', 'ultimoAvisoMs') } },
                        },
                      },
                      B: { block: num('ex1_l3_n', 8000) },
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
                id: 'ex1_l3_w',
                fields: { STATE: 'LOW' },
                inputs: { PIN: { block: varGet('ex1_l3_wp', 'PIN_RELE') } },
              },
              {
                type: 'lab_var_set',
                id: 'ex1_l3_setr',
                fields: { NAME: 'releActivo' },
                inputs: { VALUE: { block: bool('ex1_l3_rb', false) } },
              },
              {
                type: 'lab_serial_event',
                id: 'ex1_l3_log',
                fields: { TAG: '[SALIDA]' },
                inputs: { TEXT: { block: txt('ex1_l3_lt', 'Temporizador 8 s -> Rele apagado') } },
              },
            ]),
          },
        },
      },
      // 4. Leer contacto / boya con INPUT_PULLUP
      {
        type: 'lab_var_set',
        id: 'ex1_l4',
        fields: { NAME: 'estadoBoya' },
        inputs: {
          VALUE: {
            block: {
              type: 'lab_digital_read',
              id: 'ex1_l4_r',
              fields: { MODE: 'INPUT_PULLUP' },
              inputs: { PIN: { block: varGet('ex1_l4_p', 'PIN_BOYA') } },
            },
          },
        },
      },
      // 5. Mover servomotor y registrar por serie solo cuando cambia el estado de la boya
      {
        type: 'lab_if',
        id: 'ex1_l5',
        inputs: {
          COND: {
            block: {
              type: 'lab_compare',
              id: 'ex1_l5_chg',
              fields: { OP: 'NEQ' },
              inputs: {
                A: { block: varGet('ex1_l5_ca', 'estadoBoya') },
                B: { block: varGet('ex1_l5_cb', 'estadoBoyaAnterior') },
              },
            },
          },
          DO: {
            block: chain([
              {
                type: 'lab_if_else',
                id: 'ex1_l5_ie',
                inputs: {
                  COND: {
                    block: {
                      type: 'lab_compare',
                      id: 'ex1_l5_cmp',
                      fields: { OP: 'EQ' },
                      inputs: {
                        A: { block: varGet('ex1_l5_a', 'estadoBoya') },
                        B: { block: digState('ex1_l5_b', 'LOW') },
                      },
                    },
                  },
                  DO: {
                    block: chain([
                      {
                        type: 'lab_servo_write',
                        id: 'ex1_l5_sv1',
                        inputs: {
                          PIN: { block: varGet('ex1_l5_sp1', 'PIN_SERVO') },
                          ANGLE: { block: num('ex1_l5_sa1', 180) },
                        },
                      },
                      {
                        type: 'lab_serial_event',
                        id: 'ex1_l5_lg1',
                        fields: { TAG: '[SALIDA]' },
                        inputs: {
                          TEXT: { block: txt('ex1_l5_lt1', 'Boya activada (BAJO) -> Servo a 180°') },
                        },
                      },
                    ]),
                  },
                  ELSE: {
                    block: chain([
                      {
                        type: 'lab_servo_write',
                        id: 'ex1_l5_sv2',
                        inputs: {
                          PIN: { block: varGet('ex1_l5_sp2', 'PIN_SERVO') },
                          ANGLE: { block: num('ex1_l5_sa2', 0) },
                        },
                      },
                      {
                        type: 'lab_serial_event',
                        id: 'ex1_l5_lg2',
                        fields: { TAG: '[SALIDA]' },
                        inputs: {
                          TEXT: { block: txt('ex1_l5_lt2', 'Boya en reposo (ALTO) -> Servo a 0°') },
                        },
                      },
                    ]),
                  },
                },
              },
              {
                type: 'lab_var_set',
                id: 'ex1_l5_upd',
                fields: { NAME: 'estadoBoyaAnterior' },
                inputs: { VALUE: { block: varGet('ex1_l5_uv', 'estadoBoya') } },
              },
            ]),
          },
        },
      },
      // 6. Pausa corta para estabilidad de lectura
      {
        type: 'lab_delay_ms',
        id: 'ex1_l6',
        inputs: { MS: { block: num('ex1_l6_n', 50) } },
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
            id: 'ex1_setup',
            x: 470,
            y: 24,
            inputs: { BODY: { block: setupBody } },
          },
          {
            type: 'lab_loop',
            id: 'ex1_loop',
            x: 470,
            y: 380,
            inputs: { BODY: { block: loopBody } },
          },
        ],
      },
    };
  }

  /**
   * Ejemplo 2: Lectura y registro estructurado de sensores de taller (Tiempo ; Sensor ; Estado).
   */
  function buildWorkshopLogExample(board) {
    const d = board.workshopDefaults;

    const pinStack = chain([
      pinConst('ex2_c1', 'PIN_PIR', d.pir, 24, 24),
      pinConst('ex2_c2', 'PIN_BOYA', d.boya, null, null),
      pinConst('ex2_c3', 'PIN_ANALOG', d.analog, null, null),
    ]);

    const varStack = chain([
      varDeclare('ex2_v1', 'INT', 'estadoPIR', num('ex2_v1_n', 0), 24, 170),
      varDeclare('ex2_v2', 'BOOL', 'boyaActiva', bool('ex2_v2_b', false), null, null),
      varDeclare('ex2_v3', 'INT', 'valorAnalogico', num('ex2_v3_n', 0), null, null),
    ]);

    const setupBody = chain([
      {
        type: 'lab_serial_begin',
        id: 'ex2_s1',
        fields: { BAUD: '115200' },
      },
      {
        type: 'lab_serial_event',
        id: 'ex2_s2',
        fields: { TAG: '[INICIO]' },
        inputs: { TEXT: { block: txt('ex2_s2_t', 'Registro de sensores del taller iniciado') } },
      },
      {
        type: 'lab_serial_print',
        id: 'ex2_s3',
        fields: { NEWLINE: 'LN' },
        inputs: { TEXT: { block: txt('ex2_s3_t', 'Tiempo_ms ; Sensor ; Estado') } },
      },
    ]);

    const loopBody = chain([
      {
        type: 'lab_var_set',
        id: 'ex2_l1',
        fields: { NAME: 'estadoPIR' },
        inputs: {
          VALUE: {
            block: {
              type: 'lab_sensor_pir',
              id: 'ex2_l1_s',
              inputs: { PIN: { block: varGet('ex2_l1_p', 'PIN_PIR') } },
            },
          },
        },
      },
      {
        type: 'lab_var_set',
        id: 'ex2_l2',
        fields: { NAME: 'boyaActiva' },
        inputs: {
          VALUE: {
            block: {
              type: 'lab_sensor_contact',
              id: 'ex2_l2_s',
              fields: { KIND: 'BOYA', ACTIVE: 'LOW' },
              inputs: { PIN: { block: varGet('ex2_l2_p', 'PIN_BOYA') } },
            },
          },
        },
      },
      {
        type: 'lab_var_set',
        id: 'ex2_l3',
        fields: { NAME: 'valorAnalogico' },
        inputs: {
          VALUE: {
            block: {
              type: 'lab_analog_read',
              id: 'ex2_l3_s',
              inputs: { PIN: { block: varGet('ex2_l3_p', 'PIN_ANALOG') } },
            },
          },
        },
      },
      {
        type: 'lab_serial_csv',
        id: 'ex2_l4',
        fields: { SENSOR: 'PIR' },
        inputs: { VALUE: { block: varGet('ex2_l4_v', 'estadoPIR') } },
      },
      {
        type: 'lab_serial_csv',
        id: 'ex2_l5',
        fields: { SENSOR: 'BOYA' },
        inputs: { VALUE: { block: varGet('ex2_l5_v', 'boyaActiva') } },
      },
      {
        type: 'lab_serial_csv',
        id: 'ex2_l6',
        fields: { SENSOR: 'ANALOGICO' },
        inputs: { VALUE: { block: varGet('ex2_l6_v', 'valorAnalogico') } },
      },
      {
        type: 'lab_delay_ms',
        id: 'ex2_l7',
        inputs: { MS: { block: num('ex2_l7_n', 1000) } },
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
            id: 'ex2_setup',
            x: 470,
            y: 24,
            inputs: { BODY: { block: setupBody } },
          },
          {
            type: 'lab_loop',
            id: 'ex2_loop',
            x: 470,
            y: 225,
            inputs: { BODY: { block: loopBody } },
          },
        ],
      },
    };
  }

  /**
   * Referencia libre (sin clave): Pulsador (INPUT_PULLUP) + Relé 3 s + Serie.
   * Ilustra Iniciar, Bucle, INPUT_PULLUP, millis() y Serie sin resolver la práctica P3.02.
   */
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
      build: buildBasic1CfgmExample,
    },
    {
      id: 'workshop_log',
      title: 'Taller: Lectura y registro de sensores (CSV)',
      description: 'Lee PIR, boya y entrada analógica como Tiempo ; Sensor ; Estado.',
      requiresPassword: true,
      build: buildWorkshopLogExample,
    },
  ];

  LabBlocks.Examples = {
    PASSWORD: EXAMPLES_PASSWORD,

    isUnlocked() {
      if (memoryUnlocked) return true;
      try {
        return global.sessionStorage && global.sessionStorage.getItem(SESSION_KEY) === '1';
      } catch (_) {
        return false;
      }
    },

    unlock(candidate) {
      if (String(candidate || '').trim() === EXAMPLES_PASSWORD) {
        memoryUnlocked = true;
        try {
          if (global.sessionStorage) {
            global.sessionStorage.setItem(SESSION_KEY, '1');
          }
        } catch (_) {
          // Respaldo en memoria ya activado
        }
        return true;
      }
      return false;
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
      const preset = PRESETS.find((p) => p.id === id);
      if (!preset) return null;
      return preset.build(board || LabBlocks.Boards.getActiveBoard());
    },
  };
})(window);
