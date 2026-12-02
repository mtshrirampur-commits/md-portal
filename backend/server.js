require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const ROOT_DIR = path.join(__dirname, '..');
const DB_JSON_PATH = path.join(__dirname, 'db.json');
const UPLOADS_DIR = path.join(ROOT_DIR, 'uploads');

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Serve only public frontend assets (never expose backend/, db.json, *.ps1, or .env)
app.use('/components', express.static(path.join(ROOT_DIR, 'components')));
app.use('/uploads', express.static(UPLOADS_DIR));

const PUBLIC_ROOT_FILES = new Map([
    ['/index.html', 'index.html'],
    ['/app.js', 'app.js'],
    ['/data.js', 'data.js'],
    ['/styles.css', 'styles.css'],
    ['/logo.png', 'logo.png']
]);

app.get(Array.from(PUBLIC_ROOT_FILES.keys()), (req, res) => {
    const fileName = PUBLIC_ROOT_FILES.get(req.path);
    const filePath = path.join(ROOT_DIR, fileName);
    if (!fs.existsSync(filePath)) {
        return res.status(404).send('File not found');
    }
    res.sendFile(filePath);
});

// Local JSON fallback store (used automatically if MongoDB Atlas is unreachable)
let localDb = {
    settings: {
        instituteName: 'MAHESH & DHUMAL ACADEMICS',
        contactNumbers: '9730411900, 9730811900',
        topAchievers: [],
        batches: [
            '8TH CBSE/STB', '9TH CBSE', '9TH STB', '10TH CBSE', '10TH STB',
            '11TH JEE/MHTCET', '11TH NEET', '12TH JEE/MHTCET', '12TH NEET'
        ]
    },
    users: [],
    exams: [],
    results: [],
    dpqs: [],
    dpq_attempts: [],
    pyps: [],
    messages: []
};

function loadLocalDb() {
    try {
        if (fs.existsSync(DB_JSON_PATH)) {
            const raw = fs.readFileSync(DB_JSON_PATH, 'utf8').trim().replace(/^\uFEFF/, '');
            const parsed = JSON.parse(raw);
            localDb = {
                settings: parsed.settings || localDb.settings,
                users: (parsed.users || []).map(u => ({ ...u, id: String(u.id) })),
                exams: parsed.exams || [],
                results: (parsed.results || []).map(r => ({
                    ...r,
                    studentId: r.studentId !== undefined ? String(r.studentId) : r.studentId
                })),
                dpqs: parsed.dpqs || [],
                dpq_attempts: (parsed.dpq_attempts || []).map(a => ({
                    ...a,
                    studentId: a.studentId !== undefined ? String(a.studentId) : a.studentId
                })),
                pyps: parsed.pyps || [],
                messages: parsed.messages || []
            };
        }
    } catch (err) {
        console.error('Failed to load local db.json:', err.message);
    }
}

function saveLocalDb() {
    try {
        fs.writeFileSync(DB_JSON_PATH, JSON.stringify(localDb, null, 2), 'utf8');
    } catch (err) {
        console.error('Failed to persist local db.json:', err.message);
    }
}

loadLocalDb();

// Mongoose Connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://mtshrirampur_db_user:wXA9Dw4uXyNBILFU@cluster0.71smihn.mongodb.net/mdportal?retryWrites=true&w=majority&appName=Cluster0';

mongoose.connect(MONGODB_URI, {
    serverSelectionTimeoutMS: 5000
}).then(() => console.log('Connected to MongoDB Atlas'))
  .catch(err => console.warn('MongoDB Atlas unavailable, using local JSON store fallback:', err.message));

function isDbReady() {
    return mongoose.connection.readyState === 1;
}

// Schemas
const userSchema = new mongoose.Schema({ id: String, username: String, password: String, role: String, name: String, batch: String, subject: String }, { strict: false });
const User = mongoose.model('User', userSchema);

