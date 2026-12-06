# Internship Management System

## Requirements

- Node.js 20 or newer
- A reachable MongoDB instance (local MongoDB or MongoDB Atlas)

## Run locally on Windows

1. Install dependencies:

   ```powershell
   npm install
   ```

2. Create your local configuration:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Edit `.env` and set `MONGODB_URI` (or `MONGO_URI`) to your MongoDB connection
   string. Replace `JWT_SECRET` with a private random value. To generate one:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

4. Add the departments shown in the student registration form as a comma-separated
   list in `DEFAULT_DEPARTMENTS`, for example `Computer Science,Electronics`.
   The application creates these department records on startup.

5. Start development mode and open http://localhost:3000:

   ```powershell
   npm run dev
   ```

Development mode restarts the server and refreshes open browser pages when
application code, views, or public assets change. Leave the terminal running;
press Ctrl+C to stop it. `npm start` runs the server without file watching.

The application creates its MongoDB collections and required indexes on startup.
The password reset pages need SMTP settings in `.env`; without them, reset-email
requests report that email is not configured.

Pages are rendered on the server from React JSX files in `views/`, preserving the
existing form-based routes and layout.
Public registration is limited to student and faculty accounts. Admin accounts
must be created by an administrator. Registration checks email address format
but does not send an ownership-verification email.

Admins use a dashboard to view active students and deactivate/reactivate student
accounts without deleting their data. Resource sharing has a separate admin
page. Resource metadata is stored in the `admindocuments` collection, while
uploaded files are stored in the local `uploads` directory. Keep that directory
with the application so students can open the resources. Resources whose files
are missing are hidden from students and can be removed from the admin resource
page.

Student accounts open the student dashboard, with shared resources on a separate
read-only page. Admins open the admin dashboard, and faculty, dean, and SIG
accounts open the internship report dashboard.

Run `npm run check` to check the server syntax and render all JSX views, or
`node test-db.js` to verify the configured MongoDB connection.
