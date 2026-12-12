/**
 * FPBlocks - Visor lateral de código en tiempo real (C++ Arduino y MicroPython).
 * 1º CFGM IEA IES Justo Millan.
 */
(function (global) {
  'use strict';

  const FPBlocks = (global.FPBlocks = global.FPBlocks || {});
  FPBlocks.UI = FPBlocks.UI || {};

  let activeLang = 'cpp'; // 'cpp' | 'micropython'
  let generatedCode = { cpp: '', micropython: '' };
  let copyFeedbackTimer = null;
  let onLangChangeCallback = null;

  const els = {};

  function escapeHtml(text) {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  /**
   * Resaltado sintáctico ligero tokenizado por línea (sin dependencias externas).
   */
  function highlightLine(rawLine, lang) {
    const escaped = escapeHtml(rawLine);
    if (!escaped) return '&nbsp;';

    const tokens = [];
    const tokenRegex =
      lang === 'cpp'
        ? /("(?:\\.|[^"\\])*"|\/\/.*$|\b(?:const|int|float|unsigned|long|bool|void|if|else|return|true|false|HIGH|LOW|INPUT|INPUT_PULLUP|OUTPUT|Serial|Wire|DHT|DHT22|OneWire|DallasTemperature|Adafruit_BME280|pinMode|digitalRead|digitalWrite|analogRead|ledcAttach|ledcWrite|millis|delay|delayMicroseconds|pulseIn|constrain|map|String|uint32_t|uint16_t|uint8_t|int16_t)\b|^\s*#\s*[a-zA-Z]+(?:\s+&lt;[^&]+&gt;)?|\b\d+(?:\.\d+)?(?:UL|f|F)?\b)/g
        : /("(?:\\.|[^"\\])*"|#.*$|\b(?:from|import|def|if|else|elif|while|True|False|and|or|not|pass|return|int|str|round|max|min|print|Pin|PWM|ADC|I2C|time_pulse_us|time|dht|onewire|ds18x20|bme280)\b|\b\d+(?:\.\d+)?\b)/g;

    let lastIndex = 0;
    let match;
    while ((match = tokenRegex.exec(escaped)) !== null) {
      if (match.index > lastIndex) {
        tokens.push(escaped.slice(lastIndex, match.index));
      }
      const part = match[0];
      let cls = 'tok-kw';
      if (part.startsWith('"')) {
        cls = 'tok-str';
      } else if (part.startsWith('//') || (lang === 'micropython' && part.startsWith('#'))) {
        cls = 'tok-cmt';
      } else if (lang === 'cpp' && /^\s*#/.test(part)) {
        cls = 'tok-prep';
      } else if (/^\d/.test(part)) {
        cls = 'tok-num';
      } else if (
        /^(Serial|Wire|pinMode|digitalRead|digitalWrite|analogRead|ledcAttach|ledcWrite|millis|delay|delayMicroseconds|pulseIn|constrain|map|Pin|PWM|ADC|I2C|time_pulse_us|print|time|round|max|min|int|str)$/.test(
          part
        )
      ) {
        cls = 'tok-fn';
      } else if (/^(HIGH|LOW|INPUT|INPUT_PULLUP|OUTPUT|True|False|true|false|DHT22)$/.test(part)) {
        cls = 'tok-const';
      }
      tokens.push(`<span class="${cls}">${part}</span>`);
      lastIndex = tokenRegex.lastIndex;
    }

    if (lastIndex < escaped.length) {
      tokens.push(escaped.slice(lastIndex));
    }
    return tokens.join('');
  }

  function renderCode() {
    const code = generatedCode[activeLang] || '';
    const trimmedLines = code.replace(/\n$/, '').split('\n');

    if (els.codeOutput) {
      els.codeOutput.innerHTML = trimmedLines
        .map(
          (line, idx) =>
            `<span class="code-line"><span class="line-no">${idx + 1}</span><span class="line-src">${highlightLine(
              line,
              activeLang
            )}</span></span>`
        )
        .join('');
    }

    if (els.lineCount) {
      els.lineCount.textContent = `${trimmedLines.length} líneas`;
    }

    if (els.filenameBadge) {
      els.filenameBadge.textContent = activeLang === 'cpp' ? 'sketch.ino' : 'main.py';
    }

    if (els.wokwiHint) {
      els.wokwiHint.textContent =
        activeLang === 'cpp'
          ? 'Pégalo en sketch.ino (Wokwi Arduino ESP32)'
          : 'Pégalo en main.py (Wokwi MicroPython)';
    }

    if (els.tabButtons) {
      els.tabButtons.forEach((btn) => {
        const isActive = btn.dataset.lang === activeLang;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
        btn.setAttribute('tabindex', isActive ? '0' : '-1');
      });
    }

    if (els.tabPanel) {
      els.tabPanel.setAttribute(
        'aria-labelledby',
        activeLang === 'cpp' ? 'tab-lang-cpp' : 'tab-lang-micropython'
      );
    }
  }

  function showCopySuccess() {
    if (!els.copyBtn) return;
    const originalText = els.copyBtn.dataset.originalLabel || 'Copiar código';
    els.copyBtn.dataset.originalLabel = originalText;
    els.copyBtn.textContent = '¡Copiado!';
    els.copyBtn.classList.add('is-copied');

    if (typeof FPBlocks.announceStatus === 'function') {
      FPBlocks.announceStatus('Código copiado al portapapeles.');
    }

    if (copyFeedbackTimer) clearTimeout(copyFeedbackTimer);
    copyFeedbackTimer = setTimeout(() => {
      els.copyBtn.textContent = originalText;
      els.copyBtn.classList.remove('is-copied');
    }, 1800);
  }

  async function copyActiveCode() {
    const text = generatedCode[activeLang] || '';
    if (!text) return;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        showCopySuccess();
        return;
      }
    } catch (_) {
      // Fallback abajo
    }

    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand('copy');
      showCopySuccess();
    } finally {
      document.body.removeChild(area);
    }
  }

  function downloadActiveCode() {
    const text = generatedCode[activeLang] || '';
    const filename = activeLang === 'cpp' ? 'sketch.ino' : 'main.py';
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  FPBlocks.UI.CodePanel = {
    init(options) {
      onLangChangeCallback = options && typeof options.onLangChange === 'function' ? options.onLangChange : null;
      els.codeOutput = document.getElementById('code-output');
      els.lineCount = document.getElementById('code-lines');
      els.filenameBadge = document.getElementById('code-filename');
      els.wokwiHint = document.getElementById('wokwi-hint');
      els.copyBtn = document.getElementById('btn-copy');
      els.downloadBtn = document.getElementById('btn-download');
      els.warningsBox = document.getElementById('code-warnings');
      els.tabPanel = document.getElementById('code-tabpanel');
      els.tabButtons = Array.from(document.querySelectorAll('.code-tab'));

      const selectLang = (lang, focusTab) => {
        if (lang !== 'cpp' && lang !== 'micropython') return;
        const changed = activeLang !== lang;
        activeLang = lang;
        renderCode();
        if (focusTab) {
          const targetBtn = els.tabButtons.find((b) => b.dataset.lang === lang);
          if (targetBtn) targetBtn.focus();
        }
        if (changed && onLangChangeCallback) {
          onLangChangeCallback(activeLang);
        }
      };

      els.tabButtons.forEach((btn, idx) => {
        btn.addEventListener('click', () => {
          selectLang(btn.dataset.lang, false);
        });
        btn.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            const nextIdx = (idx + (e.key === 'ArrowRight' ? 1 : -1) + els.tabButtons.length) % els.tabButtons.length;
            selectLang(els.tabButtons[nextIdx].dataset.lang, true);
          }
        });
      });

      if (els.copyBtn) {
        els.copyBtn.addEventListener('click', copyActiveCode);
      }
      if (els.downloadBtn) {
        els.downloadBtn.addEventListener('click', downloadActiveCode);
      }
    },

    getActiveLang() {
      return activeLang;
    },

    setActiveLang(lang) {
      if (lang === 'cpp' || lang === 'micropython') {
        activeLang = lang;
        renderCode();
      }
    },

    update(cppCode, micropythonCode) {
      generatedCode.cpp = cppCode || '';
      generatedCode.micropython = micropythonCode || '';
      renderCode();
    },

    setWarnings(warnings) {
      if (!els.warningsBox) return;
      if (!warnings || warnings.length === 0) {
        els.warningsBox.hidden = true;
        els.warningsBox.replaceChildren();
        return;
      }
      const itemsHtml = warnings
        .map((w) => `<li>${escapeHtml(w.message)}</li>`)
        .join('');
      els.warningsBox.innerHTML = `
        <div class="code-warnings-title">⚠ Revisa estos avisos (${warnings.length}):</div>
        <ul>${itemsHtml}</ul>
      `;
      els.warningsBox.hidden = false;
    },

    getActiveCode() {
      return generatedCode[activeLang] || '';
    },

    getAllCode() {
      return { ...generatedCode };
    },
  };
})(window);
