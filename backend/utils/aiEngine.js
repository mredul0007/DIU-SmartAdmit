const OpenAI = require('openai');
const Department = require('../models/Department');
const FAQ = require('../models/FAQ');
const Recommendation = require('../models/Recommendation');
const StudentProfile = require('../models/StudentProfile');
const PopularQuestion = require('../models/PopularQuestion');

let openai = null;
if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'your_openai_api_key_here') {
  openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

const formatFee = (d) => {
  const fee = d.tuitionPerSemester ?? d.semesterFee ?? d.totalFee;
  return typeof fee === 'number' ? `BDT ${fee.toLocaleString()}/sem` : 'Contact DIU Admission Office';
};

const INTENTS = {
  GPA_RECOMMENDATION: [/gpa\s*(is|of|=|:)?\s*\d+\.?\d*/i, /my\s+gpa/i, /i\s+(got|have|scored?)\s+\d+\.?\d*/i, /eligible\s+for/i, /qualify\s+for/i],
  DEPARTMENT_INFO: [/about\s+(cse|eee|swe|bba|me|ce|te|ece|arch|pharm|eng|mct|nfe|esdm|cis|itm)\b/i, /details\s+(of|about)\s+(cse|eee|swe|bba|mct|ce|te|arch|pharm|eng)/i, /what\s+is\s+(cse|swe|eee|bba|mct)/i],
  DEPT_COMPARE: [/difference\s+between/i, /compare\s+/i, /vs\.?\s+/i, /better.*(cse|swe|eee|bba)/i, /(cse|swe|eee|bba).*better/i],
  DEPARTMENT_LIST: [/(list|show|what are|available)\s+(all\s+)?(available\s+)?departments/i, /all\s+departments/i, /what\s+can\s+i\s+study/i, /programs?\s+offered/i],
  ROADMAP: [/roadmap/i, /career\s+path/i, /year\s+(1|2|3|4|by\s+year)/i, /what\s+to\s+(learn|study)\s+in/i],
  PARENT_MODE: [/parent\s+mode/i, /explain\s+(to|for)\s+(my\s+)?parent/i, /bangla\s+(version|summary)/i, /parent\s+summary/i],
  RECOMMENDATION_RESULT: [/show\s+(my\s+)?recommendation/i, /what\s+did\s+you\s+recommend/i, /my\s+result/i, /top\s+department/i],
  ADMISSION_PROCESS: [/how\s+to\s+(apply|get\s+admission)/i, /admission\s+(process|procedure|steps)/i, /how\s+(do|can)\s+i\s+(apply|register|enroll)/i],
  DEADLINE: [/deadline/i, /last\s+date/i, /when\s+(is|to|can)\s+(apply|admission)/i, /semester\s+start/i],
  FEE_INFO: [/\bfees?\b/i, /tuition/i, /\bcost\b/i, /how\s+much/i, /\btaka\b/i, /\bbdt\b/i, /credit\s+cost/i],
  SCHOLARSHIP: [/scholarship/i, /financial\s+aid/i, /\bwaiver\b/i, /\bstipend\b/i],
  DOCUMENT_INFO: [/\bdocument/i, /\bcertificate/i, /what\s+to\s+bring/i, /required\s+papers/i],
  ADMISSION_TEST: [/admission\s+test/i, /entrance\s+exam/i, /\bmcq\b/i, /exam\s+format/i, /negative\s+marking/i],
  CAMPUS_INFO: [/campus/i, /ashulia/i, /dhanmondi/i, /hostel/i, /hall/i, /transport/i, /bus/i, /location/i],
  GREETING: [/^(hi|hello|hey|salam|assalamu)\b/i, /^(good\s+(morning|afternoon|evening))\b/i],
  HELP: [/what\s+can\s+you\s+do/i, /how\s+can\s+you\s+help/i, /\bhelp\b/i, /features/i]
};

const detectIntent = (msg) => {
  for (const [intent, patterns] of Object.entries(INTENTS)) {
    for (const p of patterns) { if (p.test(msg)) return intent; }
  }
  return 'UNKNOWN';
};

const extractGPA = (msg) => {
  const m = msg.match(/\b([0-4]\.\d{1,2}|5\.0{1,2})\b/);
  if (m) { const v = parseFloat(m[1]); if (v >= 0 && v <= 5) return v; }
  return null;
};

const extractCode = (msg) => {
  const m = msg.match(/\b(CSE|SWE|EEE|BBA|ME|CE|TE|ECE|ARCH|PHARM|ENG|MCT|NFE|ESDM|CIS|ITM)\b/i);
  return m ? m[1].toUpperCase() : null;
};

const trackQuestion = async (message, intent) => {
  try {
    const key = message.trim().toLowerCase().slice(0, 100);
    await PopularQuestion.findOneAndUpdate({ question: key }, { $inc: { count: 1 }, $set: { intent } }, { upsert: true });
  } catch (_) {}
};

const buildGreeting = () => `👋 **Hello! Welcome to DIU SmartAdmit!**

I'm your AI-powered Admission & Career Guidance Assistant for **Daffodil International University (DIU)**.

**What I can do:**
- 🤖 **Agent Mode** — Step-by-step assessment to find your best-fit department
- 💬 **Free Chat** — Ask any admission, fee, or scholarship question
- 🎯 **Confidence Scoring** — AI scoring across GPA, interests & career fit
- 👨‍👩‍👧 **Parent Mode** — Easy summaries in English & Bangla
- 📊 **Career Roadmap** — 4-year university & skill roadmap
- 📄 **PDF Report** — Downloadable admission counseling report

Type **"Start Assessment"** for personalized guidance, or ask me anything!`;

const buildCampusResponse = () => `🏫 **DIU Campus, Hostel & Transport Facilities**

- **Main Permanent Campus:** Daffodil Smart City, Birulia, Ashulia, Savar, Dhaka-1216 (Green campus with modern labs, library, innovation lab & sports complex).
- **Residential Halls:** Separate secure on-campus hostels for male (Younus Khan Scholars' Garden) and female (Rowshan Ara Scholars' Garden) students with Wi-Fi, dining & medical support.
- **Transport:** Dedicated DIU shuttle bus fleet operating daily from Dhanmondi, Uttara, Mirpur, Mohammadpur, Gazipur, Narayanganj, and major points in Dhaka.`;

const buildProcessResponse = () => `📋 **DIU Admission Process — Step by Step**

**Step 1 — Check Eligibility**
Verify that your SSC & HSC (or equivalent) GPA meets the minimum department requirement.

**Step 2 — Online Application**
Apply online via **admission.diu.ac.bd** or visit the DIU Admission Office → Fill form → Choose preferred programs.

**Step 3 — Pay Application Fee**
Pay the application fee via bKash, Nagad, Rocket, or designated bank and save the receipt.

**Step 4 — Download Admit Card**
Available on the admission portal before the test date.

**Step 5 — Admission Test / Viva**
Written MCQ test & viva (merit-based waiver/direct admission available for high GPA holders depending on program).

**Step 6 — Result & Document Verification**
Check merit list → Submit original SSC/HSC certificates & transcripts for verification.

**Step 7 — Enrollment & ID Card**
Complete semester registration payment → Collect DIU Student ID → Begin classes.

➡️ *Tell me your GPA (e.g., "My GPA is 4.75") and I'll show which departments you qualify for!*`;

const buildFeeResponse = async () => {
  const depts = await Department.find({ isActive: true }).select('code name tuitionPerSemester semesterFee totalFee').sort({ tuitionPerSemester: 1 });
  const list = depts.length
    ? depts.map(d => `• **${d.code}** — ${d.name}: ${formatFee(d)}`).join('\n')
    : '• Department fee records are currently being updated. Generally, semester fees at DIU range from BDT 35,000 to BDT 65,000 depending on the program.';
  return `💰 **DIU Tuition Fee Structure**\n\n${list}\n\n**Additional Notes:**\n• Fees are paid per semester based on registered credits.\n• Lab & library charges apply per semester as per program rules.\n\n🎓 Merit scholarships and GPA waivers can reduce tuition by **10%–100%**. Ask me about scholarships!`;
};

const buildScholarshipResponse = () => `🎓 **DIU Scholarship & Tuition Waiver Programs**

**Merit-Based Entry Waiver (SSC & HSC GPA):**
| Academic Result | Tuition Fee Waiver |
|---|---|
| Golden GPA 5.00 in both SSC & HSC | **Up to 100%** |
| GPA 5.00 in both SSC & HSC | **Up to 75%** |
| GPA 4.80 – 4.99 (Combined) | **Up to 50%** |
| GPA 4.50 – 4.79 | **Up to 25%** |
| GPA 4.00 – 4.49 | **Up to 10%** |

**Special Waivers & Financial Aid:**
- 🏅 **Freedom Fighter Quota** — Full tuition waiver as per government policy
- 👨‍👩‍👦 **Sibling / Spouse Waiver** — Special tuition discount for siblings studying at DIU
- 🚺 **Female Student & Tribal Quota** — Dedicated financial support schemes
- 🏆 **Sports & Cultural Excellence** — Merit awards for national/university performers

*Note: Exact waiver percentages are finalized by the DIU Admission Committee each semester, and maintaining a minimum SGPA (typically 3.25–3.50) is required to retain the waiver.*`;

const buildDeadlineResponse = () => `📅 **DIU Admission Sessions & Timeline**

DIU operates on a **Bi-Semester (Spring & Fall)** academic calendar:
- **Spring Semester:** Admission typically runs from **November to January**; classes generally start in **January/February**.
- **Fall Semester:** Admission typically runs from **May to July**; classes generally start in **July/August**.

⚠️ Exact application deadlines and admission test dates are announced each intake at **admission.diu.ac.bd**.`;

const buildDocumentResponse = () => `📄 **Required Documents for DIU Admission**

**Academic Documents:**
☑️ Original SSC & HSC (or O/A Level) Marksheets / Transcripts + 2 attested photocopies
☑️ Original SSC & HSC Certificates / Testimonials + 2 attested photocopies

**Identity & Photos:**
☑️ Student's NID or Birth Certificate (photocopy)
☑️ Parents' / Guardian's NID (photocopy)
☑️ 4 copies of recent passport-size color photographs

**Admission Records:**
☑️ Printed Admission Application Form & Admit Card
☑️ Application fee payment receipt`;

const buildTestResponse = () => `📝 **DIU Admission Test Overview**

- **Format:** MCQ + Short Written / Viva (varies by faculty; Pharmacy & Architecture have specific subject/drawing requirements).
- **Core Subjects:** English, Mathematics / Analytical Ability, General Knowledge, and Science subjects (for Engineering/Pharmacy).
- **Test Day Rules:** Bring your printed Admit Card, NID/Birth Certificate copy, and black/blue ballpoint pen. Calculators and mobile phones are generally not permitted.`;

const buildDeptListResponse = async () => {
  const depts = await Department.find({ isActive: true }).sort({ minGPA: -1 });
  if (!depts.length) {
    return `🏛️ **DIU Available Departments**\n\nNo active departments were found in the database yet. Please run the database seed script or add departments from the Admin panel.`;
  }
  const byFaculty = {};
  for (const d of depts) {
    const fac = d.faculty || 'General Faculty';
    if (!byFaculty[fac]) byFaculty[fac] = [];
    byFaculty[fac].push(d);
  }
  let r = `🏛️ **DIU Available Departments (${depts.length})**\n\n`;
  for (const [fac, list] of Object.entries(byFaculty)) {
    r += `**${fac}**\n`;
    for (const d of list) {
      r += `• **${d.code}** — ${d.name} | Min GPA: ${d.minGPA ?? 'N/A'} | Seats: ${d.seats ?? 'N/A'} | ${formatFee(d)}\n`;
    }
    r += '\n';
  }
  r += `💡 Type *"Start Assessment"* for personalized recommendations, or ask about any department (e.g., *"About CSE"*)!`;
  return r;
};

const buildDeptDetailResponse = async (code) => {
  const d = await Department.findOne({ code, isActive: true });
  if (!d) return `Department **${code}** not found. Ask *"List all available departments"* to see all active programs.`;
  return `🏛️ **${d.name} (${d.code})**\n\n📖 ${d.description || 'Comprehensive undergraduate program at Daffodil International University.'}\n\n**Requirements:**\n• Min GPA: **${d.minGPA ?? 'N/A'}** (SSC & HSC)\n• Subjects: ${(d.requiredSubjects || []).join(', ') || 'As per university rules'}\n• Admission Test: ${d.admissionTestRequired ? 'Required' : 'Check portal'}\n\n**Program Details:**\n• Duration: ${d.duration || '4 Years'} | Seats: ${d.seats ?? 'N/A'} | Tuition: ${formatFee(d)}\n• Faculty: ${d.faculty || 'DIU'}\n\n**Careers:** ${(d.careers || []).slice(0, 5).join(', ') || 'Diverse industry & research opportunities'}\n\n**Job Roles:** ${(d.jobRoles || []).slice(0, 4).join(', ') || 'Specialist & Management roles'}\n\n➡️ Ask *"Roadmap for ${d.code}"* to see the year-by-year learning plan!`;
};

const buildCompareResponse = async (msg) => {
  const codes = [];
  const m = msg.match(/\b(CSE|SWE|EEE|BBA|ME|CE|TE|MCT|ARCH|PHARM|ENG|NFE|ESDM|CIS|ITM)\b/gi);
  if (m) codes.push(...m.map(c => c.toUpperCase()).filter((v, i, a) => a.indexOf(v) === i).slice(0, 2));
  if (codes.length < 2) return `Please mention two department codes to compare, e.g. *"Compare CSE and SWE"*`;
  const [d1, d2] = await Promise.all([Department.findOne({ code: codes[0] }), Department.findOne({ code: codes[1] })]);
  if (!d1 || !d2) return `Could not find one or both departments (${codes.join(', ')}). Please check the department codes.`;
  return `⚖️ **${d1.code} vs ${d2.code}**\n\n| Feature | **${d1.code}** | **${d2.code}** |\n|---|---|---|\n| Full Name | ${d1.name} | ${d2.name} |\n| Min GPA | ${d1.minGPA ?? 'N/A'} | ${d2.minGPA ?? 'N/A'} |\n| Seats | ${d1.seats ?? 'N/A'} | ${d2.seats ?? 'N/A'} |\n| Tuition | ${formatFee(d1)} | ${formatFee(d2)} |\n| Duration | ${d1.duration || '4 Years'} | ${d2.duration || '4 Years'} |\n| Faculty | ${d1.faculty || 'DIU'} | ${d2.faculty || 'DIU'} |\n\n**${d1.code} Career Paths:** ${(d1.careers || []).slice(0, 3).join(', ')}\n**${d2.code} Career Paths:** ${(d2.careers || []).slice(0, 3).join(', ')}\n\n**Overview:** ${(d1.description || '').split('.')[0]}. In contrast, ${(d2.description || '').split('.')[0]}.\n\n💡 Type *"Start Assessment"* to see which one fits your profile best!`;
};

const buildRoadmapResponse = async (msg) => {
  const code = extractCode(msg);
  if (!code) return `Please mention a department code for the roadmap, e.g. *"Roadmap for CSE"*`;
  const d = await Department.findOne({ code, isActive: true });
  if (!d || !d.roadmap) return `Roadmap not available for **${code}**.`;
  const r = d.roadmap;
  return `🗺️ **${d.name} (${d.code}) — Career Roadmap**\n\n**Year 1 — Foundation**\n${(r.year1 || []).map(x => `• ${x}`).join('\n')}\n\n**Year 2 — Core Skills**\n${(r.year2 || []).map(x => `• ${x}`).join('\n')}\n\n**Year 3 — Specialization & Internship**\n${(r.year3 || []).map(x => `• ${x}`).join('\n')}\n\n**Year 4 — Career Launch**\n${(r.year4 || []).map(x => `• ${x}`).join('\n')}\n\n**Top Job Roles:** ${(d.jobRoles || []).join(', ')}\n**Industry Sectors:** ${(d.industrySectors || []).join(', ')}`;
};

const buildParentModeResponse = async (sessionId) => {
  const rec = await Recommendation.findOne({ sessionId });
  if (!rec) return `No recommendations found yet. Please complete the assessment first by typing *"Start Assessment"*.`;
  return `👨‍👩‍👧 **Parent Summary — English**\n\n${rec.parentSummaryEn}\n\n---\n\n**বাংলা সারসংক্ষেপ:**\n\n${rec.parentSummaryBn}`;
};

const buildGPARecommendationResponse = async (gpa) => {
  const eligible = await Department.find({ minGPA: { $lte: gpa }, isActive: true }).sort({ minGPA: -1 });
  if (eligible.length === 0) return `GPA **${gpa}** does not meet the minimum requirement in our current department list. Please contact the DIU Admission Office for special eligibility or diploma pathways.`;
  const tier = gpa >= 4.5 ? '🌟 Excellent' : gpa >= 4.0 ? '✅ Good' : gpa >= 3.5 ? '👍 Average' : '📌 Basic';
  let r = `🎯 **Departments You Can Apply For (GPA: ${gpa} — ${tier})**\n\nYou qualify for **${eligible.length} departments**:\n\n`;
  eligible.slice(0, 8).forEach(d => {
    const gap = gpa - (d.minGPA || 0);
    const label = gap >= 0.5 ? '⭐ Strong' : gap >= 0.25 ? '✅ Good' : '🟡 Borderline';
    r += `• **${d.code}** — ${d.name} | ${label} | Min GPA: ${d.minGPA} | ${formatFee(d)}\n`;
  });
  r += `\n💡 Type *"Start Assessment"* for a full AI analysis with confidence scores and career roadmap!`;
  return r;
};

const searchFAQ = async (msg) => {
  const words = msg.toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/).filter(w => w.length > 3);
  if (!words.length) return null;
  const faq = await FAQ.findOneAndUpdate({ keywords: { $in: words }, isActive: true }, { $inc: { views: 1 } }, { new: true });
  return faq ? `**${faq.question}**\n\n${faq.answer}` : null;
};

