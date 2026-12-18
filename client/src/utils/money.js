// The admin types RUPEES ("49.50"); the API wants whole PAISE (4950).
// We parse the text ourselves (no float maths) so 19.99 can never become 1998.999.
export function rupeesToPaise(text) {
  const t = String(text).trim();
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(t)) return null;
  const [rupees, paise = ''] = t.split('.');
  return Number(rupees) * 100 + Number(paise.padEnd(2, '0'));
}

export function paiseToInput(paise) {
  const r = Math.floor(paise / 100);
  const p = paise % 100;
  return p === 0 ? String(r) : `${r}.${String(p).padStart(2, '0')}`;
}
