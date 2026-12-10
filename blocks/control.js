/**
 * LabBlocks - Bloques de Control, Comparación, Lógica, Matemáticas y Tiempo.
 */
(function (global) {
  'use strict';

  const LabBlocks = (global.LabBlocks = global.LabBlocks || {});
  LabBlocks.Blocks = LabBlocks.Blocks || {};

  const NUMERIC_LEFT_TYPES = new Set([
    'lab_elapsed_ms',
    'lab_millis',
    'lab_analog_read',
    'lab_math_op',
    'lab_sensor_dht22',
    'lab_sensor_ds18b20',
    'lab_sensor_jsnsr04t',
    'lab_sensor_bme280',
    'lab_sensor_bh1750',
    'lab_sensor_mpu6050',
  ]);

  LabBlocks.Blocks.registerControlBlocks = function () {
    const Blockly = global.Blockly;
    if (!Blockly) return;

    // 1. Condicional Si
    Blockly.Blocks['lab_if'] = {
      init: function () {
        this.appendValueInput('COND')
          .setCheck(null)
          .appendField('Si');
        this.appendDummyInput().appendField('entonces');
        this.appendStatementInput('DO').setCheck(null);
        this.setInputsInline(true);
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setStyle('lab_control_style');
        this.setTooltip('Ejecuta los bloques interiores solo cuando la condición es verdadera.');
      },
    };

    // 2. Condicional Si / Si no
    Blockly.Blocks['lab_if_else'] = {
      init: function () {
        this.appendValueInput('COND')
          .setCheck(null)
          .appendField('Si');
        this.appendDummyInput().appendField('entonces');
        this.appendStatementInput('DO').setCheck(null);
        this.appendStatementInput('ELSE')
          .setCheck(null)
          .appendField('Si no');
        this.setInputsInline(true);
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setStyle('lab_control_style');
        this.setTooltip(
          'Ejecuta el primer bloque si la condición es verdadera, o el bloque "Si no" en caso contrario.'
        );
      },
    };

    // 3. Comparación (=, !=, >, >=, <, <=) con cambio automático de sombra a número si entra tiempo/analógico
    Blockly.Blocks['lab_compare'] = {
      init: function () {
        const ops = [
          ['=', 'EQ'],
          ['≠ (!=)', 'NEQ'],
          ['>', 'GT'],
          ['≥ (>=)', 'GTE'],
          ['<', 'LT'],
          ['≤ (<=)', 'LTE'],
        ];
        this.appendValueInput('A').setCheck(null);
        this.appendValueInput('B')
          .setCheck(null)
          .appendField(new Blockly.FieldDropdown(ops), 'OP');
        this.setInputsInline(true);
        this.setOutput(true, 'Boolean');
        this.setStyle('lab_control_style');
        this.setTooltip(
          'Compara dos valores (ej. estadoPIR = ALTO o Tiempo pasado >= 8000). Si encajas tiempo o un sensor numérico a la izquierda, la derecha cambia sola a número editable.'
        );
      },
      onchange: function (event) {
        if (!this.workspace || this.workspace.isFlyout || this.isInFlyout) return;
        if (!event || (event.type !== Blockly.Events.BLOCK_MOVE && event.type !== Blockly.Events.BLOCK_CREATE)) {
          return;
        }
        const blockA = this.getInputTargetBlock('A');
        const blockB = this.getInputTargetBlock('B');
        if (!blockA || !blockB) return;

        if (NUMERIC_LEFT_TYPES.has(blockA.type) && blockB.type === 'lab_digital_state' && blockB.isShadow()) {
          const bInput = this.getInput('B');
          if (!bInput || !bInput.connection) return;
          const defaultNum =
            blockA.type === 'lab_elapsed_ms' || blockA.type === 'lab_millis' ? 8000 : 0;

          Blockly.Events.disable();
          try {
            blockB.dispose(false);
            if (typeof bInput.connection.setShadowState === 'function') {
              bInput.connection.setShadowState({
                type: 'lab_number',
                fields: { NUM: defaultNum },
              });
            } else {
              const numBlock = this.workspace.newBlock('lab_number');
              numBlock.setShadow(true);
              numBlock.setFieldValue(defaultNum, 'NUM');
              numBlock.initSvg();
              numBlock.render();
              bInput.connection.connect(numBlock.outputConnection);
            }
          } finally {
            Blockly.Events.enable();
          }
        }
      },
    };

    // 4. Operador lógico Y / O
    Blockly.Blocks['lab_logic_op'] = {
      init: function () {
        this.appendValueInput('A').setCheck(null);
        this.appendValueInput('B')
          .setCheck(null)
          .appendField(
            new Blockly.FieldDropdown([
              ['Y (&&)', 'AND'],
              ['O (||)', 'OR'],
            ]),
            'OP'
          );
        this.setInputsInline(true);
        this.setOutput(true, 'Boolean');
        this.setStyle('lab_control_style');
        this.setTooltip('Combina dos condiciones lógicas con Y (ambas ciertas) u O (al menos una).');
      },
    };

    // 5. Negación lógica NO
    Blockly.Blocks['lab_logic_not'] = {
      init: function () {
        this.appendValueInput('A')
          .setCheck(null)
          .appendField('NO (!)');
        this.setInputsInline(true);
        this.setOutput(true, 'Boolean');
        this.setStyle('lab_control_style');
        this.setTooltip('Invierte una condición: verdadero pasa a falso y viceversa.');
      },
    };

    // 6. Operación matemática básica (+, -, *, /)
    Blockly.Blocks['lab_math_op'] = {
      init: function () {
        const ops = [
          ['+', 'ADD'],
          ['-', 'SUB'],
          ['×', 'MUL'],
          ['÷', 'DIV'],
        ];
        this.appendValueInput('A').setCheck('Number');
        this.appendValueInput('B')
          .setCheck('Number')
          .appendField(new Blockly.FieldDropdown(ops), 'OP');
        this.setInputsInline(true);
        this.setOutput(true, 'Number');
        this.setStyle('lab_control_style');
        this.setTooltip('Operación aritmética entre dos números.');
      },
    };

    // 7. Tiempo desde el inicio (millis() / time.ticks_ms())
    Blockly.Blocks['lab_millis'] = {
      init: function () {
        this.appendDummyInput().appendField('Tiempo actual desde inicio (ms)');
        this.setOutput(true, 'Number');
        this.setStyle('lab_time_style');
        this.setTooltip(
          'Devuelve los milisegundos transcurridos desde que arrancó el ESP32 (millis() en C++ / time.ticks_ms() en MicroPython).'
        );
      },
    };

    // 8. Tiempo transcurrido desde una marca guardada (temporización sin bloqueo)
    Blockly.Blocks['lab_elapsed_ms'] = {
      init: function () {
        this.appendValueInput('SINCE')
          .setCheck(null)
          .appendField('Tiempo pasado desde');
        this.appendDummyInput().appendField('(ms)');
        this.setInputsInline(true);
        this.setOutput(true, 'Number');
        this.setStyle('lab_time_style');
        this.setTooltip(
          'Calcula cuántos milisegundos han pasado desde una variable de tiempo guardada (ideal para temporizar sin bloquear el bucle).'
        );
      },
    };

    // 9. Espera corta (delay / sleep_ms)
    Blockly.Blocks['lab_delay_ms'] = {
      init: function () {
        this.appendValueInput('MS')
          .setCheck('Number')
          .appendField('Esperar');
        this.appendDummyInput().appendField('ms');
        this.setInputsInline(true);
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setStyle('lab_time_style');
        this.setTooltip(
          'Detiene el programa durante los milisegundos indicados. Úsalo solo para pausas cortas (ej. 50 ms) para no bloquear los sensores.'
        );
      },
    };
  };
})(window);
