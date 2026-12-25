// SPDX-License-Identifier: AGPL-3.0-or-later
// Independent optional AVR build panel. No sketch leaves the browser.
(() => {
  const panel = document.getElementById('avr-panel');
  if (!panel) return;
  const button = panel.querySelector('button');
  const status = panel.querySelector('output');
  const details = panel.querySelector('pre');
  const editor = document.getElementById('sketch');
  const base = new URL('./', document.currentScript.src);
  const remote = 'https://shubin123.github.io/arduino-web/avr/';
  const onlineContext = location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (!onlineContext || !window.Worker || !window.WebAssembly) {
    button.disabled = true;
    status.textContent = 'Для сборки AVR откройте онлайн-версию. Учебная проверка и симуляция работают и офлайн.';
    return;
  }
  let worker = null;
  let timeout = null;
  let files;
  let building = false;
  function reset() {
    clearTimeout(timeout);
    button.disabled = false;
    building = false;
  }
  function stop() {
    if (worker) worker.terminate();
    worker = null;
    reset();
  }
  const get = async (url, json = false) => {
    const r = await fetch(url);
    if (!r.ok) throw new Error('Не удалось загрузить ' + new URL(url).pathname.split('/').pop() + ' (' + r.status + ')');
    return json ? r.json() : r.text();
  };
  function errorText(d) { return d.file + ':' + d.line + ':' + d.column + ' · ' + d.message; }
  editor.addEventListener('input', () => {
    if (building) stop();
    status.textContent = 'Код изменился. Для нового результата запустите сборку.';
    details.hidden = true;
  });
  button.addEventListener('click', async () => {
    const source = editor.value;
    if (source.length < 1 || source.length > 40000) {
      status.textContent = 'Введите скетч размером до 40 000 символов.';
      return;
    }
    const token = {};
    let id = (panel._job = token);
    button.disabled = true;
    building = true;
    details.hidden = true;
    status.textContent = 'Подготовка компилятора. Первый запуск загружает файлы инструментов.';
    try {
      files ??= Promise.all([
        get(new URL('manifest.json', base), true),
        get(new URL('afmotor/AFMotor.h', base)),
        get(new URL('afmotor/AFMotor.cpp', base))
      ]).catch((e) => { files = null; throw e; });
      const [manifest, h, cpp] = await files;
      if (panel._job !== id || !building || editor.value !== source) return;
      if (!worker) {
        worker = new Worker(new URL('compiler.worker.js', base), {type:'module'});
        worker.postMessage({type:'init',manifest,assetsBase:remote});
      }
      worker.onerror = () => {
        status.textContent = 'Не удалось запустить AVR-компилятор. Учебная проверка остаётся доступной.';
        stop();
      };
      timeout = setTimeout(() => {
        stop();
        status.textContent = 'Сборка не завершилась за 75 секунд. Проверьте подключение и повторите.';
      }, 75000);
      worker.onmessage = ({data}) => {
        if (panel._job !== id || !building) return;
        if (data.type === 'status') {
          status.textContent = 'Загрузка AVR-компилятора…';
        } else if (data.type === 'done') {
          const s = data.result.size;
          status.textContent = 'Скетч собран для Arduino Uno (ATmega328P).';
          const d = data.result.diagnostics || [];
          if (d.length) { details.hidden=false; details.textContent=d.map(errorText).join('\n'); }
          reset();
        } else if (data.type === 'failed') {
          const d = data.diagnostics || [];
          status.textContent = d.length ? 'AVR-компилятор не собрал скетч. Смотри строки ниже.' : 'Сборка не завершена: проверь код или подключение.';
          details.hidden=false;
          details.textContent=d.length ? d.map(errorText).join('\n') : data.message;
          reset();
        }
      };
      worker.postMessage({type:'build',id:1,request:{files:{'MotorLab.ino':source},sketchName:'MotorLab',boardId:'uno',libraries:[{name:'AFMotor',version:'1.0.1',files:{'AFMotor.h':h,'AFMotor.cpp':cpp}}]}});
    } catch (e) {
      if (panel._job !== id || !building) return;
      status.textContent = 'Не удалось загрузить компилятор. Симулятор работает без него.';
      details.hidden=false; details.textContent=e.message;
      stop();
    }
  });
})();
