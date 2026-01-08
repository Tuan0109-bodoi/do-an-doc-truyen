const bcrypt = require('bcryptjs');
const User = require('../models/userModel');
const fs = require('fs');

exports.updateUserProfile = async (req, res) => {
    const userId = parseInt(req.params.id);
    const { display_name } = req.body;

    if (!display_name) {
        return res.status(400).json({ message: 'Vui lòng nhập tên hiển thị.' });
    }
    if (isNaN(userId) || userId !== req.session.user.id) {
        return res.status(403).json({ message: 'Không có quyền thực hiện hành động này.' });
    }

    try {
        let newAvatarPath = null;
        if (req.file) {
            newAvatarPath = req.file.path.replace(/\\/g, "/").replace('public/', '');
        }

        const updatedUser = await User.updateProfile(userId, display_name, newAvatarPath);
        
        req.session.user = { ...req.session.user, ...updatedUser };

        res.status(200).json({ message: 'Cập nhật thành công!', user: updatedUser });
    } catch (error) {
        if (req.file) fs.unlinkSync(req.file.path);
        console.error('Lỗi khi cập nhật profile:', error);
        res.status(500).json({ message: 'Lỗi server khi cập nhật thông tin.', error: error.message });
    }
};

exports.logInteraction = async (req, res) => {
    const { userId, type } = req.body;

    if (!userId || !type) {
        return res.status(400).json({ message: 'Thiếu thông tin.' });
    }

    try {
        let points = 0;
        if (type === 'read_chapter') {
            points = 5;
        }
        // Có thể thêm các loại tương tác khác ở đây trong tương lai

        if (points > 0) {
            await User.addInteractionPoints(userId, points);
        }
        res.status(200).json({ message: 'Đã ghi nhận tương tác.' });
    } catch (error) {
        console.error('Lỗi khi ghi nhận tương tác:', error);
        res.status(500).json({ message: 'Lỗi server.' });
    }
};

exports.updateUserPassword = async (req, res) => {
    const userId = parseInt(req.params.id);
    const { new_password } = req.body;

    if (!new_password || new_password.length < 6) {
        return res.status(400).json({ message: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
    }
    if (isNaN(userId) || userId !== req.session.user.id) {
        return res.status(403).json({ message: 'Không có quyền thực hiện hành động này.' });
    }

    try {
        const salt = await bcrypt.genSalt(10);
        const password_hash = await bcrypt.hash(new_password, salt);
        await User.updatePassword(userId, password_hash);
        res.status(200).json({ message: 'Đổi mật khẩu thành công!' });
    } catch (error) {
        console.error('Lỗi khi đổi mật khẩu:', error);
        res.status(500).json({ message: 'Lỗi server khi đổi mật khẩu.', error: error.message });
    }
};

exports.getUserFavorites = async (req, res) => {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) {
        return res.status(400).json({ message: 'User ID không hợp lệ.' });
    }
    if (userId !== req.session.user.id) {
        return res.status(403).json({ message: 'Không có quyền truy cập.' });
    }
    try {
        const favoriteStories = await User.getFavorites(userId);
        res.json(favoriteStories);
    } catch (error) {
        console.error('Lỗi khi lấy danh sách truyện yêu thích:', error);
        res.status(500).json({ message: 'Lỗi server' });
    }
};

exports.toggleFavorite = async (req, res) => {
    const { userId, storyId } = req.body;
    if (!userId || !storyId || userId !== req.session.user.id) {
        return res.status(403).json({ message: 'Dữ liệu không hợp lệ hoặc không có quyền.' });
    }
    try {
        const result = await User.toggleFavorite(userId, storyId);
        res.json(result);
    } catch (error) {
        console.error('Lỗi khi xử lý yêu thích:', error);
        res.status(500).json({ message: 'Lỗi server khi xử lý yêu thích.' });
    }
};

exports.getUserHistory = async (req, res) => {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) {
        return res.status(400).json({ message: 'User ID không hợp lệ.' });
    }
    if (userId !== req.session.user.id) {
        return res.status(403).json({ message: 'Không có quyền truy cập.' });
    }
    try {
        const historyStories = await User.getReadingHistory(userId);
        res.json(historyStories);
    } catch (error) {
        console.error('Lỗi khi lấy lịch sử đọc:', error);
        res.status(500).json({ message: 'Lỗi server' });
    }
};

exports.logHistory = async (req, res) => {
    const { userId, storyId, chapterId } = req.body;
    if (!userId || !storyId || !chapterId || userId !== req.session.user.id) {
        return res.status(403).json({ message: 'Yêu cầu thiếu thông tin hoặc không có quyền.' });
    }
    try {
        await User.logReadingHistory(userId, storyId, chapterId);
        res.status(200).json({ message: 'Lịch sử đã được cập nhật.' });
    } catch (error) {
        console.error('Lỗi khi ghi nhận lịch sử đọc:', error);
        res.status(500).json({ message: 'Lỗi server khi ghi nhận lịch sử.' });
    }
};