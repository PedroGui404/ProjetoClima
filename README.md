# API de Agregação de Dados Climáticos e Geográficos

Projeto da disciplina **Técnicas de Integração de Sistemas (N703)**.

API REST que integra dados geográficos do IBGE e climáticos do Open-Meteo para fornecer informações sobre cidades brasileiras.

---

## Pré-requisitos

- [Node.js](https://nodejs.org/) v18 ou superior

---

## Como executar

```bash
# 1. Instalar dependências
npm install

# 2. Iniciar a API
npm start
```

A API ficará disponível em `http://localhost:3000`.

---

## Endpoints

### Health Check
```
GET /api/v1/health
```

### Clima por cidade
```
GET /api/v1/clima/{nome_cidade}
```
Exemplo: `GET /api/v1/clima/Fortaleza`

### Cidades por estado
```
GET /api/v1/cidades/{sigla_uf}?limite=10
```
Exemplo: `GET /api/v1/cidades/CE?limite=5`

---

## Executar testes

Com a API rodando, execute em outro terminal:

```bash
npm test
```

---

## Estrutura do projeto

```
/
├── README.md
├── INTEGRANTES.md
├── package.json
├── src/
│   └── server.js
├── tests/
│   └── run_tests.js
└── docs/
    └── postman_collection.json
```

---

## APIs externas utilizadas

- **IBGE Localidades** — dados geográficos dos municípios brasileiros
- **Open-Meteo Geocoding** — obtenção dinâmica de coordenadas por nome de cidade
- **Open-Meteo Forecast** — dados climáticos (temperatura mín/máx, condição do tempo)
