/**
 * FPBlocks - Tema visual tipo Scratch (Zelos) y Paleta de bloques (Toolbox JSON).
 */
(function (global) {
  'use strict';

  const FPBlocks = (global.FPBlocks = global.FPBlocks || {});
  FPBlocks.Blocks = FPBlocks.Blocks || {};

  /**
   * Registra todos los bloques y crea el tema FPBlocksTheme.
   */
  FPBlocks.Blocks.initAll = function () {
    const Blockly = global.Blockly;
    if (!Blockly) return;

    FPBlocks.Blocks.registerStructureBlocks();
    FPBlocks.Blocks.registerIOBlocks();
    FPBlocks.Blocks.registerControlBlocks();
    FPBlocks.Blocks.registerSerialBlocks();
    FPBlocks.Blocks.registerSensorBlocks();

    const baseTheme = Blockly.Themes && Blockly.Themes.Zelos ? Blockly.Themes.Zelos : undefined;

    const blockStyles = {
      lab_structure_style: {
        colourPrimary: '#D97706',
        colourSecondary: '#B45309',
        colourTertiary: '#92400E',
        hat: 'cap',
      },
      lab_variable_style: {
        colourPrimary: '#EA580C',
        colourSecondary: '#C2410C',
        colourTertiary: '#9A3412',
      },
      lab_literal_style: {
        colourPrimary: '#F59E0B',
        colourSecondary: '#D97706',
        colourTertiary: '#B45309',
      },
      lab_io_style: {
        colourPrimary: '#2563EB',
        colourSecondary: '#1D4ED8',
        colourTertiary: '#1E40AF',
      },
      lab_io_shadow_style: {
        colourPrimary: '#3B82F6',
        colourSecondary: '#2563EB',
        colourTertiary: '#1D4ED8',
      },
      lab_control_style: {
        colourPrimary: '#7C3AED',
        colourSecondary: '#6D28D9',
        colourTertiary: '#5B21B6',
      },
      lab_time_style: {
        colourPrimary: '#9333EA',
        colourSecondary: '#7E22CE',
        colourTertiary: '#6B21A8',
      },
      lab_serial_style: {
        colourPrimary: '#059669',
        colourSecondary: '#047857',
        colourTertiary: '#065F46',
      },
      lab_sensor_style: {
        colourPrimary: '#0D9488',
        colourSecondary: '#0F766E',
        colourTertiary: '#115E59',
      },
    };

    const categoryStyles = {
      cat_structure: { colour: '#D97706' },
      cat_io: { colour: '#2563EB' },
      cat_control: { colour: '#7C3AED' },
      cat_serial: { colour: '#059669' },
      cat_sensors: { colour: '#0D9488' },
    };

    const fontStyle = {
      family: 'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      weight: '600',
      size: 12,
    };

    FPBlocks.Theme = Blockly.Theme.defineTheme('FPBlocksTheme', {
      base: baseTheme,
      blockStyles,
      categoryStyles,
      componentStyles: {
        workspaceBackgroundColour: '#F8FAFC',
        toolboxBackgroundColour: '#FFFFFF',
        toolboxForegroundColour: '#1E293B',
        flyoutBackgroundColour: '#F1F5F9',
        flyoutForegroundColour: '#0F172A',
        flyoutOpacity: 0.96,
        scrollbarColour: '#CBD5E1',
        insertionMarkerColour: '#2563EB',
        insertionMarkerOpacity: 0.35,
      },
      fontStyle,
    });

    FPBlocks.DarkTheme = Blockly.Theme.defineTheme('FPBlocksDarkTheme', {
      base: baseTheme,
      blockStyles,
      categoryStyles,
      componentStyles: {
        workspaceBackgroundColour: '#161B22',
        toolboxBackgroundColour: '#1E2530',
        toolboxForegroundColour: '#E2E8F0',
        flyoutBackgroundColour: '#252E3B',
        flyoutForegroundColour: '#E2E8F0',
        flyoutOpacity: 0.96,
        scrollbarColour: '#475569',
        insertionMarkerColour: '#60A5FA',
        insertionMarkerOpacity: 0.4,
      },
      fontStyle,
    });
  };

  /**
   * Construye la paleta JSON adaptada a los pines por defecto de la placa activa.
   * @returns {object}
   */
  FPBlocks.Blocks.getToolboxConfig = function () {
    const pirPin = FPBlocks.Boards.getWorkshopDefault('pir');
    const boyaPin = FPBlocks.Boards.getWorkshopDefault('boya');
    const relePin = FPBlocks.Boards.getWorkshopDefault('rele');
    const servoPin = FPBlocks.Boards.getWorkshopDefault('servo');
    const analogPin = FPBlocks.Boards.getWorkshopDefault('analog');
    const dhtPin = FPBlocks.Boards.getWorkshopDefault('dht');
    const trigPin = FPBlocks.Boards.getWorkshopDefault('trig');
    const echoPin = FPBlocks.Boards.getWorkshopDefault('echo');
    const motorPin = FPBlocks.Boards.getWorkshopDefault('motor');

    return {
      kind: 'categoryToolbox',
      contents: [
        {
          kind: 'category',
          name: 'Estructura y variables',
          categorystyle: 'cat_structure',
          contents: [
            { kind: 'label', text: 'Estructura principal (como en C++)' },
            { kind: 'block', type: 'lab_setup' },
            { kind: 'block', type: 'lab_loop' },
            { kind: 'sep', gap: 16 },
            { kind: 'label', text: 'Constantes de pines y variables' },
            {
              kind: 'block',
              type: 'lab_pin_const',
              fields: { NAME: 'PIN_PIR', PIN: pirPin },
            },
            {
              kind: 'block',
              type: 'lab_var_declare',
              fields: { TYPE: 'INT', NAME: 'estadoPIR' },
              inputs: {
                VALUE: {
                  shadow: { type: 'lab_number', fields: { NUM: 0 } },
                },
              },
            },
            {
              kind: 'block',
              type: 'lab_var_set',
              fields: { NAME: 'estadoPIR' },
              inputs: {
                VALUE: {
                  shadow: { type: 'lab_number', fields: { NUM: 1 } },
                },
              },
            },
            {
              kind: 'block',
              type: 'lab_var_get',
              fields: { NAME: 'estadoPIR' },
            },
            { kind: 'sep', gap: 16 },
            { kind: 'label', text: 'Valores básicos' },
            { kind: 'block', type: 'lab_number', fields: { NUM: 0 } },
            { kind: 'block', type: 'lab_text', fields: { TEXT: 'Hola taller' } },
            { kind: 'block', type: 'lab_boolean', fields: { VAL: 'TRUE' } },
            { kind: 'block', type: 'lab_digital_state', fields: { STATE: 'HIGH' } },
            { kind: 'block', type: 'lab_pin_number', fields: { PIN: pirPin } },
          ],
        },
        {
          kind: 'category',
          name: 'Entradas y salidas',
          categorystyle: 'cat_io',
          contents: [
            { kind: 'label', text: 'Entradas y salidas digitales' },
            {
              kind: 'block',
              type: 'lab_digital_read',
              fields: { MODE: 'INPUT' },
              inputs: {
                PIN: {
                  shadow: { type: 'lab_pin_number', fields: { PIN: pirPin } },
                },
              },
            },
            {
              kind: 'block',
              type: 'lab_digital_write',
              fields: { STATE: 'HIGH' },
              inputs: {
                PIN: {
                  shadow: { type: 'lab_pin_number', fields: { PIN: relePin } },
                },
              },
            },
            { kind: 'block', type: 'lab_digital_state', fields: { STATE: 'HIGH' } },
            { kind: 'sep', gap: 16 },
            { kind: 'label', text: 'Servomotor SG90 (PWM 50 Hz nativo)' },
            {
              kind: 'block',
              type: 'lab_servo_write',
              inputs: {
                PIN: {
                  shadow: { type: 'lab_pin_number', fields: { PIN: servoPin } },
                },
                ANGLE: {
                  shadow: { type: 'lab_number', fields: { NUM: 90 } },
                },
              },
            },
            { kind: 'sep', gap: 16 },
            { kind: 'label', text: 'Entrada analógica (ADC1 12 bits)' },
            {
              kind: 'block',
              type: 'lab_analog_read',
              inputs: {
                PIN: {
                  shadow: { type: 'lab_adc_pin', fields: { PIN: analogPin } },
                },
              },
            },
          ],
        },
        {
          kind: 'category',
          name: 'Control y tiempo',
          categorystyle: 'cat_control',
          contents: [
            { kind: 'label', text: 'Decisiones y comparaciones' },
            { kind: 'block', type: 'lab_if' },
            { kind: 'block', type: 'lab_if_else' },
            {
              kind: 'block',
              type: 'lab_compare',
              fields: { OP: 'EQ' },
              inputs: {
                A: {
                  shadow: { type: 'lab_var_get', fields: { NAME: 'estadoPIR' } },
                },
                B: {
                  shadow: { type: 'lab_digital_state', fields: { STATE: 'HIGH' } },
                },
              },
            },
            {
              kind: 'block',
              type: 'lab_compare',
              fields: { OP: 'GTE' },
              inputs: {
                A: {
                  block: {
                    type: 'lab_elapsed_ms',
                    inputs: {
                      SINCE: {
                        shadow: { type: 'lab_var_get', fields: { NAME: 'ultimoAvisoMs' } },
                      },
                    },
                  },
                },
                B: {
                  shadow: { type: 'lab_number', fields: { NUM: 8000 } },
                },
              },
            },
            { kind: 'block', type: 'lab_number', fields: { NUM: 8000 } },
            { kind: 'block', type: 'lab_logic_op', fields: { OP: 'AND' } },
            { kind: 'block', type: 'lab_logic_not' },
            {
              kind: 'block',
              type: 'lab_math_op',
              fields: { OP: 'ADD' },
              inputs: {
                A: { shadow: { type: 'lab_number', fields: { NUM: 0 } } },
                B: { shadow: { type: 'lab_number', fields: { NUM: 1 } } },
              },
            },
            { kind: 'sep', gap: 16 },
            { kind: 'label', text: 'Tiempo sin bloqueo y esperas' },
            { kind: 'block', type: 'lab_millis' },
            {
              kind: 'block',
              type: 'lab_elapsed_ms',
              inputs: {
                SINCE: {
                  shadow: { type: 'lab_var_get', fields: { NAME: 'ultimoAvisoMs' } },
                },
              },
            },
            {
              kind: 'block',
              type: 'lab_delay_ms',
              inputs: {
                MS: {
                  shadow: { type: 'lab_number', fields: { NUM: 50 } },
                },
              },
            },
          ],
        },
        {
          kind: 'category',
          name: 'Comunicaciones y registro',
          categorystyle: 'cat_serial',
          contents: [
            { kind: 'label', text: 'Monitor Serie (115200 baudios)' },
            {
              kind: 'block',
              type: 'lab_serial_begin',
              fields: { BAUD: '115200' },
            },
            {
              kind: 'block',
              type: 'lab_serial_print',
              fields: { NEWLINE: 'LN' },
              inputs: {
                TEXT: {
                  shadow: { type: 'lab_text', fields: { TEXT: 'Sistema listo' } },
                },
              },
            },
            {
              kind: 'block',
              type: 'lab_serial_event',
              fields: { TAG: '[INICIO]' },
              inputs: {
                TEXT: {
                  shadow: { type: 'lab_text', fields: { TEXT: 'Sistema iniciado' } },
                },
              },
            },
            {
              kind: 'block',
              type: 'lab_serial_event_value',
              fields: { TAG: '[EVENTO]', LABEL: 'Estado: ' },
              inputs: {
                VALUE: {
                  shadow: { type: 'lab_var_get', fields: { NAME: 'estadoPIR' } },
                },
              },
            },
            {
              kind: 'block',
              type: 'lab_serial_csv',
              fields: { SENSOR: 'PIR' },
              inputs: {
                VALUE: {
                  shadow: { type: 'lab_var_get', fields: { NAME: 'estadoPIR' } },
                },
              },
            },
          ],
        },
        {
          kind: 'category',
          name: 'Sensores y actuadores del taller',
          categorystyle: 'cat_sensors',
          contents: [
            { kind: 'label', text: 'Sensores digitales y actuadores básicos' },
            {
              kind: 'block',
              type: 'lab_sensor_pir',
              inputs: {
                PIN: { shadow: { type: 'lab_pin_number', fields: { PIN: pirPin } } },
              },
            },
            {
              kind: 'block',
              type: 'lab_sensor_contact',
              fields: { KIND: 'BOYA', ACTIVE: 'LOW' },
              inputs: {
                PIN: { shadow: { type: 'lab_pin_number', fields: { PIN: boyaPin } } },
              },
            },
            {
              kind: 'block',
              type: 'lab_actuator_relay',
              fields: { STATE: 'HIGH' },
              inputs: {
                PIN: { shadow: { type: 'lab_pin_number', fields: { PIN: relePin } } },
              },
            },
            {
              kind: 'block',
              type: 'lab_actuator_dc_motor',
              inputs: {
                PIN: { shadow: { type: 'lab_pin_number', fields: { PIN: motorPin } } },
                SPEED: { shadow: { type: 'lab_number', fields: { NUM: 75 } } },
              },
            },
            { kind: 'sep', gap: 16 },
            { kind: 'label', text: 'Sensores ambientales, distancia e I2C' },
            {
              kind: 'block',
              type: 'lab_sensor_dht22',
              fields: { METRIC: 'TEMP' },
              inputs: {
                PIN: { shadow: { type: 'lab_pin_number', fields: { PIN: dhtPin } } },
              },
            },
            {
              kind: 'block',
              type: 'lab_sensor_ds18b20',
              inputs: {
                PIN: { shadow: { type: 'lab_pin_number', fields: { PIN: dhtPin } } },
              },
            },
            {
              kind: 'block',
              type: 'lab_sensor_jsnsr04t',
              inputs: {
                TRIG: { shadow: { type: 'lab_pin_number', fields: { PIN: trigPin } } },
                ECHO: { shadow: { type: 'lab_pin_number', fields: { PIN: echoPin } } },
              },
            },
            {
              kind: 'block',
              type: 'lab_sensor_bme280',
              fields: { METRIC: 'TEMP' },
            },
            { kind: 'block', type: 'lab_sensor_bh1750' },
            {
              kind: 'block',
              type: 'lab_sensor_mpu6050',
              fields: { AXIS: 'X' },
            },
          ],
        },
      ],
    };
  };
})(window);
