import InterviewSession from '../models/InterviewSession.js';
import JobRole from '../models/JobRole.js';
import ResumeScan from '../models/ResumeScan.js';
import User from '../models/User.js';

export const getBatchAnalytics = async (_req, res, next) => {
  try {
    const [
      totalStudents,
      activeJobs,
      allScans,
      mockInterviewsCompleted,
    ] = await Promise.all([
      User.countDocuments({ role: 'student' }),
      JobRole.find({ isActive: true }).select('requiredSkills').lean(),
      ResumeScan.find()
        .select('userId matchScore missingSkills')
        .lean(),
      InterviewSession.countDocuments({ status: 'completed' }),
    ]);

    const averageReadinessScore =
      allScans.length > 0
        ? Math.round(
            allScans.reduce((sum, scan) => sum + (scan.matchScore || 0), 0) /
              allScans.length,
          )
        : 0;

    const latestScoreByStudent = new Map();
    for (const scan of allScans) {
      const key = scan.userId.toString();
      const prev = latestScoreByStudent.get(key) ?? 0;
      if ((scan.matchScore || 0) > prev) {
        latestScoreByStudent.set(key, scan.matchScore || 0);
      }
    }

    const placementReadyCount = Array.from(latestScoreByStudent.values()).filter(
      (score) => score >= 70,
    ).length;

    // Build cohort skill demand from active roles and missing-skill frequency from scans
    const demandMap = new Map();
    for (const job of activeJobs) {
      for (const skill of job.requiredSkills || []) {
        const key = skill.trim();
        if (key) {
          demandMap.set(key, (demandMap.get(key) || 0) + 1);
        }
      }
    }

    const missingStudentSetBySkill = new Map();
    for (const scan of allScans) {
      for (const skill of scan.missingSkills || []) {
        const key = skill.trim();
        if (!key) {
          continue;
        }
        if (!missingStudentSetBySkill.has(key)) {
          missingStudentSetBySkill.set(key, new Set());
        }
        missingStudentSetBySkill.get(key).add(scan.userId.toString());
      }
    }

    const denominator = Math.max(latestScoreByStudent.size, totalStudents, 1);

    const skillGaps = Array.from(demandMap.entries())
      .map(([skill, demandCount]) => {
        const studentsMissing = missingStudentSetBySkill.get(skill)?.size || 0;
        const gapPercentage =
          allScans.length > 0
            ? Math.min(100, Math.round((studentsMissing / denominator) * 100))
            : 0;
        const priority =
          gapPercentage >= 50 || demandCount >= 4
            ? 'High'
            : gapPercentage >= 25 || demandCount >= 2
              ? 'Medium'
              : 'Moderate';

        return {
          skill,
          demandCount,
          gapPercentage,
          studentsMissing,
          priority,
        };
      })
      .sort((a, b) => b.gapPercentage - a.gapPercentage || b.demandCount - a.demandCount)
      .slice(0, 6);

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalStudents,
          averageReadinessScore,
          activeJobRoles: activeJobs.length,
          mockInterviewsCompleted,
          placementReadyCount,
        },
        skillGaps,
      },
    });
  } catch (error) {
    next(error);
  }
};
