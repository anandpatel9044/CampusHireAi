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

const ensurePdfRuntimeGlobals = () => {
  if (typeof globalThis.DOMMatrix === 'undefined') {
    globalThis.DOMMatrix = class DOMMatrix {
      constructor(init) {
        this.a = 1;
        this.b = 0;
        this.c = 0;
        this.d = 1;
        this.e = 0;
        this.f = 0;
        if (Array.isArray(init) || ArrayBuffer.isView(init)) {
          this.a = Number(init[0] ?? 1);
          this.b = Number(init[1] ?? 0);
          this.c = Number(init[2] ?? 0);
          this.d = Number(init[3] ?? 1);
          this.e = Number(init[4] ?? 0);
          this.f = Number(init[5] ?? 0);
        }
        this.m11 = this.a;
        this.m12 = this.b;
        this.m21 = this.c;
        this.m22 = this.d;
        this.m41 = this.e;
        this.m42 = this.f;
      }
      isIdentity() {
        return this.a === 1 && this.b === 0 && this.c === 0 && this.d === 1 && this.e === 0 && this.f === 0;
      }
      multiply(other) {
        const m = new globalThis.DOMMatrix();
        m.a = this.a * other.a + this.c * other.b;
        m.b = this.b * other.a + this.d * other.b;
        m.c = this.a * other.c + this.c * other.d;
        m.d = this.b * other.c + this.d * other.d;
        m.e = this.a * other.e + this.c * other.f + this.e;
        m.f = this.b * other.e + this.d * other.f + this.f;
        m.m11 = m.a;
        m.m12 = m.b;
        m.m21 = m.c;
        m.m22 = m.d;
        m.m41 = m.e;
        m.m42 = m.f;
        return m;
      }
      translate(tx = 0, ty = 0) {
        return this.multiply(new globalThis.DOMMatrix([1, 0, 0, 1, tx, ty]));
      }
      scale(sx = 1, sy = sx) {
        return this.multiply(new globalThis.DOMMatrix([sx, 0, 0, sy, 0, 0]));
      }
      invertSelf() {
        const det = this.a * this.d - this.b * this.c;
        if (!det) {
          this.a = 1;
          this.b = 0;
          this.c = 0;
          this.d = 1;
          this.e = 0;
          this.f = 0;
        } else {
          const a = this.d / det;
          const b = -this.b / det;
          const c = -this.c / det;
          const d = this.a / det;
          const e = (this.c * this.f - this.d * this.e) / det;
          const f = (this.b * this.e - this.a * this.f) / det;
          this.a = a;
          this.b = b;
          this.c = c;
          this.d = d;
          this.e = e;
          this.f = f;
        }
        this.m11 = this.a;
        this.m12 = this.b;
        this.m21 = this.c;
        this.m22 = this.d;
        this.m41 = this.e;
        this.m42 = this.f;
        return this;
      }
      transformPoint(point = { x: 0, y: 0 }) {
        return {
          x: this.a * (point.x ?? 0) + this.c * (point.y ?? 0) + this.e,
          y: this.b * (point.x ?? 0) + this.d * (point.y ?? 0) + this.f,
        };
      }
    };
  }

  if (typeof globalThis.ImageData === 'undefined') {
    globalThis.ImageData = class ImageData {
      constructor(dataOrWidth, widthOrHeight, height) {
        if (typeof dataOrWidth === 'number') {
          this.width = dataOrWidth;
          this.height = widthOrHeight;
          this.data = new Uint8ClampedArray(this.width * this.height * 4);
        } else {
          this.data = dataOrWidth;
          this.width = widthOrHeight;
          this.height = height;
        }
      }
    };
  }

  if (typeof globalThis.Path2D === 'undefined') {
    globalThis.Path2D = class Path2D {};
  }
};

let pdfParseModulePromise = null;

const loadPdfParse = async () => {
  ensurePdfRuntimeGlobals();
  if (!pdfParseModulePromise) {
    pdfParseModulePromise = import('pdf-parse');
  }
  return pdfParseModulePromise;
};

export const extractTextFromPdfBuffer = async (buffer) => {
  const { PDFParse } = await loadPdfParse();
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
    } catch (parseError) {
      console.error('PDF parse failed:', parseError?.message || parseError);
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
