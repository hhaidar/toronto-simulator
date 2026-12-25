/** Tiny DOM helpers. Nothing here allocates once the interface has been built. */

type Attrs = Record<string, string | number | boolean | null | undefined>;
type Kid = Node | string | null | undefined | false;

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', attrs?: Attrs | null, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (attrs) for (const k in attrs) { const v = attrs[k]; if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : String(v)); }
  for (const c of kids) if (c) e.append(c);
  return e;
}

/** Parse trusted, constant SVG markup. */
export function svg(markup: string, cls = ''): SVGSVGElement {
  const t = document.createElement('template');
  t.innerHTML = markup;
  const s = t.content.firstElementChild as SVGSVGElement;
  if (cls) s.setAttribute('class', cls);
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('focusable', 'false');
  return s;
}

/** A text node that is only written when its content really changes. */
export class Txt {
  readonly node: Text;
  private last: string;
  constructor(initial = '') { this.last = initial; this.node = document.createTextNode(initial); }
  set(v: string): boolean {
    if (v === this.last) return false;
    this.last = v; this.node.data = v;
    return true;
  }
  get value(): string { return this.last; }
}

/** A class toggle that remembers its state, so asking every frame costs one comparison. */
export class Flag {
  private on = false;
  constructor(private readonly e: Element, private readonly cls: string) {}
  set(v: boolean): boolean {
    if (v === this.on) return false;
    this.on = v; this.e.classList.toggle(this.cls, v);
    return true;
  }
  get value(): boolean { return this.on; }
}

/** aria-pressed / aria-checked, written only when it changes. */
export function mark(e: Element, attr: 'aria-pressed' | 'aria-checked', on: boolean): void {
  const v = on ? 'true' : 'false';
  if (e.getAttribute(attr) !== v) e.setAttribute(attr, v);
}

export const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
