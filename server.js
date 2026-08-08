/**
 * Proxy mínimo para a API da QualP + servidor estático do index.html.
 *
 * Por que ele existe: a API da QualP não envia os cabeçalhos CORS que o navegador
 * exige para chamadas feitas direto de uma página. Quando isso acontece, o front
 * (index.html) detecta a falha e repete a requisição por aqui — o Node não tem
 * restrição de CORS, então a chamada passa normalmente.
 *
 * Como usar:
 *   npm install
 *   npm start
 *   abra http://localhost:3000
 *
 * O token NÃO fica neste arquivo: ele é digitado na tela de configurações do
 * front, guardado no localStorage do navegador e repassado a cada requisição
 * no cabeçalho Access-Token. Este proxy apenas encaminha esse cabeçalho.
 */

const express = require('express');
const path = require('path');

const app = express();
const PORTA = process.env.PORT || 3000;
const API_BASE = 'https://api.qualp.com.br';

// Corpo JSON (as rotas com muitas paradas podem ficar grandes)
app.use(express.json({ limit: '2mb' }));

// Libera o CORS para o caso de o index.html ser aberto de outra origem
// (file://, Live Server, outra porta…).
app.use((req, res, proximo) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Access-Token');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);  // preflight
  proximo();
});

// Serve o index.html e demais arquivos da pasta
app.use(express.static(__dirname));

/**
 * Encaminha tudo que chegar em /api/... para https://api.qualp.com.br/...
 * Ex.: POST /api/rotas/v4 → POST https://api.qualp.com.br/rotas/v4
 *
 * Usamos app.use('/api', ...) em vez de um curinga na rota porque a sintaxe de
 * curinga mudou entre o Express 4 e o 5; assim o código funciona nos dois.
 */
app.use('/api', async (req, res) => {
  const token = req.get('Access-Token');
  if (!token) {
    return res.status(401).json({
      message: 'Cabeçalho Access-Token ausente. Configure o token na tela do aplicativo.',
      status: 401,
    });
  }

  // req.url já vem sem o prefixo /api quando se usa app.use
  const destino = API_BASE + req.url;

  try {
    const resposta = await fetch(destino, {
      method: 'POST',
      headers: {
        'Access-Token': token,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(req.body ?? {}),
    });

    const texto = await resposta.text();
    console.log(`${resposta.status}  POST ${destino}`);

    // Repassa status e corpo exatamente como vieram, para o front conseguir
    // tratar 401/422/500 com as mensagens específicas da QualP.
    res.status(resposta.status);
    res.type(resposta.headers.get('content-type') || 'application/json');
    res.send(texto);
  } catch (erro) {
    console.error('Falha ao contatar a API da QualP:', erro.message);
    res.status(502).json({
      message: 'O proxy não conseguiu contatar a API da QualP: ' + erro.message,
      status: 502,
    });
  }
});

app.listen(PORTA, () => {
  console.log(`\n  Roteirizador QualP rodando em  http://localhost:${PORTA}`);
  console.log(`  Proxy da API disponível em     http://localhost:${PORTA}/api/rotas/v4\n`);
});
