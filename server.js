require('dotenv').config();

const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');
const multer = require('multer');
const path = require('path');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const rateLimit = require('express-rate-limit');
const PDFDocument = require('pdfkit');
const renderReactView = require('./jsx-view-engine');
const isValidEmail = require('./email-validation');

const app = express();
const port = Number(process.env.PORT) || 3000;
const SECRET_KEY = process.env.JWT_SECRET
    || (process.env.NODE_ENV === 'production' ? null : crypto.randomBytes(32).toString('hex'));
const requiredDocs = ['internship_letter', 'proforma', 'monthly_report', 'final_report', 'certificate'];
const reportRoles = ['dean', 'sig', 'faculty'];
const registrationRoles = ['student', 'faculty'];
const mongoClient = new MongoClient(
    process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017',
    { serverSelectionTimeoutMS: 5000 }
);
let db;

if (!SECRET_KEY) {
    throw new Error('Set JWT_SECRET before starting the application in production.');
}

const transporter = process.env.SMTP_USER && process.env.SMTP_PASS
    ? nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: Number(process.env.SMTP_PORT) || 587,
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS
        }
    })
    : null;

// Middleware
if (process.env.NODE_ENV === 'development') {
    app.use(require('connect-livereload')());
}
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());
app.use(bodyParser.urlencoded({ extended: true }));
app.engine('jsx', renderReactView);
app.set('view engine', 'jsx');
app.set('views', path.join(__dirname, 'views'));

// Rate Limiting Middleware
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: 'Too many requests from this IP, please try again after 15 minutes'
});

app.post('/login', authLimiter);
app.post('/register', authLimiter);
app.post('/forgot-password', authLimiter);
app.post('/reset-password/:token', authLimiter);


// Ensure the uploads directory exists
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir);
}

function getUploadPath(filename) {
    if (typeof filename !== 'string' || !filename || path.basename(filename) !== filename) {
        return null;
    }

    const resolvedUploadDir = path.resolve(uploadDir);
    const resolvedPath = path.resolve(uploadDir, filename);
    return path.dirname(resolvedPath) === resolvedUploadDir ? resolvedPath : null;
}

function uploadExists(filename) {
    const filePath = getUploadPath(filename);
    return Boolean(filePath && fs.existsSync(filePath));
}

async function initializeDatabase() {
    await mongoClient.connect();
    db = mongoClient.db(process.env.MONGODB_DB || 'internship_management');

    await Promise.all([
        db.collection('users').createIndex({ username: 1 }, { unique: true }),
        db.collection('users').createIndex({ email: 1 }, { unique: true }),
        db.collection('departments').createIndex({ name: 1 }, { unique: true }),
        db.collection('students').createIndex(
            { userId: 1 },
            { unique: true, name: 'userId_unique' }
        ),
        db.collection('students').createIndex({ regNumber: 1 }, { unique: true }),
        db.collection('documents').createIndex(
            { studentId: 1, documentType: 1 },
            { unique: true }
        )
    ]);

    const defaultDepartments = (process.env.DEFAULT_DEPARTMENTS || '')
        .split(',')
        .map(name => name.trim())
        .filter(Boolean);

    for (const name of defaultDepartments) {
        await db.collection('departments').updateOne(
            { name },
            { $setOnInsert: { name } },
            { upsert: true }
        );
    }

    console.log(`Connected to MongoDB database "${db.databaseName}".`);
}

function collection(name) {
    if (!db) {
        throw new Error('MongoDB is not connected.');
    }
    return db.collection(name);
}

function asObjectId(value) {
    return ObjectId.isValid(value) ? new ObjectId(value) : null;
}

async function getDepartments() {
    const departments = await collection('departments')
        .find({})
        .sort({ name: 1 })
        .toArray();
    return departments.map(department => ({
        id: department._id.toString(),
        name: department.name
    }));
}

// Multer storage configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ storage: storage });

