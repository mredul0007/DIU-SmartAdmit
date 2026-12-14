/**
 * Quick GPA + interest based recommendation used by POST /api/recommend
 * (the "Assessment" screen in the Flutter app).
 * The full 4-part scoring for the chat assessment lives in utils/confidenceEngine.js.
 */

const INTEREST_KEYWORDS = {
  programming: ['programming', 'coding', 'software', 'computer', 'tech', 'ai', 'web', 'app', 'developer'],
  business: ['business', 'management', 'finance', 'marketing', 'accounting', 'entrepreneur', 'hr'],
  electronics: ['electrical', 'electronics', 'circuit', 'power', 'embedded', 'eee'],
  construction: ['civil', 'construction', 'building', 'structure', 'bridge', 'architecture'],
  health: ['pharmacy', 'medicine', 'health', 'biology', 'chemistry', 'clinical', 'drug'],
  design: ['design', 'creative', 'art', 'graphics', 'animation', 'game', 'ui', 'ux', 'architecture'],
  textile: ['textile', 'garment', 'fabric', 'fashion', 'rmg'],
  communication: ['communication', 'journalism', 'media', 'writing', 'english'],
  language: ['english', 'language', 'literature', 'translation', 'writing'],
};

const lower = (arr) => (Array.isArray(arr) ? arr : []).map((x) => String(x).toLowerCase());

const deptKeywords = (d) => [
  ...lower(d.keywordMatch), ...lower(d.tags), ...lower(d.interestTags),
  String(d.name || d.department || '').toLowerCase(), String(d.code || '').toLowerCase(),
];

// how strongly a department matches the chosen interests (0..1)
const interestScore = (dept, interests) => {
  if (!interests.length) return 0;
  const words = new Set(deptKeywords(dept).flatMap((w) => w.split(/[^a-z]+/)).filter(Boolean));
  let total = 0;
  for (const i of lower(interests)) {
    const keys = INTEREST_KEYWORDS[i] || [i];
    const hits = keys.filter((k) => words.has(k)).length;
    total += Math.min(1, hits / 3);
  }
  return total / interests.length;
};

const tierFor = (gpa) => (gpa >= 4.5 ? 'Excellent' : gpa >= 4.0 ? 'Good' : gpa >= 3.5 ? 'Average' : 'Below Average');

/**
 * @param {Array} departments  Department documents (or plain objects)
 * @param {{gpa:number, interests:string[]}} student
 * @returns {{tier:string, totalEligible:number, recommendations:Array}}
 */
const rankDepartments = (departments, student) => {
  const gpa = Number(student.gpa) || 0;
  const interests = Array.isArray(student.interests) ? student.interests : [];
  const list = departments.map((d) => (typeof d.toObject === 'function' ? d.toObject() : d));

  const eligible = list.filter((d) => (d.minGPA ?? 3.0) <= gpa);
  const pool = eligible.length ? eligible : list;

  const scored = pool.map((d) => {
    const minGPA = d.minGPA ?? 3.0;
    // 1 when the GPA meets the minimum, lower the further below it is
    const gpaFit = gpa >= minGPA ? 1 : Math.max(0, 1 - (minGPA - gpa));
    const iScore = interestScore(d, interests);
    const score = Math.round((interests.length ? 0.35 * gpaFit + 0.65 * iScore : gpaFit) * 100);
    const interestMatch = iScore > 0;
    const matchStrength = score >= 70 ? 'Strong Match' : score >= 40 ? 'Good Match' : 'Possible Match';

    let reason;
    if (gpa < minGPA) reason = `Your GPA ${gpa.toFixed(2)} is below the usual minimum of ${minGPA}; check special quotas with the admission office.`;
    else if (interestMatch) reason = `Your GPA ${gpa.toFixed(2)} meets the ${minGPA} minimum and the programme matches your interests.`;
    else reason = `Your GPA ${gpa.toFixed(2)} meets the ${minGPA} minimum for this programme.`;

    return {
      code: d.code,
      name: d.name || d.department || d.code,
      faculty: d.faculty || '',
      minGPA,
      seats: d.seats ?? 0,
      tuitionPerSemester: d.tuitionPerSemester ?? d.tuitionFee ?? 0,
      careers: d.careers && d.careers.length ? d.careers : (d.careerPaths || []),
      score,
      matchStrength,
      interestMatch,
      reason,
    };
  });

  scored.sort((a, b) => b.score - a.score || b.minGPA - a.minGPA);
  return { tier: tierFor(gpa), totalEligible: eligible.length, recommendations: scored.slice(0, 5) };
};

module.exports = { rankDepartments, tierFor };
