 # Product Requirements Document (PRD) — CampusHire AI

## 1. Project Overview
*CampusHire AI* is a full-stack MERN (MongoDB, Express, React, Node.js) Placement Readiness & AI Mock Interview Portal built for MCA/B.Tech students and college Training & Placement (T&P) cells.
- Students can browse active job roles, upload their PDF resumes for an AI-driven heuristic skill-gap analysis against specific Job Descriptions (JDs), and practice role-based technical mock interviews.
- Admins (Placement Officers) can publish and manage job roles and monitor batch-wide readiness metrics and skill gaps.

## 2. User Roles & Permissions (RBAC Matrix)
1. *student (Default Role):*
   - Register, log in, log out, and view own profile.
   - Browse, search, and filter active JobRole listings.
   - Upload a PDF resume (<= 5MB) against a selected JobRole to generate a ResumeScan.
   - View personal ResumeScan history.
   - Start and complete multi-turn InterviewSession mock interviews for a selected JobRole.
2. *admin (Placement Officer Role):*
   - Create, update, and deactivate JobRole listings.
   - View batch-level analytics (total students, total scans, average heuristic score, top missing skills across the batch).

## 3. Tech Stack & Architecture
- *Monorepo Layout:* /client (React + Vite + Tailwind CSS) and /server (Node.js + Express + Mongoose).
- *Database:* MongoDB Atlas via Mongoose ODM.
- *Authentication:* HS256 JWT stored strictly inside httpOnly, sameSite: 'lax' cookies (cookie-parser).
- *Validation & Security:* Zod schema validation for all incoming payloads and query parameters, bcryptjs password hashing, strict CORS with credentials: true.
- *AI Integration:* Server-side LLM API call (Gemini / OpenAI) with strict Structured JSON Output, PDF text extraction via multer + pdf-parse, and deterministic mock fallback mode (USE_MOCK_AI=true).

## 4. Database Schema Contracts (Mongoose)

### 4.1 User (server/src/models/User.js)
- name: String (required, trimmed)
- email: String (required, unique, lowercase, trimmed)
- passwordHash: String (required)
- role: String (enum: ['student', 'admin'], default: 'student')
- timestamps: true (createdAt, updatedAt)

### 4.2 JobRole (server/src/models/JobRole.js)
- title: String (required, trimmed)
- company: String (required, trimmed)
- description: String (required)
- requiredSkills: [String] (required)
- isActive: Boolean (default: true)
- createdBy: ObjectId (ref: 'User', required)
- timestamps: true

### 4.3 ResumeScan (server/src/models/ResumeScan.js) — Referencing + Compound Index
- userId: ObjectId (ref: 'User', required)
- jobRoleId: ObjectId (ref: 'JobRole', required)
- heuristicScore: Number (min: 0, max: 100, required)
- matchedSkills: [String]
- missingSkills: [String]
- feedback: String
- timestamps: true
- *Index:* { userId: 1, createdAt: -1 }

### 4.4 InterviewSession (server/src/models/InterviewSession.js) — Embedding
- userId: ObjectId (ref: 'User', required)
- jobRoleId: ObjectId (ref: 'JobRole', required)
- status: String (enum: ['in_progress', 'completed'], default: 'in_progress')
- turns: Embedded array of subdocuments { question: String, answer: String, score: Number (0-10), feedback: String }
- overallScore: Number (default: 0)
- timestamps: true

## 5. REST API Specification
- GET /api/health — Public health check returning { status: "ok", timestamp }.
- POST /api/auth/register — Register new user, set httpOnly JWT cookie, return sanitized user profile.
- POST /api/auth/login — Authenticate credentials, set httpOnly JWT cookie, return sanitized user profile.
- POST /api/auth/logout — Clear JWT cookie.
- GET /api/auth/me — Return current authenticated user (verifyToken).
- GET /api/jobs — Paginated, searchable, sortable active job roles (page, limit, search, sortBy).
- POST /api/jobs — Create a new job role (verifyToken, authorizeRoles('admin')).
- POST /api/scans — …
