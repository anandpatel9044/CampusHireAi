import mongoose from 'mongoose';

const resumeScanSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    jobRoleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'JobRole',
      required: true,
    },
    originalFileName: {
      type: String,
      default: '',
      trim: true,
    },
    resumeText: {
      type: String,
      default: '',
    },
    matchScore: {
      type: Number,
      min: 0,
      max: 100,
    },
    heuristicScore: {
      type: Number,
      min: 0,
      max: 100,
    },
    matchedSkills: {
      type: [String],
      default: [],
    },
    missingSkills: {
      type: [String],
      default: [],
    },
    summary: {
      type: String,
      default: '',
    },
    feedback: {
      type: String,
      default: '',
    },
  },
  { timestamps: true },
);

resumeScanSchema.index({ userId: 1, createdAt: -1 });

const ResumeScan = mongoose.model('ResumeScan', resumeScanSchema);

export default ResumeScan;
