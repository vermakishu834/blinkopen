// FAKE delivery check for the demo (no real map/warehouse data).
// Deterministic so the same pincode always gives the same answer:
//  - pincodes starting with 9 are "not serviceable yet"
//  - otherwise minutes = 8 + (sum of digits mod 8)  -> 8..15
export function checkPincode(pincode) {
  if (pincode.startsWith('9')) return { serviceable: false, minutes: null };
  const digitSum = [...pincode].reduce((sum, d) => sum + Number(d), 0);
  return { serviceable: true, minutes: 8 + (digitSum % 8) };
}
