// ══════════════════════════════════════════════════════════════════════════════
// 🚀 EDUFLOW PRO - ADVANCED SERVER WITH CUTTING-EDGE FEATURES
// ══════════════════════════════════════════════════════════════════════════════
// Version: 2.0.0
// Author: EduFlow Engineering Team
// Description: Production-grade Express server with advanced monitoring,
//              circuit breaker, distributed tracing, and resilience patterns
// ══════════════════════════════════════════════════════════════════════════════

import compression from "compression";
import cors from "cors";
import { EventEmitter } from "events";
import express, { type Application, type NextFunction, type Request, type Response } from "express";
import rateLimit, {
  ipKeyGenerator,
  type RateLimitRequestHandler,
  type Store as RateLimitStore,
} from "express-rate-limit";
import session, { type SessionOptions, type Store as SessionStore } from "express-session";
import helmet, { type HelmetOptions } from "helmet";
import { createServer as createHttpServer, type Server as HttpServer } from "http";
import jwt from "jsonwebtoken";
import morgan from "morgan";
import os from "os";
import path from "path";
import responseTime from "response-time";
import swaggerUi from "swagger-ui-express";
import { fileURLToPath } from "url";
import { promisify } from "util";
import { getHeapStatistics } from "v8";
import { createServer as createViteServer, type ViteDevServer } from "vite";

// ══════════════════════════════════════════════════════════════════════════════
// 📦 CORE IMPORTS
// ══════════════════════════════════════════════════════════════════════════════

import config from "./config";
import db from "./db";
import knexInstance from "./db-knex";
import { qGet } from "./db-query";
import { type AuthRequest, protect } from "./middleware/auth";
import { initSocketIO } from "./socket";
import { swaggerSpec } from "./swagger";
import { buildCorsOriginValidator } from "./utils/cors-origins";
import { errorHandler } from "./utils/error-handler";
import passportInstance from "./utils/oauth";
import { SQLiteSessionStore } from "./utils/sqlite-session-store";

// ══════════════════════════════════════════════════════════════════════════════
// 📦 EXTERNAL PACKAGE IMPORTS
// ══════════════════════════════════════════════════════════════════════════════

import * as Sentry from "@sentry/node";
import { nodeProfilingIntegration } from "@sentry/profiling-node";
import { RedisStore } from "connect-redis";
import RedisStoreRateLimit from "rate-limit-redis";
import { v4 as uuidv4 } from "uuid";
import { scheduleWeeklyExports } from "./queues/export-queue";
import redisClient, { redisAvailable } from "./redis";
import { startBulkNotificationScheduler } from "./services/bulk-notifications";
import "./workers/export-worker";
import "./workers/index";

// ══════════════════════════════════════════════════════════════════════════════
// 📦 ROUTE IMPORTS - CORE
// ══════════════════════════════════════════════════════════════════════════════

import academicYearsRouter from "./routes/academic-years";
import academicsRouter from "./routes/academics";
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
import healthRouter from "./routes/health";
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
import paymentsRouter from "./routes/payments";
import payrollRouter from "./routes/payroll";
import pluginsRouter from "./routes/plugins";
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
import studentsRouter from "./routes/students";
import studyplansRouter from "./routes/studyplans";
import substitutionsRouter from "./routes/substitutions";
import supportRouter from "./routes/support";
import systemRouter from "./routes/system";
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
import { PluginManager } from "./services/plugin-manager";

// ══════════════════════════════════════════════════════════════════════════════
// 📦 ROUTE IMPORTS - ADMIN
// ══════════════════════════════════════════════════════════════════════════════

import adminFooterAppsRouter from "./routes/admin/apps";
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

// ══════════════════════════════════════════════════════════════════════════════
// 📦 ROUTE IMPORTS - TEACHER
// ══════════════════════════════════════════════════════════════════════════════

import teacherAiLessonPlansRouter from "./routes/teacher/ai-lesson-plans";
import teacherAiQuizGenRouter from "./routes/teacher/ai-quiz-gen";
import teacherAnnouncementsRouter from "./routes/teacher/announcements";
import teacherFooterAppsRouter from "./routes/teacher/apps";
import teacherAssignmentsRouter from "./routes/teacher/assignments";
import teacherAttendanceRouter from "./routes/teacher/attendance";
import teacherBehaviorRouter from "./routes/teacher/behavior";
import teacherBlueprintsRouter from "./routes/teacher/blueprints";
import teacherClassesRouter from "./routes/teacher/classes";
import teacherDifferentiatedRouter from "./routes/teacher/differentiated";
import teacherExamsRouter from "./routes/teacher/exams";
import teacherGradesRouter from "./routes/teacher/grades";
import teacherHealthRouter from "./routes/teacher/health";
import teacherHelpRouter from "./routes/teacher/help";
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
import teacherTransportRouter from "./routes/teacher/transport";

// ══════════════════════════════════════════════════════════════════════════════
// 📦 ROUTE IMPORTS - STUDENT
// ══════════════════════════════════════════════════════════════════════════════

import studentAITutorRouter from "./routes/student/ai-tutor";
import studentAnnouncementsRouter from "./routes/student/announcements";
import studentFooterAppsRouter from "./routes/student/apps";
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
import studentHealthRouter from "./routes/student/health";
import studentHelpRouter from "./routes/student/help";
import studentLibraryRouter from "./routes/student/library";
import studentMessagesRouter from "./routes/student/messages";
import studentPortfolioRouter from "./routes/student/portfolio";
import studentProfileRouter from "./routes/student/profile";
import studentQuizzesRouter from "./routes/student/quizzes";
import studentScheduleRouter from "./routes/student/schedule";
import studentStandardsRouter from "./routes/student/standards";
import studentSupportRouter from "./routes/student/support";
import studentTodayRouter from "./routes/student/today";
import studentTranscriptRequestsRouter from "./routes/student/transcript-requests";
import studentTransportRouter from "./routes/student/transport";
import studentVirtualSessionsRouter from "./routes/student/virtual-sessions";

// ══════════════════════════════════════════════════════════════════════════════
// 📦 ROUTE IMPORTS - PARENT
// ══════════════════════════════════════════════════════════════════════════════

import parentAbsencesRouter from "./routes/parent/absences";
import parentAchievementsRouter from "./routes/parent/achievements";
import parentAnnouncementsRouter from "./routes/parent/announcements";
import parentFooterAppsRouter from "./routes/parent/apps";
import parentAssignmentsRouter from "./routes/parent/assignments";
import parentAttendanceRouter from "./routes/parent/attendance";
import parentBehaviorRouter from "./routes/parent/behavior";
import parentChildrenRouter from "./routes/parent/children";
import parentConferencesRouter from "./routes/parent/conferences";
import parentEventsRouter from "./routes/parent/events";
import parentExamsRouter from "./routes/parent/exams";
import parentFeesRouter from "./routes/parent/fees";
import parentFormsRouter from "./routes/parent/forms";
import parentGradesRouter from "./routes/parent/grades";
import parentHealthRouter from "./routes/parent/health";
import parentMessagesRouter from "./routes/parent/messages";
import parentProfileRouter from "./routes/parent/profile";
import parentScheduleRouter from "./routes/parent/schedule";
import parentTransportRouter from "./routes/parent/transport";
import parentVolunteersRouter from "./routes/parent/volunteers";

// ══════════════════════════════════════════════════════════════════════════════
// 📦 ROUTE IMPORTS - PROVIDER (Super Admin)
// ══════════════════════════════════════════════════════════════════════════════

import providerAnalyticsRouter from "./routes/provider/analytics";
import providerFooterAppsRouter from "./routes/provider/apps";
import providerBillingRouter from "./routes/provider/billing";
import providerBroadcastsRouter from "./routes/provider/broadcasts";
import providerClientsRouter from "./routes/provider/clients";
import providerComplianceRouter from "./routes/provider/compliance";
import providerConciergeRouter from "./routes/provider/concierge";
import providerGrowthRouter from "./routes/provider/growth";
import providerOverviewRouter from "./routes/provider/index";
import providerIndividualsRouter from "./routes/provider/individuals";
import providerMarketplaceRouter from "./routes/provider/marketplace";
import providerSchoolsRouter from "./routes/provider/schools";
import providerSettingsRouter from "./routes/provider/settings";
import providerSupportRouter from "./routes/provider/support";

