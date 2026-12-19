import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import EmptyState from '../components/ui/EmptyState';
import ErrorBanner from '../components/ui/ErrorBanner';
import Loader from '../components/ui/Loader';
import { useAuth } from '../context/AuthContext';
import { getAllJobRoles, getJobRoles } from '../services/jobService';
import {
  analyzeResumeMatch,
  deleteScan,
  getScanById,
  getStudentScans,
  updateScan,
} from '../services/scanService';

const SAMPLE_RESUME_TEXT = `Aarav Sharma — B.Tech Computer Science (2026)
Skills: JavaScript, React, Tailwind CSS, Node.js, Express, MongoDB, REST APIs, Git, HTML/CSS
Projects:
1. CampusHire Portal: Built a full-stack MERN application with Express REST APIs, MongoDB schema indexing, and React + Tailwind UI.
2. Realtime Quiz Engine: Implemented WebSocket rooms, input validation, and automated unit tests.`;

export function StudentDashboard() {
  const { user } = useAuth();
  const analyzerRef = useRef(null);

  const [rolesState, setRolesState] = useState({
    items: [],
    total: 0,
    page: 1,
    totalPages: 1,
    loading: true,
    error: '',
  });
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);

  const [allRoles, setAllRoles] = useState([]);
  const [scans, setScans] = useState([]);
  const [scansLoading, setScansLoading] = useState(true);
  const [scansError, setScansError] = useState('');

  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [resumeFileName, setResumeFileName] = useState('aarav_resume.txt');
  const [resumeText, setResumeText] = useState('');
  const [analyzerError, setAnalyzerError] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [latestResult, setLatestResult] = useState(null);
  const [editingScanId, setEditingScanId] = useState('');
  const [deletingScanId, setDeletingScanId] = useState('');

  const fetchPagedRoles = useCallback(async () => {
    setRolesState((prev) => ({ ...prev, loading: true, error: '' }));
    try {
      const result = await getJobRoles({
        page,
        limit: 5,
        search,
        sortBy,
      });
      setRolesState({
        items: result.items,
        total: result.total,
        page: result.page,
        totalPages: result.totalPages,
        loading: false,
        error: '',
      });
    } catch (error) {
      setRolesState((prev) => ({
        ...prev,
        loading: false,
        error: error.message || 'Failed to load job roles.',
      }));
    }
  }, [page, search, sortBy]);

  const fetchStudentData = useCallback(async () => {
    setScansLoading(true);
    setScansError('');
    try {
      const [rolesList, scanList] = await Promise.all([
        getAllJobRoles(),
        getStudentScans(),
      ]);
      setAllRoles(rolesList);
      setScans(scanList);
      if (rolesList.length > 0) {
        setSelectedRoleId((prev) => prev || rolesList[0].id);
      }
      if (scanList.length > 0) {
        setLatestResult((prev) => prev || scanList[0]);
      }
    } catch (error) {
      setScansError(error.message || 'Failed to load student scan history.');
    } finally {
      setScansLoading(false);
    }
  }, [setSelectedRoleId, setLatestResult]);

  useEffect(() => {
    let active = true;

    getJobRoles({
      page,
      limit: 5,
      search,
      sortBy,
    })
      .then((result) => {
        if (active) {
          setRolesState({
            items: result.items,
            total: result.total,
            page: result.page,
            totalPages: result.totalPages,
            loading: false,
            error: '',
          });
        }
      })
      .catch((error) => {
        if (active) {
          setRolesState((prev) => ({
            ...prev,
            loading: false,
            error: error.message || 'Failed to load job roles.',
          }));
        }
      });

    return () => {
      active = false;
    };
  }, [page, search, sortBy]);

  useEffect(() => {
    let active = true;

    Promise.all([getAllJobRoles(), getStudentScans()])
      .then(([rolesList, scanList]) => {
        if (!active) {
          return;
        }
        setAllRoles(rolesList);
        setScans(scanList);
        if (rolesList.length > 0) {
          setSelectedRoleId((prev) => prev || rolesList[0].id);
        }
        if (scanList.length > 0) {
          setLatestResult((prev) => prev || scanList[0]);
        }
      })
      .catch((error) => {
        if (active) {
          setScansError(
            error.message || 'Failed to load student scan history.',
          );
        }
      })
      .finally(() => {
        if (active) {
          setScansLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const updateRolesFilter = ({
    nextSearch = search,
    nextSortBy = sortBy,
    nextPage = page,
  }) => {
    setRolesState((prev) => ({ ...prev, loading: true, error: '' }));
    setSearch(nextSearch);
    setSortBy(nextSortBy);
    setPage(nextPage);
  };

  const stats = useMemo(() => {
    const totalScans = scans.length;
    const avgScore =
      totalScans > 0
        ? Math.round(
            scans.reduce((sum, item) => sum + item.matchScore, 0) / totalScans,
          )
        : 0;
    const bestScore =
      totalScans > 0
        ? Math.max(...scans.map((item) => item.matchScore))
        : 0;

    return {
      totalScans,
      avgScore,
      bestScore,
      activeRoles: allRoles.length,
    };
  }, [scans, allRoles.length]);

  const selectedRole = useMemo(
    () => allRoles.find((role) => role.id === selectedRoleId) || null,
    [allRoles, selectedRoleId],
  );

  const handleSelectRoleForAnalyzer = (roleId) => {
    setSelectedRoleId(roleId);
    analyzerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setResumeFileName(file.name);
    if (file.type.startsWith('text/') || /\.(txt|md)$/i.test(file.name)) {
      const content = await file.text();
      setResumeText(content);
    } else {
      setResumeText(
        `Uploaded file: ${file.name}\n(Note: Paste plain text resume bullets below for heuristic extraction.)`,
      );
    }
  };

  const handleAnalyzeSubmit = async (event) => {
    event.preventDefault();
    setAnalyzerError('');

    if (!selectedRole) {
      setAnalyzerError('Select a target job role before analyzing.');
      return;
    }
    if (resumeText.trim().length < 25) {
      setAnalyzerError(
        'Paste at least 25 characters of resume content (or load the sample resume).',
      );
      return;
    }

    setAnalyzing(true);
    try {
      if (editingScanId) {
        const updatedScan = await updateScan(editingScanId, {
          jobRole: selectedRole,
          originalFileName: resumeFileName,
          resumeText,
        });
        setLatestResult(updatedScan);
        setScans((prev) =>
          prev.map((item) => (item.id === updatedScan.id ? updatedScan : item)),
        );
        setEditingScanId('');
      } else {
        const scanResult = await analyzeResumeMatch({
          jobRole: selectedRole,
          originalFileName: resumeFileName,
          resumeText,
        });
        setLatestResult(scanResult);
        setScans((prev) => [scanResult, ...prev]);
      }
    } catch (error) {
      setAnalyzerError(error.message || 'Heuristic analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleEditScan = async (scanId) => {
    setAnalyzerError('');
    try {
      const fullScan = await getScanById(scanId);
      setEditingScanId(fullScan.id);
      if (fullScan.jobRoleId) {
        setSelectedRoleId(fullScan.jobRoleId);
      }
      setResumeFileName(fullScan.originalFileName || 'resume.txt');
      setResumeText(fullScan.resumeText || '');
      setLatestResult(fullScan);
      analyzerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
      setScansError(error.message || 'Failed to load scan details for editing.');
    }
  };

  const handleDeleteScan = async (scanId) => {
    setDeletingScanId(scanId);
    setScansError('');
    try {
      await deleteScan(scanId);
      setScans((prev) => {
        const remaining = prev.filter((item) => item.id !== scanId);
        if (latestResult?.id === scanId) {
          setLatestResult(remaining[0] || null);
        }
        return remaining;
      });
      if (editingScanId === scanId) {
        setEditingScanId('');
        setResumeText('');
      }
    } catch (error) {
      setScansError(error.message || 'Failed to delete resume scan.');
    } finally {
      setDeletingScanId('');
    }
  };

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            Welcome back, {user?.name || 'Student'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Browse campus job openings, evaluate resume alignment, and launch
            role-specific mock interviews.
          </p>
        </div>
        <Link
          to={
            selectedRoleId
              ? `/interview?roleId=${encodeURIComponent(selectedRoleId)}`
              : '/interview'
          }
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          Start Mock Interview
        </Link>
      </div>

      {/* Overview Cards */}
      <section
        aria-label="Student readiness overview"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Resume Scans
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-950">
            {scansLoading ? '—' : stats.totalScans}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Saved evaluations this semester
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Average Heuristic Score
          </p>
          <p className="mt-2 text-3xl font-bold text-indigo-600">
            {scansLoading ? '—' : `${stats.avgScore}%`}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Across target job descriptions
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Best Role Match
          </p>
          <p className="mt-2 text-3xl font-bold text-emerald-600">
            {scansLoading ? '—' : `${stats.bestScore}%`}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Highest heuristic alignment so far
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Open Campus Roles
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-950">
            {stats.activeRoles || rolesState.total}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Available for scan &amp; mock prep
          </p>
        </div>
      </section>

      {/* Job Roles Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Campus Job Roles
            </h2>
            <p className="text-sm text-slate-600">
              Search, sort, and select a role for resume matching or mock
              practice.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div>
              <label htmlFor="job-search" className="sr-only">
                Search job roles
              </label>
              <input
                id="job-search"
                type="search"
                value={search}
                onChange={(event) => {
                  updateRolesFilter({
                    nextSearch: event.target.value,
                    nextPage: 1,
                  });
                }}
                placeholder="Search title, company, skill..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:w-64"
              />
            </div>

            <div>
              <label htmlFor="job-sort" className="sr-only">
                Sort job roles
              </label>
              <select
                id="job-sort"
                value={sortBy}
                onChange={(event) => {
                  updateRolesFilter({
                    nextSortBy: event.target.value,
                    nextPage: 1,
                  });
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:w-auto"
              >
                <option value="newest">Sort: Newest</option>
                <option value="ctc">Sort: Highest CTC</option>
                <option value="title">Sort: Title (A-Z)</option>
                <option value="company">Sort: Company (A-Z)</option>
              </select>
            </div>
          </div>
        </div>

        <ErrorBanner
          message={rolesState.error}
          onRetry={fetchPagedRoles}
          className="mt-5"
        />

        <div className="mt-5">
          {rolesState.loading ? (
            <div className="space-y-3">
              <Loader variant="skeleton" label="Loading campus job roles..." />
              <Loader variant="skeleton" label="Loading campus job roles..." />
            </div>
          ) : rolesState.items.length === 0 ? (
            <EmptyState
              title="No matching job roles"
              subtitle="Try clearing your search keyword or changing sort filters."
              actionLabel={search ? 'Clear search' : undefined}
              onAction={
                search
                  ? () => {
                      updateRolesFilter({ nextSearch: '', nextPage: 1 });
                    }
                  : undefined
              }
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead>
                    <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <th className="py-3 pr-4">Role &amp; Company</th>
                      <th className="px-4 py-3">Location</th>
                      <th className="px-4 py-3">CTC</th>
                      <th className="px-4 py-3">Required Skills</th>
                      <th className="py-3 pl-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rolesState.items.map((role) => (
                      <tr key={role.id} className="hover:bg-slate-50/70">
                        <td className="py-4 pr-4">
                          <p className="font-semibold text-slate-900">
                            {role.title}
                          </p>
                          <p className="text-xs text-slate-500">
                            {role.company} · {role.experienceLevel}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-slate-600">
                          {role.location}
                        </td>
                        <td className="px-4 py-4 font-semibold text-slate-900">
                          {role.ctcLpa.toFixed(1)} LPA
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex flex-wrap gap-1.5">
                            {role.requiredSkills.slice(0, 4).map((skill) => (
                              <span
                                key={skill}
                                className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                              >
                                {skill}
                              </span>
                            ))}
                            {role.requiredSkills.length > 4 && (
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
                                +{role.requiredSkills.length - 4}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-4 pl-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <Link
                              to={`/resume-scanner?roleId=${encodeURIComponent(role.id)}`}
                              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                            >
                              Scan Resume
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleSelectRoleForAnalyzer(role.id)}
                              className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                            >
                              Analyze Resume
                            </button>
                            <Link
                              to={`/interview?roleId=${encodeURIComponent(role.id)}`}
                              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                              Practice
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-sm">
                <p className="text-slate-600">
                  Showing page{' '}
                  <span className="font-semibold text-slate-900">
                    {rolesState.page}
                  </span>{' '}
                  of{' '}
                  <span className="font-semibold text-slate-900">
                    {rolesState.totalPages}
                  </span>{' '}
                  ({rolesState.total} roles)
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={rolesState.page <= 1}
                    onClick={() =>
                      updateRolesFilter({ nextPage: Math.max(1, page - 1) })
                    }
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={rolesState.page >= rolesState.totalPages}
                    onClick={() =>
                      updateRolesFilter({
                        nextPage: Math.min(rolesState.totalPages, page + 1),
                      })
                    }
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Resume-to-JD Heuristic Analyzer & Recent Scans */}
      <section
        ref={analyzerRef}
        className="grid gap-6 lg:grid-cols-12"
      >
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Resume-to-JD Heuristic Analyzer
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Compare your resume text against a target job description to spot
                keyword gaps.
              </p>
            </div>
          </div>

          <div
            role="note"
            className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900"
          >
            Disclaimer: AI-generated heuristic assessment, not an official
            corporate ATS score.
          </div>

          <ErrorBanner message={analyzerError} className="mt-4" />

          <form onSubmit={handleAnalyzeSubmit} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="analyzer-role"
                  className="block text-sm font-medium text-slate-800"
                >
                  Target Job Role <span className="text-rose-600">*</span>
                </label>
                <select
                  id="analyzer-role"
                  value={selectedRoleId}
                  onChange={(event) => setSelectedRoleId(event.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                >
                  {allRoles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.title} — {role.company}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="resume-file-input"
                  className="block text-sm font-medium text-slate-800"
                >
                  Upload Resume (.txt / .md)
                </label>
                <input
                  id="resume-file-input"
                  type="file"
                  accept=".txt,.md,.pdf,.doc,.docx"
                  onChange={handleFileUpload}
                  className="mt-1.5 block w-full cursor-pointer rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="resume-text"
                  className="block text-sm font-medium text-slate-800"
                >
                  Resume Content <span className="text-rose-600">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setResumeText(SAMPLE_RESUME_TEXT)}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Load sample resume
                </button>
              </div>
              <textarea
                id="resume-text"
                rows={6}
                aria-required="true"
                value={resumeText}
                onChange={(event) => setResumeText(event.target.value)}
                placeholder="Paste your skills, projects, and experience bullets here..."
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                File label: <span className="font-medium">{resumeFileName}</span>
              </p>
              <div className="flex items-center gap-2">
                {editingScanId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingScanId('');
                      setResumeText('');
                    }}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel Edit
                  </button>
                )}
                <button
                  type="submit"
                  disabled={analyzing}
                  className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {analyzing ? (
                    <Loader
                      size="sm"
                      label={editingScanId ? 'Updating scan...' : 'Running heuristic scan...'}
                    />
                  ) : editingScanId ? (
                    'Update & Re-Analyze'
                  ) : (
                    'Run Heuristic Scan'
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>

        <div className="space-y-6 lg:col-span-5">
          {/* Latest Heuristic Breakdown */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h3 className="text-base font-semibold text-slate-900">
              Latest Heuristic Result
            </h3>

            {scansLoading ? (
              <Loader
                variant="skeleton"
                label="Loading latest heuristic scan..."
                className="mt-4"
              />
            ) : !latestResult ? (
              <EmptyState
                title="No scans yet"
                subtitle="Run your first resume scan on the left to inspect skill coverage."
                className="mt-4"
              />
            ) : (
              <div className="mt-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {latestResult.jobTitle}
                    </p>
                    <p className="text-xs text-slate-500">
                      {latestResult.company} · {latestResult.originalFileName}
                    </p>
                  </div>
                  <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-bold text-indigo-700">
                    {latestResult.matchScore}%
                  </span>
                </div>

                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all"
                    style={{ width: `${latestResult.matchScore}%` }}
                  />
                </div>

                <p className="text-sm leading-relaxed text-slate-600">
                  {latestResult.summary}
                </p>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                    Matched Skills
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {latestResult.matchedSkills.length > 0 ? (
                      latestResult.matchedSkills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 ring-inset"
                        >
                          {skill}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-500">None yet</span>
                    )}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                    Missing / Unverified Skills
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {latestResult.missingSkills.length > 0 ? (
                      latestResult.missingSkills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200 ring-inset"
                        >
                          {skill}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-emerald-700">
                        All listed JD skills covered
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Scan History */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h3 className="text-base font-semibold text-slate-900">
              Recent Scan History
            </h3>
            <ErrorBanner
              message={scansError}
              onRetry={fetchStudentData}
              className="mt-3"
            />
            <ul className="mt-4 divide-y divide-slate-100">
              {scans.length === 0 ? (
                <li className="py-4 text-center text-sm text-slate-500">
                  No saved scans yet.
                </li>
              ) : (
                scans.slice(0, 6).map((scan) => (
                  <li
                    key={scan.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <button
                      type="button"
                      onClick={() => setLatestResult(scan)}
                      className="text-left hover:text-indigo-600"
                    >
                      <p className="text-sm font-medium text-slate-900">
                        {scan.jobTitle}
                      </p>
                      <p className="text-xs text-slate-500">
                        {scan.originalFileName}
                      </p>
                    </button>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800">
                        {scan.matchScore}%
                      </span>
                      <button
                        type="button"
                        onClick={() => handleEditScan(scan.id)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={deletingScanId === scan.id}
                        onClick={() => handleDeleteScan(scan.id)}
                        className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                      >
                        {deletingScanId === scan.id ? '...' : 'Delete'}
                      </button>
                    </div>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      </section>
    </main>
  );
}

export default StudentDashboard;
