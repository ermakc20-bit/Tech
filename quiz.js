/* Offline quiz + private, explicitly unofficial completion certificate. */
(() => {
  'use strict';
  const root = document.querySelector('[data-motor-quiz], #motor-quiz');
  if (!root || root.dataset.motorQuizMounted === 'true') return;
  root.dataset.motorQuizMounted = 'true';

  // Index of the correct option is zero-based. Explanations appear only after submission.
  const bank = [
    {
      topic: 'Ревизия платы',
      q: 'Какой драйвер подходит к скетчу с #include <AFMotor.h> и AF_DCMotor(1) без переделки?',
      options: ['Модуль L298N с выводами IN1–IN4', 'Motor Shield v1 на L293D, совместимый с AFMotor', 'Adafruit Motor Shield v2 с управлением по I²C', 'Одиночная микросхема L293D без обвязки'],
      correct: 1,
      why: 'AFMotor управляет разводкой Motor Shield v1. Другие драйверы требуют своей схемы подключения или библиотеки.'
    },
    {
      topic: 'Выходы M1 и M3',
      q: 'К каким клеммам подключить два коллекторных DC-мотора для объектов AF_DCMotor(1) и AF_DCMotor(3)?',
      options: ['К цифровым выводам Uno D1 и D3', 'Оба мотора к M1', 'Моторы к M1 и M2: номер 3 задаёт скорость', 'Первый к паре клемм M1, второй к паре M3'],
      correct: 3,
      why: 'Число в AF_DCMotor обозначает канал шилда. Каждый DC-мотор подключается двумя проводами к одной паре клемм.'
    },
    {
      topic: 'Раздельное питание',
      q: 'Arduino Uno питается по USB, а моторы получают питание от отдельного подходящего DC-источника. Что сделать с силовым входом и перемычкой PWR на шилде v1?',
      options: ['При отключённом питании снять PWR и подключить DC к EXT_PWR по маркировке +/−', 'Подключить DC к EXT_PWR и оставить PWR установленной', 'Подключить питание вместо одного из моторов к M3', 'Подать питание моторов через контакт D3 на Uno'],
      correct: 0,
      why: 'При раздельном питании снятая PWR отделяет силовое питание моторов от питания Arduino через VIN. Для EXT_PWR важна полярность.'
    },
    {
      topic: 'ШИМ и скорость',
      q: 'Что означает motor3.setSpeed(128) в библиотеке AFMotor?',
      options: ['Частота вращения точно 128 об/мин', 'Напряжение на моторе всегда ровно 5 В', 'Заполнение ШИМ около половины, а обороты зависят от мотора, питания и нагрузки', 'Длительность вращения 128 мс'],
      correct: 2,
      why: 'Диапазон setSpeed — 0–255. Это управление мощностью через ШИМ, а не датчик оборотов и не таймер.'
    },
    {
      topic: 'Два мотора одновременно',
      q: 'Оба мотора уже настроены через setSpeed(). Как запустить их почти одновременно и дать поработать 1 секунду?',
      options: ['m1.run(FORWARD); delay(1000); m3.run(FORWARD);', 'm1.run(FORWARD); m3.run(FORWARD); delay(1000);', 'delay(1000); m1.setSpeed(0); m3.setSpeed(0);', 'Сперва обязательно запустить m1 в setup(), а m3 — только при следующем loop()'],
      correct: 1,
      why: 'Вызовы следуют друг за другом с очень малой паузой. После второго вызова оба канала работают во время delay().'
    },
    {
      topic: 'Остановка',
      q: 'После команды motor1.run(RELEASE) поднятое колесо ещё немного крутится. Что произошло?',
      options: ['Драйвер оставил тягу, но уменьшил её вдвое', 'Код принудительно включил задний ход', 'Драйвер всегда мгновенно тормозит, поэтому шилд точно неисправен', 'Привод отпущен, колесо может докрутиться по инерции'],
      correct: 3,
      why: 'RELEASE снимает команду на привод. Это не гарантия мгновенной механической остановки.'
    },
    {
      topic: 'Направление движения',
      q: 'Два мотора стоят зеркально. При FORWARD на обоих робот вместо прямой езды крутится на месте. Как исправить?',
      options: ['На поднятых колёсах проверить стороны и инвертировать направление только одного мотора в коде', 'Поменять FORWARD на BACKWARD сразу у обоих', 'Повысить PWM на обоих до 255', 'Переподключить полярность питания EXT_PWR при включённом питании'],
      correct: 0,
      why: 'FORWARD задаёт электрическое направление канала, а не движение всего шасси. В зеркальной установке одной стороне может понадобиться BACKWARD.'
    },
    {
      topic: 'Один проезд без повторения',
      q: 'Хочется один раз проехать после включения, остановиться и не повторять движение. Где разместить последовательность «запуск → ожидание → RELEASE обоих моторов»?',
      options: ['В начале loop(), после остановки оставить loop() как есть', 'Достаточно по одному setSpeed() в loop(), run не нужен', 'В setup(), а loop() оставить пустым', 'В обработчике Serial.println(), тогда он выполнится ровно один раз'],
      correct: 2,
      why: 'setup() выполняется один раз после старта или сброса. Пустой loop() не выдаёт повторных команд движения.'
    },
    {
      topic: 'Диагностика питания',
      q: 'На установленном шилде учебный тест работает, но при одновременном запуске двух моторов Uno перезапускается. С чего начать?',
      options: ['Держать оба мотора под полной нагрузкой, пока плата не прогреется', 'Остановить опыт; проверить питание при пуске, перемычку, контакты и соответствие пускового тока возможностям источника и драйвера', 'Поставить источник с произвольно большим напряжением', 'Убрать все паузы из скетча и сразу изменить частоту ШИМ'],
      correct: 1,
      why: 'Пусковой ток выше тока холостого хода и может вызвать просадку питания. Сначала безопасно остановите опыт и устраните электрическую причину.'
    },
    {
      topic: 'Подготовка стенда',
      q: 'Как безопаснее провести первое включение после сборки стенда M1/M3?',
      options: ['Сразу поставить робота на пол и включить оба мотора на максимум', 'Удерживать колесо рукой во время запуска, чтобы оценить силу', 'Подключать или переставлять провода, пока питание включено', 'Проверить монтаж при выключенном питании, поднять колёса и дать короткий тест на умеренном PWM'],
      correct: 3,
      why: 'Проверка без движения по столу уменьшает риск короткого замыкания, падения и случайного касания движущихся деталей.'
    }
  ];
  const passAt = Math.ceil(bank.length * 0.8);
  const el = (tag, cls, value) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (value !== undefined) n.textContent = value;
    return n;
  };
  const button = (label, cls, type = 'button') => {
    const b = el('button', cls, label);
    b.type = type;
    return b;
  };
  const track = el('div', 'mq-head');
  const label = el('p', 'mq-eyebrow', 'Проверка знаний');
  const summary = el('p', 'mq-intro', 'Выберите один вариант в каждом вопросе. Для сертификата нужно не менее 8 правильных ответов из 10.');
  const progress = el('progress', 'mq-progress');
  progress.max = bank.length;
  progress.value = 0;
  progress.setAttribute('aria-label', 'Отвечено вопросов');
  const progressText = el('p', 'mq-progress-text', 'Отвечено: 0 из 10');
  progressText.setAttribute('aria-live', 'polite');
  track.append(label, summary, progress, progressText);
  root.append(track);
  const form = el('form', 'mq-form');
  form.noValidate = true;
  const questionGrid = el('div', 'mq-grid');
  const response = el('p', 'mq-result');
  response.tabIndex = -1;
  response.setAttribute('role', 'status');
  response.setAttribute('aria-live', 'polite');
  response.hidden = true;
  const submit = button('Проверить ответы', 'mq-btn mq-primary', 'submit');
  const retry = button('Пройти заново', 'mq-btn mq-secondary');
  retry.hidden = true;
  const foot = el('div', 'mq-actions');
  foot.append(submit, retry);
  const certificate = el('section', 'mq-certificate');
  certificate.hidden = true;
  const certHeading = el('h3', 'mq-cert-title', 'Ваш учебный сертификат');
  const certIntro = el('p', 'mq-note', 'Укажите имя так, как оно должно быть напечатано. Имя и ответы не передаются и не сохраняются сайтом.');
  const nameLabel = el('label', 'mq-name-label', 'Имя для сертификата');
  nameLabel.htmlFor = 'mq-name';
  const nameInput = el('input', 'mq-name');
  nameInput.type = 'text';
  nameInput.id = 'mq-name';
  nameInput.maxLength = 70;
  nameInput.autocomplete = 'off';
  nameInput.placeholder = 'Например, Анна Иванова';
  nameInput.setAttribute('aria-describedby', 'mq-name-note');
  certIntro.id = 'mq-name-note';
  const certError = el('p', 'mq-certificate-error');
  certError.setAttribute('role', 'alert');
  certError.id = 'mq-name-error';
  const create = button('Создать сертификат', 'mq-btn mq-primary');
  const createRow = el('div', 'mq-name-row');
  createRow.append(nameInput, create);
  const preview = el('div', 'mq-cert-preview');
  preview.hidden = true;
  const save = button('Скачать SVG', 'mq-btn mq-secondary');
  const print = button('Печать / сохранить PDF', 'mq-btn mq-primary');
  const exportRow = el('div', 'mq-actions');
  exportRow.append(print, save);
  exportRow.hidden = true;
  certificate.append(certHeading, certIntro, nameLabel, createRow, certError, preview, exportRow);
  form.append(questionGrid, foot, response);
  root.append(form, certificate);
  let score = null;
  let awarded = null;

  const cards = bank.map((item, index) => {
    const field = el('fieldset', 'mq-card');
    const legend = el('legend', 'mq-legend', (index + 1) + '. ' + item.q);
    const topic = el('p', 'mq-topic', item.topic);
    const choices = el('div', 'mq-options');
    const radios = item.options.map((v, j) => {
      const row = el('label', 'mq-option');
      const radio = el('input');
      radio.type = 'radio';
      radio.value = String(j);
      radio.name = 'mq-question-' + index;
      row.append(radio, el('span', 'mq-option-text', v));
      choices.append(row);
      return radio;
    });
    const advice = el('p', 'mq-advice');
    advice.hidden = true;
    advice.id = 'mq-advice-' + index;
    field.setAttribute('aria-describedby', advice.id);
    field.append(legend, topic, choices, advice);
    questionGrid.append(field);
    return { field, radios, advice };
  });
  const selected = () => cards.map(c => c.radios.findIndex(r => r.checked));
  const drawProgress = () => {
    const count = selected().filter(n => n !== -1).length;
    progress.value = count;
    progressText.textContent = 'Отвечено: ' + count + ' из ' + bank.length;
  };
  const clearAward = () => {
    awarded = null;
    preview.replaceChildren();
    preview.hidden = true;
    exportRow.hidden = true;
  };
  form.addEventListener('change', () => {
    drawProgress();
    if (score === null) response.hidden = true;
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (score !== null) return;
    const values = selected();
    const missing = values.indexOf(-1);
    response.hidden = false;
    if (missing !== -1) {
      response.dataset.state = 'error';
      response.textContent = 'Сначала ответьте на все вопросы. Следующий пропущенный: № ' + (missing + 1) + '.';
      cards[missing].radios[0].focus();
      return;
    }
    score = 0;
    cards.forEach((card, index) => {
      const question = bank[index];
      const isCorrect = values[index] === question.correct;
      if (isCorrect) score += 1;
      card.advice.hidden = false;
      card.advice.textContent = (isCorrect ? 'Верно. ' : 'Неверно. Правильный ответ: «' + question.options[question.correct] + '». ') + question.why;
      card.field.dataset.state = isCorrect ? 'correct' : 'error';
      card.radios[question.correct].parentElement.classList.add('mq-option-correct');
      if (!isCorrect) card.radios[values[index]].parentElement.classList.add('mq-option-error');
      card.field.disabled = true;
    });
    const passed = score >= passAt;
    response.dataset.state = passed ? 'correct' : 'error';
    response.textContent = passed
      ? 'Результат: ' + score + ' из ' + bank.length + '. Тест пройден. Ниже можно создать учебный сертификат.'
      : 'Результат: ' + score + ' из ' + bank.length + '. Для сертификата нужно ' + passAt + ' из ' + bank.length + '. Прочитайте пояснения и повторите тест.';
    submit.hidden = true;
    retry.hidden = false;
    certificate.hidden = !passed;
    response.focus();
  });
  retry.addEventListener('click', () => {
    score = null;
    form.reset();
    cards.forEach(({ field, advice, radios }) => {
      field.disabled = false;
      delete field.dataset.state;
      advice.hidden = true;
      advice.textContent = '';
      radios.forEach(radio => radio.parentElement.classList.remove('mq-option-correct', 'mq-option-error'));
    });
    submit.hidden = false;
    retry.hidden = true;
    response.hidden = true;
    response.textContent = '';
    nameInput.value = '';
    clearNameError();
    clearAward();
    certificate.hidden = true;
    drawProgress();
    cards[0].radios[0].focus();
  });

  function clearNameError() {
    certError.textContent = '';
    nameInput.removeAttribute('aria-invalid');
    nameInput.setAttribute('aria-describedby', 'mq-name-note');
  }
  nameInput.addEventListener('input', () => {
    clearNameError();
    if (awarded) clearAward();
  });
  nameInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); create.click(); }
  });

  function svgCertificate(name, points) {
    const NS = 'http://www.w3.org/2000/svg';
    const make = (tag, attributes, content) => {
      const n = document.createElementNS(NS, tag);
      Object.entries(attributes).forEach(([k, v]) => n.setAttribute(k, v));
      if (content !== undefined) n.textContent = content;
      return n;
    };
    const svg = make('svg', { viewBox: '0 0 1000 680', width: '1000', height: '680', role: 'img', 'aria-label': 'Учебный сертификат: ' + name });
    const rect = (x, y, width, height, fill, rest = {}) => make('rect', { x, y, width, height, fill, ...rest });
    const path = (d, stroke) => make('path', { d, fill: 'none', stroke, 'stroke-width': '4', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    const line = (y, fill, size, txt, extras = {}) => make('text', { x: 500, y, fill, 'font-size': size, 'font-family': 'Arial, DejaVu Sans, sans-serif', 'text-anchor': 'middle', ...extras }, txt);
    const nameSize = Math.min(51, Math.floor(850 / (Math.max(1, Array.from(name).length) * 0.76)));
    const date = new Intl.DateTimeFormat('ru-RU', {day:'2-digit', month:'long', year:'numeric'}).format(new Date());
    svg.append(
      make('title', {}, 'Учебный сертификат: ' + name),
      rect(0, 0, 1000, 680, '#f4f9fa'),
      rect(24, 24, 952, 632, 'none', { stroke: '#0a6d75', 'stroke-width': 3, rx: 12 }),
      rect(41, 41, 918, 598, 'none', { stroke: '#a9c5cb', 'stroke-width': 1, rx: 8 }),
      path('M60 140 H86 V98 H127 V61 M940 140 H914 V98 H873 V61 M60 540 H86 V582 H127 V619 M940 540 H914 V582 H873 V619', '#84adb5'),
      line(108, '#155861', 18, 'ПРАКТИКУМ ПО РОБОТОТЕХНИКЕ', { 'font-weight': 700, 'letter-spacing': 2 }),
      path('M458 156 H476 V143 H494 V156 H512 V143 H530 V156 H542', '#208c8f'),
      line(223, '#152835', 45, 'Учебный сертификат', { 'font-weight': 700 }),
      line(280, '#455f6b', 22, 'Выдан за успешное прохождение итогового теста'),
      line(361, '#1a4858', nameSize, name, { 'font-weight': 700 }),
      path('M150 390 H850', '#a8c9cd'),
      line(449, '#223947', 28, 'Arduino Uno и Motor Shield L293D v1', { 'font-weight': 700 }),
      line(501, '#344f5c', 22, 'Результат: ' + points + '/' + bank.length + '  ·  ' + date),
      line(594, '#536772', 18, 'Неофициальное подтверждение прохождения учебного теста')
    );
    return svg;
  }
  create.addEventListener('click', () => {
    if (score === null || score < passAt) return;
    const name = nameInput.value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').trim().replace(/\s+/g, ' ');
    if (name.length === 0 || !/\p{L}/u.test(name)) {
      certError.textContent = 'Введите имя, содержащее хотя бы одну букву.';
      nameInput.setAttribute('aria-invalid', 'true');
      nameInput.setAttribute('aria-describedby', 'mq-name-note mq-name-error');
      nameInput.focus();
      return;
    }
    clearNameError();
    awarded = svgCertificate(name, score);
    preview.replaceChildren(awarded);
    preview.hidden = false;
    exportRow.hidden = false;
    save.focus();
  });
  save.addEventListener('click', () => {
    if (!awarded) return;
    const file = new Blob([new XMLSerializer().serializeToString(awarded)], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const link = el('a');
    link.download = 'arduino-motor-shield-certificate.svg';
    link.href = url;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  });
  print.addEventListener('click', () => {
    if (!awarded) return;
    const layout = el('div', 'mq-print');
    layout.append(awarded.cloneNode(true));
    document.body.append(layout);
    const cleanup = () => { layout.remove(); document.body.classList.remove('mq-printing'); };
    document.body.classList.add('mq-printing');
    window.addEventListener('afterprint', cleanup, { once: true });
    try { window.print(); } catch { cleanup(); }
  });
})();
