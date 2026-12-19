import { PDFParse } from 'pdf-parse';
import JobRole from '../models/JobRole.js';
import ResumeScan from '../models/ResumeScan.js';
import { analyzeResumeWithLLM } from '../services/llm.service.js';
import { ensureValidObjectId } from '../utils/objectId.js';
import { createScanSchema } from '../validators/scan.validator.js';

const formatScanResponse = (scan, fallbackRole = null, includeResumeText = false) => {
  const populatedRole =
    scan.jobRoleId && typeof scan.jobRoleId === 'object' && scan.jobRoleId.title
      ? scan.jobRoleId
      : fallbackRole;

  const score = scan.heuristicScore ?? scan.matchScore ?? 0;
  const feedbackText = scan.feedback || scan.summary || '';

  const payload = {
    id: scan._id.toString(),
    jobRoleId: populatedRole?._id?.toString() || scan.jobRoleId?.toString() || '',
    jobTitle: populatedRole?.title || 'Campus Role',
    company: populatedRole?.company || 'Partner Company',
    requiredSkills: populatedRole?.requiredSkills || [],
    originalFileName: scan.originalFileName || 'resume.pdf',
    heuristicScore: score,
    matchScore: score,
    matchedSkills: scan.matchedSkills || [],
    missingSkills: scan.missingSkills || [],
    feedback: feedbackText,
    summary: feedbackText,
    createdAt: scan.createdAt,
    updatedAt: scan.updatedAt,
  };

  if (includeResumeText) {
    payload.resumeText = scan.resumeText || '';
  }

  return payload;
};

const extractTextFromPdfBuffer = async (buffer) => {
  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  try {
    const parsed = await parser.getText();
    return String(parsed?.text || '').trim();
  } finally {
    if (typeof parser.destroy === 'function') {
      await parser.destroy();
    }
  }
};

const computeHeuristicMatch = (jobRole, resumeText) => {
  const normalizedText = resumeText.toLowerCase();
  const requiredSkills = jobRole.requiredSkills || [];

  const matchedSkills = requiredSkills.filter((skill) =>
    normalizedText.includes(skill.toLowerCase()),
  );
  const missingSkills = requiredSkills.filter(
    (skill) => !normalizedText.includes(skill.toLowerCase()),
  );

  const skillRatio =
    requiredSkills.length > 0
      ? matchedSkills.length / requiredSkills.length
      : 0.5;
  const lengthBonus = normalizedText.length > 220 ? 8 : 0;
  const matchScore = Math.min(
    98,
    Math.max(18, Math.round(skillRatio * 88 + lengthBonus)),
  );

  const summary =
    missingSkills.length === 0
      ? `Strong keyword overlap across all ${requiredSkills.length} listed skills for ${jobRole.title}. Add quantifiable outcomes (latency, users, or test coverage) to stand out.`
      : `Matched ${matchedSkills.length} of ${requiredSkills.length} core skills. Consider weaving verified project evidence for ${missingSkills.slice(0, 3).join(', ')} into your experience bullets.`;

  return { matchScore, matchedSkills, missingSkills, summary };
};

export const createScan = async (req, res, next) => {
  try {
    if (!req.file || !req.file.buffer) {
      res.status(400).json({
        success: false,
        message: 'Please upload a PDF resume file under the "resume" field.',
      });
      return;
    }

    const parsedBody = createScanSchema.safeParse(req.body);
    if (!parsedBody.success) {
      const firstIssue = parsedBody.error.issues[0];
      res.status(400).json({
        success: false,
        message: firstIssue?.message || 'Invalid job role ID.',
      });
      return;
    }

    const { jobRoleId } = parsedBody.data;
    const jobRole = await JobRole.findOne({ _id: jobRoleId, isActive: true }).lean();
    if (!jobRole) {
      res.status(404).json({
        success: false,
        message: 'Target job role not found',
      });
      return;
    }

    let resumeText = '';
    try {
      resumeText = await extractTextFromPdfBuffer(req.file.buffer);
    } catch {
      res.status(400).json({
        success: false,
        message: 'Unable to parse the uploaded PDF file. Ensure it is a valid, unencrypted PDF.',
      });
      return;
    }

    if (!resumeText) {
      res.status(400).json({
        success: false,
        message: 'No selectable text could be extracted from the uploaded PDF.',
      });
      return;
    }

    const evaluation = await analyzeResumeWithLLM(jobRole, resumeText);

    const savedScan = await ResumeScan.create({
      userId: req.user.id,
      jobRoleId: jobRole._id,
      originalFileName: req.file.originalname || 'resume.pdf',
      resumeText,
      matchScore: evaluation.heuristicScore,
      heuristicScore: evaluation.heuristicScore,
      matchedSkills: evaluation.matchedSkills,
      missingSkills: evaluation.missingSkills,
      summary: evaluation.feedback,
      feedback: evaluation.feedback,
    });

    res.status(201).json({
      success: true,
      data: formatScanResponse(savedScan, jobRole, false),
    });
  } catch (error) {
    next(error);
  }
};

