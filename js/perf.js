// Keeps the picture smooth: watches the frames in the headset and takes a little work away when they come late, gives it back when there is room.
import { uLow } from './city.js';
const SC = [1, .92, .84, .74, .64], FO = [.5, .8, 1, 1, 1], MI = [2, 2, 3, 4, 0]; // sharpness, softer edges, how often the mirror on wet ground is drawn (0: never)
export class Perf {
  constructor(g, save, keep) { this.g = g; this.save = save; this.keep = keep; this.r = g.r; this.lv = Math.min(3, this.save.perf ?? 1); this.best = 1 / 72; this.t = 0; this.n = 0; this.late = 0; this.ok = 0; this.hold = 3; this.wall = 0; this.k = 0; this.on = false; this.r.xr.setFramebufferScaleFactor(this.lv >= 3 ? .85 : 1); this.r.xr.addEventListener('sessionstart', () => { this.on = true; this.hold = 4; this.dirty = 1; this.best = 1 / 72; }); this.r.xr.addEventListener('sessionend', () => { this.on = false; this.r.xr.setFramebufferScaleFactor(this.lv >= 3 ? .85 : 1); }); this.set(this.lv); }
  set(l) { this.lv = l; this.dirty = 1; this.ok = 0; this.hold = 2; uLow.value = l >= 3 || this.save.fast ? 1 : 0; if (this.save.perf !== l) { this.save.perf = l; this.keep(); } }
  get every() { return this.save.fast ? 0 : MI[this.lv]; }
  frame(dt, xf) { if (!this.on || !xf) return; const X = this.r.xr, s = X.getSession(); if (!s) return; if (this.dirty) { this.dirty = 0; this.again = 30; try { X.setFoveation(this.save.fast ? 1 : FO[this.lv]); } catch (e) { /* not on this headset */ } }
    if (this.again-- > 0 || (this.k++ & 63) === 0) try { const p = xf.getViewerPose(X.getReferenceSpace()); for (const v of p?.views || []) v.requestViewportScale?.(this.save.fast ? SC[4] : SC[this.lv]); } catch (e) { this.again = 0; }
    if (dt > .25) return; if (s.frameRate) this.best = 1 / s.frameRate; else if (dt > .006 && dt < this.best) this.best += (dt - this.best) * .05; if ((this.hold -= dt) > 0) return; this.t += dt; this.n++; if (dt > this.best * 1.4) this.late++; if (this.t < 1) return;
    const f = this.late / this.n; this.t = this.n = this.late = 0; if (f > .12 && this.lv < 4) { this.top = this.lv; this.topT = 0; this.set(this.lv + 1); } else if (f < .02) { this.ok++; const w = this.top !== undefined && this.lv - 1 <= this.top ? 60 : 12; if (this.ok > w && this.lv > 0) this.set(this.lv - 1); } else this.ok = 0; }
}