const getOpenAIResponse = async (message, history) => {
  if (!openai) {
    return `I couldn't find an exact match for that question. You can ask me about:\n• **Departments** (e.g., *"List all available departments"* or *"About CSE"*)\n• **Comparisons** (e.g., *"Compare CSE and SWE"*)\n• **Tuition Fees & Scholarships**\n• **Admission Process, Test & Documents**\n• **Campus, Hostel & Transport**\n\nOr type **"Start Assessment"** for personalized department recommendations!`;
  }
  try {
    const depts = await Department.find({ isActive: true }).select('code name minGPA tuitionPerSemester faculty');
    const deptSummary = depts.map(d => `${d.code} (${d.name}, Min GPA: ${d.minGPA}, Fee: ${formatFee(d)})`).join('; ');

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: `You are SmartAdmit, the official AI Admission & Career Guidance Counselor for Daffodil International University (DIU) in Ashulia, Dhaka, Bangladesh. Use this live university database context when answering: [${deptSummary}]. Be helpful, accurate, structured with bullet points, and concise (under 250 words).`
        },
        ...history.slice(-8),
        { role: 'user', content: message }
      ],
      max_tokens: 500,
      temperature: 0.5
    });
    return completion.choices[0].message.content;
  } catch (err) {
    console.error('OpenAI error:', err.message);
    return `I'm having trouble reaching the AI service right now. Please ask about DIU departments, fees, scholarships, or type **"Start Assessment"**.`;
  }
};

