import cors from "cors";
import express, { NextFunction, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import session from "express-session";
import helmet from "helmet";
import { createServer as createHttpServer } from "http";
import morgan from "morgan";
import path from "path";
import swaggerUi from "swagger-ui-express";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import config from "./config";
import db from "./db";
import knexInstance from "./db-knex";
import { AuthRequest, protect } from "./middleware/auth";
import { initSocketIO } from "./socket";
import { swaggerSpec } from "./swagger";

import * as Sentry from "@sentry/node";
import { nodeProfilingIntegration } from "@sentry/profiling-node";
import { RedisStore } from "connect-redis";
import RedisStoreRateLimit from "rate-limit-redis";
import redisClient, { redisAvailable } from "./redis";

import { v4 as uuidv4 } from "uuid";
import academicYearsRouter from "./routes/academic-years";
import academicsRouter from "./routes/academics";
import adminAtRiskRouter from "./routes/admin/at-risk";
import adminComplianceRouter from "./routes/admin/compliance";
import adminEnrollmentFunnelRouter from "./routes/admin/enrollment-funnel";
import adminFundraisingRouter from "./routes/admin/fundraising";
import adminIepRouter from "./routes/admin/iep";
import adminMedicalRouter from "./routes/admin/medical";
import adminPaymentsRouter from "./routes/admin/payments";
import adminProfessionalDevRouter from "./routes/admin/professional-dev";
import adminReviewsRouter from "./routes/admin/reviews";
import adminStandardsConfigRouter from "./routes/admin/standards-config";
import adminSubstitutesRouter from "./routes/admin/substitutes";
import adminVolunteerHoursRouter from "./routes/admin/volunteer-hours";
import allLogsRouter from "./routes/allLogs";
import alumniRouter from "./routes/alumni";
import analyticsRouter from "./routes/analytics";
import announcementsRouter from "./routes/announcements";
import appearanceRouter from "./routes/appearance";
import applicationsRouter from "./routes/applications";
import approvalsRouter from "./routes/approvals";
import assetsRouter from "./routes/assets";
import assignmentsRouter from "./routes/assignments";
import attendanceRouter from "./routes/attendance";
import authRouter from "./routes/auth";
import badgesRouter from "./routes/badges";
import billingRouter from "./routes/billing";
import budgetRouter from "./routes/budget";
import buildingsRouter from "./routes/buildings";
import bulkNotificationsRouter from "./routes/bulk-notifications";
import certificatesRouter from "./routes/certificates";
import classesRouter from "./routes/classes";
import collaborationRouter from "./routes/collaboration";
import conciergeRouter from "./routes/concierge";
import coursesRouter from "./routes/courses";
import customFormsRouter from "./routes/custom-forms";
import customReportsRouter from "./routes/custom-reports";
import dataRouter from "./routes/data";
import directoryRouter from "./routes/directory";
import disciplineRouter from "./routes/discipline";
import documentsRouter from "./routes/documents";
import enrollmentRouter from "./routes/enrollment";
import eventsRouter from "./routes/events";
import examsRouter from "./routes/exams";
import exportsRouter from "./routes/exports";
import facilitiesRouter from "./routes/facilities";
import feeStructuresRouter from "./routes/fee-structures";
import filterRouter from "./routes/filter";
import gamificationRouter from "./routes/gamification";
import generalRouter from "./routes/general";
import gradesRouter from "./routes/grades";
import gradingRouter from "./routes/grading";
import hostelRouter from "./routes/hostel";
import idCardsRouter from "./routes/id-cards";
import individualRouter from "./routes/individual";
import inquiriesRouter from "./routes/inquiries";
import inventoryRouter from "./routes/inventory";
import invitationsRouter from "./routes/invitations";
import invoicesRouter from "./routes/invoices";
import kpisRouter from "./routes/kpis";
import leaveRouter from "./routes/leave";
import libraryRouter from "./routes/library";
import localizationRouter from "./routes/localization";
import messagesRouter from "./routes/messages";
import metricsRouter from "./routes/metrics";
import milestonesRouter from "./routes/milestones";
import modulesRouter from "./routes/modules";
import notificationsRouter from "./routes/notifications";
import objectivesRouter from "./routes/objectives";
import overviewRouter from "./routes/overview";
import parentAbsencesRouter from "./routes/parent/absences";
import parentAnnouncementsRouter from "./routes/parent/announcements";
import parentAssignmentsRouter from "./routes/parent/assignments";
import parentAttendanceRouter from "./routes/parent/attendance";
import parentChildrenRouter from "./routes/parent/children";
import parentConferencesRouter from "./routes/parent/conferences";
import parentExamsRouter from "./routes/parent/exams";
import parentFeesRouter from "./routes/parent/fees";
import parentFormsRouter from "./routes/parent/forms";
import parentGradesRouter from "./routes/parent/grades";
import parentMessagesRouter from "./routes/parent/messages";
import parentProfileRouter from "./routes/parent/profile";
import parentTransportRouter from "./routes/parent/transport";
import parentVolunteersRouter from "./routes/parent/volunteers";
import payrollRouter from "./routes/payroll";
import progressRouter from "./routes/progress";
import pulseRouter from "./routes/pulse";
import recentRouter from "./routes/recent";
import recruitmentRouter from "./routes/recruitment";
import reportCardsRouter from "./routes/report-cards";
import reportsRouter from "./routes/reports";
import saasAdminRouter from "./routes/saas-admin";
import scheduleRouter from "./routes/schedule";
import searchRouter from "./routes/search";
import securityRouter from "./routes/security";
import skillsRouter from "./routes/skills";
import studentAITutorRouter from "./routes/student/ai-tutor";
import studentAnnouncementsRouter from "./routes/student/announcements";
import studentAssignmentsRouter from "./routes/student/assignments";
import studentAttendanceRouter from "./routes/student/attendance";
import studentCareerRouter from "./routes/student/career";
import studentCollaborateRouter from "./routes/student/collaborate";
import studentContentRouter from "./routes/student/content";
import studentCoursesRouter from "./routes/student/courses";
import studentDiscussionsRouter from "./routes/student/discussions";
import studentExamsRouter from "./routes/student/exams";
import studentGoalsRouter from "./routes/student/goals";
import studentGradesRouter from "./routes/student/grades";
import studentMessagesRouter from "./routes/student/messages";
import studentPortfolioRouter from "./routes/student/portfolio";
import studentProfileRouter from "./routes/student/profile";
import studentQuizzesRouter from "./routes/student/quizzes";
import studentScheduleRouter from "./routes/student/schedule";
import studentStandardsRouter from "./routes/student/standards";
import studentTranscriptRequestsRouter from "./routes/student/transcript-requests";
import studentVirtualSessionsRouter from "./routes/student/virtual-sessions";
import studentsRouter from "./routes/students";
import studyplansRouter from "./routes/studyplans";
import substitutionsRouter from "./routes/substitutions";
import supportRouter from "./routes/support";
import systemRouter from "./routes/system";
import teacherAiLessonPlansRouter from "./routes/teacher/ai-lesson-plans";
import teacherAiQuizGenRouter from "./routes/teacher/ai-quiz-gen";
import teacherAnnouncementsRouter from "./routes/teacher/announcements";
import teacherAssignmentsRouter from "./routes/teacher/assignments";
import teacherAttendanceRouter from "./routes/teacher/attendance";
import teacherBehaviorRouter from "./routes/teacher/behavior";
import teacherBlueprintsRouter from "./routes/teacher/blueprints";
import teacherClassesRouter from "./routes/teacher/classes";
import teacherDifferentiatedRouter from "./routes/teacher/differentiated";
import teacherExamsRouter from "./routes/teacher/exams";
import teacherGradesRouter from "./routes/teacher/grades";
import teacherIntegrityRouter from "./routes/teacher/integrity";
import teacherLessonsRouter from "./routes/teacher/lessons";
import teacherMeetingsRouter from "./routes/teacher/meetings";
import teacherMessagesRouter from "./routes/teacher/messages";
import teacherPollsRouter from "./routes/teacher/polls";
import teacherPortfoliosRouter from "./routes/teacher/portfolios";
import teacherProfileRouter from "./routes/teacher/profile";
import teacherPtcRouter from "./routes/teacher/ptc";
import teacherReportsRouter from "./routes/teacher/reports";
import teacherRubricsRouter from "./routes/teacher/rubrics";
import teacherScheduleRouter from "./routes/teacher/schedule";
import teacherSeatingRouter from "./routes/teacher/seating";
import teacherSpeedGraderRouter from "./routes/teacher/speed-grader";
import teacherStandardsGradebookRouter from "./routes/teacher/standards-gradebook";
import teacherStudentsRouter from "./routes/teacher/students";
import timetableRouter from "./routes/timetable";
import trainingRouter from "./routes/training";
import transportationRouter from "./routes/transportation";
import uploadsRouter from "./routes/uploads";
import userPreferencesRouter from "./routes/user-preferences";
import usersRouter from "./routes/users";
import verificationRouter from "./routes/verification";
import visitorsRouter from "./routes/visitors";
import webhooksRouter from "./routes/webhooks";
import wellnessRouter from "./routes/wellness";

// Provider platform routes (super admin only)
import providerOverviewRouter from "./routes/provider/index";
import providerSchoolsRouter from "./routes/provider/schools";
import providerClientsRouter from "./routes/provider/clients";
import providerBillingRouter from "./routes/provider/billing";
import providerAnalyticsRouter from "./routes/provider/analytics";
import providerBroadcastsRouter from "./routes/provider/broadcasts";
import providerSupportRouter from "./routes/provider/support";
import providerIndividualsRouter from "./routes/provider/individuals";
import providerGrowthRouter from "./routes/provider/growth";
import providerComplianceRouter from "./routes/provider/compliance";
import providerMarketplaceRouter from "./routes/provider/marketplace";
import providerSettingsRouter from "./routes/provider/settings";

import { errorHandler } from "./utils/error-handler";
import passportInstance from "./utils/oauth";

async function startServer() {
  Sentry.init({
    dsn: process.env.SENTRY_DSN || "",
    integrations: [nodeProfilingIntegration()],
    tracesSampleRate: 1.0,
    profilesSampleRate: 1.0,
  });

  const app = express();
  const PORT = config.port;
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);

  // Initialize Background Workers
  await import("./workers");

  // Security headers
  app.use(
    helmet({
      contentSecurityPolicy: config.isProduction ? undefined : false,
      crossOriginEmbedderPolicy: config.isProduction,
      hsts: config.isProduction
        ? { maxAge: 31536000, includeSubDomains: true }
        : false,
    }),
  );

  // Disable X-Powered-By
  app.disable("x-powered-by");

  // CORS
  app.use(
    cors({
      origin: config.corsOrigin,
      credentials: true,
    }),
  );

  // Rate limiting — use Redis store when available, memory store otherwise
  const buildRateLimitStore = () => {
    if (redisAvailable) {
      return new RedisStoreRateLimit({
        sendCommand: (...args: string[]) => (redisClient as any).call(...args),
      });
    }
    return undefined; // express-rate-limit defaults to MemoryStore
  };

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: config.apiRateLimit,
    standardHeaders: true,
    legacyHeaders: false,
    store: buildRateLimitStore(),
    message: {
      status: "error",
      message: "Too many requests, please try again later.",
    },
  });
  app.use("/api/", apiLimiter);

  // Stricter rate limit for auth endpoints
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: config.authRateLimit,
    standardHeaders: true,
    legacyHeaders: false,
    store: buildRateLimitStore(),
    message: {
      status: "error",
      message: "Too many login attempts, please try again later.",
    },
  });
  app.use("/api/auth/login", authLimiter);

  // Dedicated rate limit for password reset and token refresh
  const sensitiveAuthLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    store: buildRateLimitStore(),
    message: {
      status: "error",
      message: "Too many requests for this operation, please try again later.",
    },
  });
  app.use("/api/auth/forgot-password", sensitiveAuthLimiter);
  app.use("/api/auth/refresh-token", sensitiveAuthLimiter);

  // Body parsing with size limits
  app.use(
    express.json({
      limit: "10mb",
      verify: (req: Request & { rawBody?: Buffer }, _res, buffer) => {
        req.rawBody = buffer;
      },
    }),
  );
  app.use(express.urlencoded({ extended: false, limit: "10mb" }));

  // Session — used only transiently during OAuth dance for CSRF state validation.
  // When Redis is available use distributed store; otherwise fall back to MemoryStore (dev-safe).
  const sessionStore = redisAvailable
    ? new RedisStore({ client: redisClient, prefix: "eduflow:session:" })
    : undefined;

  app.use(
    session({
      store: sessionStore,
      secret: config.sessionSecret,
      resave: false,
      saveUninitialized: false,
      cookie: {
        secure: config.isProduction,
        httpOnly: true,
        maxAge: 10 * 60 * 1000,
        sameSite: config.isProduction ? "lax" : false,
      },
    }),
  );
  app.use(passportInstance.initialize());
  app.use(passportInstance.session());

  // Request ID middleware
  app.use((req: Request & { requestId?: string }, _res, next) => {
    req.requestId = uuidv4();
    next();
  });

  // Request logging
  app.use(morgan(config.isProduction ? "combined" : "dev"));

  // API Documentation (public — no auth required)
  app.use(
    "/api/docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
      customSiteTitle: "EduFlow Pro API Docs",
      customCss: ".swagger-ui .topbar { background-color: #4F46E5; }",
      swaggerOptions: { persistAuthorization: true },
    }),
  );
  app.get("/api/docs.json", (_req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.json(swaggerSpec);
  });

  // API routes FIRST
  app.get("/api/health", (req, res) => {
    let dbOk = false;
    try {
      const row = db.prepare("SELECT 1 as ok").get() as
        | { ok: number }
        | undefined;
      dbOk = row?.ok === 1;
    } catch (_) {
      /* DB unreachable — report degraded */
    }
    res.status(dbOk ? 200 : 503).json({
      status: dbOk ? "ok" : "degraded",
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      database: dbOk ? "connected" : "error",
    });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/billing", billingRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/students", studentsRouter);
  app.use("/api/system", systemRouter);
  app.use("/api/announcements", announcementsRouter);
  app.use("/api/facilities", facilitiesRouter);
  app.use("/api/buildings", buildingsRouter);
  app.use("/api/transportation", transportationRouter);
  app.use("/api/inventory", inventoryRouter);
  app.use("/api/budget", budgetRouter);
  app.use("/api/invoices", invoicesRouter);
  app.use("/api/payroll", payrollRouter);
  app.use("/api/reports", reportsRouter);
  app.use("/api/directory", directoryRouter);
  app.use("/api/attendance", attendanceRouter);
  app.use("/api/leave", leaveRouter);
  app.use("/api/recruitment", recruitmentRouter);
  app.use("/api/applications", applicationsRouter);
  app.use("/api/documents", documentsRouter);
  app.use("/api/enrollment", enrollmentRouter);
  app.use("/api/inquiries", inquiriesRouter);
  app.use("/api/academics", academicsRouter);
  app.use("/api/courses", coursesRouter);
  app.use("/api/grades", gradesRouter);
  app.use("/api/schedule", scheduleRouter);
  app.use("/api/classes", classesRouter);
  app.use("/api/assignments", assignmentsRouter);
  app.use("/api/grading", gradingRouter);
  app.use("/api/messages", messagesRouter);
  app.use("/api/certificates", certificatesRouter);
  app.use("/api/verification", verificationRouter);
  app.use("/api/badges", badgesRouter);
  app.use("/api/approvals", approvalsRouter);
  app.use("/api/objectives", objectivesRouter);
  app.use("/api/kpis", kpisRouter);
  app.use("/api/progress", progressRouter);
  app.use("/api/milestones", milestonesRouter);
  app.use("/api/all-logs", allLogsRouter);
  app.use("/api/recent", recentRouter);
  app.use("/api/filter", filterRouter);
  app.use("/api/exports", exportsRouter);
  app.use("/api/settings/general", generalRouter);
  app.use("/api/settings/security", securityRouter);
  app.use("/api/data", dataRouter);
  app.use("/api/settings/localization", localizationRouter);
  app.use("/api/settings/appearance", appearanceRouter);
  app.use("/api/overview", overviewRouter);
  app.use("/api/individual", individualRouter);
  app.use("/api/pulse", pulseRouter);
  app.use("/api/metrics", metricsRouter);
  app.use("/api/analytics", analyticsRouter);
  app.use("/api/concierge", conciergeRouter);
  app.use("/api/training", trainingRouter);
  app.use("/api/invitations", invitationsRouter);
  app.use("/api/custom-reports", customReportsRouter);
  app.use("/api/skills", skillsRouter);
  app.use("/api/wellness", wellnessRouter);
  app.use("/api/study-plans", studyplansRouter);
  app.use("/api/collaboration", collaborationRouter);
  app.use("/api/gamification", gamificationRouter);
  app.use("/api/uploads", uploadsRouter);
  app.use("/api/notifications", notificationsRouter);
  app.use("/api/exams", examsRouter);
  app.use("/api/library", libraryRouter);
  app.use("/api/events", eventsRouter);
  app.use("/api/discipline", disciplineRouter);
  app.use("/api/report-cards", reportCardsRouter);
  app.use("/api/visitors", visitorsRouter);
  app.use("/api/substitutions", substitutionsRouter);
  app.use("/api/fee-structures", feeStructuresRouter);
  app.use("/api/timetable", timetableRouter);
  app.use("/api/bulk-notifications", bulkNotificationsRouter);
  app.use("/api/hostel", hostelRouter);
  app.use("/api/custom-forms", customFormsRouter);
  app.use("/api/alumni", alumniRouter);
  app.use("/api/id-cards", idCardsRouter);
  app.use("/api/assets", assetsRouter);
  app.use("/api/academic-years", academicYearsRouter);
  app.use("/api/search", searchRouter);
  app.use("/api/support", supportRouter);
  app.use("/api/user-preferences", userPreferencesRouter);
  app.use("/api/teacher/announcements", teacherAnnouncementsRouter);
  app.use("/api/teacher/assignments", teacherAssignmentsRouter);
  app.use("/api/teacher/attendance", teacherAttendanceRouter);
  app.use("/api/teacher/behavior", teacherBehaviorRouter);
  app.use("/api/teacher/classes", teacherClassesRouter);
  app.use("/api/teacher/exams", teacherExamsRouter);
  app.use("/api/teacher/grades", teacherGradesRouter);
  app.use("/api/teacher/messages", teacherMessagesRouter);
  app.use("/api/teacher/profile", teacherProfileRouter);
  app.use("/api/teacher/reports", teacherReportsRouter);
  app.use("/api/teacher/schedule", teacherScheduleRouter);
  app.use("/api/teacher/students", teacherStudentsRouter);
  app.use("/api/teacher/lessons", teacherLessonsRouter);
  app.use("/api/teacher/meetings", teacherMeetingsRouter);
  app.use("/api/teacher/standards-gradebook", teacherStandardsGradebookRouter);
  app.use("/api/teacher/speed-grader", teacherSpeedGraderRouter);
  app.use("/api/teacher/ai-lesson-plans", teacherAiLessonPlansRouter);
  app.use("/api/teacher/ai-quiz-gen", teacherAiQuizGenRouter);
  app.use("/api/teacher/rubrics", teacherRubricsRouter);
  app.use("/api/teacher/differentiated", teacherDifferentiatedRouter);
  app.use("/api/teacher/ptc", teacherPtcRouter);
  app.use("/api/teacher/portfolios", teacherPortfoliosRouter);
  app.use("/api/teacher/polls", teacherPollsRouter);
  app.use("/api/teacher/seating", teacherSeatingRouter);
  app.use("/api/teacher/blueprints", teacherBlueprintsRouter);
  app.use("/api/teacher/integrity", teacherIntegrityRouter);
  app.use("/api/admin/medical", adminMedicalRouter);
  app.use("/api/admin/iep", adminIepRouter);
  app.use("/api/admin/payments", adminPaymentsRouter);
  app.use("/api/admin/standards-config", adminStandardsConfigRouter);
  app.use("/api/admin/at-risk", adminAtRiskRouter);
  app.use("/api/admin/reviews", adminReviewsRouter);
  app.use("/api/admin/professional-dev", adminProfessionalDevRouter);
  app.use("/api/admin/substitutes", adminSubstitutesRouter);
  app.use("/api/admin/enrollment-funnel", adminEnrollmentFunnelRouter);
  app.use("/api/admin/volunteer-hours", adminVolunteerHoursRouter);
  app.use("/api/admin/fundraising", adminFundraisingRouter);
  app.use("/api/admin/compliance", adminComplianceRouter);
  app.use("/api/student/ai-tutor", studentAITutorRouter);
  app.use("/api/student/announcements", studentAnnouncementsRouter);
  app.use("/api/student/assignments", studentAssignmentsRouter);
  app.use("/api/student/attendance", studentAttendanceRouter);
  app.use("/api/student/career", studentCareerRouter);
  app.use("/api/student/collaborate", studentCollaborateRouter);
  app.use("/api/student/content", studentContentRouter);
  app.use("/api/student/courses", studentCoursesRouter);
  app.use("/api/student/discussions", studentDiscussionsRouter);
  app.use("/api/student/exams", studentExamsRouter);
  app.use("/api/student/goals", studentGoalsRouter);
  app.use("/api/student/grades", studentGradesRouter);
  app.use("/api/student/messages", studentMessagesRouter);
  app.use("/api/student/portfolio", studentPortfolioRouter);
  app.use("/api/student/profile", studentProfileRouter);
  app.use("/api/student/quizzes", studentQuizzesRouter);
  app.use("/api/student/schedule", studentScheduleRouter);
  app.use("/api/student/standards", studentStandardsRouter);
  app.use("/api/student/transcript-requests", studentTranscriptRequestsRouter);
  app.use("/api/student/virtual-sessions", studentVirtualSessionsRouter);
  app.use("/api/parent/announcements", parentAnnouncementsRouter);
  app.use("/api/parent/assignments", parentAssignmentsRouter);
  app.use("/api/parent/attendance", parentAttendanceRouter);
  app.use("/api/parent/children", parentChildrenRouter);
  app.use("/api/parent/exams", parentExamsRouter);
  app.use("/api/parent/fees", parentFeesRouter);
  app.use("/api/parent/grades", parentGradesRouter);
  app.use("/api/parent/messages", parentMessagesRouter);
  app.use("/api/parent/profile", parentProfileRouter);
  app.use("/api/parent/absences", parentAbsencesRouter);
  app.use("/api/parent/conferences", parentConferencesRouter);
  app.use("/api/parent/forms", parentFormsRouter);
  app.use("/api/parent/volunteers", parentVolunteersRouter);
  app.use("/api/parent/transport", parentTransportRouter);

  // Provider routes
  app.use("/api/provider", providerOverviewRouter);
  app.use("/api/provider/schools", providerSchoolsRouter);
  app.use("/api/provider/clients", providerClientsRouter);
  app.use("/api/provider/billing", providerBillingRouter);
  app.use("/api/provider/analytics", providerAnalyticsRouter);
  app.use("/api/provider/broadcasts", providerBroadcastsRouter);
  app.use("/api/provider/support", providerSupportRouter);
  app.use("/api/provider/individuals", providerIndividualsRouter);
  app.use("/api/provider/growth", providerGrowthRouter);
  app.use("/api/provider/compliance", providerComplianceRouter);
  app.use("/api/provider/marketplace", providerMarketplaceRouter);
  app.use("/api/provider/settings", providerSettingsRouter);

  // SaaS Admin — platform-level school management (super_admin only)
  app.use("/api/saas", saasAdminRouter);

  // Plugin / Extension System
  app.use("/api/webhooks", webhooksRouter);
  app.use("/api/settings/modules", modulesRouter);

  // Protected uploads route — requires authentication, prevents unauthenticated file access
  app.get(
    "/uploads/*",
    protect,
    (req: Request, res: Response, next: NextFunction) => {
      const requestedPath = (req as AuthRequest & { params: { 0: string } })
        .params[0];
      const uploadsDir = path.resolve(process.cwd(), "uploads");
      const filePath = path.resolve(uploadsDir, requestedPath);
      // Prevent path-traversal attacks
      if (
        !filePath.startsWith(uploadsDir + path.sep) &&
        filePath !== uploadsDir
      ) {
        res.status(403).json({ status: "error", message: "Forbidden" });
        return;
      }
      res.sendFile(filePath, (err) => {
        if (err) next(err);
      });
    },
  );

  // Sentry Error Handler MUST be before the custom errorHandler
  Sentry.setupExpressErrorHandler(app);

  // Error handler
  app.use(errorHandler);

  // Vite middleware for development
  if (!config.isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // In production, serve static files from the dist directory
    const distPath = path.resolve(__dirname, "..", "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api/")) {
        return next();
      }
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // ── Run Knex migrations when using PostgreSQL ──────────────────────────────
  // SQLite dev mode keeps using Better-SQLite3's inline DDL in db.ts.
  // PostgreSQL production mode runs the versioned Knex migration files.
  if (config.dbClient === "pg" && process.env.AUTO_MIGRATE === "true") {
    try {
      const [batch, migrations] = await knexInstance.migrate.latest();
      if (migrations.length > 0) {
        console.log(
          `Applied ${migrations.length} migration(s) (batch ${batch}): ${migrations.join(", ")}`,
        );
      } else {
        console.log("PostgreSQL schema is up to date.");
      }
    } catch (err) {
      console.error("PostgreSQL migration failed:", err);
      process.exit(1);
    }
  } else if (config.dbClient === "pg") {
    console.log("PostgreSQL active. Skipping auto-migration (AUTO_MIGRATE != true).");
  }

  const httpServer = createHttpServer(app);
  initSocketIO(httpServer);

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  // Graceful shutdown — ensures SQLite WAL is flushed and connections are closed
  const shutdown = (signal: string) => {
    console.log(`${signal} received — shutting down gracefully...`);
    httpServer.close(() => {
      try {
        db.close();
        console.log("Database connection closed.");
      } catch (err) {
        console.error("Error closing database:", err);
      }
      process.exit(0);
    });
    // Force exit if graceful shutdown takes too long
    setTimeout(() => {
      console.error("Graceful shutdown timed out — forcing exit.");
      process.exit(1);
    }, 10_000).unref();
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

startServer();
