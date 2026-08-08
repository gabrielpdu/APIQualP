# Roteirizador QualP — API v4

Aplicação web simples (HTML + CSS + JavaScript puro) que consome a
[API de roteirização da QualP](https://api.qualp.com.br) na versão 4: calcula rotas,
lista praças de pedágio, estima combustível, consulta a tabela de frete mínimo da ANTT
e desenha tudo em um mapa OpenStreetMap.

Sem framework e sem build: o front inteiro é o arquivo `index.html`. A única
dependência externa é o [Leaflet](https://leafletjs.com) carregado por CDN, que
desenha o mapa — ou seja, o mapa precisa de internet, mas não de chave de API.

## O que ele faz

- **Rota com várias paradas** — origem, destino e quantas paradas intermediárias você quiser
- **Veículo configurável** — caminhão, carro, ônibus ou moto; número de eixos, consumo (km/l),
  preço do combustível e velocidade máxima
- **Pedágios** — praça, concessionária, rodovia/km, município e tarifa para os eixos escolhidos,
  com total e coluna de valor com tag quando a API devolve
- **Custos** — combustível (litros × preço) e custo total da viagem
- **Tabela frete ANTT** — frete mínimo e carga/descarga por tipo de carga e tipo de tabela (A–D),
  com data retroativa para consultar resoluções antigas e link para a norma oficial
- **Rotas alternativas** — comparação lado a lado de distância, tempo e pedágio, clicável para trocar
- **Mapa** — traçado da rota, origem, paradas, destino, pedágios e balanças de pesagem
- **Histórico** — últimas 15 consultas salvas no navegador, com recarregar e exportar CSV

## Como obter o token da QualP

1. Acesse [qualp.com.br](https://qualp.com.br) e entre na sua conta
2. No painel, abra a área de **API / Integrações**
3. Copie o **Access-Token** da sua assinatura

O token é pessoal e cada consulta consome créditos do seu plano. Quatro opções
dependem de plano superior e aparecem marcadas com um selo em *Opções avançadas*:
otimizar a ordem das paradas e evitar locais cadastrados (Gold), rotograma e UFs
percorridas (Silver ou Gold). No plano Bronze elas são ignoradas pela API.

**O token não fica no código.** Ele é digitado em *⚙ Configurações*, salvo no
`localStorage` do seu navegador e enviado apenas para a API da QualP (ou para o
proxy local, se você usar). Para removê-lo, use o botão *Apagar token*.

## Como rodar

### Opção 1 — abrir direto (mais simples)

Dê um duplo clique em `index.html`. Cole o token em *⚙ Configurações* e use.

A API da QualP **libera CORS** para chamadas de navegador (testado: a requisição
direta chega até a API e volta com resposta normal), então na maioria dos casos
isso já basta. Se o seu ambiente bloquear mesmo assim, a aplicação detecta a falha
e passa a usar o proxy automaticamente — para isso, siga a opção 2.

### Opção 2 — com o proxy (fallback de CORS)

Requer [Node.js](https://nodejs.org) 18 ou superior.

```bash
npm install
```

```bash
npm start
```

Depois abra <http://localhost:3000>. O `server.js` serve o `index.html` e encaminha
tudo que chega em `/api/...` para `https://api.qualp.com.br/...`, repassando o
cabeçalho `Access-Token` que o front envia.

Em *⚙ Configurações* você escolhe como chamar a API:

| Modo | Comportamento |
|---|---|
| Automático (padrão) | Tenta direto do navegador; se o CORS bloquear, repete pelo proxy |
| Sempre direto | Só chamadas diretas do navegador |
| Sempre pelo proxy | Todas as chamadas passam pelo `server.js` |

## Endpoints usados

Conforme a especificação oficial em [docs.qualp.com.br](https://docs.qualp.com.br)
(uma cópia da spec OpenAPI está em `api-docs.json` neste repositório).

| Endpoint | Uso |
|---|---|
| `POST /rotas/v4` | Cálculo da rota, pedágios, balanças, polilinha e consumo |
| `POST /tabela-frete/v1` | Frete mínimo e carga/descarga da ANTT |

Autenticação nos dois: cabeçalho `Access-Token`, com `Content-Type: application/json`
e `Accept: application/json`.

A API tem ainda um `POST /tabela-frete/v1/antt-resolution` só para consultar a
resolução vigente numa data. Ele **não é usado aqui** porque a resposta de
`/tabela-frete/v1` já devolve a resolução aplicada no campo `antt_resolution` —
seria uma chamada a mais consumindo crédito para obter o mesmo dado.

### Detalhes da integração que valem lembrar

- A resposta de `/rotas/v4` usa **chaves em português**: `distancia`, `duracao`,
  `pedagios`, `balancas`, `tabela_frete`, `polilinha_codificada`.
- A **polilinha usa precisão 6** (roteirizador QualP/OSRM), não 5 como a do Google.
- Com `alternative_routes > 0`, a resposta vem em um array `rotas`, onde o índice 0
  é a rota principal.
- `tarifa` é um objeto indexado pelo número de eixos — ex.: `{ "3": 13.5 }`.
- As duas datas retroativas usam **formatos diferentes**: pedágio em `dd/mm/aaaa`
  (`config.tolls.retroactive_date`) e tabela de frete em `aaaa-mm-dd`.
- As praças de pedágio nem sempre trazem coordenadas; o mapa só cria o marcador
  quando `lat`/`lng` vêm na resposta.

## Erros tratados

| Código | Significado na tela |
|---|---|
| 401 | Token inválido/ausente, conta sem créditos, inativa ou plano expirado |
| 413 | Requisição grande demais — reduza o número de paradas |
| 422 | Endereço/CEP não encontrado, eixos inválidos ou rota impossível |
| 500 / 503 | Erro interno ou manutenção da API |
| CORS | Chamada bloqueada pelo navegador — orienta a subir o proxy |

## Arquivos

```
index.html            aplicação completa (interface + integração com a API)
server.js             proxy opcional em Node/Express + servidor estático
package.json          dependência do proxy (express)
api-docs.json         especificação OpenAPI da API QualP
.claude/launch.json   atalho para subir o servidor pelo Claude Code
```
