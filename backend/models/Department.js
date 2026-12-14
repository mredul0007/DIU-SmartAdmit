const mongoose = require("mongoose");

const departmentSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },

    // seed data uses "name"; keep "department" for older records
    name: { type: String, trim: true },

    department: {
      type: String,
      trim: true,
    },

    minGPA: { type: Number, min: 0, max: 5, default: 3.0 },

    seats: { type: Number, min: 0, default: 0 },

    tuitionPerSemester: Number,

    faculty: {
      type: String,
      required: true,
    },

    tuitionFee: Number,

    totalCredits: Number,

    duration: String,

    description: String,

    skills: [String],

    majorSubjects: [String],

    careerPaths: [String],

    jobSectors: [String],

    topCompanies: [String],

    entrySalary: String,

    midSalary: String,

    seniorSalary: String,

    bdDemand: String,

    globalDemand: String,

    admissionRequirement: String,

    scholarship: String,

    internship: String,

    personalityMatch: String,

    interestTags: [String],

    higherStudy: String,

    difficulty: String,

    programmingLevel: String,

    mathLevel: String,

    remoteOpportunities: String,

    freelancingOpportunities: String,

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    // keep every field from the seed data (careers, roadmap, keywords, ...)
    strict: false,
  }
);

departmentSchema.index({ code: 1 });
departmentSchema.index({ faculty: 1 });
departmentSchema.index({ interestTags: 1 });

module.exports = mongoose.model("Department", departmentSchema);
