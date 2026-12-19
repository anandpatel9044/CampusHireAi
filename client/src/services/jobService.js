import api from './api';

const normalizeJobRole = (role) => ({
  ...role,
  id: role.id || role._id,
  ctcLpa: Number(role.ctcLpa ?? 0),
  requiredSkills: Array.isArray(role.requiredSkills) ? role.requiredSkills : [],
  applicantsCount: Number(role.applicantsCount ?? 0),
});

const serializeJobPayload = (payload) => {
  const requiredSkills = Array.isArray(payload.requiredSkills)
    ? payload.requiredSkills
    : String(payload.requiredSkills || '')
        .split(',')
        .map((skill) => skill.trim())
        .filter(Boolean);

  return {
    title: payload.title?.trim(),
    company: payload.company?.trim(),
    location: payload.location?.trim() || 'Bengaluru (Hybrid)',
    ctcLpa: Number(payload.ctcLpa) || 0,
    experienceLevel: payload.experienceLevel?.trim() || 'Fresher / 0-1 yrs',
    description: payload.description?.trim() || '',
    requiredSkills,
  };
};

/**
 * Fetches a paginated, searchable, and sortable list of active job roles from the API.
 */
export const getJobRoles = async ({
  page = 1,
  limit = 5,
  search = '',
  sortBy = 'newest',
} = {}) => {
  const response = await api.get('/jobs', {
    params: { page, limit, search, sortBy },
  });
  const data = response.data?.data || {};

  return {
    items: (data.items || []).map(normalizeJobRole),
    total: data.total ?? 0,
    page: data.page ?? page,
    limit: data.limit ?? limit,
    totalPages: data.totalPages ?? 1,
  };
};

/**
 * Fetches active job roles for selectors and admin management.
 */
export const getAllJobRoles = async () => {
  const response = await api.get('/jobs', {
    params: { page: 1, limit: 100, sortBy: 'newest' },
  });
  const items = response.data?.data?.items || [];
  return items.map(normalizeJobRole);
};

/**
 * Alias for fetching active job roles as an array.
 */
export const getJobs = getAllJobRoles;

/**
 * Fetches a single active job role by ID.
 */
export const getJobRoleById = async (id) => {
  const response = await api.get(`/jobs/${encodeURIComponent(id)}`);
  return normalizeJobRole(response.data?.data);
};

/**
 * Creates a new job role on the backend (Admin only).
 */
export const createJobRole = async (payload) => {
  const response = await api.post('/jobs', serializeJobPayload(payload));
  return normalizeJobRole(response.data?.data);
};

/**
 * Updates an existing job role on the backend (Admin only).
 */
export const updateJobRole = async (id, payload) => {
  const response = await api.patch(
    `/jobs/${encodeURIComponent(id)}`,
    serializeJobPayload(payload),
  );
  return normalizeJobRole(response.data?.data);
};

/**
 * Soft-deactivates an existing job role (Admin only).
 */
export const deactivateJobRole = async (id) => {
  const response = await api.delete(`/jobs/${encodeURIComponent(id)}`);
  return normalizeJobRole(response.data?.data);
};

/**
 * Fetches live batch readiness summary and skill-gap analytics (Admin only).
 */
export const getAdminBatchAnalytics = async () => {
  const response = await api.get('/admin/analytics');
  return response.data?.data;
};
