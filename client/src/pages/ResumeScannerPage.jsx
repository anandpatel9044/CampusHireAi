import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import EmptyState from '../components/ui/EmptyState';
import ErrorBanner from '../components/ui/ErrorBanner';
import Loader from '../components/ui/Loader';
import * as jobService from '../services/jobService';
import { getMyScans, uploadResumeScan } from '../services/scanService';

const MAX_PDF_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

const formatFileSize = (bytes) => {
  if (!bytes || bytes <= 0) {
    return '0 KB';
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

const formatDateTime = (value) => {
  if (!value) {
    return '';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getScoreValue = (scan) => {
  const raw = scan?.heuristicScore ?? scan?.matchScore ?? 0;
  return Math.max(0, Math.min(100, Math.round(Number(raw) || 0)));
};

const getScoreBarColor = (score) => {
  if (score >= 75) {
    return 'bg-emerald-600';
  }
  if (score >= 50) {
    return 'bg-amber-500';
  }
  return 'bg-rose-500';
};

const getScoreBadgeColor = (score) => {
  if (score >= 75) {
    return 'bg-emerald-50 text-emerald-700 ring-emerald-200';
  }
  if (score >= 50) {
    return 'bg-amber-50 text-amber-800 ring-amber-200';
  }
  return 'bg-rose-50 text-rose-700 ring-rose-200';
};

const getRoleDisplay = (scan) => {
  const populatedRole =
    scan?.jobRoleId && typeof scan.jobRoleId === 'object'
      ? scan.jobRoleId
      : null;
  return {
    title: populatedRole?.title || scan?.jobTitle || 'Campus Role',
    company: populatedRole?.company || scan?.company || 'Partner Company',
  };
};

export function ResumeScannerPage() {
  const [searchParams] = useSearchParams();
  const initialRoleIdParam = searchParams.get('roleId') || '';
  const fileInputRef = useRef(null);

  const [jobs, setJobs] = useState([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsError, setJobsError] = useState('');
  const [selectedJobRoleId, setSelectedJobRoleId] = useState(initialRoleIdParam);

  const [selectedFile, setSelectedFile] = useState(null);
  const [formError, setFormError] = useState('');
  const [scanning, setScanning] = useState(false);

  const [scans, setScans] = useState([]);
  const [scansLoading, setScansLoading] = useState(true);
  const [scansError, setScansError] = useState('');
  const [latestResult, setLatestResult] = useState(null);

  const loadJobs = useCallback(async () => {
    setJobsLoading(true);
    setJobsError('');
    try {
      const roles = await jobService.getJobs();
      setJobs(roles);
      setSelectedJobRoleId((prev) => {
        if (prev && roles.some((role) => (role.id || role._id) === prev)) {
          return prev;
        }
        if (
          initialRoleIdParam &&
          roles.some((role) => (role.id || role._id) === initialRoleIdParam)
        ) {
          return initialRoleIdParam;
        }
        return roles[0]?.id || roles[0]?._id || '';
      });
    } catch (error) {
      setJobsError(error.message || 'Failed to load job roles.');
    } finally {
      setJobsLoading(false);
    }
  }, [initialRoleIdParam]);

  const loadMyScans = useCallback(async () => {
    setScansLoading(true);
    setScansError('');
    try {
      const history = await getMyScans();
      setScans(history);
      setLatestResult((prev) => prev || history[0] || null);
    } catch (error) {
      setScansError(error.message || 'Failed to load scan history.');
    } finally {
      setScansLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    jobService
      .getJobs()
      .then((roles) => {
        if (!active) {
          return;
        }
        setJobs(roles);
        setSelectedJobRoleId((prev) => {
          if (prev && roles.some((role) => (role.id || role._id) === prev)) {
            return prev;
          }
          if (
            initialRoleIdParam &&
            roles.some((role) => (role.id || role._id) === initialRoleIdParam)
          ) {
            return initialRoleIdParam;
          }
          return roles[0]?.id || roles[0]?._id || '';
        });
      })
      .catch((error) => {
        if (active) {
          setJobsError(error.message || 'Failed to load job roles.');
        }
      })
      .finally(() => {
        if (active) {
          setJobsLoading(false);
        }
      });

    getMyScans()
      .then((history) => {
        if (!active) {
          return;
        }
        setScans(history);
        setLatestResult((prev) => prev || history[0] || null);
      })
      .catch((error) => {
        if (active) {
          setScansError(error.message || 'Failed to load scan history.');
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
  }, [initialRoleIdParam]);

  const selectedJob = useMemo(
    () => jobs.find((role) => (role.id || role._id) === selectedJobRoleId) || null,
    [jobs, selectedJobRoleId],
  );

  const handleFileChange = (event) => {
    setFormError('');
    const file = event.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (file.type !== 'application/pdf') {
      setSelectedFile(null);
      event.target.value = '';
      setFormError('Invalid file type. Please upload a PDF file (.pdf).');
      return;
    }

    if (file.size > MAX_PDF_SIZE_BYTES) {
      setSelectedFile(null);
      event.target.value = '';
      setFormError('File exceeds the 5MB limit. Please choose a smaller PDF.');
      return;
    }

    setSelectedFile(file);
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    setFormError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');

    if (!selectedJobRoleId) {
      setFormError('Please select a target job role.');
      return;
    }

    if (!selectedFile) {
      setFormError('Please select a PDF resume to upload.');
      return;
    }

    if (selectedFile.type !== 'application/pdf') {
      setFormError('Only PDF files (application/pdf) are allowed.');
      return;
    }

    if (selectedFile.size > MAX_PDF_SIZE_BYTES) {
      setFormError('File exceeds the 5MB limit. Please choose a smaller PDF.');
      return;
    }

    setScanning(true);
    try {
      const result = await uploadResumeScan(selectedFile, selectedJobRoleId);
      setLatestResult(result);
      setScans((prev) => [
        result,
        ...prev.filter((item) => (item.id || item._id) !== (result.id || result._id)),
      ]);
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      setFormError(error.message || 'Resume scan failed. Please try again.');
    } finally {
      setScanning(false);
    }
  };

  const latestScore = getScoreValue(latestResult);
  const latestRole = getRoleDisplay(latestResult);
  const latestMatched = Array.isArray(latestResult?.matchedSkills)
    ? latestResult.matchedSkills
    : [];
  const latestMissing = Array.isArray(latestResult?.missingSkills)
    ? latestResult.missingSkills
    : [];
  const latestFeedback = latestResult?.feedback || latestResult?.summary || '';

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
          PDF Resume Scanner
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload your PDF resume (max 5MB) to run an AI-assisted heuristic
          skill-gap analysis against a target campus role.
        </p>
      </div>

      <section className="grid gap-6 lg:grid-cols-12">
        {/* Upload Form */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6">
          <h2 className="text-lg font-semibold text-slate-900">
            Upload &amp; Analyze Resume
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            PDF files are parsed securely in memory and never stored on disk.
          </p>

          <div
            role="note"
            className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900"
          >
            Disclaimer: Scores and feedback are AI-generated heuristic
            assessments, not official corporate ATS ratings.
          </div>

          <ErrorBanner
            message={jobsError}
            onRetry={loadJobs}
            className="mt-4"
          />
          <ErrorBanner message={formError} className="mt-4" />

          <form onSubmit={handleSubmit} className="mt-5 space-y-5">
            <div>
              <label
                htmlFor="jobRole"
                className="block text-sm font-medium text-slate-800"
              >
                Target Job Role <span className="text-rose-600">*</span>
              </label>
              {jobsLoading ? (
                <div className="mt-2">
                  <Loader size="sm" label="Loading job roles..." />
                </div>
              ) : (
                <select
                  id="jobRole"
                  name="jobRole"
                  value={selectedJobRoleId}
                  onChange={(event) => setSelectedJobRoleId(event.target.value)}
                  disabled={jobs.length === 0 || scanning}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                >
                  {jobs.length === 0 ? (
                    <option value="">No active job roles available</option>
                  ) : (
                    jobs.map((role) => {
                      const id = role.id || role._id;
                      return (
                        <option key={id} value={id}>
                          {role.title} — {role.company}
                        </option>
                      );
                    })
                  )}
                </select>
              )}

              {selectedJob?.requiredSkills?.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {selectedJob.requiredSkills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="resumePdf"
                className="block text-sm font-medium text-slate-800"
              >
                Resume PDF (max 5MB) <span className="text-rose-600">*</span>
              </label>
              <input
                ref={fileInputRef}
                id="resumePdf"
                name="resume"
                type="file"
                accept="application/pdf"
                disabled={scanning}
                onChange={handleFileChange}
                className="mt-1.5 block w-full cursor-pointer rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3.5 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-60"
              />
              {selectedFile && (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  <span className="truncate font-medium">
                    {selectedFile.name} ({formatFileSize(selectedFile.size)})
                  </span>
                  <button
                    type="button"
                    onClick={handleClearFile}
                    disabled={scanning}
                    className="shrink-0 font-semibold text-rose-600 hover:text-rose-700 disabled:opacity-50"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={scanning || jobsLoading || jobs.length === 0 || !selectedFile}
              className="inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {scanning ? (
                <Loader
                  size="sm"
                  label="Scanning PDF resume..."
                  className="text-white"
                />
              ) : (
                'Scan Resume'
              )}
            </button>
          </form>
        </div>

        {/* Latest Result Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6">
          <h2 className="text-lg font-semibold text-slate-900">
            Latest Scan Result
          </h2>

          {scanning ? (
            <div className="mt-6 flex flex-col items-center justify-center py-10 text-center">
              <Loader size="lg" label="Analyzing your PDF with heuristic model..." />
              <p className="mt-3 text-xs text-slate-500">
                Extracting text and comparing against required job skills.
              </p>
            </div>
          ) : scansLoading ? (
            <Loader
              variant="skeleton"
              label="Loading latest scan result..."
              className="mt-4"
            />
          ) : !latestResult ? (
            <EmptyState
              title="No scan result yet"
              subtitle="Select a job role and upload a PDF resume to inspect your heuristic score and skill gaps."
              className="mt-4"
            />
          ) : (
            <div className="mt-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {latestRole.title}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {latestRole.company} ·{' '}
                    {latestResult.originalFileName || 'resume.pdf'}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center rounded-full px-3.5 py-1 text-sm font-bold ring-1 ring-inset ${getScoreBadgeColor(latestScore)}`}
                >
                  {latestScore} / 100
                </span>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-600">
                  <span>Heuristic Skill Match</span>
                  <span>{latestScore}%</span>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={latestScore}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Heuristic score"
                  className="h-3 w-full overflow-hidden rounded-full bg-slate-100"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${getScoreBarColor(latestScore)}`}
                    style={{ width: `${latestScore}%` }}
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                  Matched Skills ({latestMatched.length})
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {latestMatched.length > 0 ? (
                    latestMatched.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 ring-inset"
                      >
                        {skill}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-500">
                      No required skills detected yet.
                    </span>
                  )}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                  Missing Skills ({latestMissing.length})
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {latestMissing.length > 0 ? (
                    latestMissing.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200 ring-inset"
                      >
                        {skill}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs font-medium text-emerald-700">
                      Great coverage — all required skills matched!
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Feedback
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                  {latestFeedback || 'No feedback available for this scan.'}
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* My Scan History */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              My Scan History
            </h2>
            <p className="text-sm text-slate-600">
              Past resume scans ordered newest first. Click any scan to inspect
              its full breakdown above.
            </p>
          </div>
          <button
            type="button"
            onClick={loadMyScans}
            disabled={scansLoading}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Refresh
          </button>
        </div>

        <ErrorBanner
          message={scansError}
          onRetry={loadMyScans}
          className="mt-4"
        />

        <div className="mt-5">
          {scansLoading ? (
            <div className="space-y-3">
              <Loader variant="skeleton" label="Loading scan history..." />
              <Loader variant="skeleton" label="Loading scan history..." />
            </div>
          ) : scans.length === 0 ? (
            <EmptyState
              title="No scans in your history yet"
              subtitle="Upload your first PDF resume above to start tracking your skill-gap progress."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {scans.map((scan) => {
                const scanId = scan.id || scan._id;
                const activeId = latestResult?.id || latestResult?._id;
                const isSelected = scanId && scanId === activeId;
                const score = getScoreValue(scan);
                const role = getRoleDisplay(scan);
                const matchedCount = Array.isArray(scan.matchedSkills)
                  ? scan.matchedSkills.length
                  : 0;
                const missingCount = Array.isArray(scan.missingSkills)
                  ? scan.missingSkills.length
                  : 0;

                return (
                  <li key={scanId} className="py-3.5">
                    <button
                      type="button"
                      onClick={() => setLatestResult(scan)}
                      className={`flex w-full flex-wrap items-center justify-between gap-4 rounded-xl border px-4 py-3 text-left transition ${
                        isSelected
                          ? 'border-indigo-300 bg-indigo-50/50'
                          : 'border-slate-200 bg-white hover:border-indigo-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">
                          {role.title}{' '}
                          <span className="font-normal text-slate-500">
                            · {role.company}
                          </span>
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {scan.originalFileName || 'resume.pdf'}
                          {scan.createdAt
                            ? ` · ${formatDateTime(scan.createdAt)}`
                            : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                          {matchedCount} matched
                        </span>
                        <span className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                          {missingCount} missing
                        </span>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${getScoreBadgeColor(score)}`}
                        >
                          {score}%
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}

export default ResumeScannerPage;
