/**
 * LabBlocks - Bloques de Entradas y Salidas.
 * Incluye: lectura digital (INPUT / INPUT_PULLUP), escritura digital,
 * servomotor SG90 (PWM 50 Hz nativo) y lectura analógica (ADC1).
 */
(function (global) {
  'use strict';

  const LabBlocks = (global.LabBlocks = global.LabBlocks || {});
  LabBlocks.Blocks = LabBlocks.Blocks || {};

  LabBlocks.Blocks.registerIOBlocks = function () {
    const Blockly = global.Blockly;
    if (!Blockly) return;

    // 1. Leer pin digital (INPUT o INPUT_PULLUP)
    Blockly.Blocks['lab_digital_read'] = {
      init: function () {
        this.appendValueInput('PIN')
          .setCheck(null)
          .appendField('Leer pin digital');
        this.appendDummyInput()
          .appendField('modo')
          .appendField(
            new Blockly.FieldDropdown([
              ['Entrada (INPUT)', 'INPUT'],
              ['Pull-up interno (INPUT_PULLUP)', 'INPUT_PULLUP'],
            ]),
            'MODE'
          );
        this.setInputsInline(true);
        this.setOutput(true, null);
        this.setStyle('lab_io_style');
        this.setTooltip(
          'Lee un sensor digital (0 / BAJO o 1 / ALTO). Usa INPUT_PULLUP para contactos, boyas o pulsadores sin resistencia externa.'
        );
      },
    };

    // 2. Escribir pin digital (ALTO / BAJO)
    Blockly.Blocks['lab_digital_write'] = {
      init: function () {
        this.appendValueInput('PIN')
          .setCheck(null)
          .appendField('Escribir pin digital');
        this.appendDummyInput()
          .appendField('en')
          .appendField(
            new Blockly.FieldDropdown([
              ['ALTO (HIGH / 1)', 'HIGH'],
              ['BAJO (LOW / 0)', 'LOW'],
            ]),
            'STATE'
          );
        this.setInputsInline(true);
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setStyle('lab_io_style');
        this.setTooltip(
          'Activa (ALTO) o desactiva (BAJO) una salida digital como un relé o un LED.'
        );
      },
    };

    // 3. Mover servomotor SG90 (0° - 180°) con PWM nativo 50 Hz
    Blockly.Blocks['lab_servo_write'] = {
      init: function () {
        this.appendValueInput('PIN')
          .setCheck(null)
          .appendField('Mover servomotor SG90 en pin');
        this.appendValueInput('ANGLE')
          .setCheck('Number')
          .appendField('a ángulo');
        this.appendDummyInput().appendField('° (0–180)');
        this.setInputsInline(true);
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setStyle('lab_io_style');
        this.setTooltip(
          'Mueve un servomotor estándar (0° a 180°) usando PWM nativo a 50 Hz (ledcAttach/ledcWrite en Arduino y PWM.duty_u16 en MicroPython).'
        );
      },
    };

    // 4. Leer entrada analógica (ADC 12 bits: 0 - 4095)
    Blockly.Blocks['lab_analog_read'] = {
      init: function () {
        this.appendValueInput('PIN')
          .setCheck(null)
          .appendField('Leer entrada analógica (0–4095) en pin');
        this.setInputsInline(true);
        this.setOutput(true, 'Number');
        this.setStyle('lab_io_style');
        this.setTooltip(
          'Lee un valor analógico de 12 bits (0 a 4095) en un canal ADC1 del ESP32.'
        );
      },
    };
  };
})(window);
