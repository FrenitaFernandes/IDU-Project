const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const renderView = require('../jsx-view-engine');
const isValidEmail = require('../email-validation');

const fixtures = {
    login: { error: '<invalid>', success: 'Welcome back' },
    register: { error: null, departments: [{ id: 'cs', name: 'Computer Science' }] },
    student_dashboard: {
        studentName: 'Student',
        submissionStatus: [
            { id: '1', type: 'internship_letter', name: 'Internship letter', status: 'Submitted' },
            { id: '2', type: 'proforma', name: 'Proforma', status: 'Pending' }
        ]
    },
    student_resources: {
        studentName: 'Student',
        resources: [{ _id: 'resource-1', documentType: 'Report template', fileName: 'template.pdf' }]
    },
    admin_dashboard: {
        students: [{ id: 'student-1', name: 'Student', regNumber: '123', departmentName: 'Computer Science' }],
        inactiveStudents: []
    },
    admin_resources: {
        resources: [{ _id: 'resource-1', documentType: 'Report template', fileName: 'template.pdf' }],
        missingResources: [{ _id: 'resource-2', documentType: 'Missing template' }]
    },
    report_dashboard: {
        departments: [{ id: 'cs', name: 'Computer Science' }],
        students: [{
            studentId: 'student-1',
            studentName: 'Student',
            reg_number: '123',
            submissionStatus: { final_report: { status: 'Submitted', filename: 'report.pdf' } }
        }],
        requiredDocs: ['final_report'],
        selectedDeptId: 'cs'
    },
    view_document: { filename: 'report.pdf' },
    forgot_password: { error: null, success: 'Check your email' },
    reset_password: { token: 'reset-token', error: null }
};

function render(name, locals) {
    return new Promise((resolve, reject) => {
        renderView(path.join(__dirname, '..', 'views', `${name}.jsx`), locals, (error, markup) => {
            if (error) {
                reject(error);
                return;
            }
            resolve(markup);
        });
    });
}

async function main() {
    assert.ok(isValidEmail('student@example.edu'));
    assert.ok(!isValidEmail('student@example'));
    assert.ok(!isValidEmail('student @example.edu'));

    for (const [name, locals] of Object.entries(fixtures)) {
        const markup = await render(name, locals);
        assert.ok(markup.startsWith('<!doctype html><html'));
        assert.ok(!markup.includes('className='));
    }

    const login = await render('login', fixtures.login);
    assert.ok(login.includes('&lt;invalid&gt;'));
    assert.ok(login.includes('autoComplete="off"'));
    assert.ok(login.includes('fa-eye-slash'));
    assert.ok(login.includes('type="password"'));

    const emptyResources = await render('student_resources', { studentName: 'Student', resources: [] });
    assert.ok(emptyResources.includes('No resources are available right now.'));

    const studentResources = await render('student_resources', fixtures.student_resources);
    assert.ok(studentResources.includes('/resources/resource-1/download'));

    const register = await render('register', fixtures.register);
    assert.ok(register.includes('value="student"'));
    assert.ok(register.includes('value="faculty"'));
    assert.ok(!register.includes('value="admin"'));
    assert.ok(!register.includes('value="dean"'));
    assert.ok(!register.includes('value="sig"'));

    const publicScriptsDirectory = path.join(__dirname, '..', 'public', 'js');
    const publicScripts = fs.readdirSync(publicScriptsDirectory)
        .filter(file => file.endsWith('.js'))
        .map(file => path.join(publicScriptsDirectory, file));
    const scripts = [...publicScripts, path.join(__dirname, 'watch-assets.js')];
    for (const scriptPath of scripts) {
        const source = fs.readFileSync(scriptPath, 'utf8');
        const scriptName = path.basename(scriptPath);
        const compiledScript = new vm.Script(source, { filename: scriptName });
        if (scriptName === 'login.js') {
            const iconClasses = new Set(['fas', 'fa-eye-slash']);
            const attributes = {};
            let clickHandler;
            const passwordInput = { type: 'password' };
            const passwordIcon = {
                classList: {
                    toggle(className, enabled) {
                        if (enabled) {
                            iconClasses.add(className);
                        } else {
                            iconClasses.delete(className);
                        }
                    }
                }
            };
            const toggleButton = {
                addEventListener(eventName, handler) {
                    if (eventName === 'click') clickHandler = handler;
                },
                querySelector: () => passwordIcon,
                setAttribute: (name, value) => {
                    attributes[name] = value;
                }
            };
            const context = {
                document: {
                    querySelector: selector => selector === '#togglePassword'
                        ? toggleButton
                        : selector === '#password'
                            ? passwordInput
                            : null
                }
            };

            compiledScript.runInNewContext(context);
            assert.ok(iconClasses.has('fa-eye-slash'));
            clickHandler();
            assert.equal(passwordInput.type, 'text');
            assert.ok(iconClasses.has('fa-eye'));
            assert.equal(attributes['aria-label'], 'Hide password');
            clickHandler();
            assert.equal(passwordInput.type, 'password');
            assert.ok(iconClasses.has('fa-eye-slash'));
        }
    }

    console.log(`Rendered ${Object.keys(fixtures).length} JSX views and checked ${publicScripts.length} browser scripts plus the watcher.`);
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
