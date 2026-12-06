const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const renderView = require('../jsx-view-engine');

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
    for (const [name, locals] of Object.entries(fixtures)) {
        const markup = await render(name, locals);
        assert.ok(markup.startsWith('<!doctype html><html'));
        assert.ok(!markup.includes('className='));
    }

    const login = await render('login', fixtures.login);
    assert.ok(login.includes('&lt;invalid&gt;'));

    const emptyResources = await render('student_resources', { studentName: 'Student', resources: [] });
    assert.ok(emptyResources.includes('No resources are available right now.'));

    const scriptsDirectory = path.join(__dirname, '..', 'public', 'js');
    const scripts = fs.readdirSync(scriptsDirectory).filter(file => file.endsWith('.js'));
    for (const script of scripts) {
        const source = fs.readFileSync(path.join(scriptsDirectory, script), 'utf8');
        new vm.Script(source, { filename: script });
    }

    console.log(`Rendered ${Object.keys(fixtures).length} JSX views and checked ${scripts.length} browser scripts.`);
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
