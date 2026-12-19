import { useCallback, useEffect, useState } from 'react';
import EmptyState from '../components/ui/EmptyState';
import ErrorBanner from '../components/ui/ErrorBanner';
import Loader from '../components/ui/Loader';
import {
  createJobRole,
  deactivateJobRole,
  getAdminBatchAnalytics,
  getAllJobRoles,
  updateJobRole,
} from '../services/jobService';

const INITIAL_ROLE_FORM = {
  title: '',
  company: '',
  location: 'Bengaluru (Hybrid)',
  ctcLpa: '12.0',
  experienceLevel: 'Fresher / 0-1 yrs',
  requiredSkills: '',
  description: '',
};

const PRIORITY_STYLES = {
  High: 'bg-rose-50 text-rose-700 ring-rose-200',
  Medium: 'bg-amber-50 text-amber-800 ring-amber-200',
  Moderate: 'bg-slate-100 text-slate-700 ring-slate-200',
};

export function AdminDashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState('');
  const [formValues, setFormValues] = useState(INITIAL_ROLE_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [savingRole, setSavingRole] = useState(false);
  const [modalError, setModalError] = useState('');
  const [deactivatingId, setDeactivatingId] = useState('');

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [analyticsData, rolesList] = await Promise.all([
        getAdminBatchAnalytics(),
        getAllJobRoles(),
      ]);
      setAnalytics(analyticsData);
      setRoles(rolesList);
    } catch (err) {
      setError(err.message || 'Failed to load placement analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    Promise.all([getAdminBatchAnalytics(), getAllJobRoles()])
      .then(([analyticsData, rolesList]) => {
        if (active) {
          setAnalytics(analyticsData);
          setRoles(rolesList);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message || 'Failed to load placement analytics.');
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isModalOpen) {
      return undefined;
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen]);

  const handleFormChange = (field, value) => {
    setFormValues((prev) => ({ ...prev, [field]: value }));
    if (formErrors[field]) {
      setFormErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const validateRoleForm = () => {
    const nextErrors = {};
    if (!formValues.title.trim()) {
      nextErrors.title = 'Job title is required.';
    }
    if (!formValues.company.trim()) {
      nextErrors.company = 'Company name is required.';
    }
    if (!formValues.requiredSkills.trim()) {
      nextErrors.requiredSkills = 'Enter at least one required skill.';
    }
    setFormErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const openCreateModal = () => {
    setEditingRoleId('');
    setFormValues(INITIAL_ROLE_FORM);
    setFormErrors({});
    setModalError('');
    setIsModalOpen(true);
  };

  const openEditModal = (role) => {
    setEditingRoleId(role.id);
    setFormValues({
      title: role.title || '',
      company: role.company || '',
      location: role.location || 'Bengaluru (Hybrid)',
      ctcLpa: String(role.ctcLpa ?? 0),
      experienceLevel: role.experienceLevel || 'Fresher / 0-1 yrs',
      requiredSkills: (role.requiredSkills || []).join(', '),
      description: role.description || '',
    });
    setFormErrors({});
    setModalError('');
    setIsModalOpen(true);
  };

  const handleSaveRole = async (event) => {
    event.preventDefault();
    setModalError('');

    if (!validateRoleForm()) {
      return;
    }

    setSavingRole(true);
    try {
      if (editingRoleId) {
        await updateJobRole(editingRoleId, formValues);
      } else {
        await createJobRole(formValues);
      }
      setEditingRoleId('');
      setFormValues(INITIAL_ROLE_FORM);
      setIsModalOpen(false);
      await loadAdminData();
    } catch (err) {
      setModalError(err.message || 'Unable to save job role.');
    } finally {
      setSavingRole(false);
    }
  };

  const handleDeactivateRole = async (roleId) => {
    setDeactivatingId(roleId);
    setError('');
    try {
      await deactivateJobRole(roleId);
      await loadAdminData();
    } catch (err) {
      setError(err.message || 'Unable to deactivate job role.');
    } finally {
      setDeactivatingId('');
    }
  };

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            Placement Cell Admin Console
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track batch readiness metrics, analyze recurring skill gaps, and
            publish new campus job roles.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          + Create Job Role
        </button>
      </div>

      <ErrorBanner message={error} onRetry={loadAdminData} />

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Loader variant="skeleton" label="Loading batch readiness..." />
          <Loader variant="skeleton" label="Loading batch readiness..." />
          <Loader variant="skeleton" label="Loading batch readiness..." />
          <Loader variant="skeleton" label="Loading batch readiness..." />
        </div>
      ) : (
        analytics && (
          <>
            {/* Batch Readiness Summary Cards */}
            <section
              aria-label="Batch readiness summary"
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Registered Students
                </p>
                <p className="mt-2 text-3xl font-bold text-slate-950">
                  {analytics.summary.totalStudents}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {analytics.summary.placementReadyCount} placement-ready (&ge;70%)
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Batch Avg Readiness
                </p>
                <p className="mt-2 text-3xl font-bold text-indigo-600">
                  {analytics.summary.averageReadinessScore}%
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Heuristic JD alignment across batch
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Active Job Roles
                </p>
                <p className="mt-2 text-3xl font-bold text-emerald-600">
                  {analytics.summary.activeJobRoles}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Published for current drive
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Mock Interviews Completed
                </p>
                <p className="mt-2 text-3xl font-bold text-slate-950">
                  {analytics.summary.mockInterviewsCompleted}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  5-question practice sessions
                </p>
              </div>
            </section>

            {/* Skill-Gap Breakdown & Active Roles */}
            <section className="grid gap-6 lg:grid-cols-12">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6">
                <h2 className="text-lg font-semibold text-slate-900">
                  Cohort Skill-Gap Breakdown
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Percentage of students missing high-demand skills across
                  active campus roles.
                </p>

                <div className="mt-6 space-y-5">
                  {analytics.skillGaps.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      Publish job roles and wait for student scans to view skill-gap trends.
                    </p>
                  ) : (
                    analytics.skillGaps.map((item) => (
                      <div key={item.skill}>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900">
                              {item.skill}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${PRIORITY_STYLES[item.priority] || PRIORITY_STYLES.Moderate}`}
                            >
                              {item.priority}
                            </span>
                          </div>
                          <span className="text-xs font-medium text-slate-600">
                            {item.gapPercentage}% gap ({item.studentsMissing}{' '}
                            students · {item.demandCount} roles)
                          </span>
                        </div>

                        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-indigo-600 transition-all"
                            style={{ width: `${item.gapPercentage}%` }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      Published Campus Roles
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Newly created roles appear immediately for student scans.
                    </p>
                  </div>
                </div>

                {roles.length === 0 ? (
                  <EmptyState
                    title="No job roles published"
                    subtitle="Create your first job role to kick off student readiness scans."
                    actionLabel="Create Job Role"
                    onAction={openCreateModal}
                    className="mt-5"
                  />
                ) : (
                  <ul className="mt-5 divide-y divide-slate-100">
                    {roles.slice(0, 6).map((role) => (
                      <li
                        key={role.id}
                        className="flex items-start justify-between gap-4 py-3.5"
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {role.title}
                          </p>
                          <p className="text-xs text-slate-500">
                            {role.company} · {role.location} ·{' '}
                            {role.ctcLpa.toFixed(1)} LPA
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {role.requiredSkills.slice(0, 4).map((skill) => (
                              <span
                                key={skill}
                                className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700"
                              >
                                {skill}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(role)}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={deactivatingId === role.id}
                            onClick={() => handleDeactivateRole(role.id)}
                            className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                          >
                            {deactivatingId === role.id ? 'Removing...' : 'Deactivate'}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </>
        )
      )}

      {/* Job Role Creation Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-role-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setIsModalOpen(false);
            }
          }}
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between gap-4">
              <h2
                id="create-role-modal-title"
                className="text-lg font-bold text-slate-950"
              >
                {editingRoleId ? 'Edit Campus Job Role' : 'Create Campus Job Role'}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              >
                <span aria-hidden="true" className="text-lg leading-none">
                  &times;
                </span>
              </button>
            </div>

            <ErrorBanner message={modalError} className="mt-4" />

            <form onSubmit={handleSaveRole} noValidate className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="role-title"
                  className="block text-sm font-medium text-slate-800"
                >
                  Role Title <span className="text-rose-600">*</span>
                </label>
                <input
                  id="role-title"
                  type="text"
                  aria-required="true"
                  aria-invalid={Boolean(formErrors.title)}
                  value={formValues.title}
                  onChange={(event) =>
                    handleFormChange('title', event.target.value)
                  }
                  placeholder="e.g., Associate Software Engineer"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
                {formErrors.title && (
                  <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                    {formErrors.title}
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="role-company"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Company <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="role-company"
                    type="text"
                    aria-required="true"
                    aria-invalid={Boolean(formErrors.company)}
                    value={formValues.company}
                    onChange={(event) =>
                      handleFormChange('company', event.target.value)
                    }
                    placeholder="e.g., CloudScale Systems"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                  {formErrors.company && (
                    <p
                      role="alert"
                      className="mt-1 text-xs font-medium text-rose-600"
                    >
                      {formErrors.company}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="role-ctc"
                    className="block text-sm font-medium text-slate-800"
                  >
                    CTC (LPA)
                  </label>
                  <input
                    id="role-ctc"
                    type="number"
                    step="0.1"
                    min="1"
                    value={formValues.ctcLpa}
                    onChange={(event) =>
                      handleFormChange('ctcLpa', event.target.value)
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="role-location"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Location
                  </label>
                  <input
                    id="role-location"
                    type="text"
                    value={formValues.location}
                    onChange={(event) =>
                      handleFormChange('location', event.target.value)
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="role-exp"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Experience Level
                  </label>
                  <input
                    id="role-exp"
                    type="text"
                    value={formValues.experienceLevel}
                    onChange={(event) =>
                      handleFormChange('experienceLevel', event.target.value)
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="role-skills"
                  className="block text-sm font-medium text-slate-800"
                >
                  Required Skills (comma-separated){' '}
                  <span className="text-rose-600">*</span>
                </label>
                <input
                  id="role-skills"
                  type="text"
                  aria-required="true"
                  aria-invalid={Boolean(formErrors.requiredSkills)}
                  value={formValues.requiredSkills}
                  onChange={(event) =>
                    handleFormChange('requiredSkills', event.target.value)
                  }
                  placeholder="React, Node.js, MongoDB, Docker"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
                {formErrors.requiredSkills && (
                  <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
                    {formErrors.requiredSkills}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="role-description"
                  className="block text-sm font-medium text-slate-800"
                >
                  Description
                </label>
                <textarea
                  id="role-description"
                  rows={3}
                  value={formValues.description}
                  onChange={(event) =>
                    handleFormChange('description', event.target.value)
                  }
                  placeholder="Outline responsibilities and key engineering expectations..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingRole}
                  className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {savingRole ? (
                    <Loader size="sm" label={editingRoleId ? 'Updating...' : 'Publishing...'} />
                  ) : editingRoleId ? (
                    'Save Changes'
                  ) : (
                    'Publish Role'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

export default AdminDashboard;
