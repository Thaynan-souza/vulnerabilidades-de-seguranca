const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');
const router = express.Router();
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET === 'jwt_secret_fraca') {
    console.error("ERRO CRÍTICO: JWT_SECRET ausente ou insegura no .env");
    process.exit(1); 
}

// Registro
router.post('/register', async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
        return res.status(400).json({ error: 'Usuário e senha obrigatórios' });
    }
    try {
        const hashed = await bcrypt.hash(password, 12);
        const [result] = await db.execute(
            'INSERT INTO users (username, password) VALUES (?, ?)',
            [username, hashed]
        );
        res.status(201).json({ id: result.insertId, username });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: 'Erro ao processar o registro' }); 
        }
        res.status(500).json({ error: 'Erro interno do servidor' });
    }
});

router.post('/login', async (req, res) => {
    const { username, password } = req.body;
    const genericError = 'Usuário ou senha incorretos'; 

    try {
        const [rows] = await db.execute('SELECT * FROM users WHERE username = ?', [username]);
        
        if (rows.length === 0) {
            return res.status(401).json({ error: genericError });
        }

        const user = rows[0];
        const valid = await bcrypt.compare(password, user.password);

        if (!valid) {
            return res.status(401).json({ error: genericError });
        }

        const token = jwt.sign(
            { id: user.id, username: user.username },
            JWT_SECRET,
            { expiresIn: '1h' } 
        );

        res.json({ token });
    } catch (err) {
        res.status(500).json({ error: 'Erro ao processar autenticação' });
    }
});

router.post('/verify', async (req, res) => {
    const token = req.body.token;
    if (!token) {
        return res.status(401).json({ valid: false, error: 'Token não fornecido' });
    }
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        res.json({ valid: true, user: decoded });
    } catch (err) {
        res.status(401).json({ valid: false, error: 'Sessão inválida ou expirada' });
    }
});

module.exports = router;