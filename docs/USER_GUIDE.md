# User Guide

> Last updated: March 2026

---

## Table of Contents

- [Getting Started](#getting-started)
- [Login & Authentication](#login--authentication)
- [Navigation](#navigation)
- [Dashboard](#dashboard)
- [Platform Core](#platform-core)
- [Finance](#finance)
- [HR & Staff](#hr--staff)
- [Admissions](#admissions)
- [Student Portal](#student-portal)
- [Teacher Cockpit](#teacher-cockpit)
- [Exams](#exams)
- [Library](#library)
- [School Life](#school-life)
- [Credentials](#credentials)
- [Strategic Goals](#strategic-goals)
- [Activity Logs](#activity-logs)
- [Notifications](#notifications)
- [Hostel](#hostel)
- [Custom Forms](#custom-forms)
- [Alumni](#alumni)
- [ID Cards](#id-cards)
- [Assets](#assets)
- [Academic Years](#academic-years)
- [Concierge AI](#concierge-ai)
- [Settings](#settings)
- [Profile](#profile)
- [Keyboard Shortcuts & Tips](#keyboard-shortcuts--tips)

---

## Getting Started

For local development, open the app in a normal browser tab at `http://localhost:5000` or use the VS Code launch configuration that targets the same URL. Do not rely on a generic Live Preview tab for this repo, because it may attach to another local server instead of the backend-served EduFlow app.

EduFlow Pro serves three operating layers in one platform: the `provider` control plane, the school-admin school workspace, and the direct self-service `individual` workspace for normal people who register from the public website.

EduFlow Pro is a comprehensive school management ERP accessible through any modern web browser. It provides tools for managing every aspect of school operations — from student enrollment to financial reporting to AI-powered assistance.

### System Requirements

- Modern web browser (Chrome, Firefox, Safari, Edge)
- Internet connection (or local network access to the server)
- Minimum screen resolution: 360px (mobile) — optimized for all sizes

### Default Credentials

| Role | URL | Email | Password |
|------|-----|-------|----------|
| School admin | `http://localhost:5000` | `admin@school.edu` | `admin123` |
| Provider | `http://localhost:5000` | `super@eduflow.dev` | `SuperAdmin@2024!` |
| Individual | `http://localhost:5000` | `individual.audit@eduflow.dev` | `PersonalPass123!` |

> Change the default passwords immediately after first login.

If the page appears to loop or reload inside a preview tab, verify that the address bar still shows `http://localhost:5000`. A preview on `5173` or `3000` is not the canonical local app for this repository.

---

## Login & Authentication

1. Navigate to the application URL
2. Use the sign-in form if you already have an account, or the create-account form if you are registering as a new individual customer
3. Enter your credentials
4. Click **Login** or complete the signup flow

The login page exposes two public entry points:

- A sign-in form for existing provider, school-admin, teacher, parent, student, and individual users
- A self-service account creation form for new `individual` customers

The canonical role model is:

| Role | Access Level |
|------|-------------|
| **Provider** | Platform owner. Creates school tenants, provisions the first school-admin account, and manages direct individual customers |
| **School admin (`admin`)** | Admin for one school tenant. Can create and manage only `teacher`, `parent`, and `student` accounts |
| **Teacher** | Teaching tools, grades, attendance, messages |
| **Student** | Student portal, courses, grades, schedule |
| **Parent** | View-only access to child's information |
| **Individual** | Direct self-service personal account created from the public website and routed to the `/i/*` workspace |

Important boundaries:

- Provider users land in `/pv/*`
- School admins land in `/dashboard/*`
- Individual users land in `/i/*`
- Public signup creates only `individual` accounts
- Provider creates the first school-admin account for each school
- School-admin user management is limited to `teacher`, `parent`, and `student`

Sessions are maintained via JWT tokens. You will be automatically logged out if your session expires or the token becomes invalid.

Unless a section says otherwise, the paths and modules below describe the school-admin experience.

---

## Navigation

The application features a collapsible sidebar on the left with access to all modules. On mobile devices, the sidebar becomes a slide-out menu.

### Sidebar Sections

The sidebar organizes 22+ modules into a vertical navigation list. Each module may contain sub-pages accessible via tabs or nested navigation within the page.

### RTL Support

The interface fully supports right-to-left languages (Arabic). When RTL is enabled in Settings → Localization, the entire layout mirrors automatically.

### Language Support

Available languages: **English**, **Spanish**, **French**, **Russian**, **Arabic**. Switch language in Settings → Localization.

---

## Dashboard

**Path:** `/dashboard`

The school-admin dashboard provides an at-a-glance overview of school tenant metrics. Provider users use `/pv/*`, and individual users use `/i/*`.

### Overview Tab
- Total students, teachers, and staff counts
- Revenue and fee collection summaries
- Active courses and classes
- Attendance rate
- Quick-action cards

### Metrics Tab
- Detailed numerical metrics with trends
- Department-level breakdowns
- Period comparisons

### Analytics Tab
- Visual charts and graphs (powered by Recharts)
- Enrollment trends over time
- Revenue analytics
- Attendance patterns

---

## Platform Core

**Path:** `/platform`

Administrative operations hub for managing core school infrastructure.

### Users
- View, create, edit, and delete user accounts
- School admins can create and manage only `teacher`, `parent`, and `student`
- The first school-admin account is provisioned by the provider, not by another school-admin
- Provider and individual identities are managed outside this screen

### Announcements
- Create school-wide or targeted announcements
- Set priority levels and expiry dates
- Rich text content

### Facilities
- Register and manage school facilities
- Track availability and maintenance

### Inventory
- Track school supplies, equipment, and materials
- Manage stock levels and orders

### Transportation
- Define bus/transport routes
- Assign drivers and vehicles
- Manage student transport assignments

### System
- View system health and information
- Database backup management
- Server status monitoring

---

## Finance

**Path:** `/finance`

Complete financial management system.

### Invoices
- Create and manage fee invoices
- Track payment status (paid, pending, overdue)
- Generate invoice PDFs
- Filter by student, class, or date range

### Budget
- Create budget allocations by department
- Track spending against budget
- Visual budget utilization charts

### Payroll
- Manage staff salary records
- Process monthly payroll
- Track deductions and allowances

### Fee Structures
- Define fee templates for different classes/programs
- Set fee components (tuition, lab, transport, etc.)
- Apply discounts and scholarships

### Reports
- Generate financial summaries
- Revenue reports by period
- Expense analysis
- Export reports for accounting

---

## HR & Staff

**Path:** `/hr`

Human resources management for school staff.

### Directory
- Complete staff directory with contact details
- Filter by department, role, or status
- Search across all staff members

### Attendance
- Daily staff attendance tracking
- Overview of attendance patterns
- Late arrival tracking

### Leave
- Submit leave requests
- Approve/reject leave (for managers)
- Track leave balances and history
- Leave type management (sick, casual, annual)

### Recruitment
- Post job openings
- Track applications
- Manage interview pipeline

---

## Admissions

**Path:** `/admissions`

End-to-end admission workflow management.

### Inquiries
- Record prospective student inquiries
- Track inquiry source and status
- Follow-up scheduling

### Applications
- Online application forms
- Application review and status tracking
- Document checklist management
- Status workflow: submitted → under review → accepted/rejected

### Enrollment
- Convert accepted applications to enrolled students
- Assign classes and sections
- Generate enrollment records

### Documents
- Upload and manage admission documents
- Document verification tracking

---

## Student Portal

**Path:** `/student`

Comprehensive student information and academic tools.

### Academics
- Current academic overview
- Enrolled courses and progress

### Courses
- View available and enrolled courses
- Course materials and syllabus access

### Grades
- View grades across all subjects
- GPA/percentage calculations
- Historical grade trends

### Schedule
- Personal class schedule
- Upcoming assignments and exams

### Assignments
- View and submit assignments
- Track deadlines and submission status

### Communication
- Message teachers and administrators
- View announcements

### Skills
- Track acquired skills and competencies
- Skill endorsements

### Study Plans
- Personalized study plan creation
- Progress tracking against goals

### Wellness
- Wellness check-in records
- Wellbeing tracking and support

---

## Teacher Cockpit

**Path:** `/teacher`

Teaching and classroom management tools.

### Classes
- View assigned classes
- Class roster and student details
- Attendance management

### Assignments
- Create and distribute assignments
- Set deadlines and rubrics
- Grade submissions

### Grading
- Enter grades in bulk
- Grade book management
- Grade calculation and weighting

### Timetable
- View personal teaching timetable
- Period and room assignments

### Messages
- Communicate with students and parents
- Send class-wide announcements

---

## Exams

**Path:** `/exams`

Examination management system.

### Exam Schedule
- Create and manage exam timetables
- Assign rooms, dates, and supervisors
- Student notification

### Exam Results
- Enter and publish exam results
- Statistical analysis per exam
- Grade distribution charts

### Report Cards
- Generate student report cards
- Customize report card templates
- Print/export report cards

---

## Library

**Path:** `/library`

Library management system.

### Overview
- Library statistics and dashboard
- Popular books, overdue items

### Books
- Catalog management (add, edit, delete)
- Search by title, author, ISBN, category
- Track copies and availability

### Lending
- Issue books to students/staff
- Track due dates and returns
- Overdue notifications
- Fine calculation

---

## School Life

**Path:** `/school-life`

Day-to-day school operations.

### Calendar
- School events calendar view
- Create and manage events
- Category-based filtering (academic, sports, cultural)

### Discipline
- Record disciplinary incidents
- Track student behavior history
- Action and resolution tracking

### Visitors
- Visitor registration and check-in
- Purpose tracking
- Check-out management

### Substitutions
- Manage teacher substitutions
- Track substitute history

---

## Credentials

**Path:** `/credentials`

Digital credentialing and recognition system.

### Certificates
- Issue digital certificates to students
- Template management
- Certificate verification

### Badges
- Create and award digital badges
- Badge criteria and requirements

### Verification
- Verify certificate authenticity
- Public verification endpoint

### Approvals
- Manage credential approval workflows
- Review and approve/reject requests

---

## Strategic Goals

**Path:** `/strategic`

Institutional strategic planning tools.

### Objectives
- Define school-level strategic objectives
- Set timelines and owners
- Track status (not started, in progress, completed)

### KPIs
- Create Key Performance Indicators
- Set targets and thresholds
- Track actual vs. target values

### Milestones
- Break objectives into measurable milestones
- Timeline visualization
- Milestone completion tracking

### Progress
- Overall progress dashboard
- Visual progress charts
- Department-level rollups

---

## Activity Logs

**Path:** `/logs`

Audit trail and activity monitoring.

### All Logs
- Complete audit log of all system actions
- User, action, timestamp, and details
- Filterable by user, action type, date range

### Recent
- Quick view of recent activity
- Real-time updates

### Filter
- Advanced search across all entities
- Global text search

### Export
- Export logs and data to CSV/JSON
- Scheduled exports

---

## Notifications

**Path:** `/notifications`

Notification management and bulk messaging.

### Notification Center
- View all notifications
- Mark as read/unread
- Notification types: system, academic, financial, announcements

### Bulk Notifications
- Create notification campaigns
- Target by role, class, or specific users
- Schedule delivery
- Track delivery status

---

## Hostel

**Path:** `/hostel`

Hostel/dormitory management.

### Rooms
- Define hostel rooms with capacity
- Track occupancy status
- Room type management (single, double, dormitory)

### Allocations
- Assign students to rooms
- Manage check-in/check-out
- Transfer between rooms

---

## Custom Forms

**Path:** `/forms`

Dynamic form builder for school-specific needs.

- Create custom forms with various field types
- Deploy forms for data collection
- View and export form submissions
- Use for surveys, feedback, applications, etc.

---

## Alumni

**Path:** `/alumni`

Alumni relationship management.

- Alumni directory with contact info
- Track graduation year and achievements
- Manage alumni events
- Record and track donations

---

## ID Cards

**Path:** `/id-cards`

Student ID card management.

- Generate student ID cards
- Customize card templates
- Include QR codes for identification
- Print management

---

## Assets

**Path:** `/assets`

School asset tracking and management.

- Register physical assets (computers, furniture, equipment)
- Track location, condition, and assigned users
- Maintenance scheduling
- Depreciation tracking

---

## Academic Years

**Path:** `/academic-years`

Academic year lifecycle management.

- Create and manage academic years
- Set active/current year
- Year rollover (promote students, archive data)
- View rollover history and logs

---

## Concierge AI

**Path:** `/ai`

AI-powered assistant using Google Gemini with RAG (Retrieval-Augmented Generation).

### Features
- **Chat Interface** — Ask questions in natural language
- **Streaming Responses** — Real-time token-by-token responses via SSE
- **Document Ingestion** — Upload PDFs and DOCX files to build a knowledge base
- **Contextual Answers** — AI references school documents for accurate responses
- **Conversation History** — Past conversations are saved and browsable
- **Feedback** — Thumbs up/down on responses for quality improvement

### Training
- Upload school documents (policies, handbooks, curricula)
- Define training sources
- Start training jobs to index content
- AI uses RAG to provide school-specific answers

### Usage Tips
- Be specific with questions for better answers
- Upload relevant documents before asking domain-specific questions
- Use streaming mode for long responses
- Review and provide feedback to improve AI quality

---

## Settings

**Path:** `/settings`

School configuration and customization (admin only).

### General
- School name, email, phone, address
- Academic year selection
- Logo display settings

### Security
- Password policies
- Session configuration
- Two-factor authentication settings
- IP restrictions

### Appearance
Six customization tabs:

| Tab | Description |
|-----|-------------|
| **Theme** | Light/dark/auto mode selection |
| **Colors** | Primary, secondary, accent, success, warning, error colors |
| **Typography** | Font family, base size, heading scale, line height |
| **Content** | Corner radius, animation enablement, compact mode |
| **Layout** | Sidebar mode (expanded/compact/hidden), header visibility, breadcrumbs, footer |
| **Branding** | Custom logo upload, favicon, footer text, login background |

All settings apply instantly via CSS custom properties and persist in the database.

### Localization
- Language selection (en, es, fr, ru, ar)
- Timezone configuration
- Date/time format preferences
- RTL toggle for Arabic

### Data Management
- Database backup creation
- Data export (CSV/JSON)
- System storage information

---

## Profile

**Path:** `/profile`

Personal user profile management.

- View and edit personal information (name, email, phone)
- Change password
- View account statistics (sessions, documents, days active)

---

## Keyboard Shortcuts & Tips

| Tip | Description |
|-----|-------------|
| **Sidebar toggle** | Click the collapse button to minimize the sidebar |
| **Search** | Use the filter/search functionality in Activity Logs for global search |
| **Notifications** | The bell icon in the header shows unread notification count |
| **Responsive** | The app adapts to mobile, tablet, and desktop screen sizes |
| **Theme** | Switch between light and dark mode in Settings → Appearance |
| **Language** | Change language instantly in Settings → Localization |
