import InterviewSession from '../models/InterviewSession.js';
import JobRole from '../models/JobRole.js';
import {
  evaluateInterviewAnswer,
  generateInterviewQuestion,
} from '../services/llm.service.js';
import { ensureValidObjectId } from '../utils/objectId.js';

const MAX_TURNS = 5;

const formatTurns = (rawTurns = []) =>
  rawTurns.map((turn) => ({
    question: turn.question || turn.content || '',
    answer: turn.answer || '',
    score: typeof turn.score === 'number' ? turn.score : undefined,
    feedback:
      typeof turn.feedback === 'string'
        ? turn.feedback
        : turn.feedback?.strengths || '',
    createdAt: turn.createdAt,
  }));

const formatSessionResponse = (session, fallbackRole = null) => {
  const populatedRole =
    session.jobRoleId && typeof session.jobRoleId === 'object' && session.jobRoleId.title
      ? session.jobRoleId
      : fallbackRole;

  const formattedTurns = formatTurns(session.turns || []);
  const answeredCount = formattedTurns.filter((turn) => Boolean(turn.answer)).length;

  return {
    _id: session._id.toString(),
    id: session._id.toString(),
    jobRoleId: populatedRole
      ? {
          _id: populatedRole._id?.toString() || '',
          id: populatedRole._id?.toString() || '',
          title: populatedRole.title || 'Campus Role',
          company: populatedRole.company || 'Partner Company',
        }
      : session.jobRoleId?.toString() || '',
    jobTitle: populatedRole?.title || 'Campus Role',
    company: populatedRole?.company || 'Partner Company',
    status: session.status,
    overallScore:
      typeof session.overallScore === 'number' ? session.overallScore : null,
    turns: formattedTurns,
    answeredCount,
    totalQuestions: MAX_TURNS,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
  };
};

export const startInterview = async (req, res, next) => {
  try {
    const { jobRoleId } = req.body;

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

    const firstQuestion = await generateInterviewQuestion({
      jobRole,
      previousTurns: [],
    });

    const session = await InterviewSession.create({
      userId: req.user.id,
      jobRoleId: jobRole._id,
      status: 'in_progress',
      turns: [{ question: firstQuestion }],
    });

    res.status(201).json({
      success: true,
      data: formatSessionResponse(session, jobRole),
    });
  } catch (error) {
    next(error);
  }
};

export const submitAnswer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { answer } = req.body;

    if (!ensureValidObjectId(id, 'interview session', res)) {
      return;
    }

    const session = await InterviewSession.findById(id).populate(
      'jobRoleId',
      'title company requiredSkills',
    );

    if (!session) {
      res.status(404).json({
        success: false,
        message: 'Interview session not found',
      });
      return;
    }

    if (session.userId.toString() !== req.user.id) {
      res.status(403).json({
        success: false,
        message: 'Forbidden: you do not have access to this interview session',
      });
      return;
    }

    if (session.status !== 'in_progress') {
      res.status(400).json({
        success: false,
        message: 'This interview session is already completed.',
      });
      return;
    }

    if (session.turns.length === 0) {
      res.status(400).json({
        success: false,
        message: 'This interview session has no active question.',
      });
      return;
    }

    const lastTurn = session.turns[session.turns.length - 1];
    const jobRole = session.jobRoleId;

    const evaluation = await evaluateInterviewAnswer({
      jobRole,
      question: lastTurn.question,
      answer,
    });

    lastTurn.answer = answer;
    lastTurn.score = evaluation.score;
    lastTurn.feedback = evaluation.feedback;

    if (session.turns.length < MAX_TURNS) {
      const nextQuestion = await generateInterviewQuestion({
        jobRole,
        previousTurns: session.turns,
      });
      session.turns.push({ question: nextQuestion });
    } else {
      session.status = 'completed';
      const scoredTurns = session.turns.filter(
        (turn) => typeof turn.score === 'number',
      );
      const averageOutOfTen =
        scoredTurns.length > 0
          ? scoredTurns.reduce((sum, turn) => sum + turn.score, 0) /
            scoredTurns.length
          : 0;
      session.overallScore = Math.round(
        Math.max(0, Math.min(100, averageOutOfTen * 10)),
      );
    }

    await session.save();

    res.status(200).json({
      success: true,
      data: formatSessionResponse(session),
    });
  } catch (error) {
    next(error);
  }
};

export const getMyInterviews = async (req, res, next) => {
  try {
    const sessions = await InterviewSession.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .populate('jobRoleId', 'title company')
      .lean();

    res.status(200).json({
      success: true,
      data: sessions.map((session) => formatSessionResponse(session)),
    });
  } catch (error) {
    next(error);
  }
};

export const getInterviewById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!ensureValidObjectId(id, 'interview session', res)) {
      return;
    }

    const session = await InterviewSession.findById(id)
      .populate('jobRoleId', 'title company requiredSkills')
      .lean();

    if (!session) {
      res.status(404).json({
        success: false,
        message: 'Interview session not found',
      });
      return;
    }

    if (session.userId.toString() !== req.user.id) {
      res.status(403).json({
        success: false,
        message: 'Forbidden: you do not have access to this interview session',
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: formatSessionResponse(session),
    });
  } catch (error) {
    next(error);
  }
};

export const updateInterview = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!ensureValidObjectId(id, 'interview session', res)) {
      return;
    }

    const updated = await InterviewSession.findOneAndUpdate(
      { _id: id, userId: req.user.id },
      { status: req.body.status },
      { new: true, runValidators: true },
    )
      .populate('jobRoleId', 'title company')
      .lean();

    if (!updated) {
      res.status(404).json({
        success: false,
        message: 'Interview session not found',
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: formatSessionResponse(updated),
    });
  } catch (error) {
    next(error);
  }
};

export const deleteInterview = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!ensureValidObjectId(id, 'interview session', res)) {
      return;
    }

    const deleted = await InterviewSession.findOneAndDelete({
      _id: id,
      userId: req.user.id,
    });

    if (!deleted) {
      res.status(404).json({
        success: false,
        message: 'Interview session not found',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Interview session deleted',
      data: { id: deleted._id.toString() },
    });
  } catch (error) {
    next(error);
  }
};