const processMessage = async (message, context, history, sessionId) => {
  const intent = detectIntent(message);
  const gpa = extractGPA(message);
  const updatedContext = { ...context };
  if (gpa !== null) updatedContext.gpa = gpa;

  await trackQuestion(message, intent);

  if (/^start\s+assessment/i.test(message.trim())) {
    const { processAgentMessage } = require('./agentEngine');
    await StudentProfile.findOneAndDelete({ sessionId });
    const result = await processAgentMessage(message, sessionId);
    return { response: result.response, intent: 'AGENT_START', context: updatedContext };
  }

  if (/parent\s+mode|bangla\s+(version|summary)|parent\s+summary/i.test(message)) {
    return { response: await buildParentModeResponse(sessionId), intent: 'PARENT_MODE', context: updatedContext };
  }

  if (/roadmap/i.test(message) || /career\s+path/i.test(message)) {
    return { response: await buildRoadmapResponse(message), intent: 'ROADMAP', context: updatedContext };
  }

  if (intent === 'GREETING' || intent === 'HELP') return { response: buildGreeting(), intent, context: updatedContext };
  if (intent === 'CAMPUS_INFO') return { response: buildCampusResponse(), intent, context: updatedContext };
  if (intent === 'ADMISSION_PROCESS') return { response: buildProcessResponse(), intent, context: updatedContext };
  if (intent === 'DEADLINE') return { response: buildDeadlineResponse(), intent, context: updatedContext };
  if (intent === 'FEE_INFO') return { response: await buildFeeResponse(), intent, context: updatedContext };
  if (intent === 'SCHOLARSHIP') return { response: buildScholarshipResponse(), intent, context: updatedContext };
  if (intent === 'DOCUMENT_INFO') return { response: buildDocumentResponse(), intent, context: updatedContext };
  if (intent === 'ADMISSION_TEST') return { response: buildTestResponse(), intent, context: updatedContext };
  if (intent === 'DEPARTMENT_LIST') return { response: await buildDeptListResponse(), intent, context: updatedContext };
  if (intent === 'DEPT_COMPARE') return { response: await buildCompareResponse(message), intent, context: updatedContext };

  if (intent === 'GPA_RECOMMENDATION' && gpa !== null) {
    return { response: await buildGPARecommendationResponse(gpa), intent, context: updatedContext };
  }

  if (intent === 'DEPARTMENT_INFO') {
    const code = extractCode(message);
    if (code) return { response: await buildDeptDetailResponse(code), intent, context: updatedContext };
  }

  const code = extractCode(message);
  if (code) return { response: await buildDeptDetailResponse(code), intent: 'DEPARTMENT_INFO', context: updatedContext };

  const faq = await searchFAQ(message);
  if (faq) return { response: faq, intent: 'FAQ', context: updatedContext };

  const ai = await getOpenAIResponse(message, history);
  return { response: ai, intent: 'AI_FALLBACK', context: updatedContext };
};

module.exports = { processMessage, detectIntent, extractGPA };