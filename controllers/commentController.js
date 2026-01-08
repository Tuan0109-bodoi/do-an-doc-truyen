const Comment = require('../models/commentModel');
const User = require('../models/userModel');

exports.getCommentsForStory = async (req, res) => {
    try {
        const storyId = req.params.id;
        const userId = req.query.userId ? parseInt(req.query.userId) : null; 
        
        const comments = await Comment.findAllByStoryId(storyId, userId);
        
        const commentMap = {};
        const nestedComments = [];
        comments.forEach(comment => {
            comment.liked_by_user = !!comment.liked_by_user;
            comment.children = [];
            commentMap[comment.id] = comment;
        });
        comments.forEach(comment => {
            if (comment.parent_id !== null && commentMap[comment.parent_id]) {
                commentMap[comment.parent_id].children.push(comment);
            } else {
                nestedComments.push(comment);
            }
        });

        res.json(nestedComments);
    } catch (error) {
        console.error('Lỗi khi lấy bình luận:', error);
        res.status(500).json({ message: 'Lỗi server', error: error.message });
    }
};

exports.createComment = async (req, res) => {
    const storyId = req.params.id;
    const { userId, content, parent_id } = req.body; 

    if (!userId || !content) {
        return res.status(400).json({ message: 'Vui lòng cung cấp đủ thông tin.' });
    }
    try {
        const newComment = await Comment.create(storyId, userId, content, parent_id || null);
        
        const points = parent_id ? 1 : 2;
        await User.addInteractionPoints(userId, points);

        res.status(201).json(newComment);
    } catch (error) {
        console.error("Lỗi khi đăng bình luận:", error);
        res.status(500).json({ message: 'Lỗi server khi đăng bình luận.', error: error.message });
    }
};

exports.toggleCommentLike = async (req, res) => {
    const commentId = parseInt(req.params.id);
    const { userId } = req.body;

    if (!userId) {
        return res.status(400).json({ message: 'Cần có ID người dùng.' });
    }
    if (isNaN(commentId)) {
        return res.status(400).json({ message: 'ID bình luận không hợp lệ.' });
    }

    try {
        const result = await Comment.toggleLike(commentId, userId);
        const message = result.liked ? 'Đã thích.' : 'Đã bỏ thích.';
        res.json({ liked: result.liked, message: message });
    } catch (error) {
        console.error('Lỗi khi thích bình luận:', error);
        res.status(500).json({ message: 'Lỗi server', error: error.message });
    }
};

exports.deleteComment = async (req, res) => {
    const commentId = parseInt(req.params.id);
    const { userId } = req.body;

    if (!userId) {
        return res.status(401).json({ message: 'Yêu cầu xác thực.' });
    }
    if (isNaN(commentId)) {
        return res.status(400).json({ message: 'ID bình luận không hợp lệ.' });
    }

    try {
        const user = await User.findById(userId);
        if (!user || (user.role !== 'Admin' && user.role !== 'Quản trị viên')) {
            return res.status(403).json({ message: 'Bạn không có quyền thực hiện hành động này.' });
        }
        
        const affectedRows = await Comment.deleteById(commentId);

        if (affectedRows > 0) {
            res.status(200).json({ message: 'Đã xóa bình luận thành công.' });
        } else {
            res.status(404).json({ message: 'Không tìm thấy bình luận để xóa.' });
        }
    } catch (error) {
        console.error('Lỗi khi xóa bình luận:', error);
        res.status(500).json({ message: 'Lỗi server khi xóa bình luận.', error: error.message });
    }
};