// ══════════════════════════════════════════════════════════════════════════════
// 🔧 TYPE DEFINITIONS
// ══════════════════════════════════════════════════════════════════════════════

interface HealthMetrics {
  uptime: number;
  timestamp: string;
  database: "connected" | "error" | "disconnected";
  redis: "connected" | "error" | "disabled";
  memory: {
    rss: number;
    heapTotal: number;
    heapUsed: number;
    heapLimit: number;
    external: number;
    arrayBuffers: number;
  };
  cpu: number[];
  activeConnections: number;
  eventLoopLag: number;
  processId: number;
  nodeVersion: string;
  platform: string;
  arch: string;
}

interface ApplicationMetrics {
  totalRequests: number;
  totalErrors: number;
  errorRate: number;
  uptimeMs: number;
  requestsPerSecond: number;
  averageResponseTime: number;
}

interface CircuitBreakerState {
  state: "CLOSED" | "OPEN" | "HALF_OPEN";
  failures: number;
  successes: number;
  lastFailureTime: number | null;
  nextAttemptTime: number | null;
}

interface RequestWithId extends Request {
  requestId: string;
  startTime: number;
}

interface RequestWithRawBody extends Request {
  rawBody: Buffer;
}

interface ExtendedAuthRequest extends AuthRequest {
  requestId: string;
  startTime: number;
  params: {
    0: string;
    [key: string]: string;
  };
}

interface DatabaseRow {
  ok: number;
}

interface ServerBindResult {
  server: HttpServer;
  port: number;
}

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
}

interface RateLimitTier {
  free: number;
  premium: number;
  enterprise: number;
}

type UserTier = "free" | "premium" | "enterprise";
type RateLimitPlan = "starter" | "professional" | "enterprise";

// ══════════════════════════════════════════════════════════════════════════════
// 🔧 CONSTANTS
// ══════════════════════════════════════════════════════════════════════════════

function buildRateLimitTiers(baseLimit: number): RateLimitTier {
  const safeBaseLimit = Number.isFinite(baseLimit) && baseLimit > 0 ? baseLimit : 100;

  return {
    free: safeBaseLimit,
    premium: Math.max(safeBaseLimit * 5, safeBaseLimit),
    enterprise: Math.max(safeBaseLimit * 10, safeBaseLimit),
  };
}

const RATE_LIMIT_TIERS: RateLimitTier = buildRateLimitTiers(config.apiRateLimit);

const CIRCUIT_BREAKER_CONFIG = {
  failureThreshold: 5,
  successThreshold: 3,
  timeout: 30000, // 30 seconds
  halfOpenRequests: 3,
};

const CACHE_CONFIG = {
  healthCheckTTL: 60000, // 1 minute
  metricsCheckTTL: 30000, // 30 seconds
  defaultTTL: 300000, // 5 minutes
};

const GRACEFUL_SHUTDOWN_TIMEOUT = 30000; // 30 seconds

// ══════════════════════════════════════════════════════════════════════════════
// 📊 ADVANCED IN-MEMORY CACHE
// ══════════════════════════════════════════════════════════════════════════════

class AdvancedCache {
  private cache: Map<string, CacheEntry<unknown>>;
  private maxSize: number;
  private cleanupInterval: NodeJS.Timeout | null;

  constructor(maxSize: number = 1000) {
    this.cache = new Map();
    this.maxSize = maxSize;
    this.cleanupInterval = null;
    this.startCleanupTimer();
  }

  private startCleanupTimer(): void {
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, 60000); // Cleanup every minute
    this.cleanupInterval.unref();
  }

  private cleanup(): void {
    const now = Date.now();
    const keysToDelete: string[] = [];

    this.cache.forEach((entry, key) => {
      if (now > entry.timestamp + entry.ttl) {
        keysToDelete.push(key);
      }
    });

    keysToDelete.forEach((key) => this.cache.delete(key));
  }

  public set<T>(key: string, data: T, ttl: number = CACHE_CONFIG.defaultTTL): void {
    // Evict oldest entries if at capacity
    if (this.cache.size >= this.maxSize) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== null && oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }

    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl,
    });
  }

  public get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) {
      return null;
    }

    const now = Date.now();
    if (now > entry.timestamp + entry.ttl) {
      this.cache.delete(key);
      return null;
    }

    return entry.data as T;
  }

  public has(key: string): boolean {
    return this.get(key) !== null;
  }

  public delete(key: string): boolean {
    return this.cache.delete(key);
  }

  public clear(): void {
    this.cache.clear();
  }

  public getStats(): { size: number; maxSize: number } {
    return {
      size: this.cache.size,
      maxSize: this.maxSize,
    };
  }

  public destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.cache.clear();
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// 🛡️ CIRCUIT BREAKER IMPLEMENTATION
// ══════════════════════════════════════════════════════════════════════════════

class CircuitBreaker extends EventEmitter {
  private state: "CLOSED" | "OPEN" | "HALF_OPEN";
  private failures: number;
  private successes: number;
  private lastFailureTime: number | null;
  private nextAttemptTime: number | null;
  private halfOpenRequests: number;
  private readonly failureThreshold: number;
  private readonly successThreshold: number;
  private readonly timeout: number;
  private readonly maxHalfOpenRequests: number;

  constructor(options: typeof CIRCUIT_BREAKER_CONFIG = CIRCUIT_BREAKER_CONFIG) {
    super();
    this.state = "CLOSED";
    this.failures = 0;
    this.successes = 0;
    this.lastFailureTime = null;
    this.nextAttemptTime = null;
    this.halfOpenRequests = 0;
    this.failureThreshold = options.failureThreshold;
    this.successThreshold = options.successThreshold;
    this.timeout = options.timeout;
    this.maxHalfOpenRequests = options.halfOpenRequests;
  }

