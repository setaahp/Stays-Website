// ===================== CALCULATION UTILITIES =====================
// Score calculations and mathematical operations

const Calculations = {
  /**
   * Calculate supervisor score component
   * Formula: (technicalActivity + reportQuality + attendance) × 5 / 3
   * Max: 15 points
   * @param {number} t - Technical activity score (0-5)
   * @param {number} r - Report quality score (0-5)
   * @param {number} a - Attendance score (0-5)
   * @returns {number} Calculated supervisor score
   */
  calcSupervisorScore(t, r, a) {
    return Math.round(((t + r + a) * 5 / 3) * 100) / 100;
  },

  /**
   * Calculate workshop manager score component
   * Formula: (technicalActivity + attendance) × 5 / 3
   * Max: 5 points
   * @param {number} t - Technical activity score (0-5)
   * @param {number} a - Attendance score (0-5)
   * @returns {number} Calculated workshop score
   */
  calcWorkshopScore(t, a) {
    return Math.round(((t + a) * 5 / 3) * 100) / 100;
  },

  /**
   * Calculate final score
   * Formula: supervisorScore + workshopScore
   * Max: 20 points
   * @param {number} sup - Supervisor score
   * @param {number} ws - Workshop score
   * @returns {number} Final score
   */
  calcFinalScore(sup, ws) {
    return Math.round((sup + ws) * 100) / 100;
  }
};
