import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import EmptyState from '../components/ui/EmptyState';
import ErrorBanner from '../components/ui/ErrorBanner';
import Loader from '../components/ui/Loader';
import {
  getInterviewById,
  getMyInterviews,
  startInterview,
  submitAnswer,
} from '../services/interviewService';
import * as jobService from '../services/jobService';

const MAX_QUESTIONS = 5;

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

const getRoleInfo = (session) => {
  const populated =
    session?.jobRoleId && typeof session.jobRoleId === 'object'
      ? session.jobRoleId
      : null;
  return {
    title: populated?.title || session?.jobTitle || 'Campus Role',
    company: populated?.company || session?.company || 'Partner Company',
  };
};

const getScoreBadgeClass = (scoreOutOfTen) => {
  if (scoreOutOfTen >= 8) {
    return 'bg-emerald-50 text-emerald-700 ring-emerald-200';
  }
  if (scoreOutOfTen >= 5) {
    return 'bg-amber-50 text-amber-800 ring-amber-200';
  }
  return 'bg-rose-50 text-rose-700 ring-rose-200';
};

const getOverallScoreColor = (scoreOutOfHundred) => {
  if (scoreOutOfHundred >= 75) {
    return 'bg-emerald-600';
  }
  if (scoreOutOfHundred >= 50) {
    return 'bg-amber-500';
  }
  return 'bg-rose-500';
};

const computeOverallScore = (session) => {
  if (typeof session?.overallScore === 'number') {
    return Math.round(Math.max(0, Math.min(100, session.overallScore)));
  }
  const scoredTurns = (session?.turns || []).filter(
    (turn) => typeof turn.score === 'number',
  );
  if (scoredTurns.length === 0) {
    return 0;
  }
  const avg =
    scoredTurns.reduce((sum, turn) => sum + turn.score, 0) / scoredTurns.length;
  return Math.round(Math.max(0, Math.min(100, avg * 10)));
};

