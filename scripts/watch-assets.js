const livereload = require('livereload');
const path = require('path');

const watcher = livereload.createServer({ delay: 3000 });
watcher.watch([
    path.join(__dirname, '..', 'server.js'),
    path.join(__dirname, '..', 'email-validation.js'),
    path.join(__dirname, '..', 'jsx-view-engine.js'),
    path.join(__dirname, '..', 'views'),
    path.join(__dirname, '..', 'public')
]);
