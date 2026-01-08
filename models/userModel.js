const pool = require('../config/database');
const fs = require('fs');
const path = require('path');

const User = {
    findById: async (id, includePassword = false) => {
        const fields = includePassword 
            ? '*' 
            : 'id, username, email, display_name, role, avatar, level, total_exp, exp_to_next_level, vip_status, coins, interaction_points_all_time, interaction_points_week, interaction_points_month, created_at';
        const [[user]] = await pool.query(`SELECT ${fields} FROM users WHERE id = ?`, [id]);
        return user;
    },

    findByUsername: async (username) => {
        const [[user]] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
        return user;
    },

    findByUsernameOrEmail: async (username, email) => {
        const [users] = await pool.query('SELECT * FROM users WHERE username = ? OR email = ?', [username, email]);
        return users;
    },

    create: async (username, displayName, email, passwordHash) => {
        const [result] = await pool.query(
            'INSERT INTO users (username, display_name, email, password_hash) VALUES (?, ?, ?, ?)',
            [username, displayName, email, passwordHash]
        );
        return result.insertId;
    },

    updateProfile: async (userId, displayName, newAvatarPath = null) => {
        const [[currentUser]] = await pool.query('SELECT avatar FROM users WHERE id = ?', [userId]);
        
        let finalAvatarPath = currentUser.avatar;
        if (newAvatarPath) {
            finalAvatarPath = newAvatarPath;
            if (currentUser && currentUser.avatar && currentUser.avatar.startsWith('uploads')) {
                const oldPath = path.join(__dirname, '..', 'public', currentUser.avatar);
                fs.unlink(oldPath, (err) => {
                    if (err) console.error("Lỗi khi xoá avatar cũ:", err);
                });
            }
        }
        
        await pool.query('UPDATE users SET display_name = ?, avatar = ? WHERE id = ?', [displayName, finalAvatarPath, userId]);
        
        return await User.findById(userId);
    },

    updatePassword: async (userId, passwordHash) => {
        await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, userId]);
    },
    
    addInteractionPoints: async (userId, points) => {
        if (!userId || !points) return;
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();

            const interactionQuery = `
                UPDATE users SET 
                    interaction_points_all_time = interaction_points_all_time + ?,
                    interaction_points_week = interaction_points_week + ?,
                    interaction_points_month = interaction_points_month + ?
                WHERE id = ?
            `;
            await connection.query(interactionQuery, [points, points, points, userId]);

            const expGained = points * 2;
            await connection.query('UPDATE users SET total_exp = total_exp + ? WHERE id = ?', [expGained, userId]);

            let continueChecking = true;
            while (continueChecking) {
                const [[user]] = await connection.query('SELECT level, total_exp, exp_to_next_level FROM users WHERE id = ? FOR UPDATE', [userId]);
                
                if (user && user.total_exp >= user.exp_to_next_level) {
                    const newLevel = user.level + 1;
                    const nextExpTarget = user.exp_to_next_level + 75;

                    await connection.query('UPDATE users SET level = ?, exp_to_next_level = ? WHERE id = ?', [newLevel, nextExpTarget, userId]);
                } else {
                    continueChecking = false;
                }
            }

            await connection.commit();
        } catch (error) {
            await connection.rollback();
            console.error("Lỗi khi cộng điểm tương tác và xử lý level:", error);
            throw error;
        } finally {
            connection.release();
        }
    },

    getFavorites: async (userId) => {
        const sql = `
            SELECT 
                s.id, s.title, s.cover_image, s.status, s.views, 
                s.rating_total_points, s.rating_vote_count, s.updated_at
            FROM stories s
            JOIN user_favorites uf ON s.id = uf.story_id
            WHERE uf.user_id = ?
            ORDER BY uf.created_at DESC
        `;
        const [stories] = await pool.query(sql, [userId]);
        return stories;
    },

    toggleFavorite: async (userId, storyId) => {
        const [[existing]] = await pool.query('SELECT id FROM user_favorites WHERE user_id = ? AND story_id = ?', [userId, storyId]);
        if (existing) {
            await pool.query('DELETE FROM user_favorites WHERE id = ?', [existing.id]);
            return { favorited: false, message: 'Đã xóa khỏi danh sách yêu thích.' };
        } else {
            await pool.query('INSERT INTO user_favorites (user_id, story_id) VALUES (?, ?)', [userId, storyId]);
            return { favorited: true, message: 'Đã thêm vào danh sách yêu thích.' };
        }
    },

    getReadingHistory: async (userId) => {
        const sql = `
            SELECT 
                s.id, s.title, s.cover_image, s.status, s.views, 
                s.rating_total_points, s.rating_vote_count,
                h.last_read_at,
                c.id AS last_read_chapter_id,
                c.title AS last_read_chapter_title
            FROM stories s
            JOIN user_reading_history h ON s.id = h.story_id
            JOIN chapters c ON h.last_read_chapter_id = c.id
            WHERE h.user_id = ?
            ORDER BY h.last_read_at DESC
        `;
        const [history] = await pool.query(sql, [userId]);
        return history;
    },

    logReadingHistory: async (userId, storyId, chapterId) => {
        const sql = `
            INSERT INTO user_reading_history (user_id, story_id, last_read_chapter_id)
            VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE
                last_read_chapter_id = VALUES(last_read_chapter_id),
                last_read_at = CURRENT_TIMESTAMP
        `;
        await pool.query(sql, [userId, storyId, chapterId]);
    },

    incrementMessageCount: async (userId) => {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            
            // Increment message count
            await connection.query('UPDATE users SET chat_message_count = chat_message_count + 1 WHERE id = ?', [userId]);
            
            // Check if it's the 5th message to award points
            const [[user]] = await connection.query('SELECT chat_message_count FROM users WHERE id = ?', [userId]);
            
            if (user && user.chat_message_count > 0 && user.chat_message_count % 5 === 0) {
                // Since this is already in a transaction, we call the core logic directly
                // to avoid nested transactions.
                const points = 2;
                const expGained = points * 2;
                await connection.query('UPDATE users SET interaction_points_all_time = interaction_points_all_time + ?, interaction_points_week = interaction_points_week + ?, interaction_points_month = interaction_points_month + ?, total_exp = total_exp + ? WHERE id = ?', [points, points, points, expGained, userId]);
                // Here you could also re-check for level up if needed, but the main `addInteractionPoints` handles that.
            }
            
            await connection.commit();
        } catch (error) {
            await connection.rollback();
            console.error("Error incrementing message count:", error);
            throw error;
        } finally {
            connection.release();
        }
    }
};

module.exports = User;