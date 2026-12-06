const React = require('react');

module.exports = function Login({ error, success }) {
    return (
        <html lang="en">
            <head>
                <meta charSet="UTF-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                <title>Login</title>
                <script src="https://cdn.tailwindcss.com"></script>
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css" />
                <style>{`
                    body {
                        font-family: 'Inter', sans-serif;
                        background: linear-gradient(to right, #6a11cb, #2575fc);
                    }
                `}</style>
            </head>
            <body className="flex items-center justify-center min-h-screen">
                <div className="bg-white p-10 rounded-xl shadow-2xl w-full max-w-md transform transition-all duration-300 hover:scale-105">
                    <div className="text-center mb-6">
                        <h2 className="text-3xl font-extrabold text-gray-900">Sign in to your account</h2>
                        <p className="mt-2 text-sm text-gray-600">
                            Or <a href="/register" className="font-medium text-indigo-600 hover:text-indigo-500">create a new one</a>
                        </p>
                    </div>
                    {error && (
                        <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 mb-4" role="alert">
                            <span className="block sm:inline">{error}</span>
                        </div>
                    )}
                    {success && (
                        <div className="bg-green-100 border-l-4 border-green-500 text-green-700 p-4 mb-4" role="alert">
                            <span className="block sm:inline">{success}</span>
                        </div>
                    )}
                    <form action="/login" method="POST" autoComplete="off" className="space-y-6">
                        <div>
                            <label htmlFor="username" className="block text-sm font-medium text-gray-700">Username</label>
                            <input type="text" id="username" name="username" autoComplete="off" className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500" required />
                        </div>
                        <div className="relative">
                            <label htmlFor="password" className="block text-sm font-medium text-gray-700">Password</label>
                            <input type="password" id="password" name="password" autoComplete="off" className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500" required />
                            <button type="button" id="togglePassword" aria-label="Show password" title="Show password" className="absolute top-9 right-3 cursor-pointer border-0 bg-transparent p-0 text-gray-400 hover:text-gray-600 transition-colors duration-200">
                                <i className="fas fa-eye-slash" aria-hidden="true"></i>
                            </button>
                        </div>
                        <div className="flex items-center justify-between">
                            <a className="text-sm text-indigo-600 hover:text-indigo-500" href="/forgot-password">Forgot Password?</a>
                            <a className="text-sm text-indigo-600 hover:text-indigo-500" href="/register">Don't have an account?</a>
                        </div>
                        <button type="submit" className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors duration-200">
                            Sign In
                        </button>
                    </form>
                </div>
                <script src="/js/login.js" defer></script>
            </body>
        </html>
    );
};
