const React = require('react');

function ResourceCard({ resource, missing = false }) {
    const resourceId = String(resource._id);

    return missing ? (
        <article className="rounded-lg bg-white p-5 shadow-sm">
            <h3 className="font-semibold text-gray-800">{resource.documentType || resource.title || 'Shared resource'}</h3>
            <p className="mt-2 break-words text-sm text-gray-600">{resource.fileName || resource.filePath || 'No file name recorded'}</p>
            <p className="mt-2 text-sm font-medium text-amber-700">File unavailable</p>
            <form action={`/admin/resources/${resourceId}/delete`} method="POST" className="mt-4"
                data-confirm="Remove this missing resource record?">
                <button type="submit" className="w-full rounded-lg bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700">
                    <i className="fas fa-trash-alt mr-2"></i>Delete record
                </button>
            </form>
        </article>
    ) : (
        <article className="flex flex-col rounded-xl bg-gray-50 p-6 text-center shadow-inner">
            <div className="mb-4 text-4xl text-indigo-600">
                <i className="fas fa-file-alt"></i>
            </div>
            <h3 className="text-lg font-semibold text-gray-800">{resource.documentType || resource.title || 'Shared resource'}</h3>
            <p className="mt-2 break-words text-sm text-gray-600">{resource.description || ''}</p>
            <p className="mt-2 break-words text-xs text-gray-500">{resource.fileName || resource.filePath || ''}</p>
            <div className="mt-auto flex flex-col gap-2 pt-5">
                <a href={`/resources/${resourceId}`} target="_blank" rel="noopener"
                    className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700">
                    <i className="fas fa-eye mr-2"></i>View file
                </a>
                <form action={`/admin/resources/${resourceId}/delete`} method="POST"
                    data-confirm="Delete this resource and its uploaded file? Students will no longer be able to view it.">
                    <button type="submit" className="w-full rounded-lg bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700">
                        <i className="fas fa-trash-alt mr-2"></i>Delete resource
                    </button>
                </form>
            </div>
        </article>
    );
}

module.exports = function AdminResources({ resources = [], missingResources = [] }) {
    return (
        <html lang="en">
            <head>
                <meta charSet="UTF-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                <title>Resource Sharing</title>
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
                            <h1 className="text-3xl font-extrabold text-gray-900">Student Resource Sharing</h1>
                            <p className="mt-2 text-gray-600">Upload templates and learning documents for students to view.</p>
                        </div>
                        <a href="/admin/dashboard" className="rounded-lg bg-gray-700 px-4 py-2 text-center font-semibold text-white hover:bg-gray-800">
                            <i className="fas fa-arrow-left mr-2"></i>Back to students
                        </a>
                    </header>
                    <section className="mb-10 rounded-xl bg-gray-50 p-6 shadow-inner">
                        <h2 className="mb-2 text-xl font-bold text-gray-800">Add a shared resource</h2>
                        <p className="mb-5 text-sm text-gray-600">Students can view each resource from their dashboard.</p>
                        <form action="/admin/resources" method="POST" encType="multipart/form-data" className="grid grid-cols-1 gap-5 md:grid-cols-2">
                            <label className="block">
                                <span className="mb-2 block font-semibold text-gray-700">Resource title</span>
                                <input type="text" name="documentType" maxLength="120" required placeholder="e.g. Internship Report Template"
                                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200" />
                            </label>
                            <label className="block">
                                <span className="mb-2 block font-semibold text-gray-700">Choose file</span>
                                <input type="file" name="resource" required
                                    className="block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-600 file:mr-4 file:rounded-full file:border-0 file:bg-violet-50 file:px-4 file:py-2 file:font-semibold file:text-violet-700 hover:file:bg-violet-100" />
                            </label>
                            <label className="block md:col-span-2">
                                <span className="mb-2 block font-semibold text-gray-700">Description (optional)</span>
                                <textarea name="description" rows="3" maxLength="1000" placeholder="Tell students what this file is for"
                                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"></textarea>
                            </label>
                            <div className="md:col-span-2">
                                <button type="submit" className="rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white shadow hover:bg-indigo-700">
                                    <i className="fas fa-upload mr-2"></i>Upload resource
                                </button>
                            </div>
                        </form>
                    </section>
                    <section>
                        <h2 className="mb-5 text-2xl font-bold text-gray-800">Available resources</h2>
                        {resources.length ? (
                            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                                {resources.map(resource => (
                                    <ResourceCard key={String(resource._id)} resource={resource} />
                                ))}
                            </div>
                        ) : (
                            <div className="rounded-lg border border-dashed border-gray-300 p-10 text-center text-gray-500">
                                No available resource files. Upload a file above to share it with students.
                            </div>
                        )}
                    </section>
                    {missingResources.length > 0 && (
                        <section className="mt-10 rounded-xl border border-amber-200 bg-amber-50 p-6">
                            <h2 className="text-xl font-bold text-amber-900">Resources with missing files</h2>
                            <p className="mt-1 text-sm text-amber-800">These records are hidden from students because their files are not in the project uploads folder. Delete the record or upload the file again above.</p>
                            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                                {missingResources.map(resource => (
                                    <ResourceCard key={String(resource._id)} resource={resource} missing />
                                ))}
                            </div>
                        </section>
                    )}
                </main>
                <script src="/js/confirm-forms.js" defer></script>
            </body>
        </html>
    );
};
