// Small fallbacks for older phones (Safari before 15.4, e.g. some iPhone 6s,
// 7 and 8). The PDF tools use these; newer browsers already have them.
if (!Object.hasOwn) {
  Object.hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
}
for (const C of [Array, String]) {
  if (!C.prototype.at) {
    Object.defineProperty(C.prototype, "at", {
      configurable: true,
      writable: true,
      value(i) {
        const n = Math.trunc(i) || 0;
        const k = n < 0 ? this.length + n : n;
        return k >= 0 && k < this.length ? this[k] : undefined;
      },
    });
  }
}
