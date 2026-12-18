// Strips ALL html tags/attributes from user-supplied text before it is stored.
// "<script>alert(1)</script>Hi" -> "Hi"   (defence in depth: React also escapes on output)
import sanitizeHtml from 'sanitize-html';

export const cleanText = (value) => {
  if (typeof value !== 'string') return value;
  const stripped = sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} });
  // sanitize-html escapes "&" as "&amp;". Turn that one back so "Fruits & Veg" reads normally.
  return stripped.replace(/&amp;/g, '&').trim();
};