export function MockInterviewPage() {
  const [searchParams] = useSearchParams();
  const initialRoleIdParam = searchParams.get('roleId') || '';

  const [jobs, setJobs] = useState([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsError, setJobsError] = useState('');
  const [selectedJobRoleId, setSelectedJobRoleId] = useState(initialRoleIdParam);

  const [activeSession, setActiveSession] = useState(null);
  const [starting, setStarting] = useState(false);
  const [sessionError, setSessionError] = useState('');
  const [loadingSessionId, setLoadingSessionId] = useState('');

  const [answer, setAnswer] = useState('');
  const [answerError, setAnswerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');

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

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const sessions = await getMyInterviews();
      setHistory(sessions);
    } catch (error) {
      setHistoryError(error.message || 'Failed to load past interviews.');
    } finally {
      setHistoryLoading(false);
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

    getMyInterviews()
      .then((sessions) => {
        if (active) {
          setHistory(sessions);
        }
      })
      .catch((error) => {
        if (active) {
          setHistoryError(error.message || 'Failed to load past interviews.');
        }
      })
      .finally(() => {
        if (active) {
          setHistoryLoading(false);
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

  const upsertHistoryItem = (updatedSession) => {
    const targetId = updatedSession?.id || updatedSession?._id;
    if (!targetId) {
      return;
    }
    setHistory((prev) => [
      updatedSession,
      ...prev.filter((item) => (item.id || item._id) !== targetId),
    ]);
  };

  const handleStartInterview = async (event) => {
    event?.preventDefault();
    setSessionError('');
    setAnswerError('');

    if (!selectedJobRoleId) {
      setSessionError('Please select a target job role to begin.');
      return;
    }

    setStarting(true);
    try {
      const session = await startInterview(selectedJobRoleId);
      setActiveSession(session);
      setAnswer('');
      upsertHistoryItem(session);
    } catch (error) {
      setSessionError(error.message || 'Unable to start mock interview.');
    } finally {
      setStarting(false);
    }
  };

  const handleSubmitAnswer = async (event) => {
    event.preventDefault();
    setAnswerError('');
    setSessionError('');

    const trimmed = answer.trim();
    if (trimmed.length < 5) {
      setAnswerError('Please write at least 5 characters for your answer.');
      return;
    }
    if (trimmed.length > 3000) {
      setAnswerError('Answer cannot exceed 3,000 characters.');
      return;
    }

    const sessionId = activeSession?.id || activeSession?._id;
    if (!sessionId) {
      setAnswerError('No active interview session found.');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await submitAnswer(sessionId, trimmed);
      setActiveSession(updated);
      setAnswer('');
      upsertHistoryItem(updated);
    } catch (error) {
      setAnswerError(error.message || 'Failed to evaluate your answer.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleInspectSession = async (sessionId) => {
    setSessionError('');
    setAnswerError('');
    setLoadingSessionId(sessionId);
    try {
      const session = await getInterviewById(sessionId);
      setActiveSession(session);
      setAnswer('');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      setSessionError(error.message || 'Failed to load interview session.');
    } finally {
      setLoadingSessionId('');
    }
  };

  const handleResetToStart = () => {
    setActiveSession(null);
    setAnswer('');
    setAnswerError('');
    setSessionError('');
  };

  const activeTurns = activeSession?.turns || [];
  const isCompleted = activeSession?.status === 'completed';
  const currentTurnNumber = Math.min(activeTurns.length, MAX_QUESTIONS);
  const currentTurn =
    activeSession && !isCompleted ? activeTurns[activeTurns.length - 1] : null;
  const previousTurns =
    activeSession && !isCompleted ? activeTurns.slice(0, -1) : [];
  const activeRole = getRoleInfo(activeSession);
  const overallScore = computeOverallScore(activeSession);

  return (
    <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
          AI Mock Interview
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Practice a 5-question adaptive interview tailored to your target campus
          role with per-turn scoring and feedback.
        </p>
      </div>

      <ErrorBanner message={sessionError} />

      {/* View 1: Start View */}
      {!activeSession && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <h2 className="text-lg font-semibold text-slate-900">
            Start a New Mock Interview
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Choose an active campus job role. You will answer 5 progressive
            questions and receive an overall readiness score (0–100).
          </p>

          <ErrorBanner
            message={jobsError}
            onRetry={loadJobs}
            className="mt-4"
          />

          <form onSubmit={handleStartInterview} className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="interviewJobRole"
                className="block text-sm font-medium text-slate-800"
              >
                Target Job Role <span className="text-rose-600">*</span>
              </label>

              {jobsLoading ? (
                <div className="mt-2">
                  <Loader size="sm" label="Loading active job roles..." />
                </div>
              ) : (
                <select
                  id="interviewJobRole"
                  value={selectedJobRoleId}
                  onChange={(event) => setSelectedJobRoleId(event.target.value)}
                  disabled={jobs.length === 0 || starting}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-50"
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
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {selectedJob.requiredSkills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={starting || jobsLoading || jobs.length === 0 || !selectedJobRoleId}
              className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {starting ? (
                <Loader
                  size="sm"
                  label="Generating Question 1..."
                  className="text-white"
                />
              ) : (
                'Start Mock Interview'
              )}
            </button>
          </form>
        </section>
      )}

      {/* View 2: Active Session View */}
      {activeSession && !isCompleted && (
        <section className="space-y-6">
          {/* Progress header */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {activeRole.title}{' '}
                  <span className="font-normal text-slate-500">
                    · {activeRole.company}
                  </span>
                </p>
                <p className="mt-0.5 text-xs font-medium text-indigo-700">
                  Question {currentTurnNumber} of {MAX_QUESTIONS}
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetToStart}
                disabled={submitting}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Exit Session
              </button>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                style={{
                  width: `${Math.round((previousTurns.length / MAX_QUESTIONS) * 100)}%`,
                }}
              />
            </div>
          </div>

          {/* Current question card & answer form */}
          {currentTurn && (
            <div className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-xs">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                  Interviewer · Question {currentTurnNumber} of {MAX_QUESTIONS}
                </p>
                <p className="mt-1.5 text-base font-semibold leading-relaxed text-slate-900">
                  {currentTurn.question}
                </p>
              </div>

              <form onSubmit={handleSubmitAnswer} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="answer"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Your Answer <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    id="answer"
                    name="answer"
                    rows={5}
                    maxLength={3000}
                    required
                    disabled={submitting}
                    value={answer}
                    onChange={(event) => {
                      setAnswer(event.target.value);
                      if (answerError) {
                        setAnswerError('');
                      }
                    }}
                    placeholder="Share your approach, tradeoffs, technologies used, and measurable outcomes..."
                    aria-invalid={Boolean(answerError)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-50"
                  />
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    {answerError ? (
                      <p role="alert" className="font-medium text-rose-600">
                        {answerError}
                      </p>
                    ) : (
                      <p className="text-slate-500">
                        Minimum 5 characters. Answers are evaluated as untrusted
                        data.
                      </p>
                    )}
                    <span className="text-slate-400">
                      {answer.length} / 3000
                    </span>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? (
                      <Loader
                        size="sm"
                        label="Evaluating answer..."
                        className="text-white"
                      />
                    ) : (
                      'Submit Answer'
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Previous Turns */}
          {previousTurns.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-base font-semibold text-slate-900">
                Previous Turns ({previousTurns.length})
              </h2>
              {previousTurns.map((turn, index) => (
                <article
                  key={`${index}-${turn.question.slice(0, 20)}`}
                  className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Question {index + 1}
                    </p>
                    {typeof turn.score === 'number' && (
                      <span
                        className={`rounded-full px-3 py-0.5 text-xs font-bold ring-1 ring-inset ${getScoreBadgeClass(turn.score)}`}
                      >
                        Score: {turn.score}/10
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-slate-900">
                    {turn.question}
                  </p>
                  <div className="rounded-xl bg-slate-50 p-3.5 text-sm text-slate-700">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Your Answer
                    </p>
                    <p className="mt-1 whitespace-pre-line">{turn.answer}</p>
                  </div>
                  {turn.feedback && (
                    <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3.5 text-sm text-indigo-950">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
                        AI Feedback
                      </p>
                      <p className="mt-1">{turn.feedback}</p>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* View 3: Completed Summary View */}
      {activeSession && isCompleted && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 ring-inset">
                  Interview Completed
                </span>
                <h2 className="mt-3 text-2xl font-bold text-slate-950">
                  Overall Score: {overallScore} / 100
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {activeRole.title} · {activeRole.company}
                  {activeSession.createdAt
                    ? ` · ${formatDateTime(activeSession.createdAt)}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetToStart}
                className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
              >
                Start New Interview
              </button>
            </div>

            <div
              role="progressbar"
              aria-valuenow={overallScore}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Overall interview score"
              className="mt-5 h-3 w-full overflow-hidden rounded-full bg-slate-100"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${getOverallScoreColor(overallScore)}`}
                style={{ width: `${overallScore}%` }}
              />
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              Turn-by-Turn Breakdown ({activeTurns.length})
            </h3>
            {activeTurns.map((turn, index) => (
              <article
                key={`${index}-${turn.question.slice(0, 20)}`}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Question {index + 1}
                  </p>
                  {typeof turn.score === 'number' && (
                    <span
                      className={`rounded-full px-3 py-0.5 text-xs font-bold ring-1 ring-inset ${getScoreBadgeClass(turn.score)}`}
                    >
                      {turn.score} / 10
                    </span>
                  )}
                </div>
                <p className="text-sm font-semibold text-slate-900">
                  {turn.question}
                </p>
                <div className="rounded-xl bg-slate-50 p-3.5 text-sm text-slate-700">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Your Answer
                  </p>
                  <p className="mt-1 whitespace-pre-line">
                    {turn.answer || 'No answer recorded.'}
                  </p>
                </div>
                {turn.feedback && (
                  <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3.5 text-sm text-indigo-950">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
                      Evaluation Feedback
                    </p>
                    <p className="mt-1">{turn.feedback}</p>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Past Sessions */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Past Sessions
            </h2>
            <p className="text-sm text-slate-600">
              Click any completed session to inspect its full Q&amp;A breakdown,
              or resume an in-progress interview.
            </p>
          </div>
          <button
            type="button"
            onClick={loadHistory}
            disabled={historyLoading}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Refresh
          </button>
        </div>

        <ErrorBanner
          message={historyError}
          onRetry={loadHistory}
          className="mt-4"
        />

        <div className="mt-5">
          {historyLoading ? (
            <div className="space-y-3">
              <Loader variant="skeleton" label="Loading past interviews..." />
              <Loader variant="skeleton" label="Loading past interviews..." />
            </div>
          ) : history.length === 0 ? (
            <EmptyState
              title="No mock interviews yet"
              subtitle="Select a job role above and start your first 5-question interview session."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {history.map((session) => {
                const sessionId = session.id || session._id;
                const activeId = activeSession?.id || activeSession?._id;
                const isSelected = sessionId && sessionId === activeId;
                const role = getRoleInfo(session);
                const answered =
                  session.answeredCount ??
                  (session.turns || []).filter((t) => Boolean(t.answer)).length;
                const score = computeOverallScore(session);

                return (
                  <li key={sessionId} className="py-3">
                    <button
                      type="button"
                      disabled={loadingSessionId === sessionId}
                      onClick={() => handleInspectSession(sessionId)}
                      className={`flex w-full flex-wrap items-center justify-between gap-4 rounded-xl border px-4 py-3 text-left transition ${
                        isSelected
                          ? 'border-indigo-300 bg-indigo-50/50'
                          : 'border-slate-200 bg-white hover:border-indigo-200 hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {role.title}{' '}
                          <span className="font-normal text-slate-500">
                            · {role.company}
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {answered} / {MAX_QUESTIONS} answered
                          {session.createdAt
                            ? ` · ${formatDateTime(session.createdAt)}`
                            : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {loadingSessionId === sessionId && (
                          <Loader size="sm" label="Loading..." />
                        )}
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            session.status === 'completed'
                              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 ring-inset'
                              : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200 ring-inset'
                          }`}
                        >
                          {session.status?.replace('_', ' ')}
                        </span>
                        {session.status === 'completed' && (
                          <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-bold text-slate-800">
                            {score} / 100
                          </span>
                        )}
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

export default MockInterviewPage;