// Middleware to check authentication
const authenticateToken = (req, res, next) => {
    const token = req.cookies.token;
    if (!token) {
        return res.redirect('/login');
    }
    jwt.verify(token, SECRET_KEY, async (err, user) => {
        if (err) {
            return res.redirect('/login');
        }
        try {
            const userId = asObjectId(user.id);
            const account = userId
                ? await collection('users').findOne(
                    { _id: userId },
                    { projection: { isActive: 1 } }
                )
                : null;
            if (!account || account.isActive === false) {
                res.clearCookie('token');
                return res.redirect('/login');
            }
            req.user = user;
            next();
        } catch (lookupError) {
            console.error('Authentication account lookup failed:', lookupError);
            res.status(500).send('Could not verify the account.');
        }
    });
};

// Middleware to authorize user roles
const authorizeRole = (roles) => {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res.status(403).send('Access Denied');
        }
        next();
    };
};

// --- ROUTES ---

// Render login page
app.get('/login', (req, res) => {
    res.render('login', { error: null, success: req.query.success });
});

// Render registration page
app.get('/register', async (req, res) => {
    try {
        const departments = await getDepartments();
        res.render('register', { error: null, departments });
    } catch (err) {
        console.error('Failed to fetch departments for registration:', err);
        res.render('register', { error: 'Could not load page data.', departments: [] });
    }
});

// User registration
app.post('/register', async (req, res) => {
    const { username, password, email, role, name, department_id, reg_number } = req.body;
    const emailAddress = typeof email === 'string' ? email.trim() : '';
    let departments = [];
    let insertedUserId;
    try {
        departments = await getDepartments();
        if (!username || !password || !role || !emailAddress || !registrationRoles.includes(role)) {
            return res.status(400).render('register', {
                error: 'Please fill out all required fields and choose a valid role.',
                departments
            });
        }

        if (!isValidEmail(emailAddress)) {
            return res.status(400).render('register', {
                error: 'Enter a valid email address.',
                departments
            });
        }

        let departmentId;
        if (role === 'student') {
            departmentId = asObjectId(department_id);
            if (!name || !reg_number || !departmentId) {
                return res.status(400).render('register', {
                    error: 'Full name, registration number, and a valid department are required for students.',
                    departments
                });
            }

            if (!await collection('departments').findOne({ _id: departmentId })) {
                return res.status(400).render('register', {
                    error: 'Choose a department from the list.',
                    departments
                });
            }
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const userResult = await collection('users').insertOne({
            username,
            password: hashedPassword,
            role,
            email: emailAddress,
            isActive: true
        });
        insertedUserId = userResult.insertedId;

        if (role === 'student') {
            await collection('students').insertOne({
                userId: insertedUserId,
                name,
                departmentId,
                regNumber: reg_number,
                isActive: true
            });
        }
        res.redirect('/login?success=Registration successful. Please log in.');
    } catch (err) {
        if (insertedUserId) {
            try {
                await collection('users').deleteOne({ _id: insertedUserId });
            } catch (cleanupError) {
                console.error('Failed to roll back incomplete registration:', cleanupError);
            }
        }
        console.error('Registration error:', err);
        let errorMessage = 'Could not create the account. Check the submitted details and try again.';
        if (err.code === 11000) {
            errorMessage = err.keyPattern && err.keyPattern.regNumber
                ? 'Registration number already exists.'
                : 'Username or email already exists.';
        }
        res.status(err.code === 11000 ? 400 : 500).render('register', { error: errorMessage, departments });
    }
});

// User login
app.post('/login', async (req, res) => {
    const { username, password } = req.body;
    try {
        const user = await collection('users').findOne({ username });

        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.render('login', { error: 'Invalid username or password.', success: null });
        }
        if (user.isActive === false) {
            return res.status(403).render('login', {
                error: 'This account is inactive. Contact an administrator.',
                success: null
            });
        }

        const dashboard = user.role === 'student'
            ? '/student/dashboard'
            : user.role === 'admin'
                ? '/admin/dashboard'
                : reportRoles.includes(user.role)
                    ? '/report/dashboard'
                    : null;
        if (!dashboard) {
            return res.status(403).render('login', {
                error: 'This account does not have access to a dashboard.',
                success: null
            });
        }

        const token = jwt.sign({
            id: user._id.toString(),
            username: user.username,
            role: user.role
        }, SECRET_KEY, { expiresIn: '1h' });
        res.cookie('token', token, {
            httpOnly: true,
            sameSite: 'lax',
            secure: process.env.NODE_ENV === 'production'
        });
        res.redirect(dashboard);
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).send('An error occurred during login.');
    }
});

