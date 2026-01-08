const pool = require('../config/database');
const fs = require('fs');
const path = require('path');

const Story = {
    findNew: async (limit, offset) => {
        const [stories] = await pool.query('SELECT id, title, cover_image, status, updated_at, views, rating_total_points, rating_vote_count, chapter_fee FROM stories ORDER BY updated_at DESC LIMIT ? OFFSET ?', [limit, offset]);
        return stories;
    },

    countAll: async () => {
        const [[{total}]] = await pool.query('SELECT COUNT(*) as total FROM stories');
        return total;
    },

    findRecommended: async (limit) => {
        const [stories] = await pool.query('SELECT id, title, cover_image, status, updated_at, views, rating_total_points, rating_vote_count, chapter_fee FROM stories ORDER BY views DESC LIMIT ?', [limit]);
        return stories;
    },

    findTopWeekly: async (limit) => {
        const [stories] = await pool.query('SELECT id, title, cover_image, status, views, rating_total_points, rating_vote_count, updated_at FROM stories ORDER BY views DESC LIMIT ?', [limit]);
        return stories;
    },
    
    filterByGenres: async (genreList) => {
        const whereClauses = genreList.map(() => 'FIND_IN_SET(?, REPLACE(genre, ", ", ","))').join(' AND ');
        const sql = `
            SELECT id, title, author, cover_image, status, views, rating_total_points, rating_vote_count, updated_at 
            FROM stories 
            WHERE ${whereClauses}
            ORDER BY updated_at DESC
        `;
        const [stories] = await pool.query(sql, genreList);
        return stories;
    },

    search: async (query, limit) => {
        const sql = 'SELECT id, title, author, synopsis, cover_image, status, chapter_fee, full_purchase_fee, views FROM stories WHERE LOWER(title) LIKE ? OR LOWER(genre) LIKE ? LIMIT ?';
        const [stories] = await pool.query(sql, [query, query, limit]);
        return stories;
    },

    findById: async (id) => {
        const [[story]] = await pool.query('SELECT id, title, author, synopsis, cover_image, genre, status, views, chapter_fee, full_purchase_fee, rating_total_points, rating_vote_count, author_id FROM stories WHERE id = ?', [id]);
        return story;
    },

    getChaptersByStoryId: async (storyId, limit = null) => {
        let sql = 'SELECT id, chapter_number, title as name, is_premium FROM chapters WHERE story_id = ? ORDER BY chapter_number DESC';
        if (limit) {
            sql += ` LIMIT ${limit}`;
        }
        const [chapters] = await pool.query(sql, [storyId]);
        return chapters;
    },
    
    isFavorited: async (userId, storyId) => {
        if (!userId) return false;
        const [[favorite]] = await pool.query('SELECT id FROM user_favorites WHERE user_id = ? AND story_id = ?', [userId, storyId]);
        return !!favorite;
    },
    
    rate: async (storyId, userId, rating) => {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            const [[existingRating]] = await connection.query('SELECT rating FROM story_ratings WHERE user_id = ? AND story_id = ?', [userId, storyId]);
            
            if (existingRating) {
                // Chỉ cập nhật, không cộng điểm
                const oldRating = existingRating.rating;
                await connection.query('UPDATE story_ratings SET rating = ? WHERE user_id = ? AND story_id = ?', [rating, userId, storyId]);
                await connection.query('UPDATE stories SET rating_total_points = rating_total_points - ? + ? WHERE id = ?', [oldRating, rating, storyId]);
            } else {
                // Đánh giá lần đầu, cộng điểm
                await connection.query('INSERT INTO story_ratings (user_id, story_id, rating) VALUES (?, ?, ?)', [userId, storyId, rating]);
                await connection.query('UPDATE stories SET rating_total_points = rating_total_points + ?, rating_vote_count = rating_vote_count + 1 WHERE id = ?', [rating, storyId]);
                
                // Sử dụng hàm từ User model
                await User.addInteractionPoints(userId, 3);
            }
            
            const [[updatedStory]] = await connection.query('SELECT rating_total_points, rating_vote_count FROM stories WHERE id = ?', [storyId]);
            await connection.commit();
            return updatedStory;
        } catch (error) {
            await connection.rollback();
            // Ném lỗi ra ngoài để controller có thể bắt
            if (error.code !== 'ER_DUP_ENTRY') { // Bỏ qua lỗi transaction nếu lỗi là do addInteractionPoints
               throw error;
            }
        } finally {
            connection.release();
        }
    },
    
    purchaseFull: async (storyId, userId) => {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();

            const [[story]] = await connection.query('SELECT full_purchase_fee, author_id FROM stories WHERE id = ? FOR UPDATE', [storyId]);
            if (!story || !story.full_purchase_fee || story.full_purchase_fee <= 0) {
                throw new Error('Truyện này không bán trọn bộ.');
            }

            const [[existingPurchase]] = await connection.query('SELECT id FROM user_full_story_purchases WHERE user_id = ? AND story_id = ?', [userId, storyId]);
            if (existingPurchase) {
                throw new Error('Bạn đã mua trọn bộ truyện này rồi.');
            }

            const [[user]] = await connection.query('SELECT coins FROM users WHERE id = ? FOR UPDATE', [userId]);
            if (user.coins < story.full_purchase_fee) {
                throw new Error('Bạn không đủ Coin để thực hiện giao dịch này.');
            }

            await connection.query('UPDATE users SET coins = coins - ? WHERE id = ?', [story.full_purchase_fee, userId]);
            if (story.author_id) {
                await connection.query('UPDATE users SET coins = coins + ? WHERE id = ?', [story.full_purchase_fee, story.author_id]);
            }
            await connection.query('INSERT INTO user_full_story_purchases (user_id, story_id, amount_paid) VALUES (?, ?, ?)', [userId, storyId, story.full_purchase_fee]);

            const [[updatedUser]] = await connection.query('SELECT coins FROM users WHERE id = ?', [userId]);

            await connection.commit();
            return updatedUser.coins;
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    },

    create: async (storyData, chapterData, filePaths) => {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            
            const [storyResult] = await connection.query(
                'INSERT INTO stories (title, author, synopsis, genre, cover_image, author_id, views, status, chapter_fee, full_purchase_fee) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [storyData.title, storyData.author, storyData.synopsis, storyData.genre, filePaths.cover, storyData.author_id, storyData.views, storyData.status, storyData.chapter_fee, storyData.full_purchase_fee]
            );
            const newStoryId = storyResult.insertId;

            if (filePaths.chapter && chapterData.content) {
                 await connection.query(
                    'INSERT INTO chapters (story_id, chapter_number, title, content, file_path, views, is_premium) VALUES (?, ?, ?, ?, ?, ?, ?)',
                    [newStoryId, 1, `Chương 1`, chapterData.content, filePaths.chapter, 0, false] // Chapter đầu tiên mặc định
                );
            }

            await connection.commit();
            return newStoryId;
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    },
    
    update: async (storyId, data, newCoverPath) => {
        const [[currentStory]] = await pool.query('SELECT cover_image, views FROM stories WHERE id = ?', [storyId]);
        let cover_image = newCoverPath || currentStory.cover_image;
        
        if (newCoverPath && currentStory && currentStory.cover_image && currentStory.cover_image.startsWith('uploads')) {
            const oldPath = path.join(__dirname, '..', 'public', currentStory.cover_image);
            if (fs.existsSync(oldPath)) {
                fs.unlink(oldPath, (err) => {
                    if (err) console.error("Lỗi khi xoá bìa truyện cũ:", err);
                });
            }
        }
        
        await pool.query(
            'UPDATE stories SET title = ?, author = ?, synopsis = ?, cover_image = ?, chapter_fee = ?, full_purchase_fee = ?, status = ?, views = ? WHERE id = ?',
            [data.title, data.author, data.synopsis, cover_image, data.chapter_fee, data.full_purchase_fee, data.status, data.views, storyId]
        );
        
        const [[updatedStory]] = await pool.query('SELECT * FROM stories WHERE id = ?', [storyId]);
        return updatedStory;
    },

    updateOnNewChapter: async (storyId) => {
        await pool.query('UPDATE stories SET updated_at = NOW() WHERE id = ?', [storyId]);
    },

    checkFullPurchase: async (userId, storyId) => {
        const [[purchase]] = await pool.query('SELECT id FROM user_full_story_purchases WHERE user_id = ? AND story_id = ?', [userId, storyId]);
        return purchase;
    },

    checkChapterPurchase: async (userId, storyId, chapterId) => {
        const [[purchase]] = await pool.query('SELECT id FROM user_chapter_purchases WHERE user_id = ? AND story_id = ? AND chapter_id = ?', [userId, storyId, chapterId]);
        return purchase;
    },

    findRelatedByGenre: async (genre, currentStoryId, limit) => {
        const sql = `
            SELECT id, title, cover_image 
            FROM stories 
            WHERE FIND_IN_SET(?, REPLACE(genre, ', ', ',')) AND id != ? 
            ORDER BY RAND() 
            LIMIT ?
        `;
        const [stories] = await pool.query(sql, [genre, currentStoryId, limit]);
        return stories;
    },
};

module.exports = Story;