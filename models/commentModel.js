const pool = require('../config/database');

const Comment = {
    findAllByStoryId: async (storyId, userId) => {
        const query = `
            SELECT 
                c.id, c.content, c.created_at, c.parent_id, c.like_count, 
                u.id as user_id, u.display_name, u.avatar, u.role, u.vip_status, u.level, u.interaction_points_all_time,
                ${userId ? 'EXISTS(SELECT 1 FROM comment_likes cl WHERE cl.comment_id = c.id AND cl.user_id = ?)' : '0'} as liked_by_user 
            FROM comments c 
            JOIN users u ON c.user_id = u.id 
            WHERE c.story_id = ? 
            ORDER BY c.created_at DESC
        `;
        const params = userId ? [userId, storyId] : [storyId];
        const [comments] = await pool.query(query, params);
        return comments;
    },

    create: async (storyId, userId, content, parentId = null) => {
        const sql = 'INSERT INTO comments (story_id, user_id, content, parent_id) VALUES (?, ?, ?, ?)';
        const params = [storyId, userId, content, parentId];
        const [result] = await pool.query(sql, params);
        
        const [[newComment]] = await pool.query(
            'SELECT c.*, u.display_name, u.avatar, u.role, u.level, u.interaction_points_all_time, u.vip_status FROM comments c JOIN users u ON c.user_id = u.id WHERE c.id = ?', 
            [result.insertId]
        );
        return newComment;
    },

    toggleLike: async (commentId, userId) => {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            const [[like]] = await connection.query('SELECT id FROM comment_likes WHERE user_id = ? AND comment_id = ?', [userId, commentId]);
            
            let liked = false;
            if (like) {
                await connection.query('DELETE FROM comment_likes WHERE id = ?', [like.id]);
                await connection.query('UPDATE comments SET like_count = GREATEST(0, like_count - 1) WHERE id = ?', [commentId]);
                liked = false;
            } else {
                await connection.query('INSERT INTO comment_likes (user_id, comment_id) VALUES (?, ?)', [userId, commentId]);
                await connection.query('UPDATE comments SET like_count = like_count + 1 WHERE id = ?', [commentId]);
                liked = true;
            }
            
            await connection.commit();
            return { liked };
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    },

    deleteById: async (commentId) => {
        const [result] = await pool.query('DELETE FROM comments WHERE id = ?', [commentId]);
        return result.affectedRows;
    }
};

module.exports = Comment;