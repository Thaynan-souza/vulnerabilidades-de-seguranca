const express = require('express');
const axios = require('axios');
const db = require('../db');
const router = express.Router();
require('dotenv').config();

const verifyToken = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
        return res.status(401).json({ error: 'Token não fornecido' });
    }
    const token = authHeader.split(' ')[1];
    try {
        const response = await axios.post(`${process.env.AUTH_SERVICE_URL}/auth/verify`, { token });
        if (response.data.valid) {
            req.user = response.data.user; 
            next();
        } else {
            res.status(401).json({ error: 'Sessão inválida' });
        }
    } catch (err) {
        res.status(401).json({ error: 'Falha na autenticação do serviço' });
    }
};

router.get('/', verifyToken, async (req, res) => {
    try {
        const [rows] = await db.execute('SELECT * FROM products WHERE user_id = ?', [req.user.id]);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: 'Erro ao listar produtos' });
    }
});

router.get('/:id', verifyToken, async (req, res) => {
    const { id } = req.params;
    try {
        const [rows] = await db.execute(
            'SELECT * FROM products WHERE id = ? AND user_id = ?', 
            [id, req.user.id]
        );
        if (rows.length === 0) {
            return res.status(404).json({ error: 'Produto não encontrado ou acesso negado' });
        }
        res.json(rows[0]);
    } catch (err) {
        res.status(500).json({ error: 'Erro ao buscar produto' });
    }
});

router.post('/', verifyToken, async (req, res) => {
    const { name, price } = req.body;
    const userId = req.user.id; 

    if (!name || !price) {
        return res.status(400).json({ error: 'Dados incompletos' });
    }
    try {
        const [result] = await db.execute(
            'INSERT INTO products (name, price, user_id) VALUES (?, ?, ?)',
            [name, price, userId]
        );
        res.status(201).json({ id: result.insertId, name, price, userId });
    } catch (err) {
        res.status(500).json({ error: 'Erro ao salvar produto' });
    }
});

router.put('/:id', verifyToken, async (req, res) => {
    const { id } = req.params;
    const { name, price } = req.body;
    try {
        const [result] = await db.execute(
            'UPDATE products SET name = ?, price = ? WHERE id = ? AND user_id = ?',
            [name, price, id, req.user.id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Produto não encontrado ou sem permissão' });
        }
        res.json({ message: 'Produto atualizado com sucesso' });
    } catch (err) {
        res.status(500).json({ error: 'Erro ao atualizar' });
    }
});

router.delete('/:id', verifyToken, async (req, res) => {
    const { id } = req.params;
    try {
        const [result] = await db.execute(
            'DELETE FROM products WHERE id = ? AND user_id = ?', 
            [id, req.user.id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Produto não encontrado ou sem permissão' });
        }
        res.status(204).send();
    } catch (err) {
        res.status(500).json({ error: 'Erro ao excluir' });
    }
});

router.get('/internal/debug', verifyToken, async (req, res) => {
    try {
        const [products] = await db.execute('SELECT * FROM products WHERE user_id = ?', [req.user.id]);
        res.json({
            message: 'Acesso restrito ao seu inventário técnico',
            total_your_products: products.length,
            server_time: new Date().toISOString()
        });
    } catch (err) {
        res.status(500).json({ error: 'Erro interno' });
    }
});

module.exports = router;