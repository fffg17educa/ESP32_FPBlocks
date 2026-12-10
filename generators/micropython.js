/**
 * LabBlocks - Generador de código MicroPython limpio y listo para Wokwi (`main.py`).
 * 1º CFGM IEA IES Justo Millan.
 * Usa machine.Pin, machine.PWM (freq=50, duty_u16), time.ticks_ms() / ticks_diff() y print().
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
    LOGICAL_NOT: 10,
    LOGICAL_AND: 11,
    LOGICAL_OR: 12,
    NONE: 99,
  };

  function createMicroPythonGenerator() {
    const Blockly = global.Blockly;
    const BaseGenerator = Blockly.CodeGenerator || Blockly.Generator;
    const gen = new BaseGenerator('LabMicroPython');
    gen.INDENT = '    ';
    gen.ORDER = ORDER;

    let ctx = null;

    function resetContext(board) {
      ctx = {
        board,
        pinConsts: [],
        pinConstNames: new Set(),
        varDecls: [],
        varNames: new Set(),
        declaredLower: new Map(),
        machineImports: new Set(),
        extraImports: new Set(),
        needsTimeImport: false,
        digitalPins: new Map(),
        servoPins: new Map(),
        dcMotorPins: new Map(),
        adcPins: new Map(),
        dhtSensors: new Map(),
        dsSensors: new Map(),
        needsServoHelper: false,
        needsDcMotorHelper: false,
        needsDhtHelper: false,
        needsDsHelper: false,
        needsUltrasonicHelper: false,
        needsI2c: false,
        needsBme280: false,
        needsBh1750: false,
        needsMpu6050: false,
      };
    }

    function resolveCanonicalName(rawName, fallback) {
      const clean = LabBlocks.Utils.sanitizeIdentifier(rawName, fallback);
      return ctx.declaredLower.get(clean.toLowerCase()) || clean;
    }

    function makeHwSuffix(pinExpr) {
      return (
        String(pinExpr)
          .replace(/[^A-Za-z0-9_]/g, '_')
          .replace(/^_+|_+$/g, '') || '0'
      );
    }

    function ensureDigitalPin(pinExpr, mode) {
      ctx.machineImports.add('Pin');
      const key = `${pinExpr}`;
      const existing = ctx.digitalPins.get(key);
      if (existing) {
        if (existing.mode === 'INPUT' && mode === 'INPUT_PULLUP') {
          existing.mode = 'INPUT_PULLUP';
        }
        return existing.varName;
      }
      const varName = `pin_${makeHwSuffix(pinExpr)}`;
      ctx.digitalPins.set(key, { varName, pinExpr, mode });
      return varName;
    }

    function ensureServoPin(pinExpr) {
      ctx.machineImports.add('Pin');
      ctx.machineImports.add('PWM');
      ctx.needsServoHelper = true;
      const key = `${pinExpr}`;
      const existing = ctx.servoPins.get(key);
      if (existing) return existing.varName;
      const varName = `servo_${makeHwSuffix(pinExpr)}`;
      ctx.servoPins.set(key, { varName, pinExpr });
      return varName;
    }

    function ensureDcMotorPin(pinExpr) {
      ctx.machineImports.add('Pin');
      ctx.machineImports.add('PWM');
      ctx.needsDcMotorHelper = true;
      const key = `${pinExpr}`;
      const existing = ctx.dcMotorPins.get(key);
      if (existing) return existing.varName;
      const varName = `motor_${makeHwSuffix(pinExpr)}`;
      ctx.dcMotorPins.set(key, { varName, pinExpr });
      return varName;
    }

    function ensureAdcPin(pinExpr) {
      ctx.machineImports.add('Pin');
      ctx.machineImports.add('ADC');
      const key = `${pinExpr}`;
      const existing = ctx.adcPins.get(key);
      if (existing) return existing.varName;
      const varName = `adc_${makeHwSuffix(pinExpr)}`;
      ctx.adcPins.set(key, { varName, pinExpr });
      return varName;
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
      const inner = generator.statementToCode(block, 'BODY');
      if (!inner) return '';
      return inner.replace(/^    /gm, '');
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
        ctx.pinConsts.push(`${name} = ${pin}`);
      }
      return '';
    };

    const PY_DEFAULTS = {
      INT: '0',
      FLOAT: '0.0',
      ULONG: '0',
      BOOL: 'False',
      STRING: '""',
    };

    gen.forBlock['lab_var_declare'] = function (block, generator) {
      const typeKey = block.getFieldValue('TYPE') || 'INT';
      const defVal = PY_DEFAULTS[typeKey] || '0';
      const rawName = sanitizeIdentifier(block.getFieldValue('NAME'), 'mi_variable');
      const lower = rawName.toLowerCase();
      const valueCode = generator.valueToCode(block, 'VALUE', ORDER.NONE) || defVal;

      const root = block.getRootBlock();
      const insideRoutine = root && (root.type === 'lab_setup' || root.type === 'lab_loop');

      if (ctx.declaredLower.has(lower)) {
        const canonical = ctx.declaredLower.get(lower);
        if (insideRoutine) {
          return `${canonical} = ${valueCode}  # Ya declarada arriba (usa Establecer variable)\n`;
        }
        return '';
      }

      ctx.declaredLower.set(lower, rawName);
      ctx.varNames.add(rawName);

      if (insideRoutine) {
        ctx.varDecls.push(`${rawName} = ${defVal}`);
        return `${rawName} = ${valueCode}\n`;
      }

      ctx.varDecls.push(`${rawName} = ${valueCode}`);
      return '';
    };

    gen.forBlock['lab_var_set'] = function (block, generator) {
      const rawName = sanitizeIdentifier(block.getFieldValue('NAME'), 'mi_variable');
      const name = resolveCanonicalName(rawName, 'mi_variable');
      const valueCode = generator.valueToCode(block, 'VALUE', ORDER.NONE) || '0';
      const note = name !== rawName ? `  # Corregido desde "${rawName}"` : '';
      return `${name} = ${valueCode}${note}\n`;
    };

    gen.forBlock['lab_var_get'] = function (block) {
      const name = resolveCanonicalName(block.getFieldValue('NAME'), 'mi_variable');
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
      const val = block.getFieldValue('VAL') === 'FALSE' ? 'False' : 'True';
      return [val, ORDER.ATOMIC];
    };

    gen.forBlock['lab_digital_state'] = function (block) {
      const state = block.getFieldValue('STATE') === 'LOW' ? '0' : '1';
      return [state, ORDER.ATOMIC];
    };

    // --- Entradas y salidas ---
    gen.forBlock['lab_digital_read'] = function (block, generator) {
      const pin = generator.valueToCode(block, 'PIN', ORDER.NONE) || '4';
      const mode = block.getFieldValue('MODE') === 'INPUT_PULLUP' ? 'INPUT_PULLUP' : 'INPUT';
      const pinVar = ensureDigitalPin(pin, mode);
      return [`${pinVar}.value()`, ORDER.ATOMIC];
    };

    gen.forBlock['lab_digital_write'] = function (block, generator) {
      const pin = generator.valueToCode(block, 'PIN', ORDER.NONE) || '15';
      const val = block.getFieldValue('STATE') === 'LOW' ? '0' : '1';
      const pinVar = ensureDigitalPin(pin, 'OUTPUT');
      return `${pinVar}.value(${val})\n`;
    };

    gen.forBlock['lab_servo_write'] = function (block, generator) {
      const pin = generator.valueToCode(block, 'PIN', ORDER.NONE) || '17';
      const angle = generator.valueToCode(block, 'ANGLE', ORDER.NONE) || '90';
      const servoVar = ensureServoPin(pin);
      return `mover_servo(${servoVar}, ${angle})\n`;
    };

    gen.forBlock['lab_analog_read'] = function (block, generator) {
      const pin = generator.valueToCode(block, 'PIN', ORDER.NONE) || '4';
      const adcVar = ensureAdcPin(pin);
      return [`${adcVar}.read()`, ORDER.ATOMIC];
    };

    // --- Control y tiempo ---
    gen.forBlock['lab_if'] = function (block, generator) {
      const cond = generator.valueToCode(block, 'COND', ORDER.NONE) || 'False';
      const branch = generator.statementToCode(block, 'DO') || '    pass\n';
      return `if ${cond}:\n${branch}`;
    };

    gen.forBlock['lab_if_else'] = function (block, generator) {
      const cond = generator.valueToCode(block, 'COND', ORDER.NONE) || 'False';
      const branchDo = generator.statementToCode(block, 'DO') || '    pass\n';
      const branchElse = generator.statementToCode(block, 'ELSE') || '    pass\n';
      return `if ${cond}:\n${branchDo}else:\n${branchElse}`;
    };

    gen.forBlock['lab_compare'] = function (block, generator) {
      const opKey = block.getFieldValue('OP') || 'EQ';
      const OPS = {
        EQ: '==',
        NEQ: '!=',
        GT: '>',
        GTE: '>=',
        LT: '<',
        LTE: '<=',
      };
      const op = OPS[opKey] || '==';
      const a = generator.valueToCode(block, 'A', ORDER.RELATIONAL) || '0';
      const b = generator.valueToCode(block, 'B', ORDER.RELATIONAL) || '0';
      return [`${a} ${op} ${b}`, ORDER.RELATIONAL];
    };

    gen.forBlock['lab_logic_op'] = function (block, generator) {
      const opKey = block.getFieldValue('OP') || 'AND';
      const isAnd = opKey === 'AND';
      const op = isAnd ? 'and' : 'or';
      const order = isAnd ? ORDER.LOGICAL_AND : ORDER.LOGICAL_OR;
      const a = generator.valueToCode(block, 'A', order) || 'False';
      const b = generator.valueToCode(block, 'B', order) || 'False';
      return [`${a} ${op} ${b}`, order];
    };

    gen.forBlock['lab_logic_not'] = function (block, generator) {
      const a = generator.valueToCode(block, 'A', ORDER.LOGICAL_NOT) || 'False';
      return [`not (${a})`, ORDER.LOGICAL_NOT];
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
      ctx.needsTimeImport = true;
      return ['time.ticks_ms()', ORDER.ATOMIC];
    };

    gen.forBlock['lab_elapsed_ms'] = function (block, generator) {
      ctx.needsTimeImport = true;
      const since = generator.valueToCode(block, 'SINCE', ORDER.NONE) || '0';
      return [`time.ticks_diff(time.ticks_ms(), ${since})`, ORDER.ATOMIC];
    };

    gen.forBlock['lab_delay_ms'] = function (block, generator) {
      ctx.needsTimeImport = true;
      const ms = generator.valueToCode(block, 'MS', ORDER.NONE) || '50';
      return `time.sleep_ms(int(${ms}))\n`;
    };

    // --- Comunicaciones y registro ---
    gen.forBlock['lab_serial_begin'] = function (block) {
      const baud = block.getFieldValue('BAUD') || '115200';
      return `# Puerto serie USB activo por defecto (${baud} baudios)\n`;
    };

    gen.forBlock['lab_serial_print'] = function (block, generator) {
      const text = generator.valueToCode(block, 'TEXT', ORDER.NONE) || '""';
      const endOpt = block.getFieldValue('NEWLINE') === 'INLINE' ? ', end=""' : '';
      return `print(${text}${endOpt})\n`;
    };

    gen.forBlock['lab_serial_event'] = function (block, generator) {
      const tag = block.getFieldValue('TAG') || '[EVENTO]';
      const textBlock = block.getInputTargetBlock('TEXT');
      if (textBlock && textBlock.type === 'lab_text') {
        const raw = escapeString(textBlock.getFieldValue('TEXT') || '');
        return `print("${tag} ${raw}")\n`;
      }
      const expr = generator.valueToCode(block, 'TEXT', ORDER.NONE) || '""';
      return `print("${tag}", ${expr})\n`;
    };

    gen.forBlock['lab_serial_event_value'] = function (block, generator) {
      const tag = block.getFieldValue('TAG') || '[EVENTO]';
      const label = escapeString(block.getFieldValue('LABEL') || 'Valor: ');
      const val = generator.valueToCode(block, 'VALUE', ORDER.NONE) || '0';
      return `print("${tag} ${label}" + str(${val}))\n`;
    };

    gen.forBlock['lab_serial_csv'] = function (block, generator) {
      ctx.needsTimeImport = true;
      const sensor = escapeString(block.getFieldValue('SENSOR') || 'PIR');
      const val = generator.valueToCode(block, 'VALUE', ORDER.NONE) || '0';
      return `print(str(time.ticks_ms()) + " ; ${sensor} ; " + str(${val}))\n`;
    };

    // --- Sensores y actuadores del taller ---
    gen.forBlock['lab_sensor_pir'] = function (block, generator) {
      const pin = generator.valueToCode(block, 'PIN', ORDER.NONE) || '4';
      const pinVar = ensureDigitalPin(pin, 'INPUT');
      return [`${pinVar}.value()`, ORDER.ATOMIC];
    };

    gen.forBlock['lab_sensor_contact'] = function (block, generator) {
      const pin = generator.valueToCode(block, 'PIN', ORDER.NONE) || '5';
      const activeLow = block.getFieldValue('ACTIVE') !== 'HIGH';
      const pinVar = ensureDigitalPin(pin, activeLow ? 'INPUT_PULLUP' : 'INPUT');
      return [`(${pinVar}.value() == ${activeLow ? '0' : '1'})`, ORDER.RELATIONAL];
    };

    gen.forBlock['lab_actuator_relay'] = function (block, generator) {
      const pin = generator.valueToCode(block, 'PIN', ORDER.NONE) || '15';
      const val = block.getFieldValue('STATE') === 'LOW' ? '0' : '1';
      const pinVar = ensureDigitalPin(pin, 'OUTPUT');
      return `${pinVar}.value(${val})\n`;
    };

    gen.forBlock['lab_actuator_dc_motor'] = function (block, generator) {
      const pin = generator.valueToCode(block, 'PIN', ORDER.NONE) || '18';
      const speed = generator.valueToCode(block, 'SPEED', ORDER.NONE) || '75';
      const motorVar = ensureDcMotorPin(pin);
      return `mover_motor_dc(${motorVar}, ${speed})\n`;
    };

    gen.forBlock['lab_sensor_dht22'] = function (block, generator) {
      const pin = generator.valueToCode(block, 'PIN', ORDER.NONE) || '6';
      const metric = block.getFieldValue('METRIC') === 'HUM' ? 'HUM' : 'TEMP';
      ctx.machineImports.add('Pin');
      ctx.extraImports.add('import dht');
      ctx.needsDhtHelper = true;
      const varName = `dht_${makeHwSuffix(pin)}`;
      if (!ctx.dhtSensors.has(pin)) {
        ctx.dhtSensors.set(pin, { varName, pinExpr: pin });
      }
      return [`leer_dht22(${varName}, "${metric}")`, ORDER.ATOMIC];
    };

    gen.forBlock['lab_sensor_ds18b20'] = function (block, generator) {
      const pin = generator.valueToCode(block, 'PIN', ORDER.NONE) || '6';
      ctx.machineImports.add('Pin');
      ctx.extraImports.add('import onewire, ds18x20');
      ctx.needsTimeImport = true;
      ctx.needsDsHelper = true;
      const varName = `ds_${makeHwSuffix(pin)}`;
      if (!ctx.dsSensors.has(pin)) {
        ctx.dsSensors.set(pin, { varName, pinExpr: pin });
      }
      return [`leer_ds18b20(${varName})`, ORDER.ATOMIC];
    };

    gen.forBlock['lab_sensor_jsnsr04t'] = function (block, generator) {
      const trig = generator.valueToCode(block, 'TRIG', ORDER.NONE) || '12';
      const echo = generator.valueToCode(block, 'ECHO', ORDER.NONE) || '13';
      const trigVar = ensureDigitalPin(trig, 'OUTPUT');
      const echoVar = ensureDigitalPin(echo, 'INPUT');
      ctx.machineImports.add('time_pulse_us');
      ctx.needsTimeImport = true;
      ctx.needsUltrasonicHelper = true;
      return [`leer_distancia_cm(${trigVar}, ${echoVar})`, ORDER.ATOMIC];
    };

    gen.forBlock['lab_sensor_bme280'] = function (block) {
      const metric = block.getFieldValue('METRIC') || 'TEMP';
      ctx.machineImports.add('Pin');
      ctx.machineImports.add('I2C');
      ctx.extraImports.add('import bme280');
      ctx.needsI2c = true;
      ctx.needsBme280 = true;
      return [`leer_bme280(bme, "${metric}")`, ORDER.ATOMIC];
    };

    gen.forBlock['lab_sensor_bh1750'] = function () {
      ctx.machineImports.add('Pin');
      ctx.machineImports.add('I2C');
      ctx.needsTimeImport = true;
      ctx.needsI2c = true;
      ctx.needsBh1750 = true;
      return ['leer_bh1750(i2c)', ORDER.ATOMIC];
    };

    gen.forBlock['lab_sensor_mpu6050'] = function (block) {
      const axis = block.getFieldValue('AXIS') || 'X';
      ctx.machineImports.add('Pin');
      ctx.machineImports.add('I2C');
      ctx.needsI2c = true;
      ctx.needsMpu6050 = true;
      return [`leer_mpu6050(i2c, "${axis}")`, ORDER.ATOMIC];
    };

    /**
     * Genera el script completo `main.py` para MicroPython en Wokwi.
     */
    gen.generate = function (workspace, board) {
      resetContext(board);
      this.init(workspace);

      const topBlocks = workspace.getTopBlocks(true);
      const setupChunks = [];
      const loopChunks = [];
      let looseBlocksCount = 0;

      // Primera pasada: constantes y variables globales
      for (const top of topBlocks) {
        if (top.type === 'lab_pin_const' || top.type === 'lab_var_declare') {
          this.blockToCode(top);
        }
      }

      // Segunda pasada: setup y loop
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
      lines.push(`# =====================================================`);
      lines.push(`# LabBlocks · 1º CFGM IEA IES Justo Millan`);
      lines.push(`# Código MicroPython listo para Wokwi`);
      lines.push(`# Placa: ${board.label}`);
      lines.push(`# =====================================================`);

      let hasImports = false;
      if (ctx.machineImports.size > 0) {
        const order = ['Pin', 'PWM', 'ADC', 'I2C', 'time_pulse_us'].filter((cls) =>
          ctx.machineImports.has(cls)
        );
        lines.push(`from machine import ${order.join(', ')}`);
        hasImports = true;
      }
      if (ctx.needsTimeImport) {
        lines.push('import time');
        hasImports = true;
      }
      ctx.extraImports.forEach((imp) => {
        lines.push(imp);
        hasImports = true;
      });
      if (hasImports) {
        lines.push('');
      }

      if (ctx.pinConsts.length > 0) {
        lines.push('# --- Constantes de pines ---');
        lines.push(...ctx.pinConsts);
        lines.push('');
      }

      if (ctx.varDecls.length > 0) {
        lines.push('# --- Variables ---');
        lines.push(...ctx.varDecls);
        lines.push('');
      }

      const hwInitLines = [];
      ctx.digitalPins.forEach(({ varName, pinExpr, mode }) => {
        if (mode === 'OUTPUT') {
          hwInitLines.push(`${varName} = Pin(${pinExpr}, Pin.OUT)`);
        } else if (mode === 'INPUT_PULLUP') {
          hwInitLines.push(`${varName} = Pin(${pinExpr}, Pin.IN, Pin.PULL_UP)`);
        } else {
          hwInitLines.push(`${varName} = Pin(${pinExpr}, Pin.IN)`);
        }
      });
      ctx.servoPins.forEach(({ varName, pinExpr }) => {
        hwInitLines.push(`${varName} = PWM(Pin(${pinExpr}), freq=50)`);
      });
      ctx.dcMotorPins.forEach(({ varName, pinExpr }) => {
        hwInitLines.push(`${varName} = PWM(Pin(${pinExpr}), freq=1000)`);
      });
      ctx.adcPins.forEach(({ varName, pinExpr }) => {
        hwInitLines.push(`${varName} = ADC(Pin(${pinExpr}))`);
        hwInitLines.push(`${varName}.atten(ADC.ATTN_11DB)`);
      });
      ctx.dhtSensors.forEach(({ varName, pinExpr }) => {
        hwInitLines.push(`${varName} = dht.DHT22(Pin(${pinExpr}))`);
      });
      ctx.dsSensors.forEach(({ varName, pinExpr }) => {
        hwInitLines.push(`${varName} = ds18x20.DS18X20(onewire.OneWire(Pin(${pinExpr})))`);
      });
      if (ctx.needsI2c) {
        hwInitLines.push(`i2c = I2C(0, scl=Pin(${board.i2c.scl}), sda=Pin(${board.i2c.sda}))`);
      }
      if (ctx.needsBme280) {
        hwInitLines.push('bme = bme280.BME280(i2c=i2c)');
      }
      if (ctx.needsMpu6050) {
        hwInitLines.push('i2c.writeto_mem(0x68, 0x6B, b"\\x00")');
      }

      if (hwInitLines.length > 0) {
        lines.push('# --- Configuración de hardware ---');
        lines.push(...hwInitLines);
        lines.push('');
      }

      if (ctx.needsServoHelper) {
        lines.push('def mover_servo(servo, angulo):');
        lines.push('    angulo = max(0, min(180, int(angulo)))');
        lines.push('    pulso_us = 544 + (angulo * (2400 - 544)) // 180');
        lines.push('    duty = (pulso_us * 65535) // 20000');
        lines.push('    servo.duty_u16(duty)');
        lines.push('');
      }

      if (ctx.needsDcMotorHelper) {
        lines.push('def mover_motor_dc(pwm, porcentaje):');
        lines.push('    porcentaje = max(0, min(100, int(porcentaje)))');
        lines.push('    pwm.duty_u16((porcentaje * 65535) // 100)');
        lines.push('');
      }

      if (ctx.needsDhtHelper) {
        lines.push('def leer_dht22(sensor, modo):');
        lines.push('    sensor.measure()');
        lines.push('    return sensor.humidity() if modo == "HUM" else sensor.temperature()');
        lines.push('');
      }

      if (ctx.needsDsHelper) {
        lines.push('def leer_ds18b20(sensor):');
        lines.push('    roms = sensor.scan()');
        lines.push('    if not roms:');
        lines.push('        return -127.0');
        lines.push('    sensor.convert_temp()');
        lines.push('    time.sleep_ms(750)');
        lines.push('    return sensor.read_temp(roms[0])');
        lines.push('');
      }

      if (ctx.needsUltrasonicHelper) {
        lines.push('def leer_distancia_cm(pin_trig, pin_echo):');
        lines.push('    pin_trig.value(0)');
        lines.push('    time.sleep_us(2)');
        lines.push('    pin_trig.value(1)');
        lines.push('    time.sleep_us(10)');
        lines.push('    pin_trig.value(0)');
        lines.push('    duracion = time_pulse_us(pin_echo, 1, 30000)');
        lines.push('    return round((duracion * 0.0343) / 2, 1) if duracion > 0 else -1.0');
        lines.push('');
      }

      if (ctx.needsBme280) {
        lines.push('def leer_bme280(sensor, modo):');
        lines.push('    temp, pres, hum = sensor.read_compensated_data()');
        lines.push('    if modo == "HUM":');
        lines.push('        return round(hum / 1024.0, 1)');
        lines.push('    if modo == "PRES":');
        lines.push('        return round(pres / 25600.0, 1)');
        lines.push('    return round(temp / 100.0, 1)');
        lines.push('');
      }

      if (ctx.needsBh1750) {
        lines.push('def leer_bh1750(bus):');
        lines.push('    bus.writeto(0x23, b"\\x10")');
        lines.push('    time.sleep_ms(180)');
        lines.push('    datos = bus.readfrom(0x23, 2)');
        lines.push('    return round(((datos[0] << 8) | datos[1]) / 1.2, 1)');
        lines.push('');
      }

      if (ctx.needsMpu6050) {
        lines.push('def leer_mpu6050(bus, eje):');
        lines.push('    reg = 0x3D if eje == "Y" else (0x3F if eje == "Z" else 0x3B)');
        lines.push('    datos = bus.readfrom_mem(0x68, reg, 2)');
        lines.push('    raw = (datos[0] << 8) | datos[1]');
        lines.push('    if raw >= 32768:');
        lines.push('        raw -= 65536');
        lines.push('    return round(raw / 16384.0, 2)');
        lines.push('');
      }

      lines.push('# --- Iniciar (se ejecuta una sola vez) ---');
      const setupBody = setupChunks.join('').replace(/\n+$/, '');
      if (setupBody) {
        lines.push(setupBody);
      } else {
        lines.push('# Añade bloques dentro de "Iniciar"');
      }
      lines.push('');

      lines.push('# --- Bucle principal (se repite continuamente) ---');
      lines.push('while True:');
      const loopBody = loopChunks.join('').replace(/\n+$/, '');
      if (loopBody) {
        lines.push(loopBody);
      } else {
        lines.push('    pass');
      }

      if (looseBlocksCount > 0) {
        lines.push('');
        lines.push(
          `# Nota: hay ${looseBlocksCount} bloque(s) suelto(s) fuera de "Iniciar" o "Bucle" que no se ejecutan.`
        );
      }

      this.finish('');
      return lines.join('\n') + '\n';
    };

    return gen;
  }

  LabBlocks.Generators.micropython = {
    generate(workspace, board) {
      if (!this._instance) {
        this._instance = createMicroPythonGenerator();
      }
      return this._instance.generate(workspace, board);
    },
  };
})(window);
