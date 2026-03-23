'use strict';

// ── State ──────────────────────────────────────────────────────────────────
let currentInput = '0';
let pendingValue = null;
let pendingOp = null;
let justCalculated = false;
let inverseMode = false;
let angleMode = 'DEG'; // 'DEG' | 'RAD' | 'DMS'
let expressionStr = '';

// ── DOM refs ───────────────────────────────────────────────────────────────
const elResult = document.getElementById('result');
const elExpr   = document.getElementById('expression');
const elDmsResult = document.getElementById('dmsResult');
const elDmsInputs = document.getElementById('dmsInputs');
const elBtnInv = document.getElementById('btnInv');

// ── Angle helpers ──────────────────────────────────────────────────────────
function toRad(x) {
  if (angleMode === 'RAD') return x;
  return x * Math.PI / 180; // DEG or DMS (already converted to decimal deg)
}

function fromRad(x) {
  if (angleMode === 'RAD') return x;
  return x * 180 / Math.PI;
}

function dmsToDecimal(deg, min, sec) {
  const sign = deg < 0 ? -1 : 1;
  return sign * (Math.abs(deg) + min / 60 + sec / 3600);
}

function decimalToDms(decimal) {
  const sign = decimal < 0 ? -1 : 1;
  const abs = Math.abs(decimal);
  const d = Math.floor(abs);
  const mFrac = (abs - d) * 60;
  const m = Math.floor(mFrac);
  const s = (mFrac - m) * 60;
  const signStr = sign < 0 ? '-' : '';
  return `${signStr}${d}° ${m}′ ${s.toFixed(3)}″`;
}

// ── Display ────────────────────────────────────────────────────────────────
function updateDisplay() {
  elResult.textContent = currentInput;
  elExpr.textContent = expressionStr;

  const val = parseFloat(currentInput);
  if (angleMode === 'DMS' && !isNaN(val) && isFinite(val)) {
    elDmsResult.textContent = decimalToDms(val);
  } else {
    elDmsResult.textContent = '';
  }
}

// ── Angle mode ─────────────────────────────────────────────────────────────
function setAngleMode(mode) {
  angleMode = mode;
  ['Deg','Rad','Dms'].forEach(m => {
    document.getElementById('btn' + m).classList.toggle('active', m.toUpperCase() === mode);
  });
  if (mode === 'DMS') {
    elDmsInputs.classList.add('visible');
  } else {
    elDmsInputs.classList.remove('visible');
  }
  updateDisplay();
}

// ── Inverse toggle ─────────────────────────────────────────────────────────
const FN_LABELS = {
  sin: 'sin',  asin: 'asin',
  cos: 'cos',  acos: 'acos',
  tan: 'tan',  atan: 'atan',
  log: 'log',  pow10: '10ˣ',
  ln:  'ln',   exp:   'eˣ',
  sqrt: '√',   pow2:  'x²',
};

const INVERSE_MAP = {
  sin: 'asin', asin: 'sin',
  cos: 'acos', acos: 'cos',
  tan: 'atan', atan: 'tan',
  log: 'pow10', pow10: 'log',
  ln: 'exp',   exp: 'ln',
  sqrt: 'pow2', pow2: 'sqrt',
};

function toggleInverse() {
  inverseMode = !inverseMode;
  elBtnInv.classList.toggle('active', inverseMode);

  const btnMap = {
    sin: 'btnSin', cos: 'btnCos', tan: 'btnTan',
    log: 'btnLog', ln: 'btnLn', sqrt: 'btnSqrt',
  };

  Object.entries(btnMap).forEach(([fnName, btnId]) => {
    const btn = document.getElementById(btnId);
    const effectiveFn = inverseMode ? INVERSE_MAP[fnName] : fnName;
    btn.textContent = FN_LABELS[effectiveFn];
    btn.setAttribute('onclick', `applyFn('${effectiveFn}')`);
    btn.classList.toggle('inv-active', inverseMode);
  });
}

// ── Number / operator input ────────────────────────────────────────────────
function appendNum(digit) {
  if (justCalculated) {
    currentInput = digit;
    expressionStr = '';
    justCalculated = false;
  } else {
    currentInput = currentInput === '0' ? digit : currentInput + digit;
  }
  updateDisplay();
}

function appendDot() {
  if (justCalculated) { currentInput = '0.'; justCalculated = false; }
  else if (!currentInput.includes('.')) currentInput += '.';
  updateDisplay();
}

function appendOp(op) {
  justCalculated = false;
  const val = parseFloat(currentInput);
  if (pendingOp && pendingValue !== null) {
    const result = evalOp(pendingValue, op === '=' ? pendingOp : pendingOp, val);
    currentInput = fmt(result);
    expressionStr = `${fmt(result)} ${opSymbol(op)}`;
    pendingValue = result;
  } else {
    pendingValue = val;
    expressionStr = `${fmt(val)} ${opSymbol(op)}`;
  }
  pendingOp = op;
  justCalculated = true;
  updateDisplay();
}