// --- PASSWORD RESET ROUTES ---

// Render forgot password page
app.get('/forgot-password', (req, res) => {
    res.render('forgot_password', { error: null, success: null });
});

// Handle forgot password request
app.post('/forgot-password', async (req, res) => {
    const { email } = req.body;

    const genericSuccessMessage = 'If an account with that email exists, a password reset link has been sent.';

    try {
        const user = await collection('users').findOne({ email });

        if (!user) {
            return res.render('forgot_password', { error: null, success: genericSuccessMessage });
        }

        if (!transporter) {
            console.error('Password reset email is unavailable: SMTP_USER and SMTP_PASS are not configured.');
            return res.status(503).render('forgot_password', {
                error: 'Password reset email is not configured. Please contact the administrator.',
                success: null
            });
        }

        const token = crypto.randomBytes(32).toString('hex');
        const expires = new Date(Date.now() + 3600000);

        await collection('users').updateOne(
            { _id: user._id },
            { $set: { resetToken: token, resetTokenExpires: expires } }
        );

        const baseUrl = (process.env.APP_BASE_URL || `http://localhost:${port}`).replace(/\/$/, '');
        const resetLink = `${baseUrl}/reset-password/${token}`;

        await transporter.sendMail({
            from: process.env.SMTP_FROM || process.env.SMTP_USER,
            to: user.email,
            subject: 'Password Reset Request',
            html: `<p>You requested a password reset. Click the link below to reset your password:</p>
                        <a href="${resetLink}">${resetLink}</a>
                        <p>This link will expire in one hour. If you did not request this, please ignore this email.</p>`
        });

        res.render('forgot_password', {
            error: null,
            success: genericSuccessMessage
        });

    } catch (err) {
        console.error('Forgot password error:', err);
        res.render('forgot_password', {
            error: 'Failed to send reset email. Check your server logs.',
            success: null
        });
    }
});

// Render reset password page
app.get('/reset-password/:token', async (req, res) => {
    const { token } = req.params;
    try {
        const user = await collection('users').findOne({
            resetToken: token,
            resetTokenExpires: { $gt: new Date() }
        });

        if (!user) {
            return res.render('login', { error: 'Password reset link is invalid or has expired.', success: null });
        }

        res.render('reset_password', { token, error: null });
    } catch (err) {
        console.error('Reset password GET error:', err);
        res.status(500).send('An error occurred.');
    }
});

