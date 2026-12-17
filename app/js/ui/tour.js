// ShifraBot — first-run tips: a short tour that lights up one part of the screen at a time.
// Shown once (the app stores 'tour.done'); "? Tips" in the top bar / ⋯ menu shows it again.
// The lit part stays usable (e.g. touch the face during its step); the rest of the page is blocked.
(function () {
  'use strict';

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  // steps: [{ target: () => Element|null, title, text, before: fn }]; a step whose target is missing or hidden is skipped
  function Tour(steps, onEnd) {
    this.steps = steps; this.onEnd = onEnd; this.i = -1;
    var self = this;
    this.root = el('div', 'tour');
    this.blk = ['t', 'r', 'b', 'l'].map(function () { var b = el('div', 'tour-blk'); self.root.appendChild(b); return b; });
    this.hole = el('div', 'tour-hole'); this.root.appendChild(this.hole);
    this.card = el('div', 'tour-card'); this.card.setAttribute('role', 'dialog'); this.card.setAttribute('aria-live', 'polite');
    this.root.appendChild(this.card);
    this._pos = function () { self.place(); };
    this._key = function (e) {
      if (e.key === 'Escape') { self.end(); e.preventDefault(); e.stopPropagation(); }
      else if (e.key === 'ArrowRight' || e.key === 'Enter') { self.go(1); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { self.go(-1); e.preventDefault(); }
    };
  }

  Tour.prototype.start = function () {
    document.body.appendChild(this.root);
    window.addEventListener('resize', this._pos);
    document.addEventListener('keydown', this._key, true);
    this.timer = setInterval(this._pos, 300);   // the page moves under us (views, fonts, the face strip)
    this.go(1);
  };

  Tour.prototype.target = function (s) {
    var t = s.target ? s.target() : null;
    if (!t) return null;
    var r = t.getBoundingClientRect();
    return (r.width && r.height) ? t : null;
  };

  Tour.prototype.go = function (d) {
    var i = this.i + d;
    while (i >= 0 && i < this.steps.length) {
      var s = this.steps[i];
      if (s.before) s.before();
      if (!s.target || this.target(s)) break;   // no target = a centred card; a hidden target = skip
      i += d;
    }
    if (i < 0) return;
    if (i >= this.steps.length) { this.end(); return; }
    this.i = i;
    this.draw();
  };

  Tour.prototype.draw = function () {
    var s = this.steps[this.i], self = this, n = this.steps.length, last = this.i === n - 1;
    var dots = ''; for (var k = 0; k < n; k++) dots += '<i' + (k === this.i ? ' class="on"' : '') + '></i>';
    this.card.innerHTML = '<div class="tour-title">' + s.title + '</div><div class="tour-text">' + s.text + '</div>' +
      '<div class="tour-foot"><button class="tour-skip">' + (last ? '' : 'Skip') + '</button><span class="tour-dots">' + dots + '</span>' +
      (this.i > 0 ? '<button class="btn btn-sm tour-back">◂</button>' : '') +
      '<button class="btn btn-sm btn-primary tour-next">' + (last ? 'Let’s go' : 'Next ▸') + '</button></div>';
    this.card.querySelector('.tour-next').onclick = function () { self.go(1); };
    var b = this.card.querySelector('.tour-back'); if (b) b.onclick = function () { self.go(-1); };
    this.card.querySelector('.tour-skip').onclick = function () { self.end(); };
    this.card.classList.remove('in'); void this.card.offsetWidth; this.card.classList.add('in');
    this.place();
    this.card.querySelector('.tour-next').focus({ preventScroll: true });
  };

  Tour.prototype.place = function () {
    if (this.i < 0) return;
    var s = this.steps[this.i], t = this.target(s), W = window.innerWidth, H = window.innerHeight, pad = 6;
    var c = this.card, cw = Math.min(360, W - 24);
    c.style.width = cw + 'px';
    if (!t) {   // centred, everything dimmed
      this.hole.style.display = 'none';
      this.blk[0].style.cssText = 'left:0;top:0;width:100%;height:100%';
      for (var k = 1; k < 4; k++) this.blk[k].style.cssText = 'display:none';
      c.style.left = (W - cw) / 2 + 'px'; c.style.top = Math.max(12, (H - c.offsetHeight) / 2) + 'px';
      return;
    }
    var r = t.getBoundingClientRect();
    var x0 = Math.max(0, r.left - pad), y0 = Math.max(0, r.top - pad), x1 = Math.min(W, r.right + pad), y1 = Math.min(H, r.bottom + pad);
    this.hole.style.cssText = 'display:block;left:' + x0 + 'px;top:' + y0 + 'px;width:' + (x1 - x0) + 'px;height:' + (y1 - y0) + 'px';
    var B = this.blk;
    B[0].style.cssText = 'left:0;top:0;width:100%;height:' + y0 + 'px';
    B[2].style.cssText = 'left:0;top:' + y1 + 'px;width:100%;bottom:0';
    B[3].style.cssText = 'left:0;top:' + y0 + 'px;width:' + x0 + 'px;height:' + (y1 - y0) + 'px';
    B[1].style.cssText = 'left:' + x1 + 'px;top:' + y0 + 'px;right:0;height:' + (y1 - y0) + 'px';
    // the card: below the target if it fits, else above, else over the far half of the screen
    var ch = c.offsetHeight, gap = 12, top;
    if (y1 + gap + ch <= H - 8) top = y1 + gap;
    else if (y0 - gap - ch >= 8) top = y0 - gap - ch;
    else top = (r.top + r.height / 2 > H / 2) ? 8 : H - ch - 8;
    var left = Math.min(Math.max(12, r.left + r.width / 2 - cw / 2), W - cw - 12);
    c.style.left = left + 'px'; c.style.top = top + 'px';
  };

  Tour.prototype.end = function () {
    if (!this.root.parentNode) return;
    clearInterval(this.timer);
    window.removeEventListener('resize', this._pos);
    document.removeEventListener('keydown', this._key, true);
    this.root.remove();
    if (this.onEnd) this.onEnd(this.i >= this.steps.length - 1);
  };

  ShifraBot.Tour = Tour;
})();
