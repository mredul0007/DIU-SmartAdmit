const Department = require("../models/Department");
const { rankDepartments } = require("../services/recommendationEngine");

// POST /api/recommend
// Body: { gpa, interests[] }  (also accepts sscGpa / hscGpa)
const getRecommendations = async (req, res) => {
  try {
    const { gpa, sscGpa, hscGpa, interests = [] } = req.body || {};

    let value = parseFloat(gpa);
    if (isNaN(value)) {
      const s = parseFloat(sscGpa), h = parseFloat(hscGpa);
      value = !isNaN(s) && !isNaN(h) ? Math.min(s, h) : (!isNaN(s) ? s : h);
    }
    if (isNaN(value) || value < 0 || value > 5) {
      return res.status(400).json({ success: false, message: "Please enter a valid GPA between 0.0 and 5.0" });
    }

    const departments = await Department.find({ isActive: { $ne: false } });
    if (!departments.length) {
      return res.status(404).json({ success: false, message: "No department found." });
    }

    const result = rankDepartments(departments, { gpa: value, interests });

    return res.status(200).json({
      success: true,
      gpa: value,
      tier: result.tier,
      totalEligible: result.totalEligible,
      total: result.recommendations.length,
      recommendations: result.recommendations,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getRecommendations };
