# ClaimFlow — Phase 1: Claims Core (Team No 8)

Multi-company cashless health insurance claims management system built for **Arogya Mitra TPA Services Private Limited** (LogicVeda Java Full Stack Internship).

## Tech Stack
- **Backend:** Java 21, Spring Boot 3, Spring Security (JWT), Spring Data JPA, PostgreSQL + Flyway, Redis, RabbitMQ
- **Frontend:** React 18, TypeScript, Vite
- **Testing & CI:** JUnit 5, Testcontainers (PostgreSQL), GitHub Actions, Docker, Render

## Folder Structure
```text
├── backend/                  # Spring Boot 3 API + Flyway migrations + Testcontainers tests
├── frontend/                 # React 18 + TypeScript (Vite) UI
├── docs/                     # Design Document, Decision Log, Client Questions
├── docker-compose.yml        # PostgreSQL, Redis, RabbitMQ
├── .github/workflows/ci.yml  # CI pipeline on every push and PR
└── .env.example              # Environment variable template (never commit .env)
```

## Local Setup

### Prerequisites
- JDK 21
- Docker Desktop (running)
- Node.js 22+
- Git

### 1. Configure Environment Variables
```bash
cp .env.example .env
```
> Keep `.env` and any client data files (`AMT_MEMBERS_17NOV.csv`) out of Git.

### 2. Start Infrastructure (PostgreSQL, Redis, RabbitMQ)
```bash
docker compose up -d postgres redis rabbitmq
```

### 3. Run the Backend API
```bash
cd backend
./mvnw spring-boot:run
```
API runs on `http://localhost:8080`. Health check: `GET /actuator/health`.

### 4. Run Backend Tests (JUnit 5 + Testcontainers)
```bash
cd backend
./mvnw test
```

### 5. Run the Frontend
```bash
cd frontend
npm install
npm run dev
```
Frontend runs on `http://localhost:5173`.

## Team & Module Ownership (Team No 8)
| Module | Scope | Primary Owner |
|---|---|---|
| `loader` | CSV parser, RabbitMQ worker & idempotent batch load | Sanket *(backend & Postgres verification: Ayush)* |
| `registration` | Claim registration, cover eligibility & SI lock | Mandhare *(backend & Flyway schema: Ayush)* |
| `numbering` | Per-branch FY claim number generator & 20-thread test | Ayush |
| `stages` | Claim stage transitions, audit history & SLA tracking | Mandhare *(backend state machine: Ayush)* |
| `documents` | Upload validation, required-docs gate, printed PDFs & UI | Suraj *(backend & PDF endpoints: Ayush)* |
| `calculation` | Room-rent proportion, co-pay, SI cap & rounding | Ayush |

## Team Workflow (Annexure A.5)
- Never commit directly to `main`.
- Create a branch per task (e.g., `task/login-page`), push, and open a Pull Request.
- Every PR runs automated tests via GitHub Actions and requires at least 1 teammate approval.
- Client personal data must never appear in logs, screenshots, test data, or the repository.