function opSymbol(op) {
  return { '+': '+', '-': '−', '*': '×', '/': '÷' }[op] || op;
}

function evalOp(a, op, b) {
  switch(op) {
    case '+': return a + b;
    case '-': return a - b;
    case '*': return a * b;
    case '/': return b !== 0 ? a / b : NaN;
    default: return b;
  }
}

function calculate() {
  if (pendingOp === null || pendingValue === null) return;
  const b = parseFloat(currentInput);
  const result = evalOp(pendingValue, pendingOp, b);
  expressionStr = `${fmt(pendingValue)} ${opSymbol(pendingOp)} ${fmt(b)} =`;
  currentInput = fmt(result);
  pendingOp = null;
  pendingValue = null;
  justCalculated = true;
  updateDisplay();
}

// ── Scientific functions ───────────────────────────────────────────────────
function applyFn(fn) {
  let x = parseFloat(currentInput);
  if (isNaN(x)) return;
  let result;
  let label;

  switch(fn) {
    case 'sin':
      label = `sin(${currentInput}${angleSuffix()})`;
      result = Math.sin(toRad(x)); break;
    case 'cos':
      label = `cos(${currentInput}${angleSuffix()})`;
      result = Math.cos(toRad(x)); break;
    case 'tan':
      label = `tan(${currentInput}${angleSuffix()})`;
      result = Math.tan(toRad(x)); break;

    case 'asin':
      if (x < -1 || x > 1) { currentInput = 'Chyba'; updateDisplay(); return; }
      label = `asin(${currentInput})`;
      result = fromRad(Math.asin(x)); break;
    case 'acos':
      if (x < -1 || x > 1) { currentInput = 'Chyba'; updateDisplay(); return; }
      label = `acos(${currentInput})`;
      result = fromRad(Math.acos(x)); break;
    case 'atan':
      label = `atan(${currentInput})`;
      result = fromRad(Math.atan(x)); break;

    case 'log':
      if (x <= 0) { currentInput = 'Chyba'; updateDisplay(); return; }
      label = `log(${currentInput})`;
      result = Math.log10(x); break;
    case 'pow10':
      label = `10^(${currentInput})`;
      result = Math.pow(10, x); break;
    case 'ln':
      if (x <= 0) { currentInput = 'Chyba'; updateDisplay(); return; }
      label = `ln(${currentInput})`;
      result = Math.log(x); break;
    case 'exp':
      label = `e^(${currentInput})`;
      result = Math.exp(x); break;

    case 'sqrt':
      if (x < 0) { currentInput = 'Chyba'; updateDisplay(); return; }
      label = `√(${currentInput})`;
      result = Math.sqrt(x); break;
    case 'pow2':
      label = `(${currentInput})²`;
      result = x * x; break;
    case 'inv':
      if (x === 0) { currentInput = 'Chyba'; updateDisplay(); return; }
      label = `1/(${currentInput})`;
      result = 1 / x; break;

    default: return;
  }

  expressionStr = label + ' =';
  currentInput = fmt(result);
  justCalculated = true;
  updateDisplay();
}

function angleSuffix() {
  return angleMode === 'RAD' ? ' rad' : '°';
}

// ── DMS input apply ────────────────────────────────────────────────────────
function applyDms() {
  const d = parseFloat(document.getElementById('dmsDeg').value) || 0;
  const m = parseFloat(document.getElementById('dmsMin').value) || 0;
  const s = parseFloat(document.getElementById('dmsSec').value) || 0;
  const decimal = dmsToDecimal(d, m, s);
  currentInput = fmt(decimal);
  expressionStr = `${d}°${m}′${s}″ →`;
  justCalculated = false;
  updateDisplay();
}

// ── Editing ────────────────────────────────────────────────────────────────
function clearAll() {
  currentInput = '0';
  pendingValue = null;
  pendingOp = null;
  expressionStr = '';
  justCalculated = false;
  updateDisplay();
}

function clearEntry() {
  currentInput = '0';
  justCalculated = false;
  updateDisplay();
}

function backspace() {
  if (justCalculated || currentInput.length <= 1) {
    currentInput = '0';
  } else {
    currentInput = currentInput.slice(0, -1) || '0';
  }
  justCalculated = false;
  updateDisplay();
}

function toggleSign() {
  if (currentInput !== '0') {
    currentInput = currentInput.startsWith('-')
      ? currentInput.slice(1)
      : '-' + currentInput;
    updateDisplay();
  }
}

// ── Formatting ─────────────────────────────────────────────────────────────
function fmt(n) {
  if (!isFinite(n) || isNaN(n)) return 'Chyba';
  // avoid floating point noise
  const s = parseFloat(n.toPrecision(12)).toString();
  return s;
}

// ── Init ───────────────────────────────────────────────────────────────────
updateDisplay();