// Handle reset password submission
app.post('/reset-password/:token', async (req, res) => {
    const { token } = req.params;
    const { password } = req.body;

    try {
        const user = await collection('users').findOne({
            resetToken: token,
            resetTokenExpires: { $gt: new Date() }
        });
        if (!user) {
            return res.render('login', { error: 'Password reset link is invalid or has expired.', success: null });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        await collection('users').updateOne(
            { _id: user._id },
            { $set: { password: hashedPassword }, $unset: { resetToken: '', resetTokenExpires: '' } }
        );

        if (transporter) {
            try {
                await transporter.sendMail({
                    from: process.env.SMTP_FROM || process.env.SMTP_USER,
                    to: user.email,
                    subject: 'Your password has been changed',
                    html: `<p>This is a confirmation that the password for your account has just been changed.</p>
                        <p>If you did not make this change, please contact support immediately.</p>`
                });
            } catch (mailError) {
                console.error('Password changed, but confirmation email failed:', mailError);
            }
        }

        res.redirect('/login?success=Password has been successfully reset. You can now log in.');
    } catch (err) {
        console.error('Reset password POST error:', err);
        res.render('reset_password', {
            token,
            error: 'An error occurred. Please try again.'
        });
    }
});


// Logout route
app.get('/logout', (req, res) => {
    res.clearCookie('token');
    res.redirect('/login');
});

app.get('/admin/dashboard', authenticateToken, authorizeRole(['admin']), async (req, res) => {
    try {
        const [activeStudentRows, inactiveStudentRows, departmentRows] = await Promise.all([
            collection('students').find({ isActive: { $ne: false } }).sort({ name: 1 }).toArray(),
            collection('students').find({ isActive: false }).sort({ name: 1 }).toArray(),
            collection('departments').find({}).sort({ name: 1 }).toArray()
        ]);
        const departmentNames = new Map(
            departmentRows.map(department => [department._id.toString(), department.name])
        );
        const allStudentRows = [...activeStudentRows, ...inactiveStudentRows];
        const accountIds = [...new Map(
            allStudentRows
                .map(student => asObjectId(student.userId))
                .filter(Boolean)
                .map(userId => [userId.toString(), userId])
        ).values()];
        const accounts = accountIds.length
            ? await collection('users')
                .find({ _id: { $in: accountIds } }, { projection: { username: 1, email: 1 } })
                .toArray()
            : [];
        const accountsById = new Map(
            accounts.map(account => [account._id.toString(), account])
        );
        const mapStudent = student => {
            const account = student.userId
                ? accountsById.get(student.userId.toString())
                : null;
            return {
                id: student._id.toString(),
                name: student.name,
                regNumber: student.regNumber,
                departmentName: student.departmentId
                    ? departmentNames.get(student.departmentId.toString()) || 'Unknown'
                    : 'Unknown',
                username: account ? account.username : '',
                email: account ? account.email : ''
            };
        };

        res.render('admin_dashboard', {
            students: activeStudentRows.map(mapStudent),
            inactiveStudents: inactiveStudentRows.map(mapStudent)
        });
    } catch (err) {
        console.error('Admin dashboard error:', err);
        res.status(500).send('An error occurred while loading the admin dashboard.');
    }
});

async function setStudentActiveStatus(req, res, isActive) {
    const studentId = asObjectId(req.params.id);
    if (!studentId) {
        return res.status(404).send('Student not found.');
    }

    try {
        const student = await collection('students').findOne({ _id: studentId });
        if (!student) {
            return res.status(404).send('Student not found.');
        }

        const updates = [
            collection('students').updateOne(
                { _id: studentId },
                { $set: { isActive, updatedAt: new Date() } }
            )
        ];
        const userId = asObjectId(student.userId);
        if (userId) {
            updates.push(collection('users').updateOne(
                { _id: userId },
                { $set: { isActive, updatedAt: new Date() } }
            ));
        }
        await Promise.all(updates);
        res.redirect('/admin/dashboard');
    } catch (err) {
        console.error(`Failed to ${isActive ? 'reactivate' : 'deactivate'} student:`, err);
        res.status(500).send('Could not update the student account status.');
    }
}

app.post('/admin/students/:id/deactivate', authenticateToken, authorizeRole(['admin']), async (req, res) => {
    await setStudentActiveStatus(req, res, false);
});

app.post('/admin/students/:id/reactivate', authenticateToken, authorizeRole(['admin']), async (req, res) => {
    await setStudentActiveStatus(req, res, true);
});

app.get('/admin/resources', authenticateToken, authorizeRole(['admin']), async (req, res) => {
    try {
        const resourceRows = await collection('admindocuments')
            .find({})
            .sort({ createdAt: -1 })
            .toArray();
        const resources = resourceRows
            .filter(resource => uploadExists(resource.filePath))
            .map(resource => ({ ...resource, fileAvailable: true }));
        const missingResources = resourceRows
            .filter(resource => !uploadExists(resource.filePath))
            .map(resource => ({ ...resource, fileAvailable: false }));
        res.render('admin_resources', { resources, missingResources });
    } catch (err) {
        console.error('Admin resources page error:', err);
        res.status(500).send('Could not load shared resources.');
    }
});

app.post(
    '/admin/resources/:id/delete',
    authenticateToken,
    authorizeRole(['admin']),
    async (req, res) => {
        const resourceId = asObjectId(req.params.id);
        if (!resourceId) return res.status(404).send('Resource not found.');

        try {
            const resource = await collection('admindocuments').findOne({ _id: resourceId });
            if (!resource) return res.status(404).send('Resource not found.');

            const result = await collection('admindocuments').deleteOne({ _id: resourceId });
            if (!result.deletedCount) return res.status(404).send('Resource not found.');

            const filePath = getUploadPath(resource.filePath);
            if (filePath && fs.existsSync(filePath)) {
                try {
                    await fs.promises.unlink(filePath);
                } catch (err) {
                    console.error('Resource record deleted, but its file could not be removed:', err);
                    return res.status(500).send('Resource was removed, but its file could not be deleted from the server.');
                }
            }

            res.redirect('/admin/resources');
        } catch (err) {
            console.error('Admin resource delete error:', err);
            res.status(500).send('Could not delete the resource.');
        }
    }
);

app.post(
    '/admin/resources',
    authenticateToken,
    authorizeRole(['admin']),
    upload.single('resource'),
    async (req, res) => {
        const { documentType, description } = req.body;
        if (!req.file || !documentType || !documentType.trim()) {
            if (req.file) {
                fs.unlink(req.file.path, err => {
                    if (err) console.error('Error deleting invalid resource upload:', err);
                });
            }
            return res.status(400).send('Resource title and file are required.');
        }

        const now = new Date();
        try {
            await collection('admindocuments').insertOne({
                documentType: documentType.trim(),
                fileName: req.file.originalname,
                filePath: req.file.filename,
                description: (description || '').trim(),
                uploadedBy: asObjectId(req.user.id),
                createdAt: now,
                updatedAt: now
            });
            res.redirect('/admin/resources');
        } catch (err) {
            fs.unlink(req.file.path, unlinkErr => {
                if (unlinkErr) console.error('Error deleting failed resource upload:', unlinkErr);
            });
            console.error('Admin resource upload error:', err);
            res.status(500).send('Could not save the resource.');
        }
    }
);

app.get(
    '/resources/:id',
    authenticateToken,
    authorizeRole(['student', 'admin', ...reportRoles]),
    async (req, res) => {
        const resourceId = asObjectId(req.params.id);
        if (!resourceId) return res.status(404).send('Resource not found.');

        try {
            const resource = await collection('admindocuments').findOne({ _id: resourceId });
            const resourcePath = resource && getUploadPath(resource.filePath);
            if (!resourcePath) {
                return res.status(404).send('Resource not found.');
            }

            if (!fs.existsSync(resourcePath)) {
                return res.status(404).send('Resource file is missing on the server.');
            }
            res.sendFile(resourcePath, { headers: { 'Content-Disposition': 'inline' } });
        } catch (err) {
            console.error('Resource view error:', err);
            res.status(500).send('Could not open the resource.');
        }
    }
);

app.get(
    '/resources/:id/download',
    authenticateToken,
    authorizeRole(['student', 'admin', ...reportRoles]),
    async (req, res) => {
        const resourceId = asObjectId(req.params.id);
        if (!resourceId) return res.status(404).send('Resource not found.');

        try {
            const resource = await collection('admindocuments').findOne({ _id: resourceId });
            const resourcePath = resource && getUploadPath(resource.filePath);
            if (!resourcePath || !fs.existsSync(resourcePath)) {
                return res.status(404).send('Resource file not found.');
            }

            res.download(
                resourcePath,
                resource.fileName || path.basename(resourcePath),
                err => {
                    if (err) {
                        console.error('Resource download error:', err);
                        if (!res.headersSent) {
                            res.status(500).send('Could not download the resource.');
                        }
                    }
                }
            );
        } catch (err) {
            console.error('Resource download error:', err);
            res.status(500).send('Could not download the resource.');
        }
    }
);

// Student Dashboard
app.get('/student/dashboard', authenticateToken, authorizeRole(['student']), async (req, res) => {
    try {
        const student = await collection('students').findOne({
            userId: asObjectId(req.user.id),
            isActive: { $ne: false }
        });
        if (!student) {
            return res.status(404).send('Student profile not found.');
        }

        const documentRows = await collection('documents')
            .find({ studentId: student._id })
            .toArray();

        const submissionStatus = requiredDocs.map(docType => {
            const found = documentRows.find(d => d.documentType === docType);
            return {
                id: found ? found._id.toString() : null,
                name: docType.replace(/_/g, ' ').toUpperCase(),
                status: found ? 'Submitted' : 'Pending',
                canUpload: !found,
                type: docType,
                file: found ? found.filePath : null
            };
        });

        res.render('student_dashboard', { studentName: student.name, submissionStatus });
    } catch (err) {
        console.error('Student dashboard error:', err);
        res.status(500).send('An error occurred.');
    }
});

app.get('/student/resources', authenticateToken, authorizeRole(['student']), async (req, res) => {
    try {
        const student = await collection('students').findOne({
            userId: asObjectId(req.user.id),
            isActive: { $ne: false }
        });
        if (!student) {
            return res.status(404).send('Student profile not found.');
        }

        const resourceRows = await collection('admindocuments')
            .find({})
            .sort({ createdAt: -1 })
            .toArray();
        const resources = resourceRows.filter(resource => uploadExists(resource.filePath));
        res.render('student_resources', { studentName: student.name, resources });
    } catch (err) {
        console.error('Student resources page error:', err);
        res.status(500).send('Could not load shared resources.');
    }
});

// Student document upload
app.post('/student/upload', authenticateToken, authorizeRole(['student']), upload.single('document'), async (req, res) => {
    const { documentType } = req.body;

    if (!requiredDocs.includes(documentType) || !req.file) {
        if (req.file) {
            fs.unlink(req.file.path, err => {
                if (err) console.error('Error deleting invalid upload:', err);
            });
        }
        return res.status(400).send('Document type and file are required.');
    }
    const filename = req.file.filename;

    try {
        const student = await collection('students').findOne({
            userId: asObjectId(req.user.id),
            isActive: { $ne: false }
        });
        if (!student) {
            fs.unlink(req.file.path, err => {
                if (err) console.error('Error deleting upload for missing student:', err);
            });
            return res.status(404).send('Student profile not found.');
        }

        const existingDoc = await collection('documents').findOne({
            studentId: student._id,
            documentType
        });
        if (existingDoc) {
            fs.unlink(req.file.path, err => {
                if (err) console.error('Error deleting duplicate file:', err);
            });
            return res.status(409).send('This document type has already been submitted.');
        }

        await collection('documents').insertOne({
            studentId: student._id,
            documentType,
            filePath: filename
        });
        res.redirect('/student/dashboard');
    } catch (err) {
        fs.unlink(req.file.path, unlinkErr => {
            if (unlinkErr) console.error('Error deleting failed upload:', unlinkErr);
        });
        if (err.code === 11000) {
            return res.status(409).send('This document type has already been submitted.');
        }
        console.error('File upload error:', err);
        res.status(500).send('An error occurred during file upload.');
    }
});

// Student view document
app.get('/student/view/:id', authenticateToken, authorizeRole(['student']), async (req, res) => {
    const docId = asObjectId(req.params.id);
    if (!docId) return res.status(404).send('File not found');

    try {
        const student = await collection('students').findOne({
            userId: asObjectId(req.user.id),
            isActive: { $ne: false }
        });
        const document = student
            ? await collection('documents').findOne({ _id: docId, studentId: student._id })
            : null;
        if (!document) return res.status(404).send('File not found');

        const filePath = path.join(uploadDir, document.filePath);
        if (!fs.existsSync(filePath)) return res.status(404).send('File missing on server');

        res.sendFile(filePath, { headers: { 'Content-Disposition': 'inline' } });
    } catch (err) {
        console.error('View error:', err);
        res.status(500).send('An error occurred.');
    }
});

// Student delete document
app.post('/student/delete/:id', authenticateToken, authorizeRole(['student']), async (req, res) => {
    const docId = asObjectId(req.params.id);
    if (!docId) return res.status(404).send('File not found');

    try {
        const student = await collection('students').findOne({
            userId: asObjectId(req.user.id),
            isActive: { $ne: false }
        });
        const document = student
            ? await collection('documents').findOne({ _id: docId, studentId: student._id })
            : null;
        if (!document) return res.status(404).send('File not found');

        const filePath = path.join(uploadDir, document.filePath);

        await collection('documents').deleteOne({ _id: docId, studentId: student._id });

        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }

        res.redirect('/student/dashboard');
    } catch (err) {
        console.error('Delete error:', err);
        res.status(500).send('An error occurred.');
    }
});

