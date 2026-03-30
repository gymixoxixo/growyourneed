import swaggerJsdoc from "swagger-jsdoc";

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "EduFlow Pro API",
      version: "1.0.0",
      description:
        "Full-stack school management ERP REST API. All endpoints (except /auth/login and /auth/refresh-token) require a Bearer JWT token.",
      contact: {
        name: "EduFlow Pro Support",
        email: "support@school.edu",
      },
      license: {
        name: "MIT",
      },
    },
    servers: [
      {
        url: "/api",
        description: "API server",
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "JWT token from POST /auth/login",
        },
      },
      schemas: {
        SuccessResponse: {
          type: "object",
          properties: {
            status: { type: "string", example: "success" },
            data: {
              description: "Response payload — shape varies by endpoint",
            },
          },
          required: ["status", "data"],
        },
        ErrorResponse: {
          type: "object",
          properties: {
            status: { type: "string", example: "error" },
            message: { type: "string", example: "Resource not found" },
            requestId: {
              type: "string",
              example: "550e8400-e29b-41d4-a716-446655440000",
            },
          },
          required: ["status", "message"],
        },
        PaginationMeta: {
          type: "object",
          properties: {
            total: { type: "integer", example: 124 },
            page: { type: "integer", example: 1 },
            limit: { type: "integer", example: 20 },
            totalPages: { type: "integer", example: 7 },
          },
        },
        User: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            name: { type: "string", example: "Jane Doe" },
            email: {
              type: "string",
              format: "email",
              example: "jane@school.edu",
            },
            role: {
              type: "string",
              enum: [
                "admin",
                "teacher",
                "student",
                "parent",
                "staff",
                "individual",
              ],
            },
            school_id: { type: "string", format: "uuid" },
            avatar: { type: "string", nullable: true },
            status: { type: "string", enum: ["active", "inactive"] },
            created_at: { type: "string", format: "date-time" },
          },
        },
        Student: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            name: { type: "string", example: "Alice Smith" },
            email: { type: "string", format: "email" },
            student_id: { type: "string", example: "STU-001" },
            grade_level: { type: "string", example: "10" },
            class_id: { type: "string", format: "uuid", nullable: true },
            parent_name: { type: "string", nullable: true },
            parent_email: { type: "string", format: "email", nullable: true },
            phone: { type: "string", nullable: true },
            address: { type: "string", nullable: true },
            date_of_birth: { type: "string", format: "date", nullable: true },
            gender: {
              type: "string",
              enum: ["male", "female", "other"],
              nullable: true,
            },
            status: {
              type: "string",
              enum: ["active", "inactive", "graduated", "transferred"],
            },
            avatar: { type: "string", nullable: true },
            school_id: { type: "string", format: "uuid" },
            created_at: { type: "string", format: "date-time" },
            updated_at: { type: "string", format: "date-time" },
          },
        },
        Course: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            name: { type: "string", example: "Mathematics 101" },
            code: { type: "string", example: "MATH-101" },
            description: { type: "string", nullable: true },
            credits: { type: "number", example: 3 },
            teacher_id: { type: "string", format: "uuid", nullable: true },
            school_id: { type: "string", format: "uuid" },
            created_at: { type: "string", format: "date-time" },
          },
        },
        Invoice: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            student_id: { type: "string", format: "uuid" },
            amount: { type: "number", example: 1500.0 },
            due_date: { type: "string", format: "date" },
            status: {
              type: "string",
              enum: ["pending", "paid", "overdue", "cancelled"],
            },
            description: { type: "string", nullable: true },
            school_id: { type: "string", format: "uuid" },
            created_at: { type: "string", format: "date-time" },
          },
        },
        AttendanceRecord: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            student_id: { type: "string", format: "uuid" },
            class_id: { type: "string", format: "uuid", nullable: true },
            date: { type: "string", format: "date" },
            status: {
              type: "string",
              enum: ["present", "absent", "late", "excused"],
            },
            notes: { type: "string", nullable: true },
            school_id: { type: "string", format: "uuid" },
          },
        },
        Announcement: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            title: { type: "string", example: "School Holiday Notice" },
            content: { type: "string" },
            target_audience: {
              type: "string",
              enum: ["all", "students", "teachers", "parents", "staff"],
            },
            priority: {
              type: "string",
              enum: ["low", "normal", "high", "urgent"],
            },
            published_at: {
              type: "string",
              format: "date-time",
              nullable: true,
            },
            expires_at: { type: "string", format: "date-time", nullable: true },
            school_id: { type: "string", format: "uuid" },
            created_at: { type: "string", format: "date-time" },
          },
        },
      },
      responses: {
        Unauthorized: {
          description: "Missing or invalid JWT token",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ErrorResponse" },
              example: { status: "error", message: "Authentication required" },
            },
          },
        },
        Forbidden: {
          description: "Insufficient role permissions",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ErrorResponse" },
              example: {
                status: "error",
                message: "You do not have permission to perform this action",
              },
            },
          },
        },
        NotFound: {
          description: "Resource not found",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ErrorResponse" },
              example: { status: "error", message: "Resource not found" },
            },
          },
        },
        BadRequest: {
          description: "Validation error — check request body",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ErrorResponse" },
            },
          },
        },
      },
    },
    security: [{ bearerAuth: [] }],
    tags: [
      {
        name: "Auth",
        description:
          "Authentication — login, logout, token refresh, password reset",
      },
      { name: "Users", description: "User account management" },
      { name: "Students", description: "Student records and profiles" },
      { name: "Courses", description: "Course catalog" },
      { name: "Classes", description: "Class groups and rosters" },
      { name: "Grades", description: "Student grades and GPA" },
      { name: "Attendance", description: "Attendance tracking" },
      { name: "Assignments", description: "Assignments and submissions" },
      {
        name: "Announcements",
        description: "School-wide and targeted announcements",
      },
      { name: "Finance", description: "Invoices, payroll, and budget" },
      { name: "Messages", description: "Internal messaging system" },
      { name: "Leave", description: "Staff leave requests" },
      {
        name: "Enrollment",
        description: "Student enrollment and applications",
      },
      { name: "Schedule", description: "Class scheduling" },
      { name: "Certificates", description: "Certificates and badges" },
      { name: "Settings", description: "School-level configuration" },
      { name: "Analytics", description: "Reports and analytics" },
    ],
  },
  apis: [
    "./backend/routes/*.ts",
    "./backend/routes/teacher/*.ts",
    "./backend/routes/student/*.ts",
    "./backend/routes/parent/*.ts",
    "./backend/routes/admin/*.ts",
  ],
};

export const swaggerSpec = swaggerJsdoc(options);