const examSchema = new mongoose.Schema({ id: String, title: String, subject: String, durationMinutes: Number, totalMarks: Number, passingMarks: Number, description: String, assignedBatches: Array, assignedBatch: String, scheduledDate: String, fileUrl: String, fileType: String, questions: Array }, { strict: false });
const Exam = mongoose.model('Exam', examSchema);

const resultSchema = new mongoose.Schema({ id: String, examId: String, studentId: String, examTitle: String, studentName: String, score: Number, totalMarks: Number, percentage: Number, passed: Boolean, date: String, answers: mongoose.Schema.Types.Mixed, timeSpent: Array }, { strict: false });
const Result = mongoose.model('Result', resultSchema);

const dpqSchema = new mongoose.Schema({ id: String, questionText: String, subject: String, options: Array, correctOption: Number, date: String, homeworkForBatches: Array, homeworkForBatch: String, solutionExplanation: String, fileUrl: String, fileType: String, ansUrl: String, ansFileType: String, questions: Array }, { strict: false });
const Dpq = mongoose.model('Dpq', dpqSchema);

const dpqAttemptSchema = new mongoose.Schema({ id: String, dpqId: String, studentId: String, selectedOption: Number, correct: Boolean, date: String }, { strict: false });
const DpqAttempt = mongoose.model('DpqAttempt', dpqAttemptSchema);

const pypSchema = new mongoose.Schema({ id: String, exam: String, year: Number, session: String, subject: String, icon: String, color: String, badge: String, url: String, ansUrl: String }, { strict: false });
const Pyp = mongoose.model('Pyp', pypSchema);

const settingSchema = new mongoose.Schema({ key: String, data: Object }, { strict: false });
const Setting = mongoose.model('Setting', settingSchema);

const messageSchema = new mongoose.Schema({
    id: String,
    senderId: String,
    senderName: String,
    senderRole: String,
    receiverId: String,
    receiverName: String,
    receiverRole: String,
    text: String,
    fileUrl: String,
    fileName: String,
    fileType: String,
    read: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now, expires: 604800 } // Auto-delete after 7 days
}, { strict: false });
const Message = mongoose.model('Message', messageSchema);

// In-memory OTP Store: Map<lowercaseUsername, { code, expiresAt, attempts }>
const otpStore = new Map();
const OTP_TTL_MS = 5 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

function sanitizeUser(userObj) {
    if (!userObj) return null;
    const plain = typeof userObj.toObject === 'function' ? userObj.toObject() : { ...userObj };
    delete plain._id;
    delete plain.__v;
    return {
        ...plain,
        id: plain.id !== undefined ? String(plain.id) : plain.id
    };
}

// Data Migration Script from local db.json to MongoDB
async function migrateData() {
    try {
        const usersCount = await User.countDocuments();
        if (fs.existsSync(DB_JSON_PATH)) {
            const dbContent = fs.readFileSync(DB_JSON_PATH, 'utf8').trim().replace(/^\uFEFF/, '');
            const dbJson = JSON.parse(dbContent);

            if (usersCount === 0) {
                console.log('Migrating data from db.json to MongoDB...');
                if (dbJson.users) await User.insertMany(dbJson.users.map(u => ({ ...u, id: String(u.id) })));
                if (dbJson.exams) await Exam.insertMany(dbJson.exams);
                if (dbJson.results) await Result.insertMany(dbJson.results.map(r => ({ ...r, studentId: String(r.studentId) })));
                if (dbJson.dpqs) await Dpq.insertMany(dbJson.dpqs);
                if (dbJson.dpq_attempts) await DpqAttempt.insertMany(dbJson.dpq_attempts.map(a => ({ ...a, studentId: String(a.studentId) })));
                if (dbJson.pyps) await Pyp.insertMany(dbJson.pyps);
                if (dbJson.settings) await Setting.create({ key: 'global', data: dbJson.settings });
                console.log('Migration successful!');
            } else {
                const existsExam = await Exam.findOne({ id: 'exam-thermo-shm' });
                if (!existsExam && Array.isArray(dbJson.exams)) {
                    const thermoExam = dbJson.exams.find(e => e.id === 'exam-thermo-shm');
                    if (thermoExam) {
                        await Exam.create(thermoExam);
                    }
                }
                const seedResultIds = ['res-thermo-shm-priya', 'res-thermo-shm-rajesh', 'res-thermo-shm-aditya'];
                for (const rId of seedResultIds) {
                    const existsRes = await Result.findOne({ id: rId });
                    if (!existsRes && Array.isArray(dbJson.results)) {
                        const seedRes = dbJson.results.find(r => r.id === rId);
                        if (seedRes) {
                            await Result.create({ ...seedRes, studentId: String(seedRes.studentId) });
                        }
                    }
                }
            }
        }
    } catch (err) {
        console.error('Migration error:', err);
    }
}
mongoose.connection.once('open', migrateData);

// Health Check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', storage: isDbReady() ? 'mongodb' : 'local-json' });
});

// Authentication & OTP Endpoints
app.post('/api/auth/login', async (req, res) => {
    try {
        const username = String(req.body?.username || '').trim().toLowerCase();
        const password = String(req.body?.password || '');
        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password are required.' });
        }

        let user;
        if (isDbReady()) {
            const allUsers = await User.find({});
            user = allUsers.find(u => String(u.username || '').trim().toLowerCase() === username && u.password === password);
        } else {
            user = localDb.users.find(u => String(u.username || '').trim().toLowerCase() === username && u.password === password);
        }

        if (!user) {
            return res.status(401).json({ error: 'Invalid username or password. Please verify your credentials.' });
        }
        res.json({ success: true, user: sanitizeUser(user) });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ error: 'Authentication failed.' });
    }
});

app.post('/api/auth/otp/send', async (req, res) => {
    try {
        const username = String(req.body?.username || '').trim().toLowerCase();
        if (!username) {
            return res.status(400).json({ error: 'Username is required.' });
        }

        let user;
        if (isDbReady()) {
            const allUsers = await User.find({});
            user = allUsers.find(u => String(u.username || '').trim().toLowerCase() === username);
        } else {
            user = localDb.users.find(u => String(u.username || '').trim().toLowerCase() === username);
        }

        if (!user) {
            return res.status(404).json({ error: 'Username not found.' });
        }

        const code = String(crypto.randomInt(100000, 1000000));
        otpStore.set(username, {
            code,
            expiresAt: Date.now() + OTP_TTL_MS,
            attempts: 0
        });

        console.log(`[OTP] Generated OTP for ${username}: ${code} (valid for 5 minutes)`);

        const responsePayload = {
            success: true,
            message: `One-Time Password generated for ${user.username}. Valid for 5 minutes.`,
            expiresInSeconds: 300
        };

        // Include demoOtp only when no external SMS/email gateway is configured
        if (process.env.SMS_PROVIDER_ENABLED !== 'true') {
            responsePayload.demoOtp = code;
        }

        res.json(responsePayload);
    } catch (err) {
        console.error('Send OTP error:', err);
        res.status(500).json({ error: 'Failed to generate OTP.' });
    }
});

