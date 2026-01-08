const bcrypt = require('bcryptjs');
const User = require('../models/userModel');

exports.registerUser = async (req, res) => {
    const { username, display_name, password, email } = req.body;
    if (!username || !password || !email || !display_name) {
        return res.status(400).json({ message: 'Vui lòng điền đầy đủ thông tin.' });
    }
    try {
        const existingUsers = await User.findByUsernameOrEmail(username, email);
        if (existingUsers.length > 0) {
            return res.status(409).json({ message: 'Tên tài khoản hoặc email đã tồn tại.' });
        }
        const salt = await bcrypt.genSalt(10);
        const password_hash = await bcrypt.hash(password, salt);
        
        const newUserId = await User.create(username, display_name, email, password_hash);
        
        res.status(201).json({ message: 'Đăng ký thành công!', userId: newUserId });
    } catch (error) {
        console.error('Registration Error:', error);
        res.status(500).json({ message: 'Lỗi server khi đăng ký.', error });
    }
};

exports.loginUser = async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
        return res.status(400).json({ message: 'Vui lòng nhập tài khoản và mật khẩu.' });
    }
    try {
        const user = await User.findByUsername(username);
        if (!user || !(await bcrypt.compare(password, user.password_hash))) {
            return res.status(401).json({ message: 'Tài khoản hoặc mật khẩu không chính xác.' });
        }
        
        const { password_hash, ...userData } = user;
        req.session.user = userData;
        
        res.status(200).json({ message: 'Đăng nhập thành công!', user: userData });

    } catch (error) {
        console.error('Login Error:', error);
        res.status(500).json({ message: 'Lỗi server khi đăng nhập.', error });
    }
};

exports.logoutUser = (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            return res.status(500).json({ message: 'Không thể đăng xuất, vui lòng thử lại.' });
        }
        res.clearCookie('connect.sid');
        res.status(200).json({ message: 'Đăng xuất thành công.' });
    });
};