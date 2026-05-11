// static/js/heap-visualizer.js
// Interactive Min-Heap Visualizer — Vanilla JS + Canvas API

class HeapVisualizer {

  constructor(canvasId, options) {
    if (options === undefined) {
      options = {};
    }

    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) {
      console.error('HeapVisualizer: canvas with id "' + canvasId + '" not found');
      return;
    }
    this.ctx = this.canvas.getContext('2d');

    var dpr = window.devicePixelRatio || 1;
    var rect = this.canvas.getBoundingClientRect();
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.scale(dpr, dpr);
    this.width = rect.width;
    this.height = rect.height;

    this.maxLevels = options.maxLevels || 5;
    this.capacity = Math.pow(2, this.maxLevels) - 1;

    this.layout = {
      treeTopY: options.treeTopY || 0.08,
      treeBottomY: options.treeBottomY || 0.62,
      arrayTopY: options.arrayTopY || 0.72,
      arrayBottomY: options.arrayBottomY || 0.88,
      nodeRadius: options.nodeRadius || 20,
      arrayCellWidth: options.arrayCellWidth || 52,
      arrayCellHeight: options.arrayCellHeight || 40,
      fontSize: options.fontSize || 14,
      smallFontSize: options.smallFontSize || 11,
    };

    var c = options.colors || {};
    this.colors = {
      background:          c.background || '#0d1117',
      nodeFill:            c.nodeFill || '#161b22',
      nodeStroke:          c.nodeStroke || '#30363d',
      nodeText:            c.nodeText || '#e6edf3',
      edgeLine:            c.edgeLine || '#21262d',
      highlightCompare:    c.highlightCompare || '#d2991d',
      highlightSwap:       c.highlightSwap || '#f85149',
      highlightComplete:   c.highlightComplete || '#3fb950',
      arrayCellFill:       c.arrayCellFill || '#161b22',
      arrayCellStroke:     c.arrayCellStroke || '#30363d',
      arrayIndexText:      c.arrayIndexText || '#8b949e',
      arrayValueText:      c.arrayValueText || '#e6edf3',
    };

    this.heap = options.initialHeap ? options.initialHeap.slice() : [];
    this.animationQueue = [];
    this.currentStep = 0;
    this.totalSteps = 0;
    this.isAnimating = false;
    this.playMode = 'auto';
    this.speedMultiplier = 1.0;
    this.highlightedIndices = [];
    this.highlightColor = null;
    this.operationCompleted = false;

