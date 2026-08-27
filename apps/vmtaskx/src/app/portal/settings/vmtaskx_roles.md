# VmTaskX Role Matrix & Testing Guide

This "clean sheet" defines exactly what each user role can do within the VmTaskX portal and how you can verify these permissions in your environment.

## 📊 Role Matrix (Permissions)

| Action | Owner | Admin | Manager | Member | Viewer |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Manage Team** (Add/Remove members) | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Manage Project Settings** (Update name, settings) | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Create/Move/Delete Tasks** | ✅ | ✅ | ✅ | ✅ | ❌ |
| **Comment on Tasks** | ✅ | ✅ | ✅ | ✅ | ❌ |
| **View Projects & Tasks** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Create New Teams** | ✅\* | ✅\* | ❌ | ❌ | ❌ |

*\* Requires "Tenant Admin" global user role.*

---

## 🧪 How to Test Roles

To verify that the permissions are working correctly, follow this multi-session testing procedure:

### 1. Multi-Session Setup
- Open **Chrome** and log in as an **Admin/Owner**.
- Open **Safari** (or Chrome Incognito) and log in as a **Member** or **Viewer**.
- *This allows you to see the real-time interaction between users with different permissions.*

### 2. Member/Viewer Access Test
- **As Member**: Navigate to a project. Try to change the project's name or color in settings.
  - **Expected Result**: The "Save" button should be hidden or it should return an error if forced.
- **As Viewer**: Navigate to a task. Try to write a comment or change the status from TODO to DONE.
  - **Expected Result**: UI should be in read-only mode; status toggles should be disabled.
- **As Admin**: Grant a **Viewer** role to a user. Then immediately upgrade them to **Manager**.
  - **Expected Result**: They should now be able to edit project settings.

### 3. API Boundary Test (Advanced)
- Use a tool like **Postman** with the `Bearer` token of a **Viewer**.
- Attempt a `POST` to `/api/teams/:id/members`.
- **Expected Result**: `403 Forbidden` with the message: *"Team admin access is required"*.

---

## 🎯 Proposing "Custom Roles"

Currently, roles are hardcoded (OWNER > ADMIN > MANAGER > ...). To allow owners or managers to create their own custom roles (e.g., "Developer", "Client Liaison"), follow this architectural suggestion:

### 1. New Model: Permission Sets
Instead of an enum, we move to a database-backed **Custom Role** model.
```prisma
model CustomRole {
  id          String   @id @default(uuid())
  tenantId    String
  name        String   // e.g. "Sub-Manager"
  permissions String[] // e.g. ["task.edit", "comment.post"]
  teamId      String?  // Optional: Scope role to a specific team
}
```

### 2. Implementation Logic
- **UI**: Add a "Roles & Permissions" tab in Settings.
- **Onboarding**: A Manager can define a named role and toggle specific permissions.
- **Validation**: Update `TaskxAccessService` to check if the user's assigned role contains the required permission key:
  ```typescript
  if (userRole.permissions.includes('project.manage')) { ... }
  ```

### 3. Benefits
- **Flexibility**: Every company (Tenant) can have its own unique hierarchy.
- **Precision**: You can give someone the right to "Post Comments" but NOT "Change Status".
