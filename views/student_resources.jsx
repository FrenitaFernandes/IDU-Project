const React = require('react');

module.exports = function StudentResources({ studentName, resources = [] }) {
    return (
        <html lang="en">
            <head>
                <meta charSet="UTF-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                <title>Shared Resources</title>
                <script src="https://cdn.tailwindcss.com"></script>
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css" />
                <style>{`
                    body {
                        font-family: 'Inter', sans-serif;
                        background: linear-gradient(to right, #6a11cb, #2575fc);
                    }
                `}</style>
            </head>
            <body className="flex min-h-screen flex-col items-center p-4 sm:p-8">
                <main className="w-full max-w-6xl rounded-xl bg-white p-6 shadow-2xl sm:p-10">
                    <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <h1 className="text-3xl font-extrabold text-gray-900">Shared Resources</h1>
                            <p className="mt-2 text-gray-600">Resources for {studentName}.</p>
                        </div>
                        <nav className="flex flex-wrap gap-3">
                            <a href="/student/dashboard" className="rounded-lg bg-gray-700 px-4 py-2 text-center font-semibold text-white hover:bg-gray-800">
                                <i className="fas fa-arrow-left mr-2"></i>Back to dashboard
                            </a>
                            <a href="/logout" className="rounded-lg bg-red-600 px-4 py-2 text-center font-semibold text-white hover:bg-red-700">
                                <i className="fas fa-sign-out-alt mr-2"></i>Logout
                            </a>
                        </nav>
                    </header>
                    {resources.length ? (
                        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                            {resources.map(resource => (
                                <article key={String(resource._id)} className="flex flex-col items-center rounded-lg bg-gray-50 p-6 text-center shadow-inner">
                                    <div className="mb-4 text-4xl text-indigo-600">
                                        <i className="fas fa-file-alt"></i>
                                    </div>
                                    <h2 className="text-xl font-semibold text-gray-800">{resource.documentType || resource.title || 'Shared resource'}</h2>
                                    <p className="mt-2 break-words text-sm text-gray-600">{resource.description || ''}</p>
                                    <p className="mt-2 break-words text-xs text-gray-500">{resource.fileName || ''}</p>
                                    <div className="mt-auto flex w-full flex-col gap-2 pt-5">
                                        <a href={`/resources/${resource._id}`} target="_blank" rel="noopener" className="inline-block w-full rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700">
                                            <i className="fas fa-eye mr-2"></i>View resource
                                        </a>
                                        <a href={`/resources/${resource._id}/download`} download className="inline-block w-full rounded-lg bg-green-600 px-4 py-2 font-semibold text-white hover:bg-green-700">
                                            <i className="fas fa-download mr-2"></i>Download resource
                                        </a>
                                    </div>
                                </article>
                            ))}
                        </div>
                    ) : (
                        <div className="rounded-lg border border-dashed border-gray-300 p-10 text-center text-gray-600">
                            <i className="fas fa-folder-open mb-3 text-3xl text-gray-400"></i>
                            <p>No resources are available right now.</p>
                        </div>
                    )}
                </main>
            </body>
        </html>
    );
};
