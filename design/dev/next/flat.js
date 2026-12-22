/* Still pictures for computers that cannot draw the scenes: one for each chapter, changed softly. */
const url = (n) => { const t = document.getElementById(`pack-flat-${n}.webp`); return t ? 'data:image/webp;base64,' + t.textContent : `${window.FLAT ?? '../out/flat/'}${n}.webp`; };
export class Flat {
  constructor(slot, live = true) { this.slot = slot; this.box = document.createElement('div'); this.box.className = 'flat' + (live ? ' is-live' : ''); this.box.setAttribute('aria-hidden', 'true'); slot.prepend(this.box); this.all = new Map(); }
  show(n) {
    if (n === this.name) return; let i = this.all.get(n); this.all.get(this.name)?.classList.remove('is-on'); this.name = n;
    if (!i) { i = new Image(); i.alt = ''; i.decoding = 'async'; i.src = url(n); this.box.append(i); this.all.set(n, i); i.getBoundingClientRect(); }
    i.classList.add('is-on');
  }
}