  public async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === "OPEN") {
      if (this.nextAttemptTime && Date.now() >= this.nextAttemptTime) {
        this.transitionTo("HALF_OPEN");
      } else {
        throw new Error("Circuit breaker is OPEN - request rejected");
      }
    }

    if (this.state === "HALF_OPEN" && this.halfOpenRequests >= this.maxHalfOpenRequests) {
      throw new Error("Circuit breaker is HALF_OPEN - max requests reached");
    }

    if (this.state === "HALF_OPEN") {
      this.halfOpenRequests++;
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess(): void {
    if (this.state === "HALF_OPEN") {
      this.successes++;
      if (this.successes >= this.successThreshold) {
        this.transitionTo("CLOSED");
      }
    } else {
      this.failures = 0;
    }
  }

  private onFailure(): void {
    this.failures++;
    this.lastFailureTime = Date.now();

    if (this.state === "HALF_OPEN") {
      this.transitionTo("OPEN");
    } else if (this.failures >= this.failureThreshold) {
      this.transitionTo("OPEN");
    }
  }

  private transitionTo(newState: "CLOSED" | "OPEN" | "HALF_OPEN"): void {
    const oldState = this.state;
    this.state = newState;

    switch (newState) {
      case "CLOSED":
        this.failures = 0;
        this.successes = 0;
        this.halfOpenRequests = 0;
        this.nextAttemptTime = null;
        this.emit("close");
        break;
      case "OPEN":
        this.nextAttemptTime = Date.now() + this.timeout;
        this.halfOpenRequests = 0;
        this.successes = 0;
        this.emit("open");
        break;
      case "HALF_OPEN":
        this.halfOpenRequests = 0;
        this.successes = 0;
        this.emit("halfOpen");
        break;
    }

    this.emit("stateChange", { from: oldState, to: newState });
  }

  public getState(): CircuitBreakerState {
    return {
      state: this.state,
      failures: this.failures,
      successes: this.successes,
      lastFailureTime: this.lastFailureTime,
      nextAttemptTime: this.nextAttemptTime,
    };
  }

  public reset(): void {
    this.transitionTo("CLOSED");
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// 📊 ADVANCED MONITORING CLASS
// ══════════════════════════════════════════════════════════════════════════════

class AdvancedMonitoring {
  private static instance: AdvancedMonitoring | null = null;
  private cache: AdvancedCache;
  private requestCount: number;
  private errorCount: number;
  private startTime: number;
  private responseTimes: number[];
  private maxResponseTimeSamples: number;
  private dbCircuitBreaker: CircuitBreaker;

  private constructor() {
    this.cache = new AdvancedCache(500);
    this.requestCount = 0;
    this.errorCount = 0;
    this.startTime = Date.now();
    this.responseTimes = [];
    this.maxResponseTimeSamples = 1000;
    this.dbCircuitBreaker = new CircuitBreaker(CIRCUIT_BREAKER_CONFIG);
    this.setupCircuitBreakerListeners();
  }

  public static getInstance(): AdvancedMonitoring {
    if (AdvancedMonitoring.instance === null) {
      AdvancedMonitoring.instance = new AdvancedMonitoring();
    }
    return AdvancedMonitoring.instance;
  }

  private setupCircuitBreakerListeners(): void {
    this.dbCircuitBreaker.on("open", () => {
      console.error("⚠️  Circuit breaker OPEN - Database queries suspended");
      if (config.sentryDsn) {
        Sentry.captureMessage("Database circuit breaker opened", "warning");
      }
    });

    this.dbCircuitBreaker.on("halfOpen", () => {
      console.warn("🔄 Circuit breaker HALF-OPEN - Testing database recovery");
    });

    this.dbCircuitBreaker.on("close", () => {
      console.log("✅ Circuit breaker CLOSED - Database recovered");
    });
  }

  public incrementRequests(): void {
    this.requestCount++;
  }

  public incrementErrors(): void {
    this.errorCount++;
  }

  public recordResponseTime(timeMs: number): void {
    this.responseTimes.push(timeMs);
    if (this.responseTimes.length > this.maxResponseTimeSamples) {
      this.responseTimes.shift();
    }
  }

  public getAverageResponseTime(): number {
    if (this.responseTimes.length === 0) {
      return 0;
    }
    const sum = this.responseTimes.reduce((a, b) => a + b, 0);
    return Math.round(sum / this.responseTimes.length);
  }

  public async getHealthMetrics(): Promise<HealthMetrics> {
    const cached = this.cache.get<HealthMetrics>("health_metrics");
    if (cached !== null) {
      return cached;
    }

    const eventLoopLag = await this.measureEventLoopLag();
    const databaseStatus = await this.checkDatabase();
    const redisStatus = await this.checkRedis();
    const memoryUsage = process.memoryUsage();
    const heapStatistics = getHeapStatistics();

    const metrics: HealthMetrics = {
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      database: databaseStatus,
      redis: redisStatus,
      memory: {
        rss: memoryUsage.rss,
        heapTotal: memoryUsage.heapTotal,
        heapUsed: memoryUsage.heapUsed,
        heapLimit: heapStatistics.heap_size_limit,
        external: memoryUsage.external,
        arrayBuffers: memoryUsage.arrayBuffers,
      },
      cpu: os.loadavg(),
      activeConnections: this.requestCount,
      eventLoopLag: eventLoopLag,
      processId: process.pid,
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
    };

    this.cache.set("health_metrics", metrics, CACHE_CONFIG.healthCheckTTL);
    return metrics;
  }

  private async checkDatabase(): Promise<"connected" | "error" | "disconnected"> {
    try {
      const result = await this.dbCircuitBreaker.execute(async () => {
        return qGet<DatabaseRow>("SELECT 1 as ok");
      });
      return result?.ok === 1 ? "connected" : "error";
    } catch (error) {
      console.error("Database health check failed:", error);
      return "error";
    }
  }

  private async checkRedis(): Promise<"connected" | "error" | "disabled"> {
    if (!redisAvailable) {
      return "disabled";
    }
    try {
      const pong = await redisClient.ping();
      return pong === "PONG" ? "connected" : "error";
    } catch (error) {
      console.error("Redis health check failed:", error);
      return "error";
    }
  }

  private async measureEventLoopLag(): Promise<number> {
    const start = Date.now();
    await promisify(setImmediate)();
    return Date.now() - start;
  }

  public getApplicationMetrics(): ApplicationMetrics {
    const uptimeMs = Date.now() - this.startTime;
    const uptimeSeconds = uptimeMs / 1000;

    return {
      totalRequests: this.requestCount,
      totalErrors: this.errorCount,
      errorRate: this.requestCount > 0 ? (this.errorCount / this.requestCount) * 100 : 0,
      uptimeMs: uptimeMs,
      requestsPerSecond: uptimeSeconds > 0 ? this.requestCount / uptimeSeconds : 0,
      averageResponseTime: this.getAverageResponseTime(),
    };
  }

  public getCircuitBreakerState(): CircuitBreakerState {
    return this.dbCircuitBreaker.getState();
  }

  public getCacheStats(): { size: number; maxSize: number } {
    return this.cache.getStats();
  }

  public destroy(): void {
    this.cache.destroy();
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// 🔧 UTILITY FUNCTIONS
// ══════════════════════════════════════════════════════════════════════════════

function setNoCacheHeaders(res: Response): void {
  res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
}

function isHtmlNavigationRequest(req: Request): boolean {
  const acceptHeader = req.headers.accept;
  return (
    req.method === "GET" &&
    !req.path.startsWith("/api/") &&
    acceptHeader !== null &&
    acceptHeader !== undefined &&
    acceptHeader.includes("text/html")
  );
}

interface RateLimitJwtPayload {
  id?: string;
  iat?: number;
  exp?: number;
}

interface RateLimitUserRow {
  id: string;
  role: AuthUser["role"];
  school_id: string | null;
  individual_account_id: string | null;
}

interface RateLimitPlanRow {
  plan: RateLimitPlan | null;
}

interface RateLimitAuthContext {
  userId: string;
  role: AuthUser["role"];
  tier: UserTier;
}

interface RateLimitAuthRequest extends AuthRequest {
  rateLimitAuthContext?: RateLimitAuthContext | null;
  rateLimitAuthContextPromise?: Promise<RateLimitAuthContext | null>;
}

function getRequestPath(req: Request): string {
  return (req.originalUrl || req.url || req.path).split("?")[0] || req.path;
}

function isHealthRequestPath(path: string): boolean {
  return (
    path === "/api/health" ||
    path === "/api/health/live" ||
    path === "/api/health/ready" ||
    path === "/health" ||
    path === "/health/live" ||
    path === "/health/ready"
  );
}

function isAnalyticsEventsRequestPath(path: string): boolean {
  return path === "/api/analytics/events" || path === "/analytics/events";
}

function planToRateLimitTier(plan: RateLimitPlan | null | undefined): UserTier {
  if (plan === "enterprise") {
    return "enterprise";
  }

  if (plan === "professional") {
    return "premium";
  }

  return "free";
}

async function resolveAccountRateLimitTier(
  user: Pick<AuthUser, "role" | "school_id" | "individual_account_id">,
): Promise<UserTier> {
  if (user.role === "provider") {
    return "enterprise";
  }

  if (user.role === "individual" && user.individual_account_id) {
    const account = await qGet<RateLimitPlanRow>(
      "SELECT plan FROM individual_accounts WHERE id = ?",
      [user.individual_account_id],
    );
    return planToRateLimitTier(account?.plan);
  }

  if (user.school_id) {
    const school = await qGet<RateLimitPlanRow>("SELECT plan FROM schools WHERE id = ?", [
      user.school_id,
    ]);
    return planToRateLimitTier(school?.plan);
  }

  return "free";
}

async function loadRateLimitAuthContext(req: Request): Promise<RateLimitAuthContext | null> {
  const authReq = req as RateLimitAuthRequest;
  const authenticatedUser = authReq.user;
  if (authenticatedUser?.id) {
    const authenticatedTier = (authenticatedUser as AuthUser & { tier?: string }).tier;
    const tier: UserTier =
      authenticatedTier === "premium" || authenticatedTier === "enterprise"
        ? authenticatedTier
        : await resolveAccountRateLimitTier(authenticatedUser);

    return {
      userId: authenticatedUser.id,
      role: authenticatedUser.role,
      tier,
    };
  }

  const authorizationHeader = req.headers.authorization;
  if (!(authorizationHeader && authorizationHeader.startsWith("Bearer "))) {
    return null;
  }

  const token = authorizationHeader.split(" ")[1];
  if (!token) {
    return null;
  }

  try {
    const decoded = jwt.verify(token, config.jwtSecret) as RateLimitJwtPayload;
    if (!decoded.id) {
      return null;
    }

    const user = await qGet<RateLimitUserRow>(
      "SELECT id, role, school_id, individual_account_id FROM users WHERE id = ?",
      [decoded.id],
    );

    if (!user) {
      return null;
    }

    return {
      userId: user.id,
      role: user.role,
      tier: await resolveAccountRateLimitTier(user),
    };
  } catch {
    return null;
  }
}

async function resolveRateLimitAuthContext(req: Request): Promise<RateLimitAuthContext | null> {
  const authReq = req as RateLimitAuthRequest;
  if (authReq.rateLimitAuthContext !== undefined) {
    return authReq.rateLimitAuthContext;
  }

  if (authReq.rateLimitAuthContextPromise) {
    return authReq.rateLimitAuthContextPromise;
  }

  const contextPromise = loadRateLimitAuthContext(req);
  authReq.rateLimitAuthContextPromise = contextPromise;
  const context = await contextPromise;
  authReq.rateLimitAuthContext = context;
  return context;
}

async function getUserTier(req: Request): Promise<UserTier> {
  const authReq = req as AuthRequest & {
    user?: AuthUser & { tier?: string };
  };
  const authenticatedTier = authReq.user?.tier;
  if (authenticatedTier === "premium" || authenticatedTier === "enterprise") {
    return authenticatedTier;
  }

  return (await resolveRateLimitAuthContext(req))?.tier ?? "free";
}

async function getRateLimitKey(req: Request): Promise<string> {
  const authContext = await resolveRateLimitAuthContext(req);
  if (authContext?.userId) {
    return `user:${authContext.userId}`;
  }

  const forwardedFor = req.headers["x-forwarded-for"];
  const fallbackIp = typeof forwardedFor === "string" ? forwardedFor.split(",")[0].trim() : req.ip;

  return fallbackIp ? ipKeyGenerator(fallbackIp) : "unknown";
}

function buildRateLimitStore(): RateLimitStore | null {
  if (redisAvailable) {
    return new RedisStoreRateLimit({
      sendCommand: (...args: string[]): Promise<number> => {
        return redisClient.call(...args) as Promise<number>;
      },
    });
  }
  return null;
}

function getHelmetConfiguration(): HelmetOptions {
  if (config.isProduction) {
    return {
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
          imgSrc: ["'self'", "data:", "https:", "blob:"],
          connectSrc: ["'self'", "wss:", "ws:", "https:"],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
          frameSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
          upgradeInsecureRequests: [],
        },
      },
      crossOriginEmbedderPolicy: true,
      crossOriginResourcePolicy: { policy: "cross-origin" },
      crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true,
      },
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
      noSniff: true,
      xssFilter: true,
      hidePoweredBy: true,
    };
  }

  return {
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    hsts: false,
  };
}

function getCorsConfiguration(): cors.CorsOptions {
  const originValidator = buildCorsOriginValidator({
    isProduction: config.isProduction,
    configuredOrigins: config.corsOrigins,
  });

  return {
    origin: originValidator,
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS", "HEAD"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Request-ID",
      "X-Requested-With",
      "Accept",
      "Origin",
    ],
    exposedHeaders: ["X-Request-ID", "X-Response-Time", "Content-Length"],
    maxAge: 86400, // 24 hours
    optionsSuccessStatus: 204,
  };
}