// Common function to get student reports
async function getStudentReports(departmentId) {
    const filter = { isActive: { $ne: false } };
    if (departmentId && departmentId !== 'all') {
        filter.departmentId = asObjectId(departmentId);
    }
    const [studentRows, departmentRows] = await Promise.all([
        collection('students').find(filter).sort({ name: 1 }).toArray(),
        collection('departments').find({}).sort({ name: 1 }).toArray()
    ]);
    const departmentNames = new Map(
        departmentRows.map(department => [department._id.toString(), department.name])
    );
    const studentIds = studentRows.map(student => student._id);
    const submittedDocs = studentIds.length
        ? await collection('documents').find({ studentId: { $in: studentIds } }).toArray()
        : [];
    const documentsByStudent = new Map();
    for (const document of submittedDocs) {
        const studentId = document.studentId.toString();
        if (!documentsByStudent.has(studentId)) {
            documentsByStudent.set(studentId, {});
        }
        documentsByStudent.get(studentId)[document.documentType] = document.filePath;
    }

    const students = studentRows.map(student => {
        const submittedDocsMap = documentsByStudent.get(student._id.toString()) || {};
        const reportStudent = {
            studentName: student.name,
            reg_number: student.regNumber,
            departmentName: departmentNames.get(student.departmentId.toString()) || 'Unknown'
        };
        reportStudent.submissionStatus = {};
        reportStudent.submittedDocs = [];
        reportStudent.pendingDocs = [];

        requiredDocs.forEach(docType => {
            if (submittedDocsMap[docType]) {
                reportStudent.submissionStatus[docType] = { status: 'Submitted', filename: submittedDocsMap[docType] };
                reportStudent.submittedDocs.push(docType);
            } else {
                reportStudent.submissionStatus[docType] = { status: 'Pending', filename: null };
                reportStudent.pendingDocs.push(docType);
            }
        });
        return reportStudent;
    });

    const departments = departmentRows.map(department => ({
        id: department._id.toString(),
        name: department.name
    }));
    return { students, departments, requiredDocs };
}


