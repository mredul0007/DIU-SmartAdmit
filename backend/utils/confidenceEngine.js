const Department = require('../models/Department');

const WEIGHTS = {
  academicAlignment: 0.30,
  interestAlignment: 0.25,
  careerAlignment: 0.25,
  practicalFit: 0.20
};

const calcAcademicAlignment = (dept, profile) => {
  const effectiveGpa = Math.min(profile.sscGpa || 0, profile.hscGpa || 0);
  if (effectiveGpa === 0) return 65;
  const minGpa = dept.minGPA || 3.0;
  const gap = effectiveGpa - minGpa;
  if (gap >= 0.5) return 96;
  if (gap >= 0.25) return 84;
  if (gap >= 0) return 72;
  return 40;
};

const calcInterestAlignment = (dept, profile) => {
  const interests = [...(profile.interests || []), ...(profile.favoriteSubjects || []), ...(profile.skills || [])];
  if (interests.length === 0) return 60;
  const deptKeywords = (dept.keywordMatch || []).map(k => k.toLowerCase());
  const deptTags = (dept.tags || []).map(t => t.toLowerCase());
  const deptName = (dept.name || '').toLowerCase();
  let matches = 0;

  for (const interest of interests) {
    const il = interest.toLowerCase();
    if (
      deptKeywords.some(k => k.includes(il) || il.includes(k)) ||
      deptTags.some(t => t.includes(il) || il.includes(t)) ||
      deptName.includes(il)
    ) {
      matches++;
    }
  }
  const score = Math.min(100, (matches / interests.length) * 100 + (matches > 0 ? 25 : 35));
  return Math.round(score);
};

const calcCareerAlignment = (dept, profile) => {
  const goals = profile.careerGoals || [];
  if (goals.length === 0) return 60;
  const careerKeywords = (dept.careerMatch || []).map(k => k.toLowerCase());
  const careers = (dept.careers || []).map(c => c.toLowerCase());
  let matches = 0;

  for (const goal of goals) {
    const gl = goal.toLowerCase();
    if (
      careerKeywords.some(k => k.includes(gl) || gl.includes(k)) ||
      careers.some(c => c.includes(gl) || gl.includes(c.split(' ')[0]))
    ) {
      matches++;
    }
  }
  const score = Math.min(100, (matches / goals.length) * 100 + (matches > 0 ? 20 : 35));
  return Math.round(score);
};

const calcPracticalFit = (dept, profile) => {
  let score = 72;
  const fee = dept.tuitionPerSemester || dept.semesterFee || 45000;
  const reqSubjects = (dept.requiredSubjects || []).map(s => s.toLowerCase());
  const faculty = (dept.faculty || '').toLowerCase();

  if (profile.financialConstraint === 'low' && fee > 50000) score -= 12;
  if (profile.financialConstraint === 'low' && fee <= 45000) score += 10;
  if (profile.scholarshipInterest === true) score += 8;

  if (profile.group === 'Science' && reqSubjects.some(s => s.includes('physics') || s.includes('math'))) score += 15;
  if (profile.group === 'Business' && faculty.includes('business')) score += 20;
  if (profile.group === 'Humanities' && (faculty.includes('humanities') || faculty.includes('social') || faculty.includes('arts'))) score += 20;
  if ((profile.group === 'Business' || profile.group === 'Humanities') && reqSubjects.some(s => s.includes('physics'))) score -= 25;

  return Math.max(20, Math.min(100, score));
};

const generateReasoning = (dept, scores, profile) => {
  const reasons = [];
  const effectiveGpa = Math.min(profile.sscGpa || 0, profile.hscGpa || 0);
  if (scores.academicAlignment >= 90) reasons.push(`Strong GPA fit — your GPA (${effectiveGpa}) comfortably exceeds the ${dept.minGPA || 3.0} requirement.`);
  else if (scores.academicAlignment >= 70) reasons.push(`Good GPA alignment with the ${dept.minGPA || 3.0} minimum requirement.`);
  else reasons.push(`Eligible under flexible admission review.`);

  if (scores.interestAlignment >= 75) reasons.push(`Strong match with your favorite subjects and interests.`);
  if (scores.careerAlignment >= 75) reasons.push(`Directly supports your career goals in ${(dept.careers || ['this field']).slice(0, 2).join(' & ')}.`);
  if (profile.scholarshipInterest && scores.academicAlignment >= 80) reasons.push(`Eligible for DIU merit-based tuition waiver.`);

  if (reasons.length === 0) reasons.push(`${dept.name} aligns well with your academic profile at DIU.`);
  return reasons;
};

const scoreAllDepartments = async (profile) => {
  const effectiveGpa = Math.min(profile.sscGpa || 0, profile.hscGpa || 0);
  let candidates = await Department.find({ minGPA: { $lte: effectiveGpa > 0 ? effectiveGpa : 5 }, isActive: true });

  if (!candidates || candidates.length === 0) {
    candidates = await Department.find({ isActive: true });
  }
  if (!candidates || candidates.length === 0) {
    candidates = await Department.find({});
  }

  const scored = candidates.map(dept => {
    const academicAlignment = calcAcademicAlignment(dept, profile);
    const interestAlignment = calcInterestAlignment(dept, profile);
    const careerAlignment = calcCareerAlignment(dept, profile);
    const practicalFit = calcPracticalFit(dept, profile);

    const confidenceScore = Math.round(
      academicAlignment * WEIGHTS.academicAlignment +
      interestAlignment * WEIGHTS.interestAlignment +
      careerAlignment * WEIGHTS.careerAlignment +
      practicalFit * WEIGHTS.practicalFit
    );

    const scores = { academicAlignment, interestAlignment, careerAlignment, practicalFit };
    const reasons = generateReasoning(dept, scores, profile);
    const fee = dept.tuitionPerSemester || dept.semesterFee || 45000;
    const careers = dept.careers && dept.careers.length ? dept.careers : (dept.jobRoles || ['Industry Specialist', 'Researcher', 'Consultant']);
    const companies = dept.topCompanies && dept.topCompanies.length ? dept.topCompanies : ['Leading Tech & Corporate Firms in Bangladesh & Global Market'];

    return {
      code: dept.code,
      name: dept.name,
      department: dept.name,
      faculty: dept.faculty || 'Daffodil International University',
      duration: dept.duration || '4 Years',
      confidenceScore,
      score: `${confidenceScore}/100`,
      confidence: `${confidenceScore}%`,
      academicAlignment,
      interestAlignment,
      careerAlignment,
      practicalFit,
      reasoning: reasons,
      summary: reasons.join(' '),
      careerRoadmap: dept.roadmap || { year1: [], year2: [], year3: [], year4: [] },
      careerPaths: careers,
      jobRoles: dept.jobRoles || careers,
      companies,
      industryPaths: dept.industrySectors || [],
      tuitionPerSemester: fee,
      tuitionFee: typeof fee === 'number' ? `${fee.toLocaleString()}/semester` : 'Contact Admission Office',
      salary: dept.startingSalary || 'BDT 35,000 – 70,000/month',
      demand: dept.marketDemand || 'High in Bangladesh & Remote Global Market',
      scholarshipChance: academicAlignment >= 90 ? '50–100% waiver possible' : academicAlignment >= 70 ? '25–50% waiver possible' : 'Check special quotas'
    };
  });

  return scored.sort((a, b) => b.confidenceScore - a.confidenceScore).slice(0, 3);
};

module.exports = { scoreAllDepartments };
