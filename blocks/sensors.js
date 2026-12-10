/**
 * LabBlocks - Bloques de Sensores y Actuadores del Taller (1º CFGM IEA).
 * Incluye: PIR, contacto/boya, final de carrera, efecto Hall A3144, LM393,
 * Relé, Motor DC PWM, DHT22, DS18B20, JSN-SR04T, BME280, BH1750 y MPU6050.
 */
(function (global) {
  'use strict';

  const LabBlocks = (global.LabBlocks = global.LabBlocks || {});
  LabBlocks.Blocks = LabBlocks.Blocks || {};

  LabBlocks.Blocks.registerSensorBlocks = function () {
    const Blockly = global.Blockly;
    if (!Blockly) return;

    // 1. Sensor PIR de movimiento
    Blockly.Blocks['lab_sensor_pir'] = {
      init: function () {
        this.appendValueInput('PIN')
          .setCheck(null)
          .appendField('Sensor PIR (movimiento) en pin');
        this.setInputsInline(true);
        this.setOutput(true, null);
        this.setStyle('lab_sensor_style');
        this.setTooltip(
          'Lee un sensor PIR HC-SR501 / AM312 (devuelve 1/ALTO cuando detecta presencia).'
        );
      },
    };

    // 2. Contactos digitales (Boya, Final de carrera, Hall A3144, Comparador LM393)
    Blockly.Blocks['lab_sensor_contact'] = {
      init: function () {
        this.appendValueInput('PIN')
          .setCheck(null)
          .appendField('Sensor')
          .appendField(
            new Blockly.FieldDropdown([
              ['Contacto / Boya', 'BOYA'],
              ['Final de carrera', 'FINAL'],
              ['Efecto Hall A3144', 'HALL'],
              ['Comparador LM393', 'LM393'],
            ]),
            'KIND'
          )
          .appendField('en pin');
        this.appendDummyInput()
          .appendField('activo en')
          .appendField(
            new Blockly.FieldDropdown([
              ['BAJO (INPUT_PULLUP)', 'LOW'],
              ['ALTO (INPUT)', 'HIGH'],
            ]),
            'ACTIVE'
          );
        this.setInputsInline(true);
        this.setOutput(true, 'Boolean');
        this.setStyle('lab_sensor_style');
        this.setTooltip(
          'Devuelve verdadero cuando el contacto, boya, final de carrera, Hall A3144 o módulo LM393 está activado.'
        );
      },
    };

    // 3. Relé (actuador)
    Blockly.Blocks['lab_actuator_relay'] = {
      init: function () {
        this.appendValueInput('PIN')
          .setCheck(null)
          .appendField('Relé en pin');
        this.appendDummyInput()
          .appendField('→')
          .appendField(
            new Blockly.FieldDropdown([
              ['ACTIVAR (ALTO / 1)', 'HIGH'],
              ['APAGAR (BAJO / 0)', 'LOW'],
            ]),
            'STATE'
          );
        this.setInputsInline(true);
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setStyle('lab_sensor_style');
        this.setTooltip('Activa o apaga un módulo de relé conectado a un pin GPIO.');
      },
    };

    // 4. Motor DC por PWM (0 - 100%)
    Blockly.Blocks['lab_actuator_dc_motor'] = {
      init: function () {
        this.appendValueInput('PIN')
          .setCheck(null)
          .appendField('Motor DC (PWM) en pin');
        this.appendValueInput('SPEED')
          .setCheck('Number')
          .appendField('velocidad');
        this.appendDummyInput().appendField('% (0–100)');
        this.setInputsInline(true);
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setStyle('lab_sensor_style');
        this.setTooltip(
          'Regula la velocidad de un motor DC (mediante driver MOSFET / L298N) con señal PWM de 0% a 100%.'
        );
      },
    };

    // 5. DHT22 (Temperatura / Humedad)
    Blockly.Blocks['lab_sensor_dht22'] = {
      init: function () {
        this.appendValueInput('PIN')
          .setCheck(null)
          .appendField('Sensor DHT22 en pin');
        this.appendDummyInput()
          .appendField('leer')
          .appendField(
            new Blockly.FieldDropdown([
              ['Temperatura (°C)', 'TEMP'],
              ['Humedad (%)', 'HUM'],
            ]),
            'METRIC'
          );
        this.setInputsInline(true);
        this.setOutput(true, 'Number');
        this.setStyle('lab_sensor_style');
        this.setTooltip('Lee temperatura (°C) o humedad relativa (%) de un sensor DHT22.');
      },
    };

    // 6. Sonda DS18B20 (1-Wire)
    Blockly.Blocks['lab_sensor_ds18b20'] = {
      init: function () {
        this.appendValueInput('PIN')
          .setCheck(null)
          .appendField('Sonda DS18B20 en pin');
        this.appendDummyInput().appendField('temperatura (°C)');
        this.setInputsInline(true);
        this.setOutput(true, 'Number');
        this.setStyle('lab_sensor_style');
        this.setTooltip('Lee la temperatura (°C) de una sonda digital DS18B20 (bus 1-Wire).');
      },
    };

    // 7. Ultrasonidos JSN-SR04T
    Blockly.Blocks['lab_sensor_jsnsr04t'] = {
      init: function () {
        this.appendValueInput('TRIG')
          .setCheck(null)
          .appendField('Ultrasonidos JSN-SR04T · TRIG');
        this.appendValueInput('ECHO')
          .setCheck(null)
          .appendField('ECHO');
        this.appendDummyInput().appendField('distancia (cm)');
        this.setInputsInline(true);
        this.setOutput(true, 'Number');
        this.setStyle('lab_sensor_style');
        this.setTooltip(
          'Mide la distancia en centímetros mediante un sensor ultrasónico JSN-SR04T o HC-SR04.'
        );
      },
    };

    // 8. BME280 (I2C)
    Blockly.Blocks['lab_sensor_bme280'] = {
      init: function () {
        this.appendDummyInput()
          .appendField('Sensor BME280 (I2C) leer')
          .appendField(
            new Blockly.FieldDropdown([
              ['Temperatura (°C)', 'TEMP'],
              ['Humedad (%)', 'HUM'],
              ['Presión (hPa)', 'PRES'],
            ]),
            'METRIC'
          );
        this.setOutput(true, 'Number');
        this.setStyle('lab_sensor_style');
        this.setTooltip(
          'Lee temperatura, humedad o presión atmosférica desde un BME280 conectado al bus I2C de la placa.'
        );
      },
    };

    // 9. BH1750 (I2C)
    Blockly.Blocks['lab_sensor_bh1750'] = {
      init: function () {
        this.appendDummyInput().appendField('Sensor de luz BH1750 (I2C) · lux');
        this.setOutput(true, 'Number');
        this.setStyle('lab_sensor_style');
        this.setTooltip('Mide la iluminancia en lux mediante comunicación I2C directa.');
      },
    };

    // 10. MPU6050 (I2C)
    Blockly.Blocks['lab_sensor_mpu6050'] = {
      init: function () {
        this.appendDummyInput()
          .appendField('Sensor MPU6050 (I2C) aceleración eje')
          .appendField(
            new Blockly.FieldDropdown([
              ['X (g)', 'X'],
              ['Y (g)', 'Y'],
              ['Z (g)', 'Z'],
            ]),
            'AXIS'
          );
        this.setOutput(true, 'Number');
        this.setStyle('lab_sensor_style');
        this.setTooltip('Lee la aceleración en g (eje X, Y o Z) desde un MPU6050 por I2C.');
      },
    };
  };
})(window);
