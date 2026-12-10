/**
 * LabBlocks - Generador de código C++ (Arduino Core ESP32 v3.x) listo para Wokwi.
 * 1º CFGM IEA IES Justo Millan.
 * Usa PWM nativo LEDC: ledcAttach(pin, 50, 14) y ledcWrite(pin, duty) (544 us - 2400 us).
 */
(function (global) {
  'use strict';

  const LabBlocks = (global.LabBlocks = global.LabBlocks || {});
  LabBlocks.Generators = LabBlocks.Generators || {};

  const ORDER = {
    ATOMIC: 0,
    UNARY: 2,
    MULTIPLICATIVE: 4,
    ADDITIVE: 5,
    RELATIONAL: 7,
    EQUALITY: 8,
    LOGICAL_AND: 12,
    LOGICAL_OR: 13,
    NONE: 99,
  };

  function createCppGenerator() {
    const Blockly = global.Blockly;
    const BaseGenerator = Blockly.CodeGenerator || Blockly.Generator;
    const gen = new BaseGenerator('LabCpp');
    gen.INDENT = '  ';
    gen.ORDER = ORDER;

    let ctx = null;

    function makeKey(pinExpr) {
      return (
        String(pinExpr)
          .replace(/[^A-Za-z0-9_]/g, '_')
          .replace(/^_+|_+$/g, '') || '0'
      );
    }

    function resetContext(board) {
      ctx = {
        board,
        pinConsts: [],
        pinConstNames: new Set(),
        varDecls: [],
        varNames: new Set(),
        declaredLower: new Map(), // lower -> canonical exact name
        autoSetupInitLines: [], // asignaciones iniciales seguras para setup() (ej. millis())
        pinModes: new Map(),
        servoPins: new Set(),
        dcMotorPins: new Set(),
        dhtSensors: new Map(),
        dsSensors: new Map(),
        needsServoHelper: false,
        needsDcMotorHelper: false,
        needsDsHelper: false,
        needsUltrasonicHelper: false,
        needsWire: false,
        needsBme280: false,
        needsBh1750: false,
        needsMpu6050: false,
      };
    }

    function resolveCanonicalName(rawName, fallback) {
      const clean = LabBlocks.Utils.sanitizeIdentifier(rawName, fallback);
      return ctx.declaredLower.get(clean.toLowerCase()) || clean;
    }

    function registerPinMode(pinExpr, mode) {
      if (!pinExpr) return;
      const prev = ctx.pinModes.get(pinExpr);
      if (!prev) {
        ctx.pinModes.set(pinExpr, mode);
        return;
      }
      if (prev === 'INPUT' && mode === 'INPUT_PULLUP') {
        ctx.pinModes.set(pinExpr, 'INPUT_PULLUP');
      }
    }

    gen.scrub_ = function (block, code, thisOnly) {
      const nextBlock = block.nextConnection && block.nextConnection.targetBlock();
      if (nextBlock && !thisOnly) {
        return code + this.blockToCode(nextBlock);
      }
      return code;
    };

    const { sanitizeIdentifier, escapeString } = LabBlocks.Utils;

    // --- Estructura y variables ---
    gen.forBlock['lab_setup'] = function (block, generator) {
      return generator.statementToCode(block, 'BODY');
    };

    gen.forBlock['lab_loop'] = function (block, generator) {
      return generator.statementToCode(block, 'BODY');
    };

    gen.forBlock['lab_pin_const'] = function (block) {
      const name = sanitizeIdentifier(block.getFieldValue('NAME'), 'PIN_SENSOR');
      const pin = block.getFieldValue('PIN') || '4';
      const lower = name.toLowerCase();
      if (!ctx.declaredLower.has(lower)) {
        ctx.declaredLower.set(lower, name);
        ctx.pinConstNames.add(name);
        ctx.pinConsts.push(`const int ${name} = ${pin};`);
      }
      return '';
    };

    const TYPE_MAP = {
      INT: { cpp: 'int', defVal: '0' },
      FLOAT: { cpp: 'float', defVal: '0.0' },
      ULONG: { cpp: 'unsigned long', defVal: '0' },
      BOOL: { cpp: 'bool', defVal: 'false' },
      STRING: { cpp: 'String', defVal: '""' },
    };

    gen.forBlock['lab_var_declare'] = function (block, generator) {
      const typeKey = block.getFieldValue('TYPE') || 'INT';
      const typeInfo = TYPE_MAP[typeKey] || TYPE_MAP.INT;
      const rawName = sanitizeIdentifier(block.getFieldValue('NAME'), 'miVariable');
      const lower = rawName.toLowerCase();
      let valueCode = generator.valueToCode(block, 'VALUE', ORDER.NONE) || typeInfo.defVal;

      const root = block.getRootBlock();
      const insideRoutine = root && (root.type === 'lab_setup' || root.type === 'lab_loop');

      // Evita sombreado / redeclaración si ya existe globalmente
      if (ctx.declaredLower.has(lower)) {
        const canonical = ctx.declaredLower.get(lower);
        if (insideRoutine) {
          return `${canonical} = ${valueCode}; // Ya declarada arriba (usa Establecer variable)\n`;
        }
        return '';
      }

      ctx.declaredLower.set(lower, rawName);
      ctx.varNames.add(rawName);

      if (insideRoutine) {
        // Eleva declaración segura arriba y deja asignación en el bloque actual
        ctx.varDecls.push(`${typeInfo.cpp} ${rawName} = ${typeInfo.defVal};`);
        return `${rawName} = ${valueCode};\n`;
      }

      // En ámbito global, si el valor inicial usa millis() o lectura de pin, inicializar a valor seguro
      // y asignar dentro de setup() para evitar llamadas antes de inicializar el hardware.
      const valueBlock = block.getInputTargetBlock('VALUE');
      const needsSetupInit =
        valueBlock &&
        (valueBlock.type === 'lab_millis' ||
          valueBlock.type === 'lab_elapsed_ms' ||
          valueBlock.type === 'lab_digital_read' ||
          valueBlock.type === 'lab_analog_read');

      if (needsSetupInit) {
        ctx.varDecls.push(`${typeInfo.cpp} ${rawName} = ${typeInfo.defVal};`);
        ctx.autoSetupInitLines.push(`  ${rawName} = ${valueCode};`);
      } else {
        ctx.varDecls.push(`${typeInfo.cpp} ${rawName} = ${valueCode};`);
      }
      return '';
    };

    gen.forBlock['lab_var_set'] = function (block, generator) {
      const rawName = sanitizeIdentifier(block.getFieldValue('NAME'), 'miVariable');
      const name = resolveCanonicalName(rawName, 'miVariable');
      const valueCode = generator.valueToCode(block, 'VALUE', ORDER.NONE) || '0';
      const note = name !== rawName ? ` // Corregido desde "${rawName}"` : '';
      return `${name} = ${valueCode};${note}\n`;
    };

    gen.forBlock['lab_var_get'] = function (block) {
      const name = resolveCanonicalName(block.getFieldValue('NAME'), 'miVariable');
      return [name, ORDER.ATOMIC];
    };

    gen.forBlock['lab_pin_number'] = function (block) {
      const pin = block.getFieldValue('PIN') || '4';
      return [String(pin), ORDER.ATOMIC];
    };

    gen.forBlock['lab_adc_pin'] = function (block) {
      const pin = block.getFieldValue('PIN') || '4';
      return [String(pin), ORDER.ATOMIC];
    };

    gen.forBlock['lab_number'] = function (block) {
      const num = Number(block.getFieldValue('NUM'));
      const code = Number.isFinite(num) ? String(num) : '0';
      return [code, num < 0 ? ORDER.UNARY : ORDER.ATOMIC];
    };

    gen.forBlock['lab_text'] = function (block) {
      const text = escapeString(block.getFieldValue('TEXT') || '');
      return [`"${text}"`, ORDER.ATOMIC];
    };

    gen.forBlock['lab_boolean'] = function (block) {
      const val = block.getFieldValue('VAL') === 'FALSE' ? 'false' : 'true';
      return [val, ORDER.ATOMIC];
    };

    gen.forBlock['lab_digital_state'] = function (block) {
      const state = block.getFieldValue('STATE') === 'LOW' ? 'LOW' : 'HIGH';
      return [state, ORDER.ATOMIC];
    };

    // --- Entradas y salidas ---
    gen.forBlock['lab_digital_read'] = function (block, generator) {
      const pin = generator.valueToCode(block, 'PIN', ORDER.NONE) || '4';
      const mode = block.getFieldValue('MODE') === 'INPUT_PULLUP' ? 'INPUT_PULLUP' : 'INPUT';
      registerPinMode(pin, mode);
      return [`digitalRead(${pin})`, ORDER.ATOMIC];
    };

    gen.forBlock['lab_digital_write'] = function (block, generator) {
      const pin = generator.valueToCode(block, 'PIN', ORDER.NONE) || '15';
      const state = block.getFieldValue('STATE') === 'LOW' ? 'LOW' : 'HIGH';
      registerPinMode(pin, 'OUTPUT');
      return `digitalWrite(${pin}, ${state});\n`;
    };

    gen.forBlock['lab_servo_write'] = function (block, generator) {
      const pin = generator.valueToCode(block, 'PIN', ORDER.NONE) || '17';
      const angle = generator.valueToCode(block, 'ANGLE', ORDER.NONE) || '90';
      ctx.servoPins.add(pin);
      ctx.needsServoHelper = true;
      return `moverServo(${pin}, ${angle});\n`;
    };

    gen.forBlock['lab_analog_read'] = function (block, generator) {
      const pin = generator.valueToCode(block, 'PIN', ORDER.NONE) || '4';
      return [`analogRead(${pin})`, ORDER.ATOMIC];
    };

    // --- Control y tiempo ---
    gen.forBlock['lab_if'] = function (block, generator) {
      const cond = generator.valueToCode(block, 'COND', ORDER.NONE) || 'false';
      const branch = generator.statementToCode(block, 'DO');
      return `if (${cond}) {\n${branch}}\n`;
    };

    gen.forBlock['lab_if_else'] = function (block, generator) {
      const cond = generator.valueToCode(block, 'COND', ORDER.NONE) || 'false';
      const branchDo = generator.statementToCode(block, 'DO');
      const branchElse = generator.statementToCode(block, 'ELSE');
      return `if (${cond}) {\n${branchDo}} else {\n${branchElse}}\n`;
    };

    gen.forBlock['lab_compare'] = function (block, generator) {
      const opKey = block.getFieldValue('OP') || 'EQ';
      const OPS = {
        EQ: ['==', ORDER.EQUALITY],
        NEQ: ['!=', ORDER.EQUALITY],
        GT: ['>', ORDER.RELATIONAL],
        GTE: ['>=', ORDER.RELATIONAL],
        LT: ['<', ORDER.RELATIONAL],
        LTE: ['<=', ORDER.RELATIONAL],
      };
      const [op, order] = OPS[opKey] || OPS.EQ;
      const a = generator.valueToCode(block, 'A', order) || '0';
      const b = generator.valueToCode(block, 'B', order) || '0';
      return [`${a} ${op} ${b}`, order];
    };

    gen.forBlock['lab_logic_op'] = function (block, generator) {
      const opKey = block.getFieldValue('OP') || 'AND';
      const isAnd = opKey === 'AND';
      const op = isAnd ? '&&' : '||';
      const order = isAnd ? ORDER.LOGICAL_AND : ORDER.LOGICAL_OR;
      const a = generator.valueToCode(block, 'A', order) || 'false';
      const b = generator.valueToCode(block, 'B', order) || 'false';
      return [`${a} ${op} ${b}`, order];
    };

    gen.forBlock['lab_logic_not'] = function (block, generator) {
      const a = generator.valueToCode(block, 'A', ORDER.UNARY) || 'false';
      return [`!(${a})`, ORDER.UNARY];
    };

    gen.forBlock['lab_math_op'] = function (block, generator) {
      const opKey = block.getFieldValue('OP') || 'ADD';
      const OPS = {
        ADD: ['+', ORDER.ADDITIVE],
        SUB: ['-', ORDER.ADDITIVE],
        MUL: ['*', ORDER.MULTIPLICATIVE],
        DIV: ['/', ORDER.MULTIPLICATIVE],
      };
      const [op, order] = OPS[opKey] || OPS.ADD;
      const a = generator.valueToCode(block, 'A', order) || '0';
      const b = generator.valueToCode(block, 'B', order) || '0';
      return [`${a} ${op} ${b}`, order];
    };

    gen.forBlock['lab_millis'] = function () {
      return ['millis()', ORDER.ATOMIC];
    };

    gen.forBlock['lab_elapsed_ms'] = function (block, generator) {
      const since = generator.valueToCode(block, 'SINCE', ORDER.ADDITIVE) || '0UL';
      return [`(millis() - ${since})`, ORDER.ATOMIC];
    };

    gen.forBlock['lab_delay_ms'] = function (block, generator) {
      const ms = generator.valueToCode(block, 'MS', ORDER.NONE) || '50';
      return `delay(${ms});\n`;
    };

    // --- Comunicaciones y registro ---
    gen.forBlock['lab_serial_begin'] = function (block) {
      const baud = block.getFieldValue('BAUD') || '115200';
      return `Serial.begin(${baud});\n`;
    };

    gen.forBlock['lab_serial_print'] = function (block, generator) {
      const text = generator.valueToCode(block, 'TEXT', ORDER.NONE) || '""';
      const fn = block.getFieldValue('NEWLINE') === 'INLINE' ? 'Serial.print' : 'Serial.println';
      return `${fn}(${text});\n`;
    };

    gen.forBlock['lab_serial_event'] = function (block, generator) {
      const tag = block.getFieldValue('TAG') || '[EVENTO]';
      const textBlock = block.getInputTargetBlock('TEXT');
      if (textBlock && textBlock.type === 'lab_text') {
        const raw = escapeString(textBlock.getFieldValue('TEXT') || '');
        return `Serial.println("${tag} ${raw}");\n`;
      }
      const expr = generator.valueToCode(block, 'TEXT', ORDER.NONE) || '""';
      return `Serial.print("${tag} ");\nSerial.println(${expr});\n`;
    };

    gen.forBlock['lab_serial_event_value'] = function (block, generator) {
      const tag = block.getFieldValue('TAG') || '[EVENTO]';
      const label = escapeString(block.getFieldValue('LABEL') || 'Valor: ');
      const val = generator.valueToCode(block, 'VALUE', ORDER.NONE) || '0';
      return `Serial.print("${tag} ${label}");\nSerial.println(${val});\n`;
    };

    gen.forBlock['lab_serial_csv'] = function (block, generator) {
      const sensor = escapeString(block.getFieldValue('SENSOR') || 'PIR');
      const val = generator.valueToCode(block, 'VALUE', ORDER.NONE) || '0';
      return `Serial.print(millis());\nSerial.print(" ; ${sensor} ; ");\nSerial.println(${val});\n`;
    };

    // --- Sensores y actuadores del taller ---
    gen.forBlock['lab_sensor_pir'] = function (block, generator) {
      const pin = generator.valueToCode(block, 'PIN', ORDER.NONE) || '4';
      registerPinMode(pin, 'INPUT');
      return [`digitalRead(${pin})`, ORDER.ATOMIC];
    };

    gen.forBlock['lab_sensor_contact'] = function (block, generator) {
      const pin = generator.valueToCode(block, 'PIN', ORDER.NONE) || '5';
      const activeLow = block.getFieldValue('ACTIVE') !== 'HIGH';
      registerPinMode(pin, activeLow ? 'INPUT_PULLUP' : 'INPUT');
      return [`(digitalRead(${pin}) == ${activeLow ? 'LOW' : 'HIGH'})`, ORDER.EQUALITY];
    };

    gen.forBlock['lab_actuator_relay'] = function (block, generator) {
      const pin = generator.valueToCode(block, 'PIN', ORDER.NONE) || '15';
      const state = block.getFieldValue('STATE') === 'LOW' ? 'LOW' : 'HIGH';
      registerPinMode(pin, 'OUTPUT');
      return `digitalWrite(${pin}, ${state});\n`;
    };

    gen.forBlock['lab_actuator_dc_motor'] = function (block, generator) {
      const pin = generator.valueToCode(block, 'PIN', ORDER.NONE) || '18';
      const speed = generator.valueToCode(block, 'SPEED', ORDER.NONE) || '75';
      ctx.dcMotorPins.add(pin);
      ctx.needsDcMotorHelper = true;
      return `moverMotorDC(${pin}, ${speed});\n`;
    };

    gen.forBlock['lab_sensor_dht22'] = function (block, generator) {
      const pin = generator.valueToCode(block, 'PIN', ORDER.NONE) || '6';
      const metric = block.getFieldValue('METRIC') === 'HUM' ? 'HUM' : 'TEMP';
      const varName = `dht_${makeKey(pin)}`;
      if (!ctx.dhtSensors.has(pin)) {
        ctx.dhtSensors.set(pin, { varName, pinExpr: pin });
      }
      const method = metric === 'HUM' ? 'readHumidity()' : 'readTemperature()';
      return [`${varName}.${method}`, ORDER.ATOMIC];
    };

    gen.forBlock['lab_sensor_ds18b20'] = function (block, generator) {
      const pin = generator.valueToCode(block, 'PIN', ORDER.NONE) || '6';
      const key = makeKey(pin);
      const wireVar = `oneWire_${key}`;
      const dsVar = `ds18b20_${key}`;
      if (!ctx.dsSensors.has(pin)) {
        ctx.dsSensors.set(pin, { wireVar, dsVar, pinExpr: pin });
      }
      ctx.needsDsHelper = true;
      return [`leerDS18B20(${dsVar})`, ORDER.ATOMIC];
    };

    gen.forBlock['lab_sensor_jsnsr04t'] = function (block, generator) {
      const trig = generator.valueToCode(block, 'TRIG', ORDER.NONE) || '12';
      const echo = generator.valueToCode(block, 'ECHO', ORDER.NONE) || '13';
      registerPinMode(trig, 'OUTPUT');
      registerPinMode(echo, 'INPUT');
      ctx.needsUltrasonicHelper = true;
      return [`leerDistanciaCm(${trig}, ${echo})`, ORDER.ATOMIC];
    };

    gen.forBlock['lab_sensor_bme280'] = function (block) {
      const metric = block.getFieldValue('METRIC') || 'TEMP';
      ctx.needsWire = true;
      ctx.needsBme280 = true;
      if (metric === 'HUM') return ['bme.readHumidity()', ORDER.ATOMIC];
      if (metric === 'PRES') return ['(bme.readPressure() / 100.0F)', ORDER.ATOMIC];
      return ['bme.readTemperature()', ORDER.ATOMIC];
    };

    gen.forBlock['lab_sensor_bh1750'] = function () {
      ctx.needsWire = true;
      ctx.needsBh1750 = true;
      return ['leerBH1750()', ORDER.ATOMIC];
    };

    gen.forBlock['lab_sensor_mpu6050'] = function (block) {
      const axis = block.getFieldValue('AXIS') || 'X';
      ctx.needsWire = true;
      ctx.needsMpu6050 = true;
      return [`leerMPU6050('${axis}')`, ORDER.ATOMIC];
    };

    /**
     * Genera el sketch completo `sketch.ino` para el workspace y placa dados.
     */
    gen.generate = function (workspace, board) {
      resetContext(board);
      this.init(workspace);

      const topBlocks = workspace.getTopBlocks(true);
      const setupChunks = [];
      const loopChunks = [];
      let looseBlocksCount = 0;

      // Primera pasada: registrar todas las constantes y variables globales primero
      for (const top of topBlocks) {
        if (top.type === 'lab_pin_const' || top.type === 'lab_var_declare') {
          this.blockToCode(top);
        }
      }

      // Segunda pasada: generar setup() y loop() con las variables globales ya resueltas
      for (const top of topBlocks) {
        if (top.type === 'lab_pin_const' || top.type === 'lab_var_declare') {
          continue;
        } else if (top.type === 'lab_setup') {
          const body = this.blockToCode(top);
          if (body) setupChunks.push(body);
        } else if (top.type === 'lab_loop') {
          const body = this.blockToCode(top);
          if (body) loopChunks.push(body);
        } else if (top.previousConnection || top.nextConnection) {
          looseBlocksCount += 1;
        }
      }

      const lines = [];
      lines.push(`// =====================================================`);
      lines.push(`// LabBlocks · 1º CFGM IEA IES Justo Millan`);
      lines.push(`// Código Arduino (C++) listo para Wokwi`);
      lines.push(`// Placa: ${board.label}`);
      lines.push(`// =====================================================`);
      lines.push(`#include <Arduino.h>`);
      if (ctx.needsWire) lines.push('#include <Wire.h>');
      if (ctx.dhtSensors.size > 0) lines.push('#include <DHT.h>');
      if (ctx.dsSensors.size > 0) {
        lines.push('#include <OneWire.h>');
        lines.push('#include <DallasTemperature.h>');
      }
      if (ctx.needsBme280) lines.push('#include <Adafruit_BME280.h>');
      lines.push('');

      if (ctx.pinConsts.length > 0) {
        lines.push('// --- Constantes de pines ---');
        lines.push(...ctx.pinConsts);
        lines.push('');
      }

      if (ctx.varDecls.length > 0) {
        lines.push('// --- Variables globales ---');
        lines.push(...ctx.varDecls);
        lines.push('');
      }

      if (ctx.dhtSensors.size > 0 || ctx.dsSensors.size > 0 || ctx.needsBme280) {
        lines.push('// --- Objetos de sensores ---');
        ctx.dhtSensors.forEach(({ varName, pinExpr }) => {
          lines.push(`DHT ${varName}(${pinExpr}, DHT22);`);
        });
        ctx.dsSensors.forEach(({ wireVar, dsVar, pinExpr }) => {
          lines.push(`OneWire ${wireVar}(${pinExpr});`);
          lines.push(`DallasTemperature ${dsVar}(&${wireVar});`);
        });
        if (ctx.needsBme280) {
          lines.push('Adafruit_BME280 bme;');
        }
        lines.push('');
      }

      if (ctx.needsServoHelper) {
        lines.push('// --- Control PWM nativo 50 Hz para servomotor SG90 (Core ESP32 v3.x) ---');
        lines.push('void moverServo(int pin, int angulo) {');
        lines.push('  angulo = constrain(angulo, 0, 180);');
        lines.push('  int pulsoUs = map(angulo, 0, 180, 544, 2400);');
        lines.push('  uint32_t duty = (uint32_t)((pulsoUs * 16383UL) / 20000UL);');
        lines.push('  ledcWrite(pin, duty);');
        lines.push('}');
        lines.push('');
      }

      if (ctx.needsDcMotorHelper) {
        lines.push('// --- Control PWM de motor DC (0-100%) ---');
        lines.push('void moverMotorDC(int pin, int porcentaje) {');
        lines.push('  porcentaje = constrain(porcentaje, 0, 100);');
        lines.push('  uint32_t duty = (uint32_t)((porcentaje * 1023UL) / 100UL);');
        lines.push('  ledcWrite(pin, duty);');
        lines.push('}');
        lines.push('');
      }

      if (ctx.needsDsHelper) {
        lines.push('float leerDS18B20(DallasTemperature &sensor) {');
        lines.push('  sensor.requestTemperatures();');
        lines.push('  return sensor.getTempCByIndex(0);');
        lines.push('}');
        lines.push('');
      }

      if (ctx.needsUltrasonicHelper) {
        lines.push('float leerDistanciaCm(int pinTrig, int pinEcho) {');
        lines.push('  digitalWrite(pinTrig, LOW);');
        lines.push('  delayMicroseconds(2);');
        lines.push('  digitalWrite(pinTrig, HIGH);');
        lines.push('  delayMicroseconds(10);');
        lines.push('  digitalWrite(pinTrig, LOW);');
        lines.push('  unsigned long duracion = pulseIn(pinEcho, HIGH, 30000UL);');
        lines.push('  return duracion > 0 ? (duracion * 0.0343f) / 2.0f : -1.0f;');
        lines.push('}');
        lines.push('');
      }

      if (ctx.needsBh1750) {
        lines.push('float leerBH1750() {');
        lines.push('  Wire.beginTransmission(0x23);');
        lines.push('  Wire.write(0x10);');
        lines.push('  Wire.endTransmission();');
        lines.push('  Wire.requestFrom(0x23, 2);');
        lines.push('  if (Wire.available() == 2) {');
        lines.push('    uint16_t raw = ((uint16_t)Wire.read() << 8) | Wire.read();');
        lines.push('    return raw / 1.2f;');
        lines.push('  }');
        lines.push('  return -1.0f;');
        lines.push('}');
        lines.push('');
      }

      if (ctx.needsMpu6050) {
        lines.push('float leerMPU6050(char eje) {');
        lines.push('  uint8_t reg = (eje == \'Y\') ? 0x3D : (eje == \'Z\' ? 0x3F : 0x3B);');
        lines.push('  Wire.beginTransmission(0x68);');
        lines.push('  Wire.write(reg);');
        lines.push('  Wire.endTransmission(false);');
        lines.push('  Wire.requestFrom(0x68, 2, true);');
        lines.push('  if (Wire.available() == 2) {');
        lines.push('    int16_t raw = ((int16_t)Wire.read() << 8) | Wire.read();');
        lines.push('    return raw / 16384.0f;');
        lines.push('  }');
        lines.push('  return 0.0f;');
        lines.push('}');
        lines.push('');
      }

      // Construcción de void setup()
      lines.push('void setup() {');
      const autoSetupLines = [];
      ctx.pinModes.forEach((mode, pinExpr) => {
        autoSetupLines.push(`  pinMode(${pinExpr}, ${mode});`);
      });
      ctx.servoPins.forEach((pinExpr) => {
        autoSetupLines.push(`  ledcAttach(${pinExpr}, 50, 14);`);
      });
      ctx.dcMotorPins.forEach((pinExpr) => {
        autoSetupLines.push(`  ledcAttach(${pinExpr}, 1000, 10);`);
      });
      if (ctx.needsWire) {
        autoSetupLines.push(`  Wire.begin(${board.i2c.sda}, ${board.i2c.scl});`);
      }
      ctx.dhtSensors.forEach(({ varName }) => {
        autoSetupLines.push(`  ${varName}.begin();`);
      });
      ctx.dsSensors.forEach(({ dsVar }) => {
        autoSetupLines.push(`  ${dsVar}.begin();`);
      });
      if (ctx.needsBme280) {
        autoSetupLines.push('  bme.begin(0x76);');
      }
      if (ctx.needsMpu6050) {
        autoSetupLines.push('  Wire.beginTransmission(0x68);');
        autoSetupLines.push('  Wire.write(0x6B);');
        autoSetupLines.push('  Wire.write(0);');
        autoSetupLines.push('  Wire.endTransmission(true);');
      }

      if (autoSetupLines.length > 0) {
        lines.push('  // Configuración automática de hardware');
        lines.push(...autoSetupLines);
      }
      if (ctx.autoSetupInitLines.length > 0) {
        if (autoSetupLines.length > 0) lines.push('');
        lines.push(...ctx.autoSetupInitLines);
      }

      const hasPreSetup = autoSetupLines.length > 0 || ctx.autoSetupInitLines.length > 0;
      const setupBody = setupChunks.join('').replace(/\n+$/, '');
      if (setupBody) {
        if (hasPreSetup) lines.push('');
        lines.push(setupBody);
      } else if (!hasPreSetup) {
        lines.push('  // Añade bloques dentro de "Iniciar"');
      }
      lines.push('}');
      lines.push('');

      // Construcción de void loop()
      lines.push('void loop() {');
      const loopBody = loopChunks.join('').replace(/\n+$/, '');
      if (loopBody) {
        lines.push(loopBody);
      } else {
        lines.push('  // Añade bloques dentro de "Bucle"');
      }
      lines.push('}');

      if (looseBlocksCount > 0) {
        lines.push('');
        lines.push(
          `// Nota: hay ${looseBlocksCount} bloque(s) suelto(s) fuera de "Iniciar" o "Bucle" que no se ejecutan.`
        );
      }

      this.finish('');
      return lines.join('\n') + '\n';
    };

    return gen;
  }

  LabBlocks.Generators.cpp = {
    generate(workspace, board) {
      if (!this._instance) {
        this._instance = createCppGenerator();
      }
      return this._instance.generate(workspace, board);
    },
  };
})(window);
