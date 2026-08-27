# VMTaskX - Production Task Management App
## Product Requirements Document

Based on market analysis of Jira, Asana, Monday.com, ClickUp, Trello, Linear, and Todoist (2026).

---

## 1. OVERVIEW

**Product Name**: VMTaskX  
**Type**: Enterprise Task & Project Management Platform  
**Position**: Mid-market alternative to Jira/Monday with competitive pricing and modern UX

### Target Users
- Small to mid-size teams (5-100 users)
- Project managers, developers, marketing teams
- Enterprises needing customizable workflows

### Current State
- ✅ Backend: NestJS with PostgreSQL/Prisma
- ✅ Basic Task CRUD with comments and activity
- ✅ Project/Team based access control
- ❌ Frontend: Basic kanban board only
- ❌ Missing: Time tracking, attachments, calendar, Gantt, automation

---

## 2. EXISTING DATABASE SCHEMA

```prisma
Project        → Team based, tenant-scoped
ProjectMember  → Role-based access (OWNER, ADMIN, MANAGER, MEMBER, VIEWER)
Task           → title, description, status, priority, dueDate, assignee
TaskComment    → Threaded comments
TaskActivity   → Audit trail of all changes
```

---

## 3. PHASE 1: CORE MODULES (MVP)

### 3.1 Project Management
- **Projects**: Create/edit/archive projects
- **Teams**: Associate projects with teams
- **Members**: Role-based access per project
- **Views**: List, Board (Kanban), Calendar

### 3.2 Task Management
- **CRUD**: Full task lifecycle
- **Status Workflow**: TODO → IN_PROGRESS → DONE (customizable)
- **Priority**: LOW, MEDIUM, HIGH, URGENT
- **Assignees**: User picker (not UUID input)
- **Due Dates**: Date picker with calendar

### 3.3 Comments & Activity
- **Comments**: Threaded with @mentions
- **Activity Feed**: Full audit trail
- **Notifications**: In-app + email

### 3.4 Search & Filters
- **Global Search**: Title, description
- **Filters**: Status, priority, assignee, due date
- **Sort**: Created, updated, due date

---

## 4. PHASE 2: ENHANCED FEATURES

### 4.1 Subtasks
- Hierarchical tasks (parent → subtasks)
- Progress tracking (% complete)
- Checklist items

### 4.2 Attachments
- File upload (drag-drop)
- Preview images/docs
- File storage (S3/local)

### 4.3 Time Tracking
- Start/stop timer per task
- Manual time entry
- Time reports by user/project

### 4.4 Calendar View
- Month/week/day views
- Drag to reschedule
- Deadline alerts

---

## 5. PHASE 3: ADVANCED FEATURES

### 5.1 Roadmap & Gantt
- Project timeline view
- Task dependencies
- Milestones

### 5.2 Custom Fields
- Text, number, date, dropdown, checkbox
- Field templates per project

### 5.3 Automation
- Triggers: status change, assignment, due date
- Actions: notify, update field, create task
- No-code rule builder

### 5.4 Real-time Collaboration
- WebSocket for live updates
- Activity presence indicators

---

## 6. PHASE 4: ENTERPRISE FEATURES

### 6.1 Email Integration
- Email-to-task creation
- Email notifications on updates

### 6.2 Gamification
- Points for completed tasks
- Streaks (daily/weekly)
- Leaderboards

### 6.3 Goals & OKRs
- Team/individual goals
- Progress tracking
- Quarter planning

### 6.4 API & Integrations
- REST API
- Webhooks
- Slack, Calendar sync

---

## 7. FRONTEND ARCHITECTURE

### Tech Stack
- **Framework**: Next.js 16 (align with VMBillX)
- **UI**: TailwindCSS + shadcn/ui components
- **State**: React Context + SWR/TanStack Query
- **Drag-Drop**: @hello-pangea/dnd (maintained fork of beautiful-dnd)

### Required Pages
```
/portal                    → Dashboard
/portal/projects           → Project list
/portal/projects/[id]      → Project detail
/portal/projects/[id]/board → Kanban board
/portal/projects/[id]/list → List view
/portal/projects/[id]/calendar → Calendar
/portal/projects/[id]/gantt  → Gantt (Phase 3)
/portal/tasks              → My tasks (all projects)
/portal/inbox              → Notifications
/portal/settings           → Workspace settings
```

### UI Components Needed
1. **ProjectCard** - Project overview
2. **TaskCard** - Kanban card with priority, assignee, due date
3. **TaskModal** - Full task detail/edit
4. **CommentThread** - Threaded comments
5. **ActivityFeed** - Task history
6. **UserPicker** - Assignee dropdown
7. **DatePicker** - Due date selector
8. **FilterBar** - Search + filters
9. **KanbanBoard** - Drag-drop columns
10. **CalendarView** - Month/week calendar

---

## 8. BACKEND ENHANCEMENTS

### New Endpoints Needed
```
POST   /projects              → Create project
GET    /projects              → List projects
GET    /projects/:id          → Get project
PATCH  /projects/:id          → Update project
DELETE /projects/:id          → Archive project

POST   /tasks/:id/comments    → Add comment
GET    /tasks/:id/comments    → List comments
DELETE /tasks/:id/comments/:id → Delete comment

POST   /tasks/:id/attachments  → Upload file
DELETE /attachments/:id        → Delete file

POST   /tasks/:id/time-entries → Log time
GET    /tasks/:id/time-entries → Get time entries

GET    /reports/time           → Time reports
```

### New Database Models
```prisma
model Subtask {
  id          String   @id @default(uuid())
  taskId      String
  title       String
  completed   Boolean  @default(false)
  order       Int      @default(0)
}

model Attachment {
  id          String   @id @default(uuid())
  taskId      String
  filename    String
  url         String
  mimeType    String
  size        Int
  uploadedById String
}

model TimeEntry {
  id          String   @id @default(uuid())
  taskId      String
  userId      String
  minutes     Int
  description String?
  startedAt   DateTime
  endedAt     DateTime?
}

model TaskCustomField {
  id          String   @id @default(uuid())
  projectId   String
  name        String
  fieldType   String   // text, number, date, select, checkbox
  options     String[] // for select type
  required    Boolean  @default(false)
}

model TaskCustomFieldValue {
  id          String   @id @default(uuid())
  taskId      String
  fieldId     String
  value       String
}
```

---

## 9. IMPLEMENTATION PRIORITY

| Priority | Feature | Effort | Value |
|----------|---------|--------|-------|
| P0 | User picker for assignee | 1 day | High |
| P0 | Multiple views (List/Board/Calendar) | 2 weeks | High |
| P0 | Subtasks/checklist | 1 week | High |
| P1 | File attachments | 1 week | High |
| P1 | Time tracking | 1 week | Medium |
| P1 | Advanced filters | 1 week | Medium |
| P2 | Custom fields | 2 weeks | Medium |
| P2 | Gantt/Roadmap | 2 weeks | Medium |
| P2 | Automation rules | 2 weeks | Low |
| P3 | Gamification | 1 week | Low |
| P3 | Email integration | 2 weeks | Low |
| P3 | API & webhooks | 2 weeks | Medium |

---

## 10. SUCCESS METRICS

- Task completion rate
- Average time to complete
- User engagement (daily active tasks)
- Project on-time delivery %

---

## NEXT STEPS

1. **Frontend Build**: Replace basic page with full kanban + list + calendar
2. **Subtasks**: Add hierarchical task support
3. **Attachments**: File upload with preview
4. **Time Tracking**: Timer + manual entry
5. **Views**: Calendar, then Gantt

Ready to proceed with Phase 1 implementation?