const dotenv = require('dotenv');
dotenv.config();

const PROMPT = 'Bonjour, réponds en 1 phrase.';

const providers = [
  {
    name: 'Mistral',
    url: 'https://api.mistral.ai/v1/chat/completions',
    key: process.env.MISTRAL_API,
    type: 'openai',
    model: 'mistral-small-latest',
  },
  {
    name: 'Groq',
    url: 'https://api.groq.com/openai/v1/chat/completions',
    key: process.env.GROQ_API,
    type: 'openai',
    model: 'llama-3.3-70b-versatile',
  },
  {
    name: 'HuggingFace',
    url: `https://router.huggingface.co/models/${process.env.HUGGINGFACE_MODEL || 'meta-llama/Llama-3.1-8B-Instruct'}`,
    key: process.env.HUGGINGFACE_API,
    type: 'huggingface',
  },
];

function printEnvStatus() {
  console.log('MISTRAL API KEY:', providers[0].key ? 'présente' : 'absente');
  console.log('GROQ API KEY:   ', providers[1].key ? 'présente' : 'absente');
  console.log('HF API KEY:     ', providers[2].key ? 'présente' : 'absente');
  console.log('HF MODEL:      ', process.env.HUGGINGFACE_MODEL || 'meta-llama/Llama-3.1-8B-Instruct');
}

function createRequestBody(provider) {
  if (provider.type === 'huggingface') {
    return {
      inputs: PROMPT,
      parameters: {
        max_new_tokens: 5,
      },
    };
  }

  return {
    model: provider.model,
    messages: [{ role: 'user', content: PROMPT }],
    max_tokens: 5,
  };
}

async function checkProvider(provider) {
  const start = Date.now();

  if (!provider.key) {
    return {
      provider: provider.name,
      status: 'ERROR',
      latency: 0,
      error: 'API key missing',
    };
  }

  const response = await fetch(provider.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${provider.key}`,
    },
    body: JSON.stringify(createRequestBody(provider)),
  });

  const latency = Date.now() - start;
  const responseText = await response.text();

  if (!response.ok) {
    return {
      provider: provider.name,
      status: 'ERROR',
      latency,
      error: `HTTP ${response.status} ${response.statusText}`,
      details: responseText,
    };
  }

  return {
    provider: provider.name,
    status: 'OK',
    latency,
    details: responseText,
  };
}

function displayResult(result) {
  const icon = result.status === 'OK' ? '✅' : '❌';
  const name = result.provider.padEnd(12);
  const latency = `${result.latency}ms`;
  const statusLabel = result.status === 'OK' ? '' : ` ${result.status}`;
  console.log(`${icon} ${name}${statusLabel}${statusLabel ? ' ' : ''}${latency}`);

  if (result.error) {
    console.log(`   ↳ ${result.error}`);
  }

  if (result.details && result.status === 'ERROR') {
    const detailLine = result.details.split('\n')[0];
    console.log(`     details: ${detailLine}`);
  }
}

async function main() {
  console.log('Vérification des connexions API...');
  printEnvStatus();

  console.log('Démarrage des tests...');
  const results = await Promise.all(providers.map(checkProvider));

  console.log('Résultats :');
  for (const result of results) {
    displayResult(result);
  }

  const successCount = results.filter((result) => result.status === 'OK').length;
  const totalCount = results.length;

  console.log(`\n${successCount}/${totalCount} connexions actives`);

  if (successCount === totalCount) {
    console.log('Tout est vert. Vous êtes prêts pour la suite !');
    console.log('Si vous avez 3/3, bravo, vous êtes prêts pour la suite !');
  } else {
    console.log('Au moins une connexion a échoué. Vérifie les erreurs ci-dessus.');
  }
}

main().catch((error) => {
  console.error('Erreur inattendue :', error);
  process.exit(1);
});
