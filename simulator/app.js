"use strict";

const examples = {
  starter: `#include <AFMotor.h>

AF_DCMotor motor1(1); // Левое колесо M1
AF_DCMotor motor3(3); // Правое колесо M3

const int PWM_TEST = 38;
const int TEST_MS = 500;

void stopBoth() {
  motor1.setSpeed(0);
  motor3.setSpeed(0);
  motor1.run(RELEASE);
  motor3.run(RELEASE);
}

void setup() {
  stopBoth();
  delay(2000);

  motor1.run(FORWARD);
  motor3.run(FORWARD);
  motor1.setSpeed(PWM_TEST);
  motor3.setSpeed(PWM_TEST);
  delay(TEST_MS);

  stopBoth();
}

void loop() {
}
`,
  reverse: `#include <AFMotor.h>

AF_DCMotor motor1(1);
AF_DCMotor motor3(3);

void setup() {
  motor1.setSpeed(135);
  motor3.setSpeed(135);
  motor1.run(FORWARD);
  motor3.run(FORWARD);
  delay(1300);

  motor1.run(RELEASE);
  motor3.run(RELEASE);
  delay(450);

  motor1.run(BACKWARD);
  motor3.run(BACKWARD);
  delay(900);

  motor1.run(RELEASE);
  motor3.run(RELEASE);
}

void loop() {}
`,
  arc: `#include <AFMotor.h>

AF_DCMotor motor1(1);
AF_DCMotor motor3(3);

void setup() {
  // 1. Прямо: одинаковые значения ШИМ.
  motor1.setSpeed(160);
  motor3.setSpeed(160);
  motor1.run(FORWARD);
  motor3.run(FORWARD);
  delay(1000);

  // 2. Дуга: замедляем только правое колесо.
  motor3.setSpeed(85);
  delay(1900);

  motor1.run(RELEASE);
  motor3.run(RELEASE);
}

void loop() {}
`,
  square: `#include <AFMotor.h>

AF_DCMotor motor1(1);
AF_DCMotor motor3(3);

void setup() {
  motor1.setSpeed(128);
  motor3.setSpeed(128);

  for (int i = 0; i < 4; i++) {
    motor1.run(FORWARD);
    motor3.run(FORWARD);
    delay(1700);

    // Для этой модели это поворот примерно на 90°.
    motor1.run(FORWARD);
    motor3.run(BACKWARD);
    delay(898);
  }

  motor1.run(RELEASE);
  motor3.run(RELEASE);
}

void loop() {}
`,
};

const $ = (id) => document.getElementById(id);
const code = $("sketch"), gutter = $("gutter"), mode = $("mode"), diagnostics = $("diagnostics");
const diagnosticText = $("diagnostic-text"), toError = $("to-error");
const pauseButton = $("pause"), field = $("field"), background = $("grid-bg");
const trace = $("trace"), robot = $("robot");
const base = { x: 360, y: 285, angle: 0 };
const timeScale = 1;
const maxWheelVelocity = 108; // screen units / second at full PWM
const trackWidth = 62; // virtual spacing between wheels
let chosenCode = examples.starter;
let errorLine = 0, errorColumn = 0;
let state = "ready";
let frame = 0, previousWall = null, program = null;
let pose, points, motion, time, eventIndex, lastPointAt, bounds;

code.value = chosenCode;

