const express = require('express');
const cors = require('cors');
const axios = require('axios');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// ─────────────────────────────────────────────
// ENDPOINT 3: Health Check
// ─────────────────────────────────────────────
app.get('/api/v1/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    versao: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// ─────────────────────────────────────────────
// ENDPOINT 2: Listar cidades por estado
// ─────────────────────────────────────────────
app.get('/api/v1/cidades/:sigla_uf', async (req, res) => {
  const { sigla_uf } = req.params;
  const limite = parseInt(req.query.limite) || 10;

  // Validação: sigla deve ter exatamente 2 letras
  if (!/^[A-Za-z]{2}$/.test(sigla_uf)) {
    return res.status(400).json({
      erro: true,
      codigo: 'SIGLA_UF_INVALIDA',
      mensagem: 'A sigla do estado deve conter exatamente 2 letras',
      sigla_uf_informada: sigla_uf
    });
  }

  const uf = sigla_uf.toUpperCase();

  try {
    const response = await axios.get(
      `https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf}/municipios`,
      { timeout: 8000 }
    );

    if (!response.data || response.data.length === 0) {
      return res.status(404).json({
        erro: true,
        codigo: 'UF_NAO_ENCONTRADA',
        mensagem: 'Estado com a sigla informada não foi encontrado',
        sigla_uf_informada: uf
      });
    }

    const cidades = response.data
      .slice(0, limite)
      .map(cidade => ({ nome: cidade.nome }));

    return res.status(200).json({
      uf,
      quantidade_retornada: cidades.length,
      cidades,
      consultado_em: new Date().toISOString()
    });

  } catch (error) {
    if (error.response && error.response.status === 404) {
      return res.status(404).json({
        erro: true,
        codigo: 'UF_NAO_ENCONTRADA',
        mensagem: 'Estado com a sigla informada não foi encontrado',
        sigla_uf_informada: uf
      });
    }

    return res.status(503).json({
      erro: true,
      codigo: 'SERVICO_EXTERNO_INDISPONIVEL',
      mensagem: 'Não foi possível obter dados do serviço externo. Tente novamente em alguns instantes',
      servico: 'IBGE'
    });
  }
});

// ─────────────────────────────────────────────
// ENDPOINT 1: Clima por nome de cidade
// ─────────────────────────────────────────────
app.get('/api/v1/clima/:nome_cidade', async (req, res) => {
  const { nome_cidade } = req.params;

  // Validação: nome deve ter pelo menos 2 caracteres
  if (!nome_cidade || nome_cidade.trim().length < 2) {
    return res.status(400).json({
      erro: true,
      codigo: 'NOME_INVALIDO',
      mensagem: 'O nome da cidade deve conter pelo menos 2 caracteres',
      nome_informado: nome_cidade
    });
  }

  try {
    // Passo 1: buscar município no IBGE para obter nome oficial e estado
    const ibgeResponse = await axios.get(
      `https://servicodados.ibge.gov.br/api/v1/localidades/municipios`,
      { timeout: 8000 }
    );

    const nomeBusca = nome_cidade.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    const municipio = ibgeResponse.data.find(m => {
      const nomeNorm = m.nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      return nomeNorm.includes(nomeBusca) || nomeBusca.includes(nomeNorm);
    });

    if (!municipio) {
      return res.status(404).json({
        erro: true,
        codigo: 'CIDADE_NAO_ENCONTRADA',
        mensagem: 'Nenhuma cidade encontrada com o nome informado',
        nome_informado: nome_cidade
      });
    }

    const nomeCidade = municipio.nome;
    const siglaUF = municipio['microrregiao']['mesorregiao']['UF']['sigla'];

    // Passo 2: buscar coordenadas via Open-Meteo geocoding
    const geoResponse = await axios.get(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(nomeCidade)}&count=5&language=pt&country_code=BR`,
      { timeout: 8000 }
    );

    let latitude, longitude;

    if (geoResponse.data.results && geoResponse.data.results.length > 0) {
      // Prioriza a cidade do estado correto
      const match = geoResponse.data.results.find(r =>
        r.country_code === 'BR' && r.admin1 && r.admin1.toLowerCase().includes(siglaUF.toLowerCase())
      ) || geoResponse.data.results[0];

      latitude = match.latitude;
      longitude = match.longitude;
    } else {
      return res.status(404).json({
        erro: true,
        codigo: 'CIDADE_NAO_ENCONTRADA',
        mensagem: 'Nenhuma cidade encontrada com o nome informado',
        nome_informado: nome_cidade
      });
    }

    // Passo 3: buscar dados climáticos via Open-Meteo
    const climaResponse = await axios.get(
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&daily=temperature_2m_max,temperature_2m_min,weathercode&current_weather=true&timezone=America%2FSao_Paulo&forecast_days=1`,
      { timeout: 8000 }
    );

    const daily = climaResponse.data.daily;
    const temp_max = Math.round(daily.temperature_2m_max[0]);
    const temp_min = Math.round(daily.temperature_2m_min[0]);
    const weatherCode = daily.weathercode[0];

    const condicao = interpretarClima(weatherCode);

    return res.status(200).json({
      nome: nomeCidade,
      estado: siglaUF,
      clima: {
        temperatura_min: temp_min,
        temperatura_max: temp_max,
        condicao,
        unidades: {
          temperatura: '°C'
        }
      },
      consultado_em: new Date().toISOString()
    });

  } catch (error) {
    const servico = error.config?.url?.includes('ibge') ? 'IBGE'
      : error.config?.url?.includes('open-meteo') ? 'OPEN-METEO'
      : 'EXTERNO';

    return res.status(503).json({
      erro: true,
      codigo: 'SERVICO_EXTERNO_INDISPONIVEL',
      mensagem: 'Não foi possível obter dados do serviço externo. Tente novamente em alguns instantes',
      servico
    });
  }
});

// ─────────────────────────────────────────────
// Função auxiliar: interpreta código WMO de clima
// ─────────────────────────────────────────────
function interpretarClima(code) {
  if (code === 0) return 'Céu Limpo';
  if (code <= 2) return 'Parcialmente Nublado';
  if (code === 3) return 'Nublado';
  if (code <= 49) return 'Neblina';
  if (code <= 59) return 'Garoa';
  if (code <= 69) return 'Chuva';
  if (code <= 79) return 'Neve';
  if (code <= 84) return 'Chuva';
  if (code <= 99) return 'Trovoada';
  return 'Indefinido';
}

// ─────────────────────────────────────────────
// Inicia o servidor
// ─────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`✅ API rodando em http://localhost:${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/api/v1/health`);
  console.log(`   Clima:  http://localhost:${PORT}/api/v1/clima/Fortaleza`);
  console.log(`   Cidades:http://localhost:${PORT}/api/v1/cidades/CE`);
});

module.exports = app;
