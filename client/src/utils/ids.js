// A MongoDB id is exactly 24 hex characters. IDs that come from the URL bar must be
// checked before we put them into an API path (otherwise "../" tricks can redirect the call).
export const isObjectId = (value) => typeof value === 'string' && /^[0-9a-f]{24}$/i.test(value);
