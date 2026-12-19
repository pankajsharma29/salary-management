const CODE_PREFIX = 'EMP-';
const CODE_DIGITS = 5;

/**
 * Employee code shown to HR, derived from the numeric id.
 * @param {number} id
 * @returns {string} e.g. EMP-00042
 */
export function formatEmployeeCode(id) {
  return `${CODE_PREFIX}${String(id).padStart(CODE_DIGITS, '0')}`;
}
