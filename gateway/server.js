require('dotenv').config();
const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet()); 

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Muitas requisições vindas deste IP. Tente novamente mais tarde.' },
  standardHeaders: true, 
  legacyHeaders: false,
});

app.use(limiter);

app.use('/api/auth', createProxyMiddleware({
  target: process.env.AUTH_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: { '^/api/auth': '/auth' },
  onProxyRes: (proxyRes, req, res) => {
    delete proxyRes.headers['x-powered-by'];
  }
}));

app.use('/api/products', createProxyMiddleware({
  target: process.env.PRODUCT_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: { '^/api/products': '/products' },
  onProxyRes: (proxyRes, req, res) => {
    delete proxyRes.headers['x-powered-by'];
  }
}));

app.use((err, req, res, next) => {
  res.status(502).json({ error: 'Serviço temporariamente indisponível (Bad Gateway)' });
});

app.listen(PORT, () => {
  console.log(`[GATEWAY SEGURO] Rodando na porta ${PORT}`);
  console.log(`Limites de taxa ativos: 100 req / 15min`);
});