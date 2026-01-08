const pool = require('../config/database');

const Payment = {
    processSuccessfulPayment: async (userId, amount, transactionCode) => {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();

            await connection.query('UPDATE users SET coins = coins + ? WHERE id = ?', [amount, userId]);
            
            await connection.query(
                'INSERT INTO payment_history (user_id, amount, method, transaction_code, status) VALUES (?, ?, ?, ?, ?)',
                [userId, amount, 'Chuyển khoản Ngân hàng', transactionCode, 'Completed']
            );

            const [[updatedUser]] = await connection.query('SELECT coins FROM users WHERE id = ?', [userId]);
            
            await connection.commit();
            return updatedUser.coins;
        } catch (dbError) {
            await connection.rollback();
            console.error("Lỗi transaction khi nạp tiền:", dbError);
            throw new Error('Lỗi khi xử lý giao dịch trong cơ sở dữ liệu.');
        } finally {
            connection.release();
        }
    },

    getHistoryByUserId: async (userId, limit, offset) => {
        const [history] = await pool.query(
            'SELECT id, method, amount, status, created_at FROM payment_history WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?',
            [userId, limit, offset]
        );
        return history;
    },

    countHistoryByUserId: async (userId) => {
        const [[{ total }]] = await pool.query('SELECT COUNT(*) as total FROM payment_history WHERE user_id = ?', [userId]);
        return total;
    }
};

module.exports = Payment;