    this.bindControls(options.controlsSelector || '#heap-controls');
    this.draw();
  }

  // ============================================================
  // DRAWING
  // ============================================================

  draw() {
    var ctx = this.ctx;
    ctx.fillStyle = this.colors.background;
    ctx.fillRect(0, 0, this.width, this.height);
    this.drawEdges();
    this.drawNodes();
    this.drawArray();
    this.drawHighlights();
  }

  drawEdges() {
    for (var i = 0; i < this.heap.length; i++) {
      var left = 2 * i + 1, right = 2 * i + 2;
      if (left < this.heap.length) this.drawLine(i, left);
      if (right < this.heap.length) this.drawLine(i, right);
    }
  }

  drawLine(fromIdx, toIdx) {
    var from = this.getNodePosition(fromIdx);
    var to = this.getNodePosition(toIdx);
    var ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.strokeStyle = this.colors.edgeLine;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  drawNodes() {
    var ctx = this.ctx, r = this.layout.nodeRadius;
    for (var i = 0; i < this.heap.length; i++) {
      var pos = this.getNodePosition(i);
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r, 0, 2 * Math.PI);
      ctx.fillStyle = this.colors.nodeFill;
      ctx.fill();
      ctx.strokeStyle = this.colors.nodeStroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = this.colors.nodeText;
      ctx.font = this.layout.fontSize + 'px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.heap[i], pos.x, pos.y);
    }
  }

  drawArray() {
    var ctx = this.ctx, n = this.heap.length;
    if (n === 0) return;
    var maxW = this.width * 0.85;
    var cellW = Math.min(this.layout.arrayCellWidth, Math.floor(maxW / n));
    var cellH = this.layout.arrayCellHeight;
    var startX = (this.width - n * cellW) / 2;
    var y = this.height * this.layout.arrayTopY;
    for (var i = 0; i < n; i++) {
      var x = startX + i * cellW;
      ctx.fillStyle = this.colors.arrayCellFill;
      ctx.fillRect(x, y, cellW, cellH);
      ctx.strokeStyle = this.colors.arrayCellStroke;
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, cellW, cellH);
      ctx.fillStyle = this.colors.arrayIndexText;
      ctx.font = this.layout.smallFontSize + 'px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(i, x + cellW / 2, y - 4);
      ctx.fillStyle = this.colors.arrayValueText;
      ctx.font = this.layout.fontSize + 'px JetBrains Mono, monospace';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.heap[i], x + cellW / 2, y + cellH / 2);
    }
  }

  drawHighlights() {
    if (this.highlightedIndices.length === 0) return;
    var ctx = this.ctx, r = this.layout.nodeRadius + 4;
    for (var i = 0; i < this.highlightedIndices.length; i++) {
      var pos = this.getNodePosition(this.highlightedIndices[i]);
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r, 0, 2 * Math.PI);
      ctx.strokeStyle = this.highlightColor || this.colors.highlightCompare;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  getNodePosition(index) {
    var level = Math.floor(Math.log2(index + 1));
    var nodesAtLevel = Math.pow(2, level);
    var position = index - (nodesAtLevel - 1);
    var treeTop = this.height * this.layout.treeTopY;
    var treeBottom = this.height * this.layout.treeBottomY;
    var spacing = (treeBottom - treeTop) / (this.maxLevels - 1 || 1);
    var y = treeTop + level * spacing;
    var levelW = this.width * 0.85;
    var left = (this.width - levelW) / 2;
    var slotW = levelW / nodesAtLevel;
    var x = left + (position + 0.5) * slotW;
    return { x: x, y: y };
  }

  // ============================================================
  // CONTROLS
  // ============================================================

  bindControls(selector) {
    this.controlsEl = document.querySelector(selector);
    if (!this.controlsEl) return;

    this.btnInsert   = this.controlsEl.querySelector('#btn-insert');
    this.btnExtract  = this.controlsEl.querySelector('#btn-extract');
    this.btnStep     = this.controlsEl.querySelector('#btn-step');
    this.btnReset    = this.controlsEl.querySelector('#btn-reset');
    this.inputValue  = this.controlsEl.querySelector('#heap-value');
    this.statusEl    = this.controlsEl.querySelector('#heap-status');
    this.stepCounterEl = this.controlsEl.querySelector('#heap-step-counter');
    this.btnSpeed05  = this.controlsEl.querySelector('#btn-speed-05');
    this.btnSpeed1   = this.controlsEl.querySelector('#btn-speed-1');
    this.btnSpeed2   = this.controlsEl.querySelector('#btn-speed-2');
    this.btnModeAuto   = this.controlsEl.querySelector('#btn-mode-auto');
    this.btnModeManual = this.controlsEl.querySelector('#btn-mode-manual');

    var self = this;

    if (this.btnInsert) {
      this.btnInsert.addEventListener('click', function() {
        var val = parseInt(self.inputValue.value);
        if (isNaN(val)) { self.setStatus('Enter a number'); return; }
        self.inputValue.value = '';
        self.insert(val);
      });
    }

    if (this.btnExtract) {
      this.btnExtract.addEventListener('click', function() { self.extractMin(); });
    }

    // FIXED: Next Step handler — checks completion condition properly
    if (this.btnStep) {
      this.btnStep.addEventListener('click', function() {
        if (self.operationCompleted) {
          self.setStatus('Operation already complete. Insert or extract to start a new one.');
          return;
        }
        if (self.animationQueue.length === 0) {
          self.setStatus('No operation in progress. Insert a value or extract min first.');
          return;
        }
        if (self.currentStep >= self.animationQueue.length) {
          // We're past the last step — finalize
          self.finishOperation();
          return;
        }
        if (self.playMode === 'auto') {
          self.setMode('manual');
        }
        self.isAnimating = true;
        self.processNextStep();
      });
    }

    if (this.btnReset) {
      this.btnReset.addEventListener('click', function() { self.reset(); });
    }

    if (this.btnSpeed05) this.btnSpeed05.addEventListener('click', function() { self.setSpeed(0.5); });
    if (this.btnSpeed1)  this.btnSpeed1.addEventListener('click', function() { self.setSpeed(1.0); });
    if (this.btnSpeed2)  this.btnSpeed2.addEventListener('click', function() { self.setSpeed(2.0); });
    if (this.btnModeAuto)   this.btnModeAuto.addEventListener('click', function() { self.setMode('auto'); });
    if (this.btnModeManual) this.btnModeManual.addEventListener('click', function() { self.setMode('manual'); });

    if (this.inputValue) {
      this.inputValue.addEventListener('keydown', function(e) {
        if (e.key === 'Enter') {
          var val = parseInt(self.inputValue.value);
          if (!isNaN(val)) { self.inputValue.value = ''; self.insert(val); }
        }
      });
    }

    this.enableButtons();
    this.updateSpeedButtons();
    this.updateModeButtons();
  }

  setSpeed(m) { this.speedMultiplier = m; this.updateSpeedButtons(); }
  setMode(m)  { this.playMode = m; this.updateModeButtons(); }

  updateSpeedButtons() {
    var A = '#1f6feb', I = '#21262d';
    if (this.btnSpeed05) this.btnSpeed05.style.background = (this.speedMultiplier === 0.5) ? A : I;
    if (this.btnSpeed1)  this.btnSpeed1.style.background  = (this.speedMultiplier === 1.0) ? A : I;
    if (this.btnSpeed2)  this.btnSpeed2.style.background  = (this.speedMultiplier === 2.0) ? A : I;
  }

  updateModeButtons() {
    var A = '#1f6feb', I = '#21262d';
    if (this.btnModeAuto)   this.btnModeAuto.style.background   = (this.playMode === 'auto') ? A : I;
    if (this.btnModeManual) this.btnModeManual.style.background = (this.playMode === 'manual') ? A : I;
    if (this.btnStep) {
      if (this.playMode === 'manual' && this.isAnimating && !this.operationCompleted) {
        this.btnStep.style.opacity = '1';
        this.btnStep.disabled = false;
      } else if (this.playMode === 'manual') {
        this.btnStep.style.opacity = '0.5';
      } else {
        this.btnStep.style.opacity = '0.5';
      }
    }
  }

  // ============================================================
  // HEAP OPERATIONS
  // ============================================================

  insert(value) {
    if (this.heap.length >= this.capacity) { this.setStatus('Heap full (max ' + this.capacity + ')'); return; }
    if (this.isAnimating) return;

    this.heap.push(value);
    var idx = this.heap.length - 1;
    this.animationQueue = [];
    this.buildBubbleUpSteps(idx);
    this.totalSteps = this.animationQueue.length;
    this.currentStep = 0;
    this.operationCompleted = false;
    this.isAnimating = true;

    if (this.playMode === 'auto') {
      this.processNextStep();
    } else {
      this.highlightedIndices = [idx];
      this.highlightColor = this.colors.highlightCompare;
      this.draw();
      this.setStatus('Value ' + value + ' added at index ' + idx + '. Click Next Step.');
      this.updateStepCounter();
      this.disableButtons();
      if (this.btnStep) { this.btnStep.disabled = false; this.btnStep.style.opacity = '1'; }
    }
  }

  buildBubbleUpSteps(idx) {
    var heap = this.heap, cur = idx;
    while (cur > 0) {
      var p = Math.floor((cur - 1) / 2);
      this.animationQueue.push({ type: 'compare', childIdx: cur, parentIdx: p, message: 'Comparing ' + heap[cur] + ' with parent ' + heap[p] });
      if (heap[cur] < heap[p]) {
        this.animationQueue.push({ type: 'swap', idxA: cur, idxB: p, message: heap[cur] + ' < ' + heap[p] + ', swapping' });
        var t = heap[cur]; heap[cur] = heap[p]; heap[p] = t;
        cur = p;
      } else {
        this.animationQueue.push({ type: 'done', message: heap[cur] + ' >= ' + heap[p] + ', done' });
        break;
      }
    }
    if (cur === 0) this.animationQueue.push({ type: 'done', message: 'At root, heap restored' });
  }

  extractMin() {
    if (this.heap.length === 0) { this.setStatus('Heap empty'); return; }
    if (this.isAnimating) return;

    var min = this.heap[0];
    if (this.heap.length === 1) {
      this.heap.pop();
      this.setStatus('Extracted ' + min + ', heap empty');
      this.draw();
      return;
    }

    this.heap[0] = this.heap.pop();
    this.animationQueue = [];
    this.animationQueue.push({ type: 'extract', message: 'Extracted ' + min + ', moved ' + this.heap[0] + ' to root' });
    this.buildBubbleDownSteps(0);
    this.totalSteps = this.animationQueue.length;
    this.currentStep = 0;
    this.operationCompleted = false;
    this.isAnimating = true;

    if (this.playMode === 'auto') {
      this.processNextStep();
    } else {
      this.highlightedIndices = [0];
      this.highlightColor = this.colors.highlightSwap;
      this.draw();
      this.setStatus('Extracted ' + min + '. Click Next Step for bubble-down.');
      this.updateStepCounter();
      this.disableButtons();
      if (this.btnStep) { this.btnStep.disabled = false; this.btnStep.style.opacity = '1'; }
    }
  }

  buildBubbleDownSteps(idx) {
    var heap = this.heap, cur = idx, n = heap.length;
    while (true) {
      var l = 2 * cur + 1, r = 2 * cur + 2, smallest = cur;
      if (l < n) {
        this.animationQueue.push({ type: 'compare', childIdx: cur, parentIdx: l, message: 'Comparing ' + heap[cur] + ' with left child ' + heap[l] });
        if (heap[l] < heap[smallest]) smallest = l;
      }
      if (r < n) {
        this.animationQueue.push({ type: 'compare', childIdx: cur, parentIdx: r, message: 'Comparing ' + heap[cur] + ' with right child ' + heap[r] });
        if (heap[r] < heap[smallest]) smallest = r;
      }
      if (smallest !== cur) {
        this.animationQueue.push({ type: 'swap', idxA: cur, idxB: smallest, message: 'Swapping ' + heap[cur] + ' with ' + heap[smallest] });
        var t = heap[cur]; heap[cur] = heap[smallest]; heap[smallest] = t;
        cur = smallest;
      } else {
        this.animationQueue.push({ type: 'done', message: 'Heap property satisfied' });
        break;
      }
    }
  }

  // ============================================================
  // ANIMATION
  // ============================================================

  processNextStep() {
    if (this.currentStep >= this.animationQueue.length) {
      this.finishOperation();
      return;
    }

    var step = this.animationQueue[this.currentStep];
    this.setStatus(step.message);
    this.disableButtons();
    this.updateStepCounter();

    if (step.type === 'compare') {
      this.highlightedIndices = [step.childIdx, step.parentIdx];
      this.highlightColor = this.colors.highlightCompare;
      this.draw();
      this.scheduleNextStep(800);
    } else if (step.type === 'swap') {
      this.highlightedIndices = [step.idxA, step.idxB];
      this.highlightColor = this.colors.highlightSwap;
      this.draw();
      this.scheduleNextStep(600);
    } else if (step.type === 'extract') {
      this.highlightedIndices = [0];
      this.highlightColor = this.colors.highlightSwap;
      this.draw();
      this.scheduleNextStep(600);
    } else if (step.type === 'done') {
      this.highlightedIndices = [];
      this.highlightColor = this.colors.highlightComplete;
      this.draw();
      this.scheduleNextStep(600);
    }
  }

  scheduleNextStep(baseDelay) {
    var self = this;
    this.currentStep = this.currentStep + 1;

    if (this.playMode === 'auto') {
      var delay = Math.round(baseDelay / this.speedMultiplier);
      setTimeout(function() {
        self.processNextStep();
      }, delay);
    } else {
      // Manual mode: stop here and wait for Next Step click
      this.isAnimating = true;
      if (this.btnStep) {
        this.btnStep.disabled = false;
        this.btnStep.style.opacity = '1';
      }
    }
  }

  // FIXED: New method that properly finalizes an operation
  finishOperation() {
    this.isAnimating = false;
    this.highlightedIndices = [];
    this.highlightColor = null;
    this.operationCompleted = true;
    this.draw();
    this.enableButtons();
    this.setStatus('Operation complete');
    if (this.stepCounterEl) this.stepCounterEl.textContent = 'Complete';
  }

  updateStepCounter() {
    if (this.stepCounterEl) {
      if (this.totalSteps > 0 && this.currentStep <= this.totalSteps) {
        this.stepCounterEl.textContent = 'Step ' + this.currentStep + '/' + this.totalSteps;
      } else {
        this.stepCounterEl.textContent = '';
      }
    }
  }

  setStatus(msg) {
    if (this.statusEl) this.statusEl.textContent = msg;
  }

  disableButtons() {
    if (this.btnInsert)  this.btnInsert.disabled = true;
    if (this.btnExtract) this.btnExtract.disabled = true;
    if (this.btnStep)    this.btnStep.disabled = true;
  }

  enableButtons() {
    if (this.btnInsert)  this.btnInsert.disabled = false;
    if (this.btnExtract) this.btnExtract.disabled = false;
    if (this.btnStep)    this.btnStep.disabled = false;
  }

  reset() {
    this.heap = [];
    this.animationQueue = [];
    this.totalSteps = 0;
    this.currentStep = 0;
    this.isAnimating = false;
    this.operationCompleted = false;
    this.highlightedIndices = [];
    this.highlightColor = null;
    this.setStatus('Reset — insert values to begin');
    if (this.stepCounterEl) this.stepCounterEl.textContent = '';
    this.draw();
    this.enableButtons();
    if (this.inputValue) this.inputValue.value = '';
    this.updateModeButtons();
  }
}
