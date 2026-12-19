import JobRole from '../models/JobRole.js';
import { ensureValidObjectId } from '../utils/objectId.js';

const SORT_MAP = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  title: { title: 1 },
  company: { company: 1 },
  ctc: { ctcLpa: -1, createdAt: -1 },
};

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getJobs = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 10,
      search = '',
      sortBy = 'newest',
    } = req.validatedQuery || req.query;

    const filter = { isActive: true };

    if (search) {
      const pattern = new RegExp(escapeRegExp(search), 'i');
      filter.$or = [
        { title: pattern },
        { company: pattern },
        { requiredSkills: pattern },
      ];
    }

    const sort = SORT_MAP[sortBy] || SORT_MAP.newest;
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      JobRole.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      JobRole.countDocuments(filter),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.status(200).json({
      success: true,
      data: {
        items,
        total,
        page,
        limit,
        totalPages,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getJobById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!ensureValidObjectId(id, 'job role', res)) {
      return;
    }

    const job = await JobRole.findOne({ _id: id, isActive: true }).lean();
    if (!job) {
      res.status(404).json({
        success: false,
        message: 'Job role not found',
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: job,
    });
  } catch (error) {
    next(error);
  }
};

export const createJob = async (req, res, next) => {
  try {
    const job = await JobRole.create({
      ...req.body,
      createdBy: req.user.id,
      isActive: true,
    });

    res.status(201).json({
      success: true,
      data: job,
    });
  } catch (error) {
    next(error);
  }
};

export const updateJob = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!ensureValidObjectId(id, 'job role', res)) {
      return;
    }

    const updatedJob = await JobRole.findOneAndUpdate(
      { _id: id, isActive: true },
      req.body,
      { new: true, runValidators: true },
    );

    if (!updatedJob) {
      res.status(404).json({
        success: false,
        message: 'Job role not found',
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: updatedJob,
    });
  } catch (error) {
    next(error);
  }
};

export const deactivateJob = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!ensureValidObjectId(id, 'job role', res)) {
      return;
    }

    const deactivatedJob = await JobRole.findOneAndUpdate(
      { _id: id, isActive: true },
      { isActive: false },
      { new: true },
    );

    if (!deactivatedJob) {
      res.status(404).json({
        success: false,
        message: 'Job role not found',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Job role deactivated',
      data: deactivatedJob,
    });
  } catch (error) {
    next(error);
  }
};
