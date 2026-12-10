/**
 * LabBlocks - Bloques de Comunicaciones y Registro por Puerto Serie.
 */
(function (global) {
  'use strict';

  const LabBlocks = (global.LabBlocks = global.LabBlocks || {});
  LabBlocks.Blocks = LabBlocks.Blocks || {};

  const EVENT_TAGS = [
    ['[INICIO]', '[INICIO]'],
    ['[EVENTO]', '[EVENTO]'],
    ['[SALIDA]', '[SALIDA]'],
    ['[SENSOR]', '[SENSOR]'],
    ['[AVISO]', '[AVISO]'],
  ];

  LabBlocks.Blocks.registerSerialBlocks = function () {
    const Blockly = global.Blockly;
    if (!Blockly) return;

    // 1. Iniciar puerto serie
    Blockly.Blocks['lab_serial_begin'] = {
      init: function () {
        this.appendDummyInput()
          .appendField('Iniciar puerto serie a')
          .appendField(
            new Blockly.FieldDropdown([
              ['115200 (recomendado)', '115200'],
              ['9600', '9600'],
              ['57600', '57600'],
            ]),
            'BAUD'
          )
          .appendField('baudios');
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setStyle('lab_serial_style');
        this.setTooltip(
          'Abre la comunicación serie USB con el ordenador o el Monitor Serie de Wokwi a 115200 baudios.'
        );
      },
    };

    // 2. Enviar mensaje libre por puerto serie
    Blockly.Blocks['lab_serial_print'] = {
      init: function () {
        this.appendValueInput('TEXT')
          .setCheck(null)
          .appendField('Enviar por serie');
        this.appendDummyInput().appendField(
          new Blockly.FieldDropdown([
            ['con salto de línea', 'LN'],
            ['sin salto de línea', 'INLINE'],
          ]),
          'NEWLINE'
        );
        this.setInputsInline(true);
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setStyle('lab_serial_style');
        this.setTooltip('Muestra un texto, número o variable en el Monitor Serie.');
      },
    };

    // 3. Registrar evento etiquetado ([INICIO], [EVENTO], [SALIDA]...)
    Blockly.Blocks['lab_serial_event'] = {
      init: function () {
        this.appendValueInput('TEXT')
          .setCheck(null)
          .appendField('Registrar')
          .appendField(new Blockly.FieldDropdown(EVENT_TAGS), 'TAG')
          .appendField('mensaje');
        this.setInputsInline(true);
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setStyle('lab_serial_style');
        this.setTooltip(
          'Envía una línea de registro estructurada al Monitor Serie (ej. [EVENTO] Movimiento detectado).'
        );
      },
    };

    // 4. Registrar evento con etiqueta y valor numérico o de sensor
    Blockly.Blocks['lab_serial_event_value'] = {
      init: function () {
        this.appendValueInput('VALUE')
          .setCheck(null)
          .appendField('Registrar')
          .appendField(new Blockly.FieldDropdown(EVENT_TAGS), 'TAG')
          .appendField('texto')
          .appendField(new Blockly.FieldTextInput('Valor: '), 'LABEL')
          .appendField('valor');
        this.setInputsInline(true);
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setStyle('lab_serial_style');
        this.setTooltip(
          'Envía una línea de registro con etiqueta, descripción y valor (ej. [SENSOR] Estado boya: 1).'
        );
      },
    };

    // 5. Registrar fila estructurada (Tiempo ; Sensor ; Estado)
    Blockly.Blocks['lab_serial_csv'] = {
      init: function () {
        this.appendValueInput('VALUE')
          .setCheck(null)
          .appendField('Registrar fila serie (Tiempo ; Sensor')
          .appendField(new Blockly.FieldTextInput('PIR'), 'SENSOR')
          .appendField('; Estado');
        this.appendDummyInput().appendField(')');
        this.setInputsInline(true);
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setStyle('lab_serial_style');
        this.setTooltip(
          'Envía una fila tabulada por punto y coma: Tiempo_ms ; Sensor ; Estado (fácil de analizar o copiar a hoja de cálculo).'
        );
      },
    };
  };
})(window);