function getSessionConfiguration(sessionStore: SessionStore): SessionOptions {
  const cookieDomain = process.env.COOKIE_DOMAIN;

  return {
    store: sessionStore,
    secret: config.sessionSecret,
    name: "eduflow.sid",
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      secure: config.isProduction,
      httpOnly: true,
      maxAge: 10 * 60 * 1000, // 10 minutes
      sameSite: config.isProduction ? "lax" : false,
      domain: config.isProduction && cookieDomain ? cookieDomain : undefined,
      path: "/",
    },
  };
}

function printStartupBanner(port: number): void {
  const prometheusPort = process.env.PROMETHEUS_PORT || "9464";

  console.log(`
╔══════════════════════════════════════════════════════════════════════════════╗
║                                                                              ║
║   🚀 EDUFLOW PRO - Advanced Education Management System                     ║
║                                                                              ║
╠══════════════════════════════════════════════════════════════════════════════╣
║                                                                              ║
║   🌐 Server URL:       http://localhost:${port.toString().padEnd(38)}║
║   📊 Metrics URL:      http://localhost:${prometheusPort.padEnd(38)}║
║   📚 API Docs:         http://localhost:${port}/api/docs${" ".repeat(24)}║
║   🏥 Health Check:     http://localhost:${port}/api/health${" ".repeat(22)}║
║   🔍 Readiness:        http://localhost:${port}/api/health/ready${" ".repeat(16)}║
║   💓 Liveness:         http://localhost:${port}/api/health/live${" ".repeat(17)}║
║                                                                              ║
╠══════════════════════════════════════════════════════════════════════════════╣
║                                                                              ║
║   📌 Environment:      ${(config.isProduction ? "PRODUCTION" : "DEVELOPMENT").padEnd(54)}║
║   🗄️  Database:         ${config.dbClient.toUpperCase().padEnd(54)}║
║   🔴 Redis:            ${(redisAvailable ? "CONNECTED" : "DISABLED").padEnd(54)}║
║   📈 Sentry:           ${(config.sentryDsn ? "ENABLED" : "DISABLED").padEnd(54)}║
║   🔢 Process ID:       ${process.pid.toString().padEnd(54)}║
║   📦 Node Version:     ${process.version.padEnd(54)}║
║                                                                              ║
╚══════════════════════════════════════════════════════════════════════════════╝
  `);
}

// ══════════════════════════════════════════════════════════════════════════════
// 🚀 MAIN SERVER STARTUP FUNCTION
// ══════════════════════════════════════════════════════════════════════════════

