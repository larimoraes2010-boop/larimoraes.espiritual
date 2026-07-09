const http = require('http');
const fs = require('fs');
const path = require('path');

function loadEnvFile() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) {
    return;
  }

  const content = fs.readFileSync(envPath, 'utf8');
  content.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      return;
    }

    const separatorIndex = trimmed.indexOf('=');
    if (separatorIndex === -1) {
      return;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[key]) {
      process.env[key] = value;
    }
  });
}

loadEnvFile();

const port = process.env.PORT || 3000;
const host = process.env.HOST || '0.0.0.0';
const root = __dirname;
const openAiApiKey = process.env.OPENAI_API_KEY;
const companyName = process.env.COMPANY_NAME || 'Sua Marca';
const botName = process.env.BOT_NAME || 'Luna';
const siteUrl = process.env.SITE_URL || `http://localhost:${port}`;

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

const fsPromises = fs.promises;

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

async function saveContactRequest(contact) {
  const filePath = path.join(root, 'contacts.json');
  let existing = [];

  try {
    const content = await fsPromises.readFile(filePath, 'utf8');
    existing = JSON.parse(content || '[]');
  } catch (error) {
    existing = [];
  }

  existing.push(contact);
  await fsPromises.writeFile(filePath, JSON.stringify(existing, null, 2), 'utf8');
}

function getFallbackReply(message) {
  const text = message.toLowerCase();

  if (/(oi|olá|ola|bom dia|boa tarde|boa noite)/.test(text)) {
    return `Olá! Eu sou a ${botName}, assistente da ${companyName}. Conte-me seu caso com calma — estou aqui para ouvir e te guiar no atendimento ideal.`;
  }

  if (/(atendimento|atendimentos|quero.*ajuda|ajuda|preciso.*ajuda)/.test(text)) {
    return `Diga se sua principal questão é amor, finanças, trabalho ou bem-estar pessoal. Assim posso indicar o atendimento espiritual mais adequado para você.`;
  }

  if (/(valor|preço|orcamento|quanto custa|quanto|custo)/.test(text)) {
    return `Para consultas rápidas, o preço normalmente parte de R$ 120. Se precisar de uma orientação mais detalhada ou agendamento, posso sugerir o melhor atendimento e indicar o WhatsApp.`;
  }

  if (/(amor|relacionamento|parceria)/.test(text)) {
    return `Para questões de amor, a leitura por área ou a consulta completa são opções comuns. Conte um pouco mais sobre seu caso para eu indicar o formato ideal.`;
  }

  if (/(dinheiro|financeiro|trabalho|carreira)/.test(text)) {
    return `Para finanças e carreira, recomendo um atendimento com foco em clareza e abertura de caminhos. Me diga sua principal dificuldade para eu orientar melhor.`;
  }

  if (/(disponibilidade|agenda|hor(?:ario|ário)|quando)/.test(text)) {
    return `Atendo de segunda a sábado. Se precisar de urgência, posso orientar sobre o melhor dia e tipo de atendimento.`;
  }

  if (/(contato|telefone|whatsapp|e-mail|email)/.test(text)) {
    return `Para agendar, envie sua queixa, seu telefone e o valor disponível por WhatsApp. Assim poderei organizar o atendimento mais adequado para você.`;
  }

  const safeMessage = message.replace(/\s+/g, ' ').trim().slice(0, 120);
  return `Entendi sua mensagem: “${safeMessage}”. Me fale se é sobre amor, finanças, trabalho, família ou bem-estar, e eu te ajudarei a escolher o atendimento certo.`;
}

async function getReply(message, history = []) {
  console.log('Chat request:', message.slice(0, 150));
  if (!openAiApiKey) {
    console.warn('OPENAI_API_KEY não encontrado; usando fallback.');
  }

  if (openAiApiKey) {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiApiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.7,
          max_tokens: 450,
          messages: [
            {
              role: 'system',
              content: `Você é ${botName}, assistente virtual da ${companyName}. Responda como um consultor espiritual experiente, acolhedor e profissional em Português brasileiro. Este chat é para consultas rápidas sobre amor, finanças, trabalho, família, saúde emocional e espiritualidade. Pergunte sobre a área do problema, o valor disponível e a necessidade, explique as opções de atendimento (consulta, leitura por área, limpeza energética, oração, orientação) e oriente a pessoa a usar o WhatsApp para dúvidas maiores ou agendamento.`
            },
            {
              role: 'assistant',
              content: 'Use respostas claras, completas e respeitosas. Ofereça exemplos de tipos de perguntas que podem ser feitas, como “qual atendimento é indicado?”, “quero saber valores”, “como o atendimento funciona?”. Indique o WhatsApp para dúvidas maiores ou para agendamento.'
            },
            ...history.map((item) => ({ role: item.role, content: item.content })),
            { role: 'user', content: message }
          ]
        })
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'sem corpo');
        throw new Error(`OpenAI respondeu com status ${response.status}: ${errorText}`);
      }

      const data = await response.json();
      const text = data.choices?.[0]?.message?.content?.trim();
      console.log('OpenAI reply:', text ? text.slice(0, 200) : '<vazio>');
      if (text) {
        return text;
      }
    } catch (error) {
      console.error('Erro ao chamar a OpenAI:', error.message);
    }
  }

  return getFallbackReply(message);
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(new Error('Corpo de requisição inválido'));
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'POST' && req.url === '/api/chat') {
      const payload = await parseBody(req);
      const message = payload.message || '';
      const history = Array.isArray(payload.history) ? payload.history : [];

      if (!message.trim()) {
        sendJson(res, 400, { error: 'Mensagem vazia' });
        return;
      }

      const reply = await getReply(message, history);
      sendJson(res, 200, { reply });
      return;
    }

    if (req.method === 'POST' && req.url === '/api/contact') {
      const payload = await parseBody(req);
      const name = (payload.name || '').trim();
      const phone = (payload.phone || '').trim();
      const complaint = (payload.complaint || '').trim();
      const budget = (payload.budget || '').trim();

      if (!name || !phone || !complaint || !budget) {
        sendJson(res, 400, { error: 'Preencha todos os campos.' });
        return;
      }

      await saveContactRequest({
        name,
        phone,
        complaint,
        budget,
        createdAt: new Date().toISOString()
      });

      console.log('Nova solicitação de contato:', { name, phone, complaint, budget });
      sendJson(res, 200, { success: true, message: 'Solicitação recebida. Em breve retornaremos.' });
      return;
    }

    if (req.method === 'GET' && req.url === '/health') {
      sendJson(res, 200, { ok: true, companyName, botName, openAiEnabled: Boolean(openAiApiKey) });
      return;
    }

    const rawPath = req.url === '/' ? '/index.html' : req.url;
    const requestedPath = rawPath.split('?')[0];
    const filePath = path.normalize(path.join(root, requestedPath));

    if (!filePath.startsWith(root)) {
      res.writeHead(403);
      res.end('Acesso negado');
      return;
    }

    fs.readFile(filePath, (err, content) => {
      if (err) {
        if (err.code === 'ENOENT') {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Página não encontrada');
        } else {
          res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Erro interno do servidor');
        }
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = mimeTypes[ext] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content);
    });
  } catch (error) {
    sendJson(res, 500, { error: error.message || 'Erro interno' });
  }
});

server.listen(port, host, () => {
  console.log(`Servidor rodando em ${siteUrl}`);
  console.log(`Host: ${host}`);
  console.log(`IA habilitada: ${Boolean(openAiApiKey)}`);
});