// Route to generate PDF report
app.get('/report/generate-pdf', authenticateToken, authorizeRole(reportRoles), async (req, res) => {
    const departmentId = req.query.departmentId || 'all';
    const isFilteredByAllDepartments = departmentId === 'all';

    if (!isFilteredByAllDepartments && !asObjectId(departmentId)) {
        return res.status(400).send('Invalid department.');
    }

    try {
        const { students, requiredDocs } = await getStudentReports(departmentId);

        const doc = new PDFDocument();
        const filename = `Internship_Report_${departmentId}.pdf`;
        res.setHeader('Content-disposition', `attachment; filename="${filename}"`);
        res.setHeader('Content-type', 'application/pdf');

        doc.pipe(res);

        doc.fontSize(24).font('Helvetica-Bold').text('Internship Submission Report', { align: 'center' }).moveDown(1.5);
        doc.font('Helvetica');

        // Filter students into two groups
        const submittedStudents = students.filter(student =>
            requiredDocs.every(docType => student.submissionStatus[docType].status === 'Submitted')
        );
        const pendingStudents = students.filter(student =>
            requiredDocs.some(docType => student.submissionStatus[docType].status === 'Pending')
        );

        // Section for students who submitted all documents
        doc.fontSize(16).fillColor('green').text('Students Who Have Submitted All Documents', { underline: true }).moveDown(0.5);
        doc.fillColor('black');
        if (submittedStudents.length > 0) {
            submittedStudents.forEach((student, index) => {
                let text = `${index + 1}. ${student.studentName} (Reg No: ${student.reg_number})`;
                if (isFilteredByAllDepartments) {
                    text += `, Dept: ${student.departmentName}`;
                }
                doc.fontSize(12).text(text);
            });
        } else {
            doc.fontSize(12).text('No students have submitted all required documents yet.').moveDown();
        }

        doc.moveDown(2);

        // Section for students with pending documents
        doc.fontSize(16).fillColor('red').text('Students with Pending Documents', { underline: true }).moveDown(0.5);
        doc.fillColor('black');
        if (pendingStudents.length > 0) {
            pendingStudents.forEach((student, index) => {
                doc.fontSize(12).font('Helvetica-Bold').text(`${index + 1}. ${student.studentName}`).font('Helvetica');
                doc.fontSize(10).text(`   • Registration Number: ${student.reg_number}`);
                if (isFilteredByAllDepartments) {
                    doc.text(`   • Department: ${student.departmentName}`);
                }

                // Show submitted documents if any exist
                if (student.submittedDocs.length > 0) {
                    doc.text(`   • Submitted Documents: ${student.submittedDocs.map(d => d.replace(/_/g, ' ')).join(', ')}`);
                }
                
                // Show pending documents
                if (student.pendingDocs.length > 0) {
                    doc.text(`   • Pending Documents: ${student.pendingDocs.map(d => d.replace(/_/g, ' ')).join(', ')}`);
                }
                doc.moveDown(0.5);
            });
        } else {
            doc.fontSize(12).text('All students have submitted all required documents.').moveDown();
        }

        doc.end();

    } catch (err) {
        console.error('PDF generation error:', err);
        res.status(500).send('An error occurred while generating the report.');
    }
});


