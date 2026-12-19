/**
 * Reasons HR can choose for a salary change.
 * "joining" also exists in the history, but only the system writes it.
 */
export const SALARY_CHANGE_REASONS = ['appraisal', 'promotion', 'correction'];

/**
 * An effective date may be at most this many days after today (UTC).
 * It tolerates users in time zones ahead of the server, for example an
 * HR manager in India entering today's date early in the morning.
 */
export const MAX_FUTURE_DAYS = 1;
