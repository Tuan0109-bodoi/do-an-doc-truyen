const pool = require('../config/database');

const Chapter = {
    findById: async (chapterId) => {
        const [[chapter]] = await pool.query('SELECT * FROM chapters WHERE id = ?', [chapterId]);
        return chapter;
    },

    findStoryByChapterId: async (chapterId) => {
        const [[story]] = await pool.query('SELECT s.* FROM stories s JOIN chapters c ON s.id = c.story_id WHERE c.id = ?', [chapterId]);
        return story;
    },

    findAllByStoryId: async (storyId) => {
        const [chapters] = await pool.query('SELECT id, chapter_number, title, is_premium FROM chapters WHERE story_id = ? ORDER BY chapter_number ASC', [storyId]);
        return chapters;
    },

    findLastByStoryId: async (storyId) => {
        const [[lastChapter]] = await pool.query('SELECT chapter_number FROM chapters WHERE story_id = ? ORDER BY chapter_number DESC LIMIT 1', [storyId]);
        return lastChapter;
    },
    
    incrementViews: async (chapterId) => {
        await pool.query('UPDATE chapters SET views = views + 1 WHERE id = ?', [chapterId]);
        const [[chapter]] = await pool.query('SELECT story_id FROM chapters WHERE id = ?', [chapterId]);
        if (chapter) {
            await pool.query('UPDATE stories SET views = views + 1 WHERE id = ?', [chapter.story_id]);
        }
    },

    create: async (storyId, chapterNumber, title, content, filePath, views, isPremium) => {
        const sql = 'INSERT INTO chapters (story_id, chapter_number, title, content, file_path, views, is_premium) VALUES (?, ?, ?, ?, ?, ?, ?)';
        const [result] = await pool.query(sql, [storyId, chapterNumber, title, content, filePath, views, isPremium]);
        return result.insertId;
    },

    createBatch: async (storyId, chaptersData) => {
        if (!chaptersData || chaptersData.length === 0) {
            return;
        }
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();

            const sql = 'INSERT INTO chapters (story_id, chapter_number, title, content, file_path, views, is_premium) VALUES ?';
            const values = chaptersData.map(c => [storyId, c.chapter_number, c.title, c.content, c.file_path, c.views, c.is_premium]);
            
            await connection.query(sql, [values]);

            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    },
    
    purchase: async (userId, chapterId) => {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();

            const [[chapter]] = await connection.query('SELECT story_id, is_premium FROM chapters WHERE id = ? FOR UPDATE', [chapterId]);
            if (!chapter || !chapter.is_premium) {
                await connection.rollback();
                throw new Error('Chương này không phải là chương thu phí.');
            }

            const [[story]] = await connection.query('SELECT chapter_fee, author_id FROM stories WHERE id = ? FOR UPDATE', [chapter.story_id]);
            
            const [[existingPurchase]] = await connection.query('SELECT id FROM user_chapter_purchases WHERE user_id = ? AND chapter_id = ?', [userId, chapterId]);
            if (existingPurchase) {
                await connection.rollback();
                throw new Error('Bạn đã mua chương này rồi.');
            }

            const [[user]] = await connection.query('SELECT coins FROM users WHERE id = ? FOR UPDATE', [userId]);
            if (user.coins < story.chapter_fee) {
                await connection.rollback();
                throw new Error('Bạn không đủ Coin để thực hiện giao dịch này.');
            }

            await connection.query('UPDATE users SET coins = coins - ? WHERE id = ?', [story.chapter_fee, userId]);
            
            if (story.author_id) {
                await connection.query('UPDATE users SET coins = coins + ? WHERE id = ?', [story.chapter_fee, story.author_id]);
            }
            
            await connection.query('INSERT INTO user_chapter_purchases (user_id, chapter_id, story_id, amount_paid) VALUES (?, ?, ?, ?)', [userId, chapterId, chapter.story_id, story.chapter_fee]);

            const [[updatedUser]] = await connection.query('SELECT coins FROM users WHERE id = ?', [userId]);
            
            await connection.commit();
            
            return {
                message: `Mua thành công chương truyện!`,
                newBalance: updatedUser.coins
            };

        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }
};

module.exports = Chapter;