async function startServer(): Promise<{
  app: Application;
  server: HttpServer;
  port: number;
}> {
  // ────────────────────────────────────────────────────────────────────────────
  // SENTRY INITIALIZATION
  // ────────────────────────────────────────────────────────────────────────────

  if (config.sentryDsn) {
    Sentry.init({
      dsn: config.sentryDsn,
      integrations: [nodeProfilingIntegration(), Sentry.httpIntegration({ tracing: true })],
      tracesSampleRate: config.isProduction ? 0.1 : 1.0,
      profilesSampleRate: config.isProduction ? 0.1 : 1.0,
      environment: config.isProduction ? "production" : "development",
      release: process.env.npm_package_version || "1.0.0",
      beforeSend(event) {
        // Filter out connection reset errors (client disconnects)
        const exceptionValue = event.exception?.values?.[0]?.value;
        if (exceptionValue && exceptionValue.includes("ECONNRESET")) {
          return null;
        }
        return event;
      },
    });
  }

  // ────────────────────────────────────────────────────────────────────────────
  // APPLICATION SETUP
  // ────────────────────────────────────────────────────────────────────────────

  const app: Application = express();
  const monitoring = AdvancedMonitoring.getInstance();
  const desiredPort: number = config.port;
  const explicitPort: number | null = process.env.PORT ? Number(process.env.PORT) : null;

  // Path configuration
  const __filename: string = fileURLToPath(import.meta.url);
  const __dirname: string = path.dirname(__filename);
  const projectRoot: string = path.resolve(__dirname, "..");
  const webRoot: string = path.join(projectRoot, "apps", "web");
  const publicPath: string = path.join(webRoot, "public");
  const distPath: string = path.join(webRoot, "dist");

  // Trust proxy for rate limiting behind load balancers
  app.set("trust proxy", config.isProduction ? 1 : false);

  // ────────────────────────────────────────────────────────────────────────────
  // SERVER BINDING FUNCTIONS
  // ────────────────────────────────────────────────────────────────────────────

  const createServerWithSocket = (): HttpServer => {
    const server = createHttpServer(app);
    initSocketIO(server);
    return server;
  };

  const listenOnPort = (port: number): Promise<HttpServer> => {
    return new Promise<HttpServer>((resolve, reject) => {
      const server = createServerWithSocket();

      const onError = (err: NodeJS.ErrnoException): void => {
        server.removeListener("listening", onListening);
        server.removeListener("error", onError);
        reject(err);
      };

      const onListening = (): void => {
        server.removeListener("error", onError);
        server.removeListener("listening", onListening);
        resolve(server);
      };

      server.once("error", onError);
      server.once("listening", onListening);
      server.listen(port, "0.0.0.0");
    });
  };

  const bindServer = async (): Promise<ServerBindResult> => {
    if (explicitPort !== null) {
      const server = await listenOnPort(explicitPort);
      return { server, port: explicitPort };
    }

    const maxPort: number = desiredPort + 10;
    let lastError: Error | null = null;

    for (let port = desiredPort; port <= maxPort; port += 1) {
      try {
        const server = await listenOnPort(port);
        if (port !== desiredPort) {
          console.warn(
            `⚠️  Port ${desiredPort} was busy. Started on http://localhost:${port} instead.`,
          );
        }
        return { server, port };
      } catch (err) {
        const nodeError = err as NodeJS.ErrnoException;
        if (nodeError.code === "EADDRINUSE") {
          lastError = nodeError;
          continue;
        }
        throw err;
      }
    }

    const errorMessage = lastError ? lastError.message : "Unknown error";
    throw new Error(
      `❌ Unable to bind to any port between ${desiredPort} and ${maxPort}. ${errorMessage}`,
    );
  };

  // ────────────────────────────────────────────────────────────────────────────
  // INITIALIZE BACKGROUND WORKERS
  // ────────────────────────────────────────────────────────────────────────────

  await import("./workers");

  // ────────────────────────────────────────────────────────────────────────────
  // MIDDLEWARE: COMPRESSION
  // ────────────────────────────────────────────────────────────────────────────

  app.use(
    compression({
      filter: (req: Request, res: Response): boolean => {
        const noCompressionHeader = req.headers["x-no-compression"];
        if (noCompressionHeader) {
          return false;
        }
        return compression.filter(req, res);
      },
      level: 6,
      threshold: 1024,
    }),
  );

  // ────────────────────────────────────────────────────────────────────────────
  // MIDDLEWARE: RESPONSE TIME TRACKING
  // ────────────────────────────────────────────────────────────────────────────

  app.use(
    responseTime((req: Request, res: Response, time: number): void => {
      monitoring.recordResponseTime(time);
      res.setHeader("X-Response-Time", `${time.toFixed(2)}ms`);
    }),
  );

  // ────────────────────────────────────────────────────────────────────────────
  // MIDDLEWARE: SECURITY HEADERS (HELMET)
  // ────────────────────────────────────────────────────────────────────────────

  app.use(helmet(getHelmetConfiguration()));

  // Additional security headers
  app.use((req: Request, res: Response, next: NextFunction): void => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("X-XSS-Protection", "1; mode=block");
    res.setHeader(
      "Permissions-Policy",
      "geolocation=(), microphone=(), camera=(), payment=(), usb=()",
    );
    res.setHeader("X-DNS-Prefetch-Control", "off");
    res.setHeader("X-Download-Options", "noopen");
    res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
    next();
  });

  // Disable X-Powered-By
  app.disable("x-powered-by");

  // ────────────────────────────────────────────────────────────────────────────
  // MIDDLEWARE: CORS
  // ────────────────────────────────────────────────────────────────────────────

  app.use(cors(getCorsConfiguration()));

  // ────────────────────────────────────────────────────────────────────────────
  // MIDDLEWARE: RATE LIMITING
  // ────────────────────────────────────────────────────────────────────────────

  if (!config.disableRateLimits) {
    const rateLimitStore = buildRateLimitStore();

    // Dynamic rate limiter based on user tier
    const dynamicRateLimiter: RateLimitRequestHandler = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: async (req: Request): Promise<number> => {
        const tier = await getUserTier(req);
        return RATE_LIMIT_TIERS[tier];
      },
      standardHeaders: true,
      legacyHeaders: false,
      store: rateLimitStore !== null ? rateLimitStore : undefined,
      message: {
        status: "error",
        message: "Too many requests. Please try again later or upgrade your plan.",
        retryAfter: 900,
      },
      skip: (req: Request): boolean => {
        const requestPath = getRequestPath(req);
        return isHealthRequestPath(requestPath) || isAnalyticsEventsRequestPath(requestPath);
      },
      keyGenerator: getRateLimitKey,
    });

    app.use("/api/", dynamicRateLimiter);

    const analyticsEventsRateLimiter: RateLimitRequestHandler = rateLimit({
      windowMs: 5 * 60 * 1000,
      max: async (req: Request): Promise<number> => {
        const tier = await getUserTier(req);
        if (tier === "enterprise") {
          return 20000;
        }
        if (tier === "premium") {
          return 10000;
        }
        return 2000;
      },
      standardHeaders: true,
      legacyHeaders: false,
      store: rateLimitStore !== null ? rateLimitStore : undefined,
      message: {
        status: "error",
        message: "Too many analytics events. Please try again later.",
        retryAfter: 300,
      },
      keyGenerator: getRateLimitKey,
    });

    app.use("/api/analytics/events", analyticsEventsRateLimiter);

    // Stricter rate limiter for auth endpoints
    const authRateLimiter: RateLimitRequestHandler = rateLimit({
      windowMs: 15 * 60 * 1000,
      max: config.authRateLimit || 5,
      standardHeaders: true,
      legacyHeaders: false,
      store: rateLimitStore !== null ? rateLimitStore : undefined,
      message: {
        status: "error",
        message: "Too many authentication attempts. Please try again in 15 minutes.",
        retryAfter: 900,
      },
      skipSuccessfulRequests: true,
    });

    app.use("/api/auth/login", authRateLimiter);
    app.use("/api/auth/register", authRateLimiter);

    // Very strict rate limiter for sensitive operations
    const sensitiveRateLimiter: RateLimitRequestHandler = rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 3,
      standardHeaders: true,
      legacyHeaders: false,
      store: rateLimitStore !== null ? rateLimitStore : undefined,
      message: {
        status: "error",
        message: "Too many attempts for this sensitive operation. Please try again later.",
        retryAfter: 900,
      },
    });

    app.use("/api/auth/forgot-password", sensitiveRateLimiter);
    app.use("/api/auth/reset-password", sensitiveRateLimiter);
    app.use("/api/auth/refresh-token", sensitiveRateLimiter);
    app.use("/api/auth/change-password", sensitiveRateLimiter);
  }

  // ────────────────────────────────────────────────────────────────────────────
  // MIDDLEWARE: BODY PARSING
  // ────────────────────────────────────────────────────────────────────────────

  app.use(
    express.json({
      limit: "10mb",
      strict: true,
      verify: (req: Request, res: Response, buf: Buffer, encoding: string): void => {
        const reqWithRawBody = req as RequestWithRawBody;
        reqWithRawBody.rawBody = buf;
      },
    }),
  );

  app.use(
    express.urlencoded({
      extended: false,
      limit: "10mb",
      parameterLimit: 1000,
    }),
  );

  // ────────────────────────────────────────────────────────────────────────────
  // MIDDLEWARE: SESSION MANAGEMENT
  // ────────────────────────────────────────────────────────────────────────────

  const sessionStore: SessionStore = redisAvailable
    ? new RedisStore({ client: redisClient, prefix: "eduflow:session:" })
    : new SQLiteSessionStore();

  app.use(session(getSessionConfiguration(sessionStore)));
  app.use(passportInstance.initialize());
  app.use(passportInstance.session());

  // ────────────────────────────────────────────────────────────────────────────
  // MIDDLEWARE: REQUEST ID & TRACKING
  // ────────────────────────────────────────────────────────────────────────────

  app.use((req: Request, res: Response, next: NextFunction): void => {
    const reqWithId = req as RequestWithId;
    const clientRequestId = req.headers["x-request-id"];

    if (typeof clientRequestId === "string" && clientRequestId.length > 0) {
      reqWithId.requestId = clientRequestId;
    } else {
      reqWithId.requestId = uuidv4();
    }

    reqWithId.startTime = Date.now();
    res.setHeader("X-Request-ID", reqWithId.requestId);
    monitoring.incrementRequests();
    next();
  });

  // ────────────────────────────────────────────────────────────────────────────
  // MIDDLEWARE: REQUEST LOGGING
  // ────────────────────────────────────────────────────────────────────────────

  morgan.token("request-id", (req: Request): string => {
    const reqWithId = req as RequestWithId;
    return reqWithId.requestId || "unknown";
  });

  morgan.token("user-id", (req: Request): string => {
    const authReq = req as AuthRequest;
    if (authReq.user && authReq.user.id) {
      return String(authReq.user.id);
    }
    return "anonymous";
  });

  morgan.token("response-time-ms", (req: Request, res: Response): string => {
    const reqWithId = req as RequestWithId;
    if (reqWithId.startTime) {
      return `${Date.now() - reqWithId.startTime}`;
    }
    return "0";
  });

  const morganFormat: string = config.isProduction
    ? ':remote-addr - :user-id [:date[clf]] ":method :url HTTP/:http-version" :status :res[content-length] :response-time-ms ms - :request-id'
    : ":method :url :status :response-time-ms ms - :request-id";

  app.use(morgan(morganFormat));

  // ────────────────────────────────────────────────────────────────────────────
  // MIDDLEWARE: CACHE CONTROL FOR HTML
  // ────────────────────────────────────────────────────────────────────────────

  app.use((req: Request, res: Response, next: NextFunction): void => {
    if (isHtmlNavigationRequest(req)) {
      setNoCacheHeaders(res);
    }
    next();
  });

  // ────────────────────────────────────────────────────────────────────────────
  // ROUTE: API DOCUMENTATION (PUBLIC)
  // ────────────────────────────────────────────────────────────────────────────

  app.use(
    "/api/docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
      customSiteTitle: "EduFlow Pro API Documentation",
      customfavIcon: "/favicon.ico",
      customCss: `
        .swagger-ui .topbar { background-color: #4F46E5; }
        .swagger-ui .info .title { color: #1F2937; font-weight: 700; }
        .swagger-ui .opblock.opblock-get { border-color: #10B981; background: rgba(16, 185, 129, 0.1); }
        .swagger-ui .opblock.opblock-post { border-color: #3B82F6; background: rgba(59, 130, 246, 0.1); }
        .swagger-ui .opblock.opblock-put { border-color: #F59E0B; background: rgba(245, 158, 11, 0.1); }
        .swagger-ui .opblock.opblock-delete { border-color: #EF4444; background: rgba(239, 68, 68, 0.1); }
      `,
      swaggerOptions: {
        persistAuthorization: true,
        displayRequestDuration: true,
        filter: true,
        showExtensions: true,
        showCommonExtensions: true,
        syntaxHighlight: {
          activate: true,
          theme: "monokai",
        },
      },
    }),
  );

  app.get("/api/docs.json", (req: Request, res: Response): void => {
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.json(swaggerSpec);
  });

  // ────────────────────────────────────────────────────────────────────────────
  // ROUTE: HEALTH CHECKS
  // ────────────────────────────────────────────────────────────────────────────

  // Kubernetes liveness probe - simple check if process is running
  app.get("/api/health/live", (req: Request, res: Response): void => {
    res.status(200).json({
      status: "ok",
      timestamp: new Date().toISOString(),
      processId: process.pid,
    });
  });

  // Detailed health check endpoint
  app.get("/api/health", async (req: Request, res: Response): Promise<void> => {
    try {
      const healthMetrics = await monitoring.getHealthMetrics();
      const appMetrics = monitoring.getApplicationMetrics();
      const circuitBreakerState = monitoring.getCircuitBreakerState();
      const cacheStats = monitoring.getCacheStats();

      const memoryUsagePercent = healthMetrics.memory.heapUsed / healthMetrics.memory.heapLimit;
      const isHealthy =
        healthMetrics.database === "connected" &&
        healthMetrics.eventLoopLag < 200 &&
        memoryUsagePercent < 0.95;

      const status = isHealthy ? "ok" : "degraded";

      res.status(isHealthy ? 200 : 503).json({
        status: status,
        version: process.env.npm_package_version || "1.0.0",
        environment: config.isProduction ? "production" : "development",
        system: {
          uptime: healthMetrics.uptime,
          timestamp: healthMetrics.timestamp,
          processId: healthMetrics.processId,
          nodeVersion: healthMetrics.nodeVersion,
          platform: healthMetrics.platform,
          arch: healthMetrics.arch,
        },
        dependencies: {
          database: {
            status: healthMetrics.database,
            type: config.dbClient,
          },
          redis: {
            status: healthMetrics.redis,
          },
          sentry: {
            status: config.sentryDsn ? "enabled" : "disabled",
          },
        },
        performance: {
          eventLoopLag: `${healthMetrics.eventLoopLag}ms`,
          avgResponseTime: `${appMetrics.averageResponseTime}ms`,
          requestsPerSecond: appMetrics.requestsPerSecond.toFixed(2),
        },
        memory: {
          heapUsed: `${(healthMetrics.memory.heapUsed / 1024 / 1024).toFixed(2)} MB`,
          heapTotal: `${(healthMetrics.memory.heapTotal / 1024 / 1024).toFixed(2)} MB`,
          heapLimit: `${(healthMetrics.memory.heapLimit / 1024 / 1024).toFixed(2)} MB`,
          rss: `${(healthMetrics.memory.rss / 1024 / 1024).toFixed(2)} MB`,
          external: `${(healthMetrics.memory.external / 1024 / 1024).toFixed(2)} MB`,
          usagePercent: `${(memoryUsagePercent * 100).toFixed(1)}%`,
        },
        cpu: {
          loadAverage1m: healthMetrics.cpu[0].toFixed(2),
          loadAverage5m: healthMetrics.cpu[1].toFixed(2),
          loadAverage15m: healthMetrics.cpu[2].toFixed(2),
          cores: os.cpus().length,
        },
        application: {
          totalRequests: appMetrics.totalRequests,
          totalErrors: appMetrics.totalErrors,
          errorRate: `${appMetrics.errorRate.toFixed(2)}%`,
          uptimeMs: appMetrics.uptimeMs,
        },
        circuitBreaker: {
          state: circuitBreakerState.state,
          failures: circuitBreakerState.failures,
          successes: circuitBreakerState.successes,
        },
        cache: {
          entries: cacheStats.size,
          maxEntries: cacheStats.maxSize,
        },
      });
    } catch (error) {
      monitoring.incrementErrors();
      console.error("Health check error:", error);
      res.status(503).json({
        status: "error",
        message: "Health check failed",
        timestamp: new Date().toISOString(),
      });
    }
  });

  // Additional health router for extended health endpoints
  app.use("/api/health", healthRouter);

  // ────────────────────────────────────────────────────────────────────────────
  // ROUTES: CORE API
  // ────────────────────────────────────────────────────────────────────────────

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
  app.use("/api/payments", paymentsRouter);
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
  app.use("/api/settings/plugins", pluginsRouter);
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

  // ────────────────────────────────────────────────────────────────────────────
  // ROUTES: TEACHER
  // ────────────────────────────────────────────────────────────────────────────

  app.use("/api/teacher/announcements", teacherAnnouncementsRouter);
  app.use("/api/teacher/apps", teacherFooterAppsRouter);
  app.use("/api/teacher/assignments", teacherAssignmentsRouter);
  app.use("/api/teacher/attendance", teacherAttendanceRouter);
  app.use("/api/teacher/behavior", teacherBehaviorRouter);
  app.use("/api/teacher/classes", teacherClassesRouter);
  app.use("/api/teacher/exams", teacherExamsRouter);
  app.use("/api/teacher/grades", teacherGradesRouter);
  app.use("/api/teacher/health", teacherHealthRouter);
  app.use("/api/teacher/help", teacherHelpRouter);
  app.use("/api/teacher/messages", teacherMessagesRouter);
  app.use("/api/teacher/profile", teacherProfileRouter);
  app.use("/api/teacher/reports", teacherReportsRouter);
  app.use("/api/teacher/schedule", teacherScheduleRouter);
  app.use("/api/teacher/students", teacherStudentsRouter);
  app.use("/api/teacher/transport", teacherTransportRouter);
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

  // ────────────────────────────────────────────────────────────────────────────
  // ROUTES: ADMIN
  // ────────────────────────────────────────────────────────────────────────────

  app.use("/api/admin/medical", adminMedicalRouter);
  app.use("/api/admin/iep", adminIepRouter);
  app.use("/api/admin/payments", adminPaymentsRouter);
  app.use("/api/admin/apps", adminFooterAppsRouter);
  app.use("/api/admin/standards-config", adminStandardsConfigRouter);
  app.use("/api/admin/at-risk", adminAtRiskRouter);
  app.use("/api/admin/reviews", adminReviewsRouter);
  app.use("/api/admin/professional-dev", adminProfessionalDevRouter);
  app.use("/api/admin/substitutes", adminSubstitutesRouter);
  app.use("/api/admin/enrollment-funnel", adminEnrollmentFunnelRouter);
  app.use("/api/admin/volunteer-hours", adminVolunteerHoursRouter);
  app.use("/api/admin/fundraising", adminFundraisingRouter);
  app.use("/api/admin/compliance", adminComplianceRouter);

  // ────────────────────────────────────────────────────────────────────────────
  // ROUTES: STUDENT
  // ────────────────────────────────────────────────────────────────────────────

  app.use("/api/student/ai-tutor", studentAITutorRouter);
  app.use("/api/student/apps", studentFooterAppsRouter);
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
  app.use("/api/student/health", studentHealthRouter);
  app.use("/api/student/help", studentHelpRouter);
  app.use("/api/student/library", studentLibraryRouter);
  app.use("/api/student/messages", studentMessagesRouter);
  app.use("/api/student/portfolio", studentPortfolioRouter);
  app.use("/api/student/profile", studentProfileRouter);
  app.use("/api/student/quizzes", studentQuizzesRouter);
  app.use("/api/student/schedule", studentScheduleRouter);
  app.use("/api/student/support", studentSupportRouter);
  app.use("/api/student/standards", studentStandardsRouter);
  app.use("/api/student/transcript-requests", studentTranscriptRequestsRouter);
  app.use("/api/student/transport", studentTransportRouter);
  app.use("/api/student/today", studentTodayRouter);
  app.use("/api/student/virtual-sessions", studentVirtualSessionsRouter);

  // ────────────────────────────────────────────────────────────────────────────
  // ROUTES: PARENT
  // ────────────────────────────────────────────────────────────────────────────

  app.use("/api/parent/announcements", parentAnnouncementsRouter);
  app.use("/api/parent/apps", parentFooterAppsRouter);
  app.use("/api/parent/assignments", parentAssignmentsRouter);
  app.use("/api/parent/attendance", parentAttendanceRouter);
  app.use("/api/parent/behavior", parentBehaviorRouter);
  app.use("/api/parent/children", parentChildrenRouter);
  app.use("/api/parent/events", parentEventsRouter);
  app.use("/api/parent/exams", parentExamsRouter);
  app.use("/api/parent/fees", parentFeesRouter);
  app.use("/api/parent/grades", parentGradesRouter);
  app.use("/api/parent/health", parentHealthRouter);
  app.use("/api/parent/messages", parentMessagesRouter);
  app.use("/api/parent/profile", parentProfileRouter);
  app.use("/api/parent/absences", parentAbsencesRouter);
  app.use("/api/parent/achievements", parentAchievementsRouter);
  app.use("/api/parent/conferences", parentConferencesRouter);
  app.use("/api/parent/forms", parentFormsRouter);
  app.use("/api/parent/schedule", parentScheduleRouter);
  app.use("/api/parent/volunteers", parentVolunteersRouter);
  app.use("/api/parent/transport", parentTransportRouter);

  // ────────────────────────────────────────────────────────────────────────────
  // ROUTES: PROVIDER (Super Admin)
  // ────────────────────────────────────────────────────────────────────────────

  app.use("/api/provider", providerOverviewRouter);
  app.use("/api/provider/apps", providerFooterAppsRouter);
  app.use("/api/provider/schools", providerSchoolsRouter);
  app.use("/api/provider/clients", providerClientsRouter);
  app.use("/api/provider/billing", providerBillingRouter);
  app.use("/api/provider/analytics", providerAnalyticsRouter);
  app.use("/api/provider/broadcasts", providerBroadcastsRouter);
  app.use("/api/provider/support", providerSupportRouter);
  app.use("/api/provider/concierge", providerConciergeRouter);
  app.use("/api/provider/individuals", providerIndividualsRouter);
  app.use("/api/provider/growth", providerGrowthRouter);
  app.use("/api/provider/compliance", providerComplianceRouter);
  app.use("/api/provider/marketplace", providerMarketplaceRouter);
  app.use("/api/provider/settings", providerSettingsRouter);

  // ────────────────────────────────────────────────────────────────────────────
  // ROUTES: SAAS ADMIN & EXTENSIONS
  // ────────────────────────────────────────────────────────────────────────────

  app.use("/api/saas", saasAdminRouter);
  app.use("/api/webhooks", webhooksRouter);
  app.use("/api/settings/modules", modulesRouter);

  // ────────────────────────────────────────────────────────────────────────────
  // ROUTES: STATIC FILES (SERVICE WORKER & MANIFEST)
  // ────────────────────────────────────────────────────────────────────────────

  app.get("/sw.js", (req: Request, res: Response, next: NextFunction): void => {
    setNoCacheHeaders(res);
    res.setHeader("Service-Worker-Allowed", "/");
    res.type("application/javascript");
    res.sendFile(path.join(publicPath, "sw.js"), (err) => {
      if (err) {
        next(err);
      }
    });
  });

  app.get("/manifest.json", (req: Request, res: Response, next: NextFunction): void => {
    setNoCacheHeaders(res);
    res.type("application/manifest+json");
    res.sendFile(path.join(publicPath, "manifest.json"), (err) => {
      if (err) {
        next(err);
      }
    });
  });

  // ────────────────────────────────────────────────────────────────────────────
  // ROUTES: PROTECTED UPLOADS
  // ────────────────────────────────────────────────────────────────────────────

  app.get("/uploads/*", protect, (req: Request, res: Response, next: NextFunction): void => {
    const extendedReq = req as ExtendedAuthRequest;
    const requestedPath = extendedReq.params[0];

    if (!requestedPath || requestedPath.length === 0) {
      res.status(400).json({
        status: "error",
        message: "Invalid file path",
      });
      return;
    }

    const uploadsDir = path.resolve(process.cwd(), "uploads");
    const filePath = path.resolve(uploadsDir, requestedPath);

    // Path traversal protection
    const normalizedUploadsDir = path.normalize(uploadsDir);
    const normalizedFilePath = path.normalize(filePath);

    if (!normalizedFilePath.startsWith(normalizedUploadsDir + path.sep)) {
      res.status(403).json({
        status: "error",
        message: "Forbidden: Access denied",
      });
      return;
    }

    res.sendFile(filePath, (err) => {
      if (err) {
        const nodeError = err as NodeJS.ErrnoException;
        if (nodeError.code === "ENOENT") {
          res.status(404).json({
            status: "error",
            message: "File not found",
          });
        } else if (nodeError.code === "EACCES") {
          res.status(403).json({
            status: "error",
            message: "Access denied to file",
          });
        } else {
          next(err);
        }
      }
    });
  });

  // ────────────────────────────────────────────────────────────────────────────
  // ERROR HANDLING
  // ────────────────────────────────────────────────────────────────────────────

  // Sentry error handler (must be before custom error handler)
  if (config.sentryDsn) {
    Sentry.setupExpressErrorHandler(app);
  }

  // Track errors in monitoring
  app.use((err: Error, req: Request, res: Response, next: NextFunction): void => {
    monitoring.incrementErrors();
    next(err);
  });

  // Custom error handler
  app.use(errorHandler);

  // ────────────────────────────────────────────────────────────────────────────
  // FRONTEND SERVING (VITE DEV / PRODUCTION STATIC)
  // ────────────────────────────────────────────────────────────────────────────

  // Initialize Plugin system BEFORE Vite middleware catches all
  await PluginManager.getInstance().initialize(app);

  if (!config.isProduction) {
    // Development: Vite dev server middleware
    const hmrPortEnv = process.env.VITE_HMR_PORT;
    const hmrPort: number | null = hmrPortEnv ? Number(hmrPortEnv) : null;

    const viteConfig: Parameters<typeof createViteServer>[0] = {
      root: webRoot,
      configFile: path.join(webRoot, "vite.config.ts"),
      server: {
        middlewareMode: true,
        hmr: hmrPort !== null ? { port: hmrPort } : true,
      },
      appType: "spa",
    };

    const vite: ViteDevServer = await createViteServer(viteConfig);
    app.use(vite.middlewares);
  } else {
    // Production: Static file serving
    app.use(
      express.static(distPath, {
        maxAge: "1y",
        etag: true,
        lastModified: true,
        immutable: true,
        index: false, // Don't serve index.html automatically
        setHeaders: (res: Response, filePath: string): void => {
          const relativePath = path.relative(distPath, filePath).replace(/\\/g, "/");

          // Aggressive caching for hashed assets
          if (relativePath.startsWith("assets/") || relativePath.startsWith("icons/")) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
            return;
          }

          // No cache for HTML files
          if (relativePath.endsWith(".html")) {
            setNoCacheHeaders(res);
          }
        },
      }),
    );

    // SPA fallback - serve index.html for all non-API routes
    app.get("*", (req: Request, res: Response, next: NextFunction): void => {
      if (req.path.startsWith("/api/")) {
        next();
        return;
      }

      setNoCacheHeaders(res);
      res.sendFile(path.join(distPath, "index.html"), (err) => {
        if (err) {
          next(err);
        }
      });
    });
  }

  // ────────────────────────────────────────────────────────────────────────────
  // DATABASE MIGRATIONS (PostgreSQL Only)
  // ────────────────────────────────────────────────────────────────────────────

  if (config.dbClient === "pg" && process.env.AUTO_MIGRATE === "true") {
    try {
      console.log("🔄 Running PostgreSQL migrations...");
      const [batch, migrations] = await knexInstance.migrate.latest();

      if (migrations.length > 0) {
        console.log(
          `✅ Applied ${migrations.length} migration(s) (batch ${batch}): ${migrations.join(", ")}`,
        );
      } else {
        console.log("✅ PostgreSQL schema is up to date.");
      }
    } catch (err) {
      console.error("❌ PostgreSQL migration failed:", err);
      if (config.sentryDsn) {
        Sentry.captureException(err);
      }
      process.exit(1);
    }
  } else if (config.dbClient === "pg") {
    console.log("ℹ️  PostgreSQL active. Skipping auto-migration (AUTO_MIGRATE != true).");
  }

  // ────────────────────────────────────────────────────────────────────────────
  // SERVER BINDING
  // ────────────────────────────────────────────────────────────────────────────

  const { server: httpServer, port: activePort } = await bindServer();

  // Schedule background cron jobs
  await scheduleWeeklyExports();
  const bulkNotificationScheduler = startBulkNotificationScheduler();

  // Print startup banner
  printStartupBanner(activePort);

  // ────────────────────────────────────────────────────────────────────────────
  // GRACEFUL SHUTDOWN
  // ────────────────────────────────────────────────────────────────────────────

  const shutdown = async (signal: string): Promise<void> => {
    console.log(`\n🛑 ${signal} received — initiating graceful shutdown...`);

    // Create shutdown timeout
    const shutdownTimeout = setTimeout(() => {
      console.error("⏰ Graceful shutdown timed out — forcing exit");
      process.exit(1);
    }, GRACEFUL_SHUTDOWN_TIMEOUT);
    shutdownTimeout.unref();

    // Stop accepting new connections
    httpServer.close(async () => {
      console.log("✅ HTTP server closed - no longer accepting connections");

      try {
        bulkNotificationScheduler.stop();

        // Close SQLite database
        try {
          db.close();
          console.log("✅ SQLite database connection closed");
        } catch (dbError) {
          console.error("⚠️  Error closing SQLite database:", dbError);
        }

        // Close PostgreSQL if using it
        if (config.dbClient === "pg") {
          try {
            await knexInstance.destroy();
            console.log("✅ PostgreSQL connection pool closed");
          } catch (pgError) {
            console.error("⚠️  Error closing PostgreSQL:", pgError);
          }
        }

        // Close Redis if available
        if (redisAvailable) {
          try {
            await redisClient.quit();
            console.log("✅ Redis connection closed");
          } catch (redisError) {
            console.error("⚠️  Error closing Redis:", redisError);
          }
        }

        // Cleanup monitoring
        monitoring.destroy();
        console.log("✅ Monitoring cleanup complete");

        // Flush Sentry
        if (config.sentryDsn) {
          await Sentry.close(2000);
          console.log("✅ Sentry flushed");
        }

        clearTimeout(shutdownTimeout);
        console.log("✅ Graceful shutdown completed successfully");
        process.exit(0);
      } catch (error) {
        console.error("❌ Error during shutdown:", error);
        if (config.sentryDsn) {
          Sentry.captureException(error);
        }
        clearTimeout(shutdownTimeout);
        process.exit(1);
      }
    });
  };

  // Register signal handlers
  process.on("SIGTERM", (): void => {
    shutdown("SIGTERM").catch(console.error);
  });

  process.on("SIGINT", (): void => {
    shutdown("SIGINT").catch(console.error);
  });

  // Handle uncaught exceptions
  process.on("uncaughtException", (err: Error): void => {
    console.error("💥 Uncaught Exception:", err);
    if (config.sentryDsn) {
      Sentry.captureException(err);
    }
    shutdown("UNCAUGHT_EXCEPTION").catch(console.error);
  });

  // Handle unhandled promise rejections
  process.on("unhandledRejection", (reason: unknown, promise: Promise<unknown>): void => {
    console.error("💥 Unhandled Rejection at:", promise, "reason:", reason);
    if (config.sentryDsn) {
      Sentry.captureException(reason);
    }
    // Don't exit on unhandled rejection, just log it
  });

  // Return app and server for testing purposes
  return { app, server: httpServer, port: activePort };
}

// ══════════════════════════════════════════════════════════════════════════════
// 🏁 START THE SERVER
// ══════════════════════════════════════════════════════════════════════════════

if (!process.env.VITEST) {
  startServer().catch((err: Error): void => {
    console.error("💥 Fatal error during server startup:", err);
    if (config.sentryDsn) {
      Sentry.captureException(err);
    }
    process.exit(1);
  });
}

// ══════════════════════════════════════════════════════════════════════════════
// 📤 EXPORTS (For Testing)
// ══════════════════════════════════════════════════════════════════════════════

export type {
  ApplicationMetrics,
  CircuitBreakerState,
  ExtendedAuthRequest,
  HealthMetrics,
  RequestWithId,
};
export { AdvancedCache, AdvancedMonitoring, CircuitBreaker, startServer };
