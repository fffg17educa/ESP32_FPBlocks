/**
 * LabBlocks - Bloques de Estructura y Variables.
 * Incluye: Iniciar (setup), Bucle (loop), constantes de pin, variables tipadas,
 * selector inteligente FieldLabVar (evita errores de mayúsculas/minúsculas) y literales.
 */
(function (global) {
  'use strict';

  const LabBlocks = (global.LabBlocks = global.LabBlocks || {});
  LabBlocks.Blocks = LabBlocks.Blocks || {};

  const SUGGESTED_VARS = ['estadoPIR', 'estadoBoya', 'ultimoAvisoMs'];

  function getDynamicPinOptions(kind) {
    return function () {
      const currentValue = typeof this.getValue === 'function' ? this.getValue() : '';
      return LabBlocks.Boards.getDropdownOptions(kind, currentValue);
    };
  }

  /**
   * Recoge los nombres declarados en el workspace (constantes de pin y variables globales)
   * conservando su capitalización exacta.
   */
  LabBlocks.Blocks.getDeclaredNames = function (workspace, includePins) {
    const vars = [];
    const pins = [];
    const seenVarLower = new Set();
    const seenPinLower = new Set();

    if (workspace) {
      const { sanitizeIdentifier } = LabBlocks.Utils;
      const topBlocks = workspace.getTopBlocks(true);
      for (const top of topBlocks) {
        let cursor = top;
        while (cursor) {
          if (cursor.type === 'lab_var_declare') {
            const name = sanitizeIdentifier(cursor.getFieldValue('NAME'), '');
            if (name && !seenVarLower.has(name.toLowerCase())) {
              seenVarLower.add(name.toLowerCase());
              vars.push(name);
            }
          } else if (includePins && cursor.type === 'lab_pin_const') {
            const name = sanitizeIdentifier(cursor.getFieldValue('NAME'), '');
            if (name && !seenPinLower.has(name.toLowerCase())) {
              seenPinLower.add(name.toLowerCase());
              pins.push(name);
            }
          }
          cursor = cursor.getNextBlock();
        }
      }
    }

    return { vars, pins };
  };

  /**
   * Crea la clase FieldLabVar que hereda de Blockly.FieldDropdown.
   * Prioriza las variables ya declaradas con su capitalización exacta,
   * avisa si difiere en mayúsculas/minúsculas y permite escribir un nombre personalizado.
   */
  function createFieldLabVarClass(Blockly) {
    class FieldLabVar extends Blockly.FieldDropdown {
      constructor(defaultName, includePins) {
        const menuGen = function () {
          return this.buildOptions_();
        };
        super(menuGen);
        this.includePins_ = Boolean(includePins);
        this.extraName_ = defaultName || 'estadoPIR';
      }

      buildOptions_() {
        const block = this.getSourceBlock ? this.getSourceBlock() : this.sourceBlock_;
        const workspace = block && !block.isInFlyout ? block.workspace : null;
        const { vars, pins } = LabBlocks.Blocks.getDeclaredNames(workspace, this.includePins_);

        const options = [];
        const added = new Set();
        const lowerMap = new Map();

        const addUnique = (label, value) => {
          if (!value || added.has(value)) return;
          added.add(value);
          options.push([label, value]);
        };

        vars.forEach((v) => {
          lowerMap.set(v.toLowerCase(), v);
          addUnique(v, v);
        });

        if (this.includePins_) {
          pins.forEach((p) => {
            lowerMap.set(p.toLowerCase(), p);
            addUnique(`${p} (pin)`, p);
          });
        }

        // Sugerencias habituales cuando el lienzo todavía no tiene declaraciones
        if (vars.length === 0) {
          SUGGESTED_VARS.forEach((s) => {
            addUnique(`${s} (sugerida)`, s);
          });
        }

        // Mantener el valor actual o extra si no está en la lista
        const current = this.getValue ? this.getValue() : null;
        const candidates = [current, this.extraName_];
        for (const cand of candidates) {
          if (!cand || cand === '__CUSTOM_VAR__' || added.has(cand)) continue;
          const canonical = lowerMap.get(String(cand).toLowerCase());
          if (canonical && canonical !== cand) {
            addUnique(`${cand} (⚠ usar ${canonical})`, cand);
          } else {
            addUnique(cand, cand);
          }
        }

        options.push(['✎ Escribir otro nombre...', '__CUSTOM_VAR__']);
        return options;
      }

      doClassValidation_(newValue) {
        if (newValue === '__CUSTOM_VAR__') {
          const current = this.getValue ? this.getValue() : 'miVariable';
          const typed = global.prompt(
            'Escribe el nombre exacto de la variable (sin espacios ni tildes):',
            current || 'miVariable'
          );
          if (!typed || !typed.trim()) {
            return null;
          }
          const clean = LabBlocks.Utils.sanitizeIdentifier(typed, 'miVariable');
          this.extraName_ = clean;
          this.getOptions(false);
          return super.doClassValidation_(clean);
        }

        if (typeof newValue === 'string' && newValue.trim()) {
          this.extraName_ = newValue;
          this.getOptions(false);
        }
        return super.doClassValidation_(newValue);
      }
    }

    return FieldLabVar;
  }

  LabBlocks.Blocks.registerStructureBlocks = function () {
    const Blockly = global.Blockly;
    if (!Blockly) return;

    const FieldLabVar = createFieldLabVarClass(Blockly);

    // 1. Iniciar (equivalente a setup())
    Blockly.Blocks['lab_setup'] = {
      init: function () {
        this.appendDummyInput().appendField('▶ Iniciar (una sola vez al arrancar)');
        this.appendStatementInput('BODY').setCheck(null);
        this.setStyle('lab_structure_style');
        this.setTooltip(
          'Equivalente a void setup() en Arduino. Se ejecuta una única vez al encender o reiniciar el ESP32.'
        );
      },
    };

    // 2. Bucle (equivalente a loop())
    Blockly.Blocks['lab_loop'] = {
      init: function () {
        this.appendDummyInput().appendField('↻ Bucle (se repite continuamente)');
        this.appendStatementInput('BODY').setCheck(null);
        this.setStyle('lab_structure_style');
        this.setTooltip(
          'Equivalente a void loop() en Arduino (o while True: en MicroPython). Se repite sin parar.'
        );
      },
    };

    // 3. Constante de pin (ej. const int PIN_PIR = 4;)
    Blockly.Blocks['lab_pin_const'] = {
      init: function () {
        this.appendDummyInput()
          .appendField('Constante pin')
          .appendField(new Blockly.FieldTextInput('PIN_PIR'), 'NAME')
          .appendField('=')
          .appendField(new Blockly.FieldDropdown(getDynamicPinOptions('digital')), 'PIN');
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setStyle('lab_variable_style');
        this.setTooltip(
          'Define un nombre fijo para un GPIO al principio del programa (fuera de Iniciar y Bucle).'
        );
      },
    };

    // 4. Crear variable tipada (solo una vez al principio)
    Blockly.Blocks['lab_var_declare'] = {
      init: function () {
        const types = [
          ['Número entero (int)', 'INT'],
          ['Número decimal (float)', 'FLOAT'],
          ['Tiempo ms (unsigned long)', 'ULONG'],
          ['Booleano (bool)', 'BOOL'],
          ['Texto (String)', 'STRING'],
        ];
        this.appendValueInput('VALUE')
          .setCheck(null)
          .appendField('Crear variable')
          .appendField(new Blockly.FieldDropdown(types), 'TYPE')
          .appendField(new Blockly.FieldTextInput('estadoPIR'), 'NAME')
          .appendField('=');
        this.setInputsInline(true);
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setStyle('lab_variable_style');
        this.setTooltip(
          'Úsalo UNA sola vez fuera de Iniciar y Bucle (a la izquierda). Para cambiar su valor después usa «Establecer variable».'
        );
      },
    };

    // 5. Establecer valor de variable (usa selector de variables declaradas)
    Blockly.Blocks['lab_var_set'] = {
      init: function () {
        this.appendValueInput('VALUE')
          .setCheck(null)
          .appendField('Establecer variable')
          .appendField(new FieldLabVar('estadoPIR', false), 'NAME')
          .appendField('=');
        this.setInputsInline(true);
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setStyle('lab_variable_style');
        this.setTooltip(
          'Cambia o actualiza el valor de una variable ya creada (elige su nombre exacto de la lista).'
        );
      },
    };

    // 6. Leer variable o constante (usa selector con variables y constantes de pin)
    Blockly.Blocks['lab_var_get'] = {
      init: function () {
        this.appendDummyInput()
          .appendField('variable')
          .appendField(new FieldLabVar('estadoPIR', true), 'NAME');
        this.setOutput(true, null);
        this.setStyle('lab_variable_style');
        this.setTooltip(
          'Lee el valor de una variable o constante de pin con su nombre exacto.'
        );
      },
    };

    // 7. Selector de pin digital / PWM (usado también como shadow block)
    Blockly.Blocks['lab_pin_number'] = {
      init: function () {
        this.appendDummyInput().appendField(
          new Blockly.FieldDropdown(getDynamicPinOptions('digital')),
          'PIN'
        );
        this.setOutput(true, null);
        this.setStyle('lab_io_shadow_style');
        this.setTooltip('Selecciona un pin GPIO compatible con la placa activa.');
      },
    };

    // 8. Selector de pin analógico ADC1 (shadow block para analogRead)
    Blockly.Blocks['lab_adc_pin'] = {
      init: function () {
        this.appendDummyInput().appendField(
          new Blockly.FieldDropdown(getDynamicPinOptions('adc')),
          'PIN'
        );
        this.setOutput(true, null);
        this.setStyle('lab_io_shadow_style');
        this.setTooltip('Selecciona un pin ADC1 seguro (compatible con Wi-Fi) para lectura analógica.');
      },
    };

    // 9. Número literal
    Blockly.Blocks['lab_number'] = {
      init: function () {
        this.appendDummyInput().appendField(new Blockly.FieldNumber(0), 'NUM');
        this.setOutput(true, 'Number');
        this.setStyle('lab_literal_style');
        this.setTooltip('Valor numérico (entero o decimal).');
      },
    };

    // 10. Texto literal
    Blockly.Blocks['lab_text'] = {
      init: function () {
        this.appendDummyInput()
          .appendField('"')
          .appendField(new Blockly.FieldTextInput('Hola ESP32'), 'TEXT')
          .appendField('"');
        this.setOutput(true, 'String');
        this.setStyle('lab_literal_style');
        this.setTooltip('Cadena de texto.');
      },
    };

    // 11. Booleano literal
    Blockly.Blocks['lab_boolean'] = {
      init: function () {
        this.appendDummyInput().appendField(
          new Blockly.FieldDropdown([
            ['verdadero (true)', 'TRUE'],
            ['falso (false)', 'FALSE'],
          ]),
          'VAL'
        );
        this.setOutput(true, 'Boolean');
        this.setStyle('lab_literal_style');
        this.setTooltip('Valor lógico verdadero o falso.');
      },
    };

    // 12. Estado digital ALTO / BAJO
    Blockly.Blocks['lab_digital_state'] = {
      init: function () {
        this.appendDummyInput().appendField(
          new Blockly.FieldDropdown([
            ['ALTO (HIGH / 1)', 'HIGH'],
            ['BAJO (LOW / 0)', 'LOW'],
          ]),
          'STATE'
        );
        this.setOutput(true, null);
        this.setStyle('lab_io_shadow_style');
        this.setTooltip('Nivel lógico digital: ALTO (3.3 V / 1) o BAJO (0 V / 0).');
      },
    };
  };
})(window);