function formatSigned(value) {
  return value > 0 ? "+" + value : String(value).replace("-", "−");
}
function direction(value) {
  return value > 0 ? "вперёд" : value < 0 ? "назад" : "стоп";
}
function paintMotors(m1, m3) {
  $("m1").textContent = formatSigned(m1);
  $("m3").textContent = formatSigned(m3);
  $("m1-dir").textContent = direction(m1);
  $("m3-dir").textContent = direction(m3);
  $("wheel-left").setAttribute("fill", m1 === 0 ? "#4a8cc5" : "#8bc8ff");
  $("wheel-right").setAttribute("fill", m3 === 0 ? "#ae7041" : "#ffc18a");
}
function setMode(next) {
  state = next;
  mode.dataset.mode = next;
  mode.textContent = {ready:"Ожидание", running:"Выполняется", paused:"Пауза", done:"Завершено"}[next];
  pauseButton.disabled = next !== "running" && next !== "paused";
  pauseButton.textContent = next === "paused" ? "▶ Продолжить" : "Ⅱ Пауза";
}
function resetBoard() {
  cancelAnimationFrame(frame);
  frame = 0;
  previousWall = null;
  program = null;
  time = 0;
  eventIndex = 0;
  lastPointAt = 0;
  pose = {...base};
  points = [[base.x, base.y]];
  bounds = { minX: 0, minY: 0, maxX: 720, maxY: 440 };
  motion = {m1: 0, m3: 0};
  setMode("ready");
  $("time-total").textContent = "сек.";
  render();
}
function render() {
  const values = [bounds.minX, bounds.minY, bounds.maxX-bounds.minX, bounds.maxY-bounds.minY];
  field.setAttribute("viewBox", values.join(" "));
  ["x", "y", "width", "height"].forEach((key, index) => background.setAttribute(key, values[index]));
  robot.setAttribute("transform", "translate(" + pose.x.toFixed(2) + " " + pose.y.toFixed(2) + ") rotate(" + (pose.angle * 180/Math.PI).toFixed(2) + ")");
  const displayPoints = points.concat([[pose.x,pose.y]]);
  trace.setAttribute("points", displayPoints.map((pair) => pair.map((n) => n.toFixed(1)).join(",")).join(" "));
  paintMotors(motion.m1, motion.m3);
  $("time").textContent = (time/1000).toFixed(2);
}
function advance(dtMs) {
  const seconds = dtMs/1000;
  const left = motion.m1/255 * maxWheelVelocity;
  const right = motion.m3/255 * maxWheelVelocity;
  const velocity = (left+right)/2;
  const turn = (left-right)/trackWidth;
  const startAngle = pose.angle;
  const finish = startAngle + turn*seconds;

  if (Math.abs(turn) < 1e-8) {
    pose.x += velocity * seconds * Math.sin(startAngle);
    pose.y -= velocity * seconds * Math.cos(startAngle);
  } else {
    pose.x += velocity/turn * (Math.cos(startAngle)-Math.cos(finish));
    pose.y -= velocity/turn * (Math.sin(finish)-Math.sin(startAngle));
  }
  pose.angle = finish;
  if (pose.x - 52 < bounds.minX) bounds.minX = Math.floor((pose.x-52)/48)*48;
  if (pose.x + 52 > bounds.maxX) bounds.maxX = Math.ceil((pose.x+52)/48)*48;
  if (pose.y - 52 < bounds.minY) bounds.minY = Math.floor((pose.y-52)/48)*48;
  if (pose.y + 52 > bounds.maxY) bounds.maxY = Math.ceil((pose.y+52)/48)*48;
}
function applyEvents() {
  while (eventIndex < program.events.length && program.events[eventIndex].t <= time+1e-7) {
    const event = program.events[eventIndex++];
    motion.m1 = event.m1;
    motion.m3 = event.m3;
  }
}
function samplePath(force) {
  if (force || time-lastPointAt>=39.999) {
    const [x,y] = points[points.length-1];
    if (Math.hypot(pose.x-x,pose.y-y) >= 0.025) points.push([pose.x,pose.y]);
    lastPointAt = time;
  }
}
function advanceTo(target) {
  while (time + 1e-7 < target) {
    applyEvents();
    const nextEventTime = program.events[eventIndex]?.t ?? Infinity;
    const stop = Math.min(target, nextEventTime, Math.max(time+.01,lastPointAt+40));
    advance(stop-time);
    time = stop;
    samplePath(stop === nextEventTime);
  }
  applyEvents();
}
function tick(wall) {
  if (state !== "running") return;
  if (previousWall !== null) {
    const delta = Math.min(Math.max(0,wall-previousWall),100) * Number($("speed").value) * timeScale;
    const target = Math.min(program.durationMs, time+delta);
    advanceTo(target);
  }
  previousWall = wall;
  if (time >= program.durationMs-1e-7) {
    samplePath(true);
    motion = {m1:0,m3:0};
    setMode("done");
    render();
    frame = 0;
    previousWall = null;
    return;
  }
  render();
  frame = requestAnimationFrame(tick);
}
function updateGutter() {
  const oldScroll = code.scrollTop;
  const fragment = document.createDocumentFragment();
  for (let i=1,n=code.value.split("\n").length;i<=n;i++) {
    const node = document.createElement("div");
    node.textContent = String(i);
    if (errorLine === i) node.className = "bad-line";
    fragment.append(node);
  }
  gutter.replaceChildren(fragment);
  gutter.scrollTop = oldScroll;
}
function feedback(kind, text) {
  diagnostics.dataset.kind = kind;
  diagnosticText.textContent = text;
}
function clearError() {
  errorLine = 0;
  errorColumn = 0;
  toError.hidden = true;
  code.removeAttribute("aria-invalid");
  updateGutter();
}
function showError(error) {
  errorLine = Math.max(0, Number(error?.line) || 0);
  errorColumn = Math.max(1, Number(error?.column) || 1);
  const position = errorLine ? "Строка " + errorLine + ", столбец " + errorColumn + ". " : "";
  feedback("bad",position + (error?.message || "Не удалось проверить скетч."));
  toError.hidden = !errorLine;
  if(errorLine) code.setAttribute("aria-invalid","true");
  updateGutter();
}
function getProgram() {
  clearError();
  try {
    if (typeof globalThis.ArduinoSim?.compile !== "function") {
      throw new Error("Не найден compiler.js. Открой index.html рядом с остальными файлами распакованного архива.");
    }
    const result = globalThis.ArduinoSim.compile(code.value);
    const valid = Array.isArray(result?.events) && Number.isFinite(result.durationMs) &&
      result.durationMs >= 0 && result.events.every(({t,m1,m3},i,arr)=>
        Number.isFinite(t) && t >= 0 && t <= result.durationMs &&
        (!i || t >= arr[i-1].t) &&
        Number.isInteger(m1) && Number.isInteger(m3) && Math.abs(m1)<=255 && Math.abs(m3)<=255);
    if (!valid) throw new Error("Тренажёр получил некорректный план движения.");
    feedback("ok","Проверка пройдена. Длительность модели: "+(result.durationMs/1000).toFixed(2)+" сек.");
    return result;
  } catch(error) {
    showError(error);
    return null;
  }
}
function startProgram() {
  resetBoard();
  const result = getProgram();
  if (!result) return;
  program = result;
  $("time-total").textContent = "/ " + (program.durationMs/1000).toFixed(2) + " сек.";
  if (!program.durationMs) {
    setMode("done");
    feedback("ok","Проверка пройдена. Нет интервала движения: добавь delay() после команды запуска.");
    return;
  }
  applyEvents();
  setMode("running");
  render();
  frame = requestAnimationFrame(tick);
}

