/**
 * LabBlocks - Definición de placas objetivo (ESP32-S3 y ESP32-C6) y utilidades compartidas.
 * 1º CFGM IEA IES Justo Millan.
 */
(function (global) {
  'use strict';

  const LabBlocks = (global.LabBlocks = global.LabBlocks || {});

  /**
   * Utilidades comunes para validación de identificadores y escape de cadenas.
   */
  const Utils = {
    /**
     * Normaliza un texto para convertirlo en un identificador válido en C++ y MicroPython.
     * @param {string} rawName Nombre introducido por el usuario.
     * @param {string} [fallback='miVariable'] Identificador por defecto si queda vacío.
     * @returns {string}
     */
    sanitizeIdentifier(rawName, fallback) {
      const def = fallback || 'miVariable';
      if (typeof rawName !== 'string') {
        return def;
      }
      let clean = rawName
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .replace(/[^A-Za-z0-9_]/g, '_');

      if (!clean) {
        return def;
      }
      if (/^[0-9]/.test(clean)) {
        clean = '_' + clean;
      }
      return clean;
    },

    /**
     * Escapa caracteres especiales para literales de cadena entre comillas dobles.
     * @param {string} str
     * @returns {string}
     */
    escapeString(str) {
      if (str === undefined || str === null) {
        return '';
      }
      return String(str)
        .replace(/\\/g, '\\\\')
        .replace(/"/g, '\\"')
        .replace(/\r/g, '\\r')
        .replace(/\n/g, '\\n')
        .replace(/\t/g, '\\t');
    },
  };

  /**
   * Definiciones de placas soportadas en LabBlocks.
   */
  const BOARDS = {
    esp32s3: {
      id: 'esp32s3',
      label: 'ESP32-S3 (ESP32-S3-DevKitC-1)',
      shortName: 'ESP32-S3-DevKitC-1',
      badge: 'Dual-Core LX7 · 3.3V · PWM LEDC · ADC1',
      wokwiBoard: 'board-esp32-s3-devkitc-1',
      i2c: { sda: '8', scl: '9' },
      workshopDefaults: {
        pir: '4',
        boya: '5',
        rele: '15',
        servo: '17',
        analog: '1',
        dht: '6',
        trig: '12',
        echo: '13',
        motor: '18',
      },
      workshopWiring: [
        {
          element: 'Sensor PIR (movimiento)',
          pin: 'GPIO 4',
          mode: 'Entrada digital (INPUT)',
          notes: 'Señal OUT a 3.3V cuando detecta movimiento.',
        },
        {
          element: 'Contacto magnético / Boya / Final de carrera',
          pin: 'GPIO 5',
          mode: 'INPUT_PULLUP (activo en BAJO)',
          notes: 'Conectar entre GPIO 5 y GND; sin resistencia externa.',
        },
        {
          element: 'Módulo Relé (actuador)',
          pin: 'GPIO 15',
          mode: 'Salida digital (OUTPUT)',
          notes: 'En reposo LOW / 0; se activa con HIGH / 1.',
        },
        {
          element: 'Servomotor SG90 (PWM 50 Hz)',
          pin: 'GPIO 17',
          mode: 'PWM LEDC (ledcAttach / duty_u16)',
          notes: 'Alimentar servo a 5V (VBUS/ext.) compartiendo GND.',
        },
        {
          element: 'Entrada analógica (potenciómetro / LDR)',
          pin: 'GPIO 1 (ADC1_CH0)',
          mode: 'ADC1 12 bits (0–4095)',
          notes: 'Pines ADC1 seguros (GPIO 1–10) compatibles con Wi-Fi.',
        },
        {
          element: 'Bus I2C (BME280, BH1750, MPU6050)',
          pin: 'SDA: GPIO 8 · SCL: GPIO 9',
          mode: 'Wire.begin(8, 9) / I2C(0)',
          notes: 'Usar siempre módulos de 3.3V o con adaptador.',
        },
      ],
      warnings: [
        'Evita GPIO 0, 45 y 46 (pines de arranque / strapping).',
        'Evita GPIO 19 y 20 (USB nativo D-/D+) y GPIO 26–37 (Flash / PSRAM internos).',
        'Todas las entradas digitales y analógicas trabajan a 3.3V máximo (nunca 5V directos).',
      ],
      digitalPins: [
        { pin: '4', label: 'GPIO 4 (PIR / ADC1)' },
        { pin: '5', label: 'GPIO 5 (Boya / ADC1)' },
        { pin: '15', label: 'GPIO 15 (Relé)' },
        { pin: '17', label: 'GPIO 17 (Servo SG90)' },
        { pin: '1', label: 'GPIO 1 (ADC1)' },
        { pin: '2', label: 'GPIO 2 (ADC1)' },
        { pin: '6', label: 'GPIO 6 (DHT22 / ADC1)' },
        { pin: '7', label: 'GPIO 7 (ADC1)' },
        { pin: '8', label: 'GPIO 8 (SDA / ADC1)' },
        { pin: '9', label: 'GPIO 9 (SCL / ADC1)' },
        { pin: '10', label: 'GPIO 10 (ADC1)' },
        { pin: '11', label: 'GPIO 11' },
        { pin: '12', label: 'GPIO 12 (TRIG)' },
        { pin: '13', label: 'GPIO 13 (ECHO)' },
        { pin: '14', label: 'GPIO 14' },
        { pin: '16', label: 'GPIO 16' },
        { pin: '18', label: 'GPIO 18 (Motor PWM)' },
        { pin: '21', label: 'GPIO 21' },
        { pin: '38', label: 'GPIO 38' },
        { pin: '39', label: 'GPIO 39' },
        { pin: '40', label: 'GPIO 40' },
        { pin: '41', label: 'GPIO 41' },
        { pin: '42', label: 'GPIO 42' },
      ],
      adcPins: [
        { pin: '1', label: 'GPIO 1 (ADC1_CH0)' },
        { pin: '2', label: 'GPIO 2 (ADC1_CH1)' },
        { pin: '4', label: 'GPIO 4 (ADC1_CH3)' },
        { pin: '5', label: 'GPIO 5 (ADC1_CH4)' },
        { pin: '6', label: 'GPIO 6 (ADC1_CH5)' },
        { pin: '7', label: 'GPIO 7 (ADC1_CH6)' },
        { pin: '8', label: 'GPIO 8 (ADC1_CH7)' },
        { pin: '9', label: 'GPIO 9 (ADC1_CH8)' },
        { pin: '10', label: 'GPIO 10 (ADC1_CH9)' },
      ],
      pwmPins: [
        { pin: '17', label: 'GPIO 17 (Servo SG90)' },
        { pin: '15', label: 'GPIO 15 (Relé / PWM)' },
        { pin: '18', label: 'GPIO 18 (Motor DC PWM)' },
        { pin: '4', label: 'GPIO 4' },
        { pin: '5', label: 'GPIO 5' },
        { pin: '1', label: 'GPIO 1' },
        { pin: '2', label: 'GPIO 2' },
        { pin: '6', label: 'GPIO 6' },
        { pin: '7', label: 'GPIO 7' },
        { pin: '8', label: 'GPIO 8' },
        { pin: '9', label: 'GPIO 9' },
        { pin: '10', label: 'GPIO 10' },
        { pin: '11', label: 'GPIO 11' },
        { pin: '12', label: 'GPIO 12' },
        { pin: '13', label: 'GPIO 13' },
        { pin: '14', label: 'GPIO 14' },
        { pin: '16', label: 'GPIO 16' },
        { pin: '21', label: 'GPIO 21' },
        { pin: '38', label: 'GPIO 38' },
        { pin: '39', label: 'GPIO 39' },
        { pin: '40', label: 'GPIO 40' },
        { pin: '41', label: 'GPIO 41' },
        { pin: '42', label: 'GPIO 42' },
      ],
      pinWarnings: {},
    },

    esp32c6: {
      id: 'esp32c6',
      label: 'ESP32-C6 (ESP32-C6-WROOM-1)',
      shortName: 'ESP32-C6-WROOM-1',
      badge: 'RISC-V · 3.3V · PWM LEDC · ADC1',
      wokwiBoard: 'board-esp32-c6-devkitc-1',
      i2c: { sda: '6', scl: '7' },
      workshopDefaults: {
        pir: '2',
        boya: '3',
        rele: '10',
        servo: '11',
        analog: '1',
        dht: '18',
        trig: '19',
        echo: '20',
        motor: '21',
      },
      workshopWiring: [
        {
          element: 'Sensor PIR (movimiento)',
          pin: 'GPIO 2',
          mode: 'Entrada digital (INPUT)',
          notes: 'Pin seguro en C6 (evita strapping GPIO 4/5).',
        },
        {
          element: 'Contacto magnético / Boya / Final de carrera',
          pin: 'GPIO 3',
          mode: 'INPUT_PULLUP (activo en BAJO)',
          notes: 'Conectar entre GPIO 3 y GND; sin resistencia externa.',
        },
        {
          element: 'Módulo Relé (actuador)',
          pin: 'GPIO 10',
          mode: 'Salida digital (OUTPUT)',
          notes: 'Pin limpio en C6; en reposo LOW / 0.',
        },
        {
          element: 'Servomotor SG90 (PWM 50 Hz)',
          pin: 'GPIO 11',
          mode: 'PWM LEDC (ledcAttach / duty_u16)',
          notes: 'No usar GPIO 17 en C6 porque es UART0 RX.',
        },
        {
          element: 'Entrada analógica (potenciómetro / LDR)',
          pin: 'GPIO 1 (ADC1_CH1)',
          mode: 'ADC1 12 bits (0–4095)',
          notes: 'ADC1 seguro en GPIO 0, 1, 2, 3, 6.',
        },
        {
          element: 'Bus I2C (BME280, BH1750, MPU6050)',
          pin: 'SDA: GPIO 6 · SCL: GPIO 7',
          mode: 'Wire.begin(6, 7) / I2C(0)',
          notes: 'Módulos alimentados a 3.3V.',
        },
      ],
      warnings: [
        'GPIO 16 (UART0 TX) y GPIO 17 (UART0 RX) están reservados para consola serie en ESP32-C6.',
        'GPIO 4, 5, 8, 9 y 15 son pines strapping: no conectar cargas que los fuercen al arrancar.',
        'GPIO 12 y 13 corresponden al USB JTAG interno; no usarlos como E/S general.',
      ],
      digitalPins: [
        { pin: '2', label: 'GPIO 2 (PIR / ADC1)' },
        { pin: '3', label: 'GPIO 3 (Boya / ADC1)' },
        { pin: '10', label: 'GPIO 10 (Relé)' },
        { pin: '11', label: 'GPIO 11 (Servo SG90)' },
        { pin: '0', label: 'GPIO 0 (ADC1)' },
        { pin: '1', label: 'GPIO 1 (ADC1)' },
        { pin: '6', label: 'GPIO 6 (SDA / ADC1)' },
        { pin: '7', label: 'GPIO 7 (SCL)' },
        { pin: '18', label: 'GPIO 18 (DHT22)' },
        { pin: '19', label: 'GPIO 19 (TRIG)' },
        { pin: '20', label: 'GPIO 20 (ECHO)' },
        { pin: '21', label: 'GPIO 21 (Motor PWM)' },
        { pin: '22', label: 'GPIO 22' },
        { pin: '23', label: 'GPIO 23' },
        { pin: '4', label: 'GPIO 4 (ADC1 · Strapping)' },
        { pin: '5', label: 'GPIO 5 (ADC1 · Strapping)' },
        { pin: '15', label: 'GPIO 15 (Strapping)' },
      ],
      adcPins: [
        { pin: '2', label: 'GPIO 2 (ADC1_CH2)' },
        { pin: '3', label: 'GPIO 3 (ADC1_CH3)' },
        { pin: '0', label: 'GPIO 0 (ADC1_CH0)' },
        { pin: '1', label: 'GPIO 1 (ADC1_CH1)' },
        { pin: '6', label: 'GPIO 6 (ADC1_CH6)' },
        { pin: '4', label: 'GPIO 4 (ADC1_CH4 · Strapping)' },
        { pin: '5', label: 'GPIO 5 (ADC1_CH5 · Strapping)' },
      ],
      pwmPins: [
        { pin: '11', label: 'GPIO 11 (Servo SG90)' },
        { pin: '10', label: 'GPIO 10 (Relé / PWM)' },
        { pin: '21', label: 'GPIO 21 (Motor DC PWM)' },
        { pin: '2', label: 'GPIO 2' },
        { pin: '3', label: 'GPIO 3' },
        { pin: '6', label: 'GPIO 6' },
        { pin: '7', label: 'GPIO 7' },
        { pin: '18', label: 'GPIO 18' },
        { pin: '19', label: 'GPIO 19' },
        { pin: '20', label: 'GPIO 20' },
        { pin: '22', label: 'GPIO 22' },
        { pin: '23', label: 'GPIO 23' },
        { pin: '4', label: 'GPIO 4 (Strapping)' },
        { pin: '5', label: 'GPIO 5 (Strapping)' },
        { pin: '15', label: 'GPIO 15 (Strapping)' },
      ],
      pinWarnings: {
        '16': 'GPIO 16 (UART0 TX en C6!)',
        '17': 'GPIO 17 (UART0 RX en C6!)',
      },
    },
  };

  let activeBoardId = 'esp32s3';

  const Boards = {
    getAll() {
      return Object.values(BOARDS);
    },

    getBoardById(id) {
      return BOARDS[id] || BOARDS.esp32s3;
    },

    getActiveBoard() {
      return BOARDS[activeBoardId] || BOARDS.esp32s3;
    },

    setActiveBoard(id) {
      if (BOARDS[id]) {
        activeBoardId = id;
      }
      return this.getActiveBoard();
    },

    getWorkshopDefault(role) {
      const board = this.getActiveBoard();
      return (board.workshopDefaults && board.workshopDefaults[role]) || board.digitalPins[0].pin;
    },

    /**
     * Genera opciones de desplegable para Blockly (`[label, value]`) y conserva
     * cualquier pin previamente seleccionado aunque cambie la placa.
     * @param {'digital'|'pwm'|'adc'} kind
     * @param {string} [currentValue]
     * @returns {Array<[string, string]>}
     */
    getDropdownOptions(kind, currentValue) {
      const board = this.getActiveBoard();
      const source =
        kind === 'adc'
          ? board.adcPins
          : kind === 'pwm'
          ? board.pwmPins
          : board.digitalPins;

      const options = source.map((item) => [item.label, item.pin]);

      if (currentValue !== undefined && currentValue !== null && currentValue !== '') {
        const valStr = String(currentValue);
        const exists = options.some((opt) => opt[1] === valStr);
        if (!exists) {
          const warnLabel =
            (board.pinWarnings && board.pinWarnings[valStr]) ||
            `GPIO ${valStr} (no estándar en ${board.shortName})`;
          options.unshift([warnLabel, valStr]);
        }
      }

      return options;
    },
  };

  LabBlocks.Utils = Utils;
  LabBlocks.Boards = Boards;
})(window);