// Report Dashboard
app.get('/report/dashboard', authenticateToken, authorizeRole(reportRoles), async (req, res) => {
    try {
        const departmentId = req.query.departmentId || 'all';
        if (departmentId !== 'all' && !asObjectId(departmentId)) {
            return res.status(400).send('Invalid department.');
        }
        const { students, departments, requiredDocs } = await getStudentReports(departmentId);
        res.render('report_dashboard', { departments, students, requiredDocs, selectedDeptId: departmentId });
    } catch (err) {
        console.error('Report dashboard error:', err);
        res.status(500).send('An error occurred.');
    }
});

// Route to render the document viewer page
app.get('/view/:filename', authenticateToken, (req, res) => {
    const { filename } = req.params;
    res.render('view_document', { filename });
});

// Endpoint to serve uploaded files
app.get('/uploads/:filename', authenticateToken, (req, res) => {
    const { filename } = req.params;
    if (path.basename(filename) !== filename) {
        return res.status(404).send('File not found.');
    }
    const filePath = path.join(uploadDir, filename);

    if (path.dirname(filePath) === uploadDir && fs.existsSync(filePath)) {
        res.sendFile(filePath, { headers: { 'Content-Disposition': 'inline' } });
    } else {
        res.status(404).send('File not found.');
    }
});

// Root path redirects to login
app.get('/', (req, res) => {
    res.redirect('/login');
});

// Start accepting requests only after MongoDB and its indexes are ready.
initializeDatabase()
    .then(() => {
        app.listen(port, () => {
            console.log(`Server running at http://localhost:${port}`);
        });
    })
    .catch(err => {
        console.error('Failed to connect to MongoDB:', err.message);
        return mongoClient.close().finally(() => {
            process.exitCode = 1;
        });
    });