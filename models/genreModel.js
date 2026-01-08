const pool = require('../config/database');

const Genre = {
    findAll: async () => {
        const [genres] = await pool.query('SELECT id, name FROM genres ORDER BY name ASC');
        return genres;
    },

    findByName: async (name) => {
        const [[genre]] = await pool.query('SELECT * FROM genres WHERE name = ?', [name]);
        return genre;
    },

    findById: async (id) => {
        const [[genre]] = await pool.query('SELECT * FROM genres WHERE id = ?', [id]);
        return genre;
    },

    create: async (name) => {
        const [result] = await pool.query('INSERT INTO genres (name) VALUES (?)', [name.trim()]);
        return result.insertId;
    }
};

module.exports = Genre;