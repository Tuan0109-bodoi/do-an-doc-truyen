const cron = require('node-cron');
const pool = require('../config/database');

const weeklyResetJob = cron.schedule('0 0 * * 0', async () => { 
    console.log('Running weekly interaction reset job...');
    try {
        await pool.query('UPDATE users SET interaction_points_week = 0');
        console.log(`Reset weekly points for all users.`);
    } catch (error) {
        console.error('Error in weekly reset cron job:', error);
    }
}, {
    scheduled: false // Không tự động chạy khi khởi tạo
});

const monthlyResetJob = cron.schedule('0 0 1 * *', async () => { 
    console.log('Running monthly interaction reset job...');
    try {
        await pool.query('UPDATE users SET interaction_points_month = 0');
        console.log(`Reset monthly points for all users.`);
    } catch (error) {
        console.error('Error in monthly reset cron job:', error);
    }
}, {
    scheduled: false // Không tự động chạy khi khởi tạo
});

const start = () => {
    weeklyResetJob.start();
    monthlyResetJob.start();
    console.log('🕒 Scheduled jobs for interaction points are active.');
};

module.exports = { start };