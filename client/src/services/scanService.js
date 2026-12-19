import api from './api';

/**
 * Uploads a PDF resume and target jobRoleId for AI/mock heuristic skill-gap analysis.
 */
export const uploadResumeScan = async (file, jobRoleId) => {
  const formData = new FormData();
  formData.append('resume', file);
  formData.append('jobRoleId', jobRoleId);

  const response = await api.post('/scans', formData, {
    headers: {
      'Content-Type': undefined,
    },
  });
  return response.data?.data;
};

/**
 * Fetches the authenticated user's resume scan history (newest first).
 */
export const getMyScans = async () => {
  const response = await api.get('/scans/my');
  return response.data?.data || [];
};

/**
 * Fetches the authenticated student's saved resume scans.
 */
export const getStudentScans = async () => {
  const response = await api.get('/scans');
  return response.data?.data || [];
};

/**
 * Fetches a single saved resume scan (including resumeText) by ID.
 */
export const getScanById = async (id) => {
  const response = await api.get(`/scans/${encodeURIComponent(id)}`);
  return response.data?.data;
};

/**
 * Submits resume text against a target job role for heuristic analysis and persistence.
 */
export const analyzeResumeMatch = async ({
  jobRole,
  jobRoleId,
  originalFileName = 'resume.txt',
  resumeText,
}) => {
  const resolvedRoleId = jobRoleId || jobRole?.id || jobRole?._id;
  const response = await api.post('/scans/analyze', {
    jobRoleId: resolvedRoleId,
    originalFileName: originalFileName.trim() || 'resume.txt',
    resumeText,
  });
  return response.data?.data;
};

/**
 * Updates and re-evaluates an existing saved resume scan.
 */
export const updateScan = async (
  id,
  { jobRole, jobRoleId, originalFileName, resumeText },
) => {
  const resolvedRoleId = jobRoleId || jobRole?.id || jobRole?._id;
  const response = await api.patch(`/scans/${encodeURIComponent(id)}`, {
    ...(resolvedRoleId ? { jobRoleId: resolvedRoleId } : {}),
    ...(originalFileName !== undefined
      ? { originalFileName: originalFileName.trim() || 'resume.txt' }
      : {}),
    ...(resumeText !== undefined ? { resumeText } : {}),
  });
  return response.data?.data;
};

/**
 * Deletes a saved resume scan owned by the authenticated student.
 */
export const deleteScan = async (id) => {
  const response = await api.delete(`/scans/${encodeURIComponent(id)}`);
  return response.data?.data;
};

/**
 * Starts a persisted 5-question mock interview session for the selected job role.
 */
export const startInterviewSession = async (jobRoleId) => {
  const response = await api.post('/interviews/start', { jobRoleId });
  return response.data?.data;
};

/**
 * Fetches a saved mock interview session by ID.
 */
export const getInterviewById = async (id) => {
  const response = await api.get(`/interviews/${encodeURIComponent(id)}`);
  return response.data?.data;
};

/**
 * Submits a candidate's answer for evaluation and persists the feedback turn.
 */
export const submitInterviewAnswer = async ({
  sessionId,
  questionIndex,
  answer,
}) => {
  const response = await api.post(
    `/interviews/${encodeURIComponent(sessionId)}/answer`,
    { questionIndex, answer },
  );
  return response.data?.data;
};

/**
 * Updates an interview session status ('in_progress' | 'completed').
 */
export const updateInterviewStatus = async (id, status) => {
  const response = await api.patch(`/interviews/${encodeURIComponent(id)}`, {
    status,
  });
  return response.data?.data;
};

/**
 * Deletes an interview session owned by the authenticated user.
 */
export const deleteInterviewSession = async (id) => {
  const response = await api.delete(`/interviews/${encodeURIComponent(id)}`);
  return response.data?.data;
};

/**
 * Fetches the authenticated student's interview session history.
 */
export const getInterviewSessions = async () => {
  const response = await api.get('/interviews');
  return response.data?.data || [];
};
