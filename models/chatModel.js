const pool = require('../config/database');

const Chat = {
    // Create a new chat message and return it with user info
    create: async (userId, content) => {
        const insertSql = 'INSERT INTO chat_messages (user_id, content) VALUES (?, ?)';
        const [result] = await pool.query(insertSql, [userId, content]);
        const newMessageId = result.insertId;

        const selectSql = `
            SELECT 
                cm.id, cm.content, cm.created_at,
                u.id as user_id, u.display_name, u.avatar, u.level, u.role, u.vip_status, u.interaction_points_all_time
            FROM chat_messages cm
            JOIN users u ON cm.user_id = u.id
            WHERE cm.id = ?
        `;
        const [[newMessage]] = await pool.query(selectSql, [newMessageId]);
        return newMessage;
    },

    // Get a page of historical messages
    getHistory: async (limit = 25, offset = 0) => {
        const sql = `
            SELECT 
                cm.id, cm.content, cm.created_at,
                u.id as user_id, u.display_name, u.avatar, u.level, u.role, u.vip_status, u.interaction_points_all_time
            FROM chat_messages cm
            JOIN users u ON cm.user_id = u.id
            ORDER BY cm.created_at DESC
            LIMIT ? OFFSET ?
        `;
        const [messages] = await pool.query(sql, [limit, offset]);
        return messages.reverse(); // Reverse to show oldest first
    }
};

module.exports = Chat;