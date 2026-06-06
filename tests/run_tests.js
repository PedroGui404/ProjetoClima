/**
 * Testes automatizados - API Clima Cidades (N703)
 * Execute com: node tests/run_tests.js
 * (A API deve estar rodando em http://localhost:3000)
 */

const http = require('http');

let passou = 0;
let falhou = 0;

function get(path) {
  return new Promise((resolve, reject) => {
    http.get(`http://localhost:3000${path}`, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, body: data });
        }
      });
    }).on('error', reject);
  });
}

async function teste(descricao, fn) {
  try {
    await fn();
    console.log(`  ✅ ${descricao}`);
    passou++;
  } catch (e) {
    console.log(`  ❌ ${descricao}`);
    console.log(`     Motivo: ${e.message}`);
    falhou++;
  }
}

function assert(condicao, mensagem) {
  if (!condicao) throw new Error(mensagem);
}

// ─────────────────────────────────────────────
async function main() {
  console.log('\n🧪 Executando testes da API Clima Cidades\n');

  // ── Health Check ───────────────────────────
  console.log('📋 Health Check:');

  await teste('GET /api/v1/health retorna HTTP 200', async () => {
    const r = await get('/api/v1/health');
    assert(r.status === 200, `Status esperado 200, recebido ${r.status}`);
  });

  await teste('Health check retorna status "healthy"', async () => {
    const r = await get('/api/v1/health');
    assert(r.body.status === 'healthy', `status deve ser "healthy", recebido "${r.body.status}"`);
  });

  await teste('Health check retorna campo versao', async () => {
    const r = await get('/api/v1/health');
    assert(typeof r.body.versao === 'string', 'Campo versao ausente');
  });

  // ── Endpoint Clima ──────────────────────────
  console.log('\n📋 Endpoint /api/v1/clima/:nome_cidade:');

  await teste('Cidade válida (Fortaleza) retorna HTTP 200', async () => {
    const r = await get('/api/v1/clima/Fortaleza');
    assert(r.status === 200, `Status esperado 200, recebido ${r.status}`);
  });

  await teste('Resposta de cidade válida contém campo "nome"', async () => {
    const r = await get('/api/v1/clima/Fortaleza');
    assert(typeof r.body.nome === 'string', 'Campo nome ausente');
  });

  await teste('Resposta de cidade válida contém campo "estado"', async () => {
    const r = await get('/api/v1/clima/Fortaleza');
    assert(typeof r.body.estado === 'string', 'Campo estado ausente');
  });

  await teste('Resposta de cidade válida contém objeto "clima"', async () => {
    const r = await get('/api/v1/clima/Fortaleza');
    assert(typeof r.body.clima === 'object', 'Campo clima ausente');
  });

  await teste('Clima contém temperatura_min e temperatura_max', async () => {
    const r = await get('/api/v1/clima/Fortaleza');
    assert(typeof r.body.clima.temperatura_min === 'number', 'temperatura_min ausente');
    assert(typeof r.body.clima.temperatura_max === 'number', 'temperatura_max ausente');
  });

  await teste('Cidade inexistente retorna HTTP 404', async () => {
    const r = await get('/api/v1/clima/CidadeQueNaoExiste12345');
    assert(r.status === 404, `Status esperado 404, recebido ${r.status}`);
  });

  await teste('Erro 404 tem codigo CIDADE_NAO_ENCONTRADA', async () => {
    const r = await get('/api/v1/clima/CidadeQueNaoExiste12345');
    assert(r.body.codigo === 'CIDADE_NAO_ENCONTRADA', `Codigo esperado CIDADE_NAO_ENCONTRADA, recebido "${r.body.codigo}"`);
  });

  await teste('Nome muito curto (1 caractere) retorna HTTP 400', async () => {
    const r = await get('/api/v1/clima/X');
    assert(r.status === 400, `Status esperado 400, recebido ${r.status}`);
  });

  await teste('Erro 400 tem codigo NOME_INVALIDO', async () => {
    const r = await get('/api/v1/clima/X');
    assert(r.body.codigo === 'NOME_INVALIDO', `Codigo esperado NOME_INVALIDO, recebido "${r.body.codigo}"`);
  });

  // ── Endpoint Cidades ────────────────────────
  console.log('\n📋 Endpoint /api/v1/cidades/:sigla_uf:');

  await teste('Estado válido (CE) retorna HTTP 200', async () => {
    const r = await get('/api/v1/cidades/CE');
    assert(r.status === 200, `Status esperado 200, recebido ${r.status}`);
  });

  await teste('Resposta contém campo "cidades" (array)', async () => {
    const r = await get('/api/v1/cidades/CE');
    assert(Array.isArray(r.body.cidades), 'Campo cidades deve ser um array');
  });

  await teste('Resposta contém campo "uf"', async () => {
    const r = await get('/api/v1/cidades/CE');
    assert(typeof r.body.uf === 'string', 'Campo uf ausente');
  });

  await teste('Parâmetro limite=5 retorna no máximo 5 cidades', async () => {
    const r = await get('/api/v1/cidades/CE?limite=5');
    assert(r.body.cidades.length <= 5, `Esperado <= 5 cidades, recebido ${r.body.cidades.length}`);
  });

  await teste('Sigla inválida (mais de 2 letras) retorna HTTP 400', async () => {
    const r = await get('/api/v1/cidades/ceara');
    assert(r.status === 400, `Status esperado 400, recebido ${r.status}`);
  });

  await teste('Erro 400 tem codigo SIGLA_UF_INVALIDA', async () => {
    const r = await get('/api/v1/cidades/ceara');
    assert(r.body.codigo === 'SIGLA_UF_INVALIDA', `Codigo esperado SIGLA_UF_INVALIDA, recebido "${r.body.codigo}"`);
  });

  // ── Resultado Final ─────────────────────────
  console.log(`\n${'─'.repeat(45)}`);
  console.log(`  Resultado: ${passou} passou | ${falhou} falhou`);
  if (falhou === 0) {
    console.log(`  🎉 Todos os testes passaram!\n`);
  } else {
    console.log(`  ⚠️  Corrija os erros acima.\n`);
  }
}

main().catch(err => {
  console.error('\n❌ Não foi possível conectar à API.');
  console.error('   Certifique-se de que o servidor está rodando com: node src/server.js\n');
  process.exit(1);
});
