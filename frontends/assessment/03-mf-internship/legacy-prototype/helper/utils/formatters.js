// ===================== FORMATTING UTILITIES =====================
// String formatting, sanitization, and display helpers

const Formatters = {
  /**
   * Convert Latin digits to Persian digits for display
   * @param {string|number} value
   * @returns {string}
   */
  toPersianDigits(value) {
    if (value == null) return '';
    return String(value).replace(/\d/g, function (d) {
      return '۰۱۲۳۴۵۶۷۸۹'[Number(d)] || d;
    });
  },

  /**
   * Sanitize user input to prevent XSS
   * @param {string} str - Input string
   * @returns {string} Sanitized string
   */
  sanitize(str) {
    if (!str) return '';
    return String(str).trim().replace(/[<>]/g, '');
  },

  /**
   * Truncate long strings with ellipsis
   * @param {string} str - Input string
   * @param {number} len - Maximum length
   * @returns {string} Truncated string
   */
  truncate(str, len = 60) {
    if (!str) return '';
    return str.length > len ? str.slice(0, len) + '...' : str;
  },

  /**
   * Short label for table cells; full text is shown on hover via data-tooltip.
   * @param {string} str
   * @param {number} len
   * @returns {{ display: string, full: string, truncated: boolean }}
   */
  truncateForTableCell(str, len = 40) {
    var s = str == null ? '' : String(str).trim();
    if (!s) return { display: '—', full: '', truncated: false };
    if (s.length <= len) return { display: s, full: s, truncated: false };
    return { display: s.slice(0, len) + '…', full: s, truncated: true };
  },

  /**
   * Get color class for score display
   * @param {number} n - Score value
   * @returns {string} Tailwind color class
   */
  scoreColor(n) {
    if (n >= 17) return 'text-green-600';
    if (n >= 14) return 'text-blue-600';
    if (n >= 10) return 'text-yellow-600';
    return 'text-red-600';
  },

  /**
   * Render star rating
   * @param {number} n - Rating 0-5
   * @returns {string} Star string
   */
  stars(n) {
    return '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));
  },

  /**
   * Convert report status to Persian label
   * @param {string} status - Status key
   * @returns {string} Persian label
   */
  reportStatusPersian(status) {
    const map = {
      draft: 'پیش‌نویس',
      submitted: 'ارسال شده',
      viewed_by_supervisor: 'مشاهده شده',
      approved: 'تأیید شده'
    };
    return map[status] || status;
  }
};
