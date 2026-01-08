require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const http = require('http');
const fs = require('fs');
const { Server } = require("socket.io");

// --- Import Models ---
const Chat = require('./models/chatModel');
const User = require('./models/userModel');

// --- Import các file khác ---
const sessionMiddleware = require('./config/session');
const { checkAdmin } = require('./middleware/authMiddleware');
const authRoutes = require('./routes/authRoutes');
const chapterRoutes = require('./routes/chapterRoutes');
const commentRoutes = require('./routes/commentRoutes');
const genreRoutes = require('./routes/genreRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const storyRoutes = require('./routes/storyRoutes');
const translateRoutes = require('./routes/translateRoutes');
const userRoutes = require('./routes/userRoutes');
const cronService = require('./services/cronService');

// --- Khởi tạo Express App ---
const app = express();
const server = http.createServer(app);
const userLastMessageTime = new Map();
const io = new Server(server, {
    cors: {
        origin: ['http://localhost:3005', 'http://127.0.0.1:5500', 'http://localhost:5500', 'https://truyenmeokem.com'],
        methods: ["GET", "POST"]
    }
});

const PORT = process.env.PORT || 3005;

// --- Tạo folder uploads nếu chưa có ---
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
    console.log('✅ Created uploads directory');
}

const coversDir = path.join(uploadsDir, 'story_covers');
if (!fs.existsSync(coversDir)) {
    fs.mkdirSync(coversDir, { recursive: true });
    console.log('✅ Created story_covers directory');
}

// --- Middlewares ---
app.use(cors({
    origin: ['http://localhost:3005', 'http://127.0.0.1:5500', 'http://localhost:5500', 'https://truyenmeokem.com'],
    credentials: true
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(sessionMiddleware);

// --- Xử lý kết nối Socket.IO (ĐÃ CẬP NHẬT) ---
io.on('connection', (socket) => {
    console.log('Một người dùng đã kết nối:', socket.id);

    socket.on('request history', async () => {
        try {
            const history = await Chat.getHistory(25, 0);
            socket.emit('chat history', history);
        } catch (error) {
            console.error('Lỗi khi lấy lịch sử chat:', error);
            socket.emit('chat history', []);
        }
    });

    socket.on('disconnect', () => {
        console.log('Người dùng đã ngắt kết nối:', socket.id);
    });

    socket.on('chat message', async (msg) => {
        // Kiểm tra dữ liệu đầu vào
        if (!msg || !msg.userId || !msg.content || msg.content.trim() === '') {
            socket.emit('chat error', 'Dữ liệu tin nhắn không hợp lệ.');
            return;
        }

        const now = Date.now();
        const lastMessageTime = userLastMessageTime.get(msg.userId) || 0;
        const COOLDOWN = 5000; // 5 giây

        if (now - lastMessageTime < COOLDOWN) {
            socket.emit('chat error', `Bạn phải chờ ${Math.ceil((COOLDOWN - (now - lastMessageTime)) / 1000)} giây nữa để gửi tin nhắn.`);
            return;
        }

        try {
            const newMessage = await Chat.create(msg.userId, msg.content.trim());
            await User.incrementMessageCount(msg.userId);

            userLastMessageTime.set(msg.userId, now);

            io.emit('chat message', newMessage);
        } catch (error) {
            console.error('Lỗi xử lý tin nhắn chat:', error);
            socket.emit('chat error', 'Không thể gửi tin nhắn của bạn. Vui lòng thử lại sau.');
        }
    });
});

// --- Routes ---
app.use('/api/stories', storyRoutes);
app.use('/api/chapters', chapterRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/genres', genreRoutes);
app.use('/api/translate', translateRoutes);
app.use('/api/users', userRoutes);
app.use('/api', authRoutes);
app.use('/api', paymentRoutes);

// --- Trang tĩnh ---
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});
app.get('/translate', checkAdmin, (req, res) => {
    res.sendFile(path.join(__dirname, 'private_views', 'translate.html'));
});

// --- Dịch vụ ---
cronService.start();

// --- Khởi động Server ---
server.listen(PORT, () => {
    console.log(`✅ Server đang chạy tại http://localhost:${PORT}`);
});