app.post('/api/auth/otp/verify', async (req, res) => {
    try {
        const username = String(req.body?.username || '').trim().toLowerCase();
        const otp = String(req.body?.otp || '').trim();
        if (!username || !otp) {
            return res.status(400).json({ error: 'Username and OTP are required.' });
        }

        const record = otpStore.get(username);
        if (!record) {
            return res.status(400).json({ error: 'No active OTP found. Please request a new OTP.' });
        }
        if (Date.now() > record.expiresAt) {
            otpStore.delete(username);
            return res.status(400).json({ error: 'OTP has expired. Please request a new OTP.' });
        }
        if (record.attempts >= MAX_OTP_ATTEMPTS) {
            otpStore.delete(username);
            return res.status(429).json({ error: 'Too many failed attempts. Please request a new OTP.' });
        }
        if (record.code !== otp) {
            record.attempts += 1;
            const remaining = MAX_OTP_ATTEMPTS - record.attempts;
            return res.status(401).json({
                error: remaining > 0
                    ? `Invalid OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
                    : 'Too many failed attempts. Please request a new OTP.'
            });
        }

        otpStore.delete(username);

        let user;
        if (isDbReady()) {
            const allUsers = await User.find({});
            user = allUsers.find(u => String(u.username || '').trim().toLowerCase() === username);
        } else {
            user = localDb.users.find(u => String(u.username || '').trim().toLowerCase() === username);
        }

        if (!user) {
            return res.status(404).json({ error: 'User account no longer exists.' });
        }

        res.json({ success: true, user: sanitizeUser(user) });
    } catch (err) {
        console.error('Verify OTP error:', err);
        res.status(500).json({ error: 'OTP verification failed.' });
    }
});

// Users
app.get('/api/users', async (req, res) => {
    try {
        if (isDbReady()) {
            const users = await User.find({});
            return res.json(users.map(sanitizeUser));
        }
        res.json(localDb.users.map(sanitizeUser));
    } catch (err) {
        console.error('GET /api/users error:', err);
        res.status(500).json({ error: 'Failed to load users' });
    }
});

app.post('/api/users', async (req, res) => {
    try {
        const payload = req.body || {};
        if (!payload.username || !payload.password || !payload.name || !payload.role) {
            return res.status(400).json({ error: 'Name, username, password, and role are required.' });
        }
        const normalizedUsername = String(payload.username).trim().toLowerCase();
        const user = {
            ...payload,
            id: payload.id ? String(payload.id) : 'user-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
            username: normalizedUsername,
            name: String(payload.name).trim()
        };

        if (isDbReady()) {
            const existing = await User.find({});
            if (existing.some(u => String(u.username || '').trim().toLowerCase() === normalizedUsername)) {
                return res.status(409).json({ error: 'Username already exists.' });
            }
            await User.create(user);
            return res.status(201).json(sanitizeUser(user));
        }

        if (localDb.users.some(u => String(u.username || '').trim().toLowerCase() === normalizedUsername)) {
            return res.status(409).json({ error: 'Username already exists.' });
        }
        localDb.users.push(user);
        saveLocalDb();
        res.status(201).json(sanitizeUser(user));
    } catch (err) {
        console.error('POST /api/users error:', err);
        res.status(500).json({ error: 'Failed to create user' });
    }
});

app.put('/api/users/:id', async (req, res) => {
    try {
        const targetId = String(req.params.id);
        const updates = { ...(req.body || {}) };
        delete updates._id;
        delete updates.id;

        if (isDbReady()) {
            const updated = await User.findOneAndUpdate(
                { id: targetId },
                { $set: updates },
                { new: true }
            );
            if (!updated) return res.status(404).json({ error: 'User not found' });
            return res.json(sanitizeUser(updated));
        }

        const idx = localDb.users.findIndex(u => String(u.id) === targetId);
        if (idx === -1) return res.status(404).json({ error: 'User not found' });
        localDb.users[idx] = { ...localDb.users[idx], ...updates };
        saveLocalDb();
        res.json(sanitizeUser(localDb.users[idx]));
    } catch (err) {
        console.error('PUT /api/users/:id error:', err);
        res.status(500).json({ error: 'Failed to update user' });
    }
});

app.delete('/api/users/:id', async (req, res) => {
    try {
        const targetId = String(req.params.id);
        if (isDbReady()) {
            await User.findOneAndDelete({ id: targetId });
            return res.json({ success: true });
        }
        localDb.users = localDb.users.filter(u => String(u.id) !== targetId);
        saveLocalDb();
        res.json({ success: true });
    } catch (err) {
        console.error('DELETE /api/users/:id error:', err);
        res.status(500).json({ error: 'Failed to delete user' });
    }
});

app.post('/api/users/bulk-delete', async (req, res) => {
    try {
        const { userIds, batch } = req.body || {};
        if (userIds && Array.isArray(userIds)) {
            const stringIds = userIds.map(String);
            if (isDbReady()) {
                await User.deleteMany({ id: { $in: stringIds } });
            } else {
                const idSet = new Set(stringIds);
                localDb.users = localDb.users.filter(u => !idSet.has(String(u.id)));
                saveLocalDb();
            }
        } else if (batch) {
            if (isDbReady()) {
                await User.deleteMany({ batch: batch, role: 'student' });
            } else {
                localDb.users = localDb.users.filter(u => !(u.batch === batch && u.role === 'student'));
                saveLocalDb();
            }
        } else {
            return res.status(400).json({ error: 'Provide userIds or batch to delete.' });
        }
        res.json({ success: true });
    } catch (err) {
        console.error('POST /api/users/bulk-delete error:', err);
        res.status(500).json({ error: 'Failed to delete users' });
    }
});

// Exams
app.get('/api/exams', async (req, res) => {
    try {
        if (isDbReady()) {
            const exams = await Exam.find({}).sort({ _id: -1 });
            return res.json(exams);
        }
        res.json([...localDb.exams]);
    } catch (err) {
        console.error('GET /api/exams error:', err);
        res.status(500).json({ error: 'Failed to load exams' });
    }
});

app.post('/api/exams', async (req, res) => {
    try {
        const exam = { ...(req.body || {}) };
        if (!exam.id) exam.id = 'exam-' + Date.now();
        if (isDbReady()) {
            await Exam.create(exam);
            return res.status(201).json(exam);
        }
        localDb.exams.unshift(exam);
        saveLocalDb();
        res.status(201).json(exam);
    } catch (err) {
        console.error('POST /api/exams error:', err);
        res.status(500).json({ error: 'Failed to create exam' });
    }
});

app.delete('/api/exams/:id', async (req, res) => {
    try {
        const targetId = String(req.params.id);
        if (isDbReady()) {
            await Exam.findOneAndDelete({ id: targetId });
            return res.json({ success: true });
        }
        localDb.exams = localDb.exams.filter(e => String(e.id) !== targetId);
        saveLocalDb();
        res.json({ success: true });
    } catch (err) {
        console.error('DELETE /api/exams/:id error:', err);
        res.status(500).json({ error: 'Failed to delete exam' });
    }
});

// Results
app.get('/api/results', async (req, res) => {
    try {
        if (isDbReady()) {
            const results = await Result.find({}).sort({ _id: -1 });
            return res.json(results);
        }
        res.json([...localDb.results]);
    } catch (err) {
        console.error('GET /api/results error:', err);
        res.status(500).json({ error: 'Failed to load results' });
    }
});

app.post('/api/results', async (req, res) => {
    try {
        const result = { ...(req.body || {}) };
        if (!result.id) result.id = 'res-' + Date.now();
        if (result.studentId !== undefined) result.studentId = String(result.studentId);
        if (isDbReady()) {
            await Result.create(result);
            return res.status(201).json(result);
        }
        localDb.results.unshift(result);
        saveLocalDb();
        res.status(201).json(result);
    } catch (err) {
        console.error('POST /api/results error:', err);
        res.status(500).json({ error: 'Failed to submit result' });
    }
});

// DPQs
app.get('/api/dpqs', async (req, res) => {
    try {
        if (isDbReady()) {
            const dpqs = await Dpq.find({}).sort({ _id: -1 });
            return res.json(dpqs);
        }
        res.json([...localDb.dpqs]);
    } catch (err) {
        console.error('GET /api/dpqs error:', err);
        res.status(500).json({ error: 'Failed to load DPQs' });
    }
});

app.post('/api/dpqs', async (req, res) => {
    try {
        const dpq = { ...(req.body || {}) };
        if (!dpq.id) dpq.id = 'dpq-' + Date.now();
        if (isDbReady()) {
            await Dpq.create(dpq);
            return res.status(201).json(dpq);
        }
        localDb.dpqs.unshift(dpq);
        saveLocalDb();
        res.status(201).json(dpq);
    } catch (err) {
        console.error('POST /api/dpqs error:', err);
        res.status(500).json({ error: 'Failed to create DPQ' });
    }
});

app.delete('/api/dpqs/:id', async (req, res) => {
    try {
        const targetId = String(req.params.id);
        if (isDbReady()) {
            await Dpq.findOneAndDelete({ id: targetId });
            return res.json({ success: true });
        }
        localDb.dpqs = localDb.dpqs.filter(d => String(d.id) !== targetId);
        saveLocalDb();
        res.json({ success: true });
    } catch (err) {
        console.error('DELETE /api/dpqs/:id error:', err);
        res.status(500).json({ error: 'Failed to delete DPQ' });
    }
});

// DPQ Attempts
app.get('/api/dpq_attempts', async (req, res) => {
    try {
        if (isDbReady()) {
            const attempts = await DpqAttempt.find({}).sort({ _id: -1 });
            return res.json(attempts);
        }
        res.json([...localDb.dpq_attempts]);
    } catch (err) {
        console.error('GET /api/dpq_attempts error:', err);
        res.status(500).json({ error: 'Failed to load DPQ attempts' });
    }
});

app.post('/api/dpq_attempts', async (req, res) => {
    try {
        const attempt = { ...(req.body || {}) };
        if (!attempt.id) attempt.id = 'dpq-att-' + Date.now();
        if (attempt.studentId !== undefined) attempt.studentId = String(attempt.studentId);
        if (isDbReady()) {
            await DpqAttempt.create(attempt);
            return res.status(201).json(attempt);
        }
        localDb.dpq_attempts.unshift(attempt);
        saveLocalDb();
        res.status(201).json(attempt);
    } catch (err) {
        console.error('POST /api/dpq_attempts error:', err);
        res.status(500).json({ error: 'Failed to submit DPQ attempt' });
    }
});

// PYPs
app.get('/api/pyps', async (req, res) => {
    try {
        if (isDbReady()) {
            const pyps = await Pyp.find({}).sort({ _id: -1 });
            return res.json(pyps);
        }
        res.json([...localDb.pyps]);
    } catch (err) {
        console.error('GET /api/pyps error:', err);
        res.status(500).json({ error: 'Failed to load PYPs' });
    }
});

app.post('/api/pyps', async (req, res) => {
    try {
        const pyp = { ...(req.body || {}) };
        if (!pyp.id) pyp.id = 'pyp-' + Date.now();
        if (isDbReady()) {
            await Pyp.create(pyp);
            return res.status(201).json(pyp);
        }
        localDb.pyps.unshift(pyp);
        saveLocalDb();
        res.status(201).json(pyp);
    } catch (err) {
        console.error('POST /api/pyps error:', err);
        res.status(500).json({ error: 'Failed to create PYP' });
    }
});

app.delete('/api/pyps/:id', async (req, res) => {
    try {
        const targetId = String(req.params.id);
        if (isDbReady()) {
            await Pyp.findOneAndDelete({ id: targetId });
            return res.json({ success: true });
        }
        localDb.pyps = localDb.pyps.filter(p => String(p.id) !== targetId);
        saveLocalDb();
        res.json({ success: true });
    } catch (err) {
        console.error('DELETE /api/pyps/:id error:', err);
        res.status(500).json({ error: 'Failed to delete PYP' });
    }
});

// Settings
app.get('/api/settings', async (req, res) => {
    try {
        if (isDbReady()) {
            const setting = await Setting.findOne({ key: 'global' });
            return res.json(setting ? setting.data : localDb.settings);
        }
        res.json(localDb.settings || {});
    } catch (err) {
        console.error('GET /api/settings error:', err);
        res.status(500).json({ error: 'Failed to load settings' });
    }
});

app.post('/api/settings', async (req, res) => {
    try {
        const data = req.body || {};
        if (isDbReady()) {
            await Setting.findOneAndUpdate({ key: 'global' }, { key: 'global', data }, { upsert: true });
            return res.json(data);
        }
        localDb.settings = data;
        saveLocalDb();
        res.json(data);
    } catch (err) {
        console.error('POST /api/settings error:', err);
        res.status(500).json({ error: 'Failed to save settings' });
    }
});

// Messages
app.get('/api/messages', async (req, res) => {
    try {
        if (isDbReady()) {
            const msgs = await Message.find({}).sort({ createdAt: -1 });
            return res.json(msgs);
        }
        res.json([...localDb.messages].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
    } catch (err) {
        console.error('GET /api/messages error:', err);
        res.status(500).json({ error: 'Failed to load messages' });
    }
});

app.get('/api/messages/:userId', async (req, res) => {
    try {
        const userId = String(req.params.userId);
        if (isDbReady()) {
            const msgs = await Message.find({ $or: [{ senderId: userId }, { receiverId: userId }] }).sort({ createdAt: 1 });
            return res.json(msgs);
        }
        const msgs = localDb.messages
            .filter(m => String(m.senderId) === userId || String(m.receiverId) === userId)
            .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        res.json(msgs);
    } catch (err) {
        console.error('GET /api/messages/:userId error:', err);
        res.status(500).json({ error: 'Failed to load user messages' });
    }
});

app.post('/api/messages', async (req, res) => {
    try {
        const msg = { ...(req.body || {}) };
        if (!msg.id) msg.id = 'msg-' + Date.now();
        if (!msg.createdAt) msg.createdAt = new Date();
        if (msg.senderId !== undefined) msg.senderId = String(msg.senderId);
        if (msg.receiverId !== undefined) msg.receiverId = String(msg.receiverId);
        if (msg.read === undefined) msg.read = false;

        if (isDbReady()) {
            await Message.create(msg);
            return res.status(201).json(msg);
        }
        localDb.messages.push(msg);
        saveLocalDb();
        res.status(201).json(msg);
    } catch (err) {
        console.error('POST /api/messages error:', err);
        res.status(500).json({ error: 'Failed to send message' });
    }
});

app.put('/api/messages/:id/read', async (req, res) => {
    try {
        const targetId = String(req.params.id);
        if (isDbReady()) {
            await Message.findOneAndUpdate({ id: targetId }, { read: true });
            return res.json({ success: true });
        }
        localDb.messages = localDb.messages.map(m => String(m.id) === targetId ? { ...m, read: true } : m);
        saveLocalDb();
        res.json({ success: true });
    } catch (err) {
        console.error('PUT /api/messages/:id/read error:', err);
        res.status(500).json({ error: 'Failed to mark message read' });
    }
});

// Uploads
const MIME_EXT_MAP = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/gif': 'gif',
    'image/webp': 'webp',
    'application/pdf': 'pdf',
    'application/msword': 'doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx'
};

app.post('/api/upload', (req, res) => {
    try {
        const data = req.body?.data;
        if (!data || typeof data !== 'string' || !data.startsWith('data:')) {
            return res.status(400).json({ error: 'Invalid upload payload. Expected base64 data URL.' });
        }
        const matches = data.match(/^data:([^;]+);base64,(.+)$/);
        if (!matches || matches.length !== 3) {
            return res.status(400).json({ error: 'Malformed base64 data URL.' });
        }

        const mime = matches[1].toLowerCase();
        const ext = MIME_EXT_MAP[mime];
        if (!ext) {
            return res.status(400).json({ error: `Unsupported file type: ${mime}` });
        }

        const buffer = Buffer.from(matches[2], 'base64');
        const filename = `uploaded-${Date.now()}-${Math.floor(Math.random() * 10000)}.${ext}`;
        if (!fs.existsSync(UPLOADS_DIR)) {
            fs.mkdirSync(UPLOADS_DIR, { recursive: true });
        }
        fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
        res.json({ url: `/uploads/${filename}` });
    } catch (err) {
        console.error('Upload parsing error:', err);
        res.status(500).json({ error: 'Failed to save uploaded file' });
    }
});

// Fallback route for SPA (must stay after all /api routes)
app.get('*', (req, res) => {
    if (req.path.startsWith('/api')) {
        return res.status(404).json({ error: 'API route not found' });
    }
    res.sendFile(path.join(ROOT_DIR, 'index.html'));
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
    console.log(`Express API Server running at http://localhost:${PORT}`);
});
