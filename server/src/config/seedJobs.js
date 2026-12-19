import JobRole from '../models/JobRole.js';

const DEFAULT_JOB_ROLES = [
  {
    title: 'Software Development Engineer I',
    company: 'CloudScale Systems',
    location: 'Bengaluru (Hybrid)',
    ctcLpa: 14.5,
    experienceLevel: 'Fresher / 0-1 yrs',
    description:
      'Design and ship scalable REST APIs, data pipelines, and responsive web interfaces with automated test coverage.',
    requiredSkills: ['JavaScript', 'React', 'Node.js', 'MongoDB', 'REST APIs', 'Git'],
  },
  {
    title: 'Frontend Engineer',
    company: 'PixelCraft Labs',
    location: 'Hyderabad (On-site)',
    ctcLpa: 11.0,
    experienceLevel: 'Fresher / 0-1 yrs',
    description:
      'Build accessible, high-performance React applications using Tailwind CSS, client-side state management, and modern bundling.',
    requiredSkills: ['React', 'Tailwind CSS', 'TypeScript', 'HTML/CSS', 'Accessibility', 'REST APIs'],
  },
  {
    title: 'Backend Platform Engineer',
    company: 'FinLedger Tech',
    location: 'Pune (Hybrid)',
    ctcLpa: 16.0,
    experienceLevel: 'Fresher / 0-1 yrs',
    description:
      'Architect secure authentication services, schema validation, and database indexing for high-throughput financial workflows.',
    requiredSkills: ['Node.js', 'Express', 'MongoDB', 'SQL', 'Docker', 'System Design'],
  },
  {
    title: 'Full Stack Developer Intern',
    company: 'EduPulse AI',
    location: 'Remote',
    ctcLpa: 8.5,
    experienceLevel: 'Internship -> PPO',
    description:
      'Collaborate across the MERN stack to build interactive student analytics dashboards and AI feedback pipelines.',
    requiredSkills: ['React', 'Node.js', 'Express', 'MongoDB', 'Tailwind CSS', 'Git'],
  },
  {
    title: 'Data Analyst',
    company: 'MetricWave Analytics',
    location: 'Gurugram (Hybrid)',
    ctcLpa: 9.8,
    experienceLevel: 'Fresher',
    description:
      'Transform raw operational datasets into executive KPI dashboards, cohort reports, and SQL-backed forecasting models.',
    requiredSkills: ['SQL', 'Python', 'Pandas', 'Data Visualization', 'Statistics', 'Excel'],
  },
  {
    title: 'Cloud & DevOps Associate',
    company: 'SkyNetics Cloud',
    location: 'Chennai (Hybrid)',
    ctcLpa: 12.2,
    experienceLevel: 'Fresher',
    description:
      'Automate CI/CD pipelines, containerize microservices, and manage cloud observability and IAM policies.',
    requiredSkills: ['Docker', 'Linux', 'CI/CD', 'AWS', 'Git', 'Networking'],
  },
];

/**
 * Seeds starter campus job roles once when the JobRole collection is empty,
 * so newly deployed environments have active roles ready for student scans.
 */
export const seedDefaultJobRolesIfEmpty = async () => {
  const existingCount = await JobRole.countDocuments();
  if (existingCount === 0) {
    await JobRole.insertMany(DEFAULT_JOB_ROLES);
    console.log(`Seeded ${DEFAULT_JOB_ROLES.length} starter campus job roles`);
  }
};
