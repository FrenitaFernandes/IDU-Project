const React = require('react');

function StudentTable({ students, inactive = false }) {
    const action = inactive ? 'reactivate' : 'deactivate';
    const actionLabel = inactive ? 'Reactivate' : 'Deactivate';
    const actionClass = inactive
        ? 'rounded bg-green-100 px-3 py-1 font-semibold text-green-800 hover:bg-green-200'
        : 'rounded bg-amber-100 px-3 py-1 font-semibold text-amber-800 hover:bg-amber-200';
    const columns = inactive
        ? ['Name', 'Registration number', 'Department', 'Username', 'Action']
        : ['Name', 'Registration number', 'Department', 'Username', 'Email', 'Action'];

    return (
        <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                    <tr>
                        {columns.map(column => (
                            <th key={column} className="px-4 py-3 text-left text-sm font-semibold">{column}</th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                    {students.length ? students.map(student => (
                        <tr key={student.id}>
                            <td className="px-4 py-3">{student.name || '-'}</td>
                            <td className="px-4 py-3">{student.regNumber || '-'}</td>
                            <td className="px-4 py-3">{student.departmentName}</td>
                            <td className="px-4 py-3">{student.username || '-'}</td>
                            {!inactive && <td className="px-4 py-3">{student.email || '-'}</td>}
                            <td className="px-4 py-3">
                                <form action={`/admin/students/${student.id}/${action}`} method="POST"
                                    data-confirm={!inactive ? 'Deactivate this student account? Their data and submitted documents will be kept.' : undefined}>
                                    <button type="submit" className={actionClass}>{actionLabel}</button>
                                </form>
                            </td>
                        </tr>
                    )) : (
                        <tr>
                            <td colSpan={columns.length} className="px-4 py-5 text-center text-slate-500">
                                {inactive ? 'No inactive student accounts.' : 'No active student records found.'}
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );
}

module.exports = function AdminDashboard({ students = [], inactiveStudents = [] }) {
    return (
        <html lang="en">
            <head>
                <meta charSet="UTF-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                <title>Admin Dashboard</title>
                <script src="https://cdn.tailwindcss.com"></script>
            </head>
            <body className="min-h-screen bg-slate-100 p-4 text-slate-800 sm:p-8">
                <main className="mx-auto max-w-7xl space-y-8">
                    <header className="flex flex-col gap-4 rounded-xl bg-white p-6 shadow sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <h1 className="text-3xl font-bold">Admin Dashboard</h1>
                            <p className="mt-1 text-slate-600">View student accounts and manage shared learning resources.</p>
                        </div>
                        <nav className="flex flex-wrap gap-3">
                            <a href="/admin/resources" className="rounded-lg bg-indigo-600 px-4 py-2 text-center font-semibold text-white hover:bg-indigo-700">Resource sharing</a>
                            <a href="/logout" className="rounded-lg bg-red-600 px-4 py-2 text-center font-semibold text-white hover:bg-red-700">Logout</a>
                        </nav>
                    </header>
                    <section className="rounded-xl bg-white p-6 shadow">
                        <div className="mb-5">
                            <h2 className="text-2xl font-bold">Active students</h2>
                            <p className="mt-1 text-slate-600">Deactivating an account preserves its data and prevents login.</p>
                        </div>
                        <StudentTable students={students} />
                    </section>
                    <details className="rounded-xl bg-white p-6 shadow">
                        <summary className="cursor-pointer text-xl font-bold">Inactive student accounts ({inactiveStudents.length})</summary>
                        <p className="mb-4 mt-2 text-slate-600">These accounts and their documents are preserved. Reactivate to allow login again.</p>
                        <StudentTable students={inactiveStudents} inactive />
                    </details>
                </main>
                <script src="/js/confirm-forms.js" defer></script>
            </body>
        </html>
    );
};
