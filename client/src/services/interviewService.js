import api from './api';

/**
 * Starts a new multi-turn AI mock interview session for the given job role.
 */
export const startInterview = async (jobRoleId) => {
  const response = await api.post('/interviews', { jobRoleId });
  return response.data?.data;
};

/**
 * Submits the candidate's answer for the current turn of an active interview session.
 */
export const submitAnswer = async (sessionId, answer) => {
  const response = await api.post(
    `/interviews/${encodeURIComponent(sessionId)}/answer`,
    { answer },
  );
  return response.data?.data;
};

/**
 * Fetches the authenticated user's mock interview sessions (newest first).
 */
export const getMyInterviews = async () => {
  const response = await api.get('/interviews/my');
  return response.data?.data || [];
};

/**
 * Fetches a single mock interview session by ID.
 */
export const getInterviewById = async (sessionId) => {
  const response = await api.get(
    `/interviews/${encodeURIComponent(sessionId)}`,
  );
  return response.data?.data;
};
