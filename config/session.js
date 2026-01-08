const session = require('express-session');
const FileStore = require('session-file-store')(session);

const sessionConfig = {
    store: new FileStore({ path: './sessions', logFn: function(){} }),
    secret: process.env.SESSION_SECRET || 'fallback-secret-key-rat-dai-va-phuc-tap',
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: false, // Đặt là true nếu dùng HTTPS
        maxAge: 1000 * 60 * 60 * 24 * 7 // 7 ngày
    }
};

module.exports = session(sessionConfig);