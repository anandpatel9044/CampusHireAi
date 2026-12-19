import mongoose from 'mongoose';

const jobRoleSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    company: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    requiredSkills: {
      type: [String],
      default: [],
    },
    location: {
      type: String,
      default: 'Bengaluru (Hybrid)',
      trim: true,
    },
    ctcLpa: {
      type: Number,
      min: 0,
      default: 0,
    },
    experienceLevel: {
      type: String,
      default: 'Fresher / 0-1 yrs',
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true },
);

const JobRole = mongoose.model('JobRole', jobRoleSchema);

export default JobRole;