code.addEventListener("scroll",()=>{gutter.scrollTop=code.scrollTop});
code.addEventListener("input",()=>{
  resetBoard();
  clearError();
  feedback("","Код изменён. Проверь или запусти скетч.");
});
$("load-example").addEventListener("click",()=>{
  const selected = $("examples").value;
  if(!Object.hasOwn(examples,selected)) {
    feedback("","Выбери пример из списка.");
    return;
  }
  if(code.value !== chosenCode && !window.confirm("Заменить текущий код примером? Чтобы сохранить свою версию, сначала скачай .ino.")) return;
  chosenCode = examples[selected];
  code.value = chosenCode;
  code.scrollTop = 0;
  resetBoard();
  clearError();
  feedback("","Пример загружен. Можно проверить и запустить.");
  code.focus({preventScroll:true});
});
$("verify").addEventListener("click",()=>getProgram());
$("start").addEventListener("click",startProgram);
pauseButton.addEventListener("click",()=>{
  if(state==="running") {
    cancelAnimationFrame(frame);
    frame = 0;
    previousWall = null;
    setMode("paused");
  } else if(state==="paused") {
    previousWall = null;
    setMode("running");
    frame=requestAnimationFrame(tick);
  }
});
$("reset").addEventListener("click",()=>{
  resetBoard();
  feedback("","Полигон сброшен. Код сохранён в редакторе.");
});
toError.addEventListener("click",()=>{
  if(!errorLine)return;
  const lines=code.value.split("\n");
  const prefix=lines.slice(0,errorLine-1).reduce((sum,line)=>sum+line.length+1,0);
  const target=lines[errorLine-1]??"";
  const delta=Math.min(errorColumn-1,target.length);
  code.focus({preventScroll:true});
  code.setSelectionRange(prefix+delta,prefix+Math.min(target.length,delta+1));
  const lineHeight=parseFloat(getComputedStyle(code).lineHeight);
  code.scrollTop=Math.max(0,(errorLine-3)*lineHeight);
  gutter.scrollTop=code.scrollTop;
});
$("export").addEventListener("click",()=>{
  const url=URL.createObjectURL(new Blob([code.value],{type:"text/plain;charset=utf-8"}));
  const link=document.createElement("a");
  link.href=url;
  link.download="motor_lab.ino";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
});

resetBoard();
updateGutter();