export const getMyScans = async (req, res, next) => {
  try {
    const scans = await ResumeScan.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .populate('jobRoleId', 'title company requiredSkills')
      .lean();

    res.status(200).json({
      success: true,
      data: scans.map((scan) => formatScanResponse(scan)),
    });
  } catch (error) {
    next(error);
  }
};

export const getStudentScans = async (req, res, next) => {
  try {
    const scans = await ResumeScan.find({ userId: req.user.id })
      .populate('jobRoleId', 'title company')
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      data: scans.map((scan) => formatScanResponse(scan)),
    });
  } catch (error) {
    next(error);
  }
};

export const getScanById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!ensureValidObjectId(id, 'resume scan', res)) {
      return;
    }

    const scan = await ResumeScan.findOne({ _id: id, userId: req.user.id })
      .populate('jobRoleId', 'title company')
      .lean();

    if (!scan) {
      res.status(404).json({
        success: false,
        message: 'Resume scan not found',
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: formatScanResponse(scan, null, true),
    });
  } catch (error) {
    next(error);
  }
};

export const analyzeResume = async (req, res, next) => {
  try {
    const { jobRoleId, originalFileName, resumeText } = req.body;

    if (!ensureValidObjectId(jobRoleId, 'job role', res)) {
      return;
    }

    const jobRole = await JobRole.findOne({ _id: jobRoleId, isActive: true }).lean();
    if (!jobRole) {
      res.status(404).json({
        success: false,
        message: 'Target job role not found',
      });
      return;
    }

    const evaluation = computeHeuristicMatch(jobRole, resumeText);

    const savedScan = await ResumeScan.create({
      userId: req.user.id,
      jobRoleId: jobRole._id,
      originalFileName: originalFileName || 'resume.txt',
      resumeText,
      ...evaluation,
    });

    res.status(201).json({
      success: true,
      data: formatScanResponse(savedScan, jobRole, true),
    });
  } catch (error) {
    next(error);
  }
};

export const updateScan = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!ensureValidObjectId(id, 'resume scan', res)) {
      return;
    }

    const scan = await ResumeScan.findOne({ _id: id, userId: req.user.id });
    if (!scan) {
      res.status(404).json({
        success: false,
        message: 'Resume scan not found',
      });
      return;
    }

    const nextRoleId = req.body.jobRoleId || scan.jobRoleId.toString();
    if (!ensureValidObjectId(nextRoleId, 'job role', res)) {
      return;
    }

    const jobRole = await JobRole.findOne({ _id: nextRoleId, isActive: true }).lean();
    if (!jobRole) {
      res.status(404).json({
        success: false,
        message: 'Target job role not found',
      });
      return;
    }

    if (req.body.originalFileName !== undefined) {
      scan.originalFileName = req.body.originalFileName;
    }
    if (req.body.resumeText !== undefined) {
      scan.resumeText = req.body.resumeText;
    }
    scan.jobRoleId = jobRole._id;

    if (req.body.resumeText !== undefined || req.body.jobRoleId !== undefined) {
      const evaluation = computeHeuristicMatch(jobRole, scan.resumeText);
      scan.matchScore = evaluation.matchScore;
      scan.matchedSkills = evaluation.matchedSkills;
      scan.missingSkills = evaluation.missingSkills;
      scan.summary = evaluation.summary;
    }

    await scan.save();

    res.status(200).json({
      success: true,
      data: formatScanResponse(scan, jobRole, true),
    });
  } catch (error) {
    next(error);
  }
};

export const deleteScan = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!ensureValidObjectId(id, 'resume scan', res)) {
      return;
    }

    const deleted = await ResumeScan.findOneAndDelete({
      _id: id,
      userId: req.user.id,
    });

    if (!deleted) {
      res.status(404).json({
        success: false,
        message: 'Resume scan not found',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Resume scan deleted',
      data: { id: deleted._id.toString() },
    });
  } catch (error) {
    next(error);
  }
};
