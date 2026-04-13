const dotenv = require('dotenv');
dotenv.config();

const isVerbose = process.argv.includes('--verbose');
const PROMPT = isVerbose ? 'Donne-moi la capitale de la France en un mot.' : 'Bonjour, réponds en 1 phrase.';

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
    url: 'https://router.huggingface.co/v1/chat/completions',
    key: process.env.HUGGINGFACE_API,
    keyType: 'Bearer',
    format: 'openai',
    model: 'meta-llama/Llama-3.1-8B-Instruct:novita'
  },
];

function printEnvStatus() {
  console.log('MISTRAL API KEY:', providers[0].key ? 'présente' : 'absente');
  console.log('GROQ API KEY:   ', providers[1].key ? 'présente' : 'absente');
  console.log('HF API KEY:     ', providers[2].key ? 'présente' : 'absente');
  console.log('PINECONE API KEY:', process.env.PINECONE_API_KEY ? 'présente' : 'absente');
  console.log('HF MODEL:      ', process.env.HUGGINGFACE_MODEL || 'meta-llama/Llama-3.1-8B-Instruct');
  if (isVerbose) {
    console.log('Mode verbose: activé');
  }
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

function parseProviderResponse(provider, responseText) {
  if (!responseText) return null;

  try {
    const data = JSON.parse(responseText);

    if (Array.isArray(data)) {
      return data[0]?.generated_text || JSON.stringify(data);
    }

    if (data?.choices?.[0]?.message?.content) {
      return data.choices[0].message.content;
    }

    if (data?.choices?.[0]?.text) {
      return data.choices[0].text;
    }

    if (data?.generated_text) {
      return data.generated_text;
    }

    if (data?.outputs?.[0]?.generated_text) {
      return data.outputs[0].generated_text;
    }

    if (typeof data === 'string') {
      return data;
    }

    return JSON.stringify(data);
  } catch {
    return responseText;
  }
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

  const result = {
    provider: provider.name,
    status: 'OK',
    latency,
    details: responseText,
  };

  if (isVerbose) {
    result.response = parseProviderResponse(provider, responseText);
  }

  return result;
}

async function checkPinecone() {
  const start = Date.now();

  if (!process.env.PINECONE_API_KEY) {
    return {
      provider: 'Pinecone',
      status: 'ERROR',
      latency: 0,
      error: 'API key missing',
    };
  }

  try {
    const response = await fetch('https://api.pinecone.io/indexes', {
      method: 'GET',
      headers: {
        'Api-Key': process.env.PINECONE_API_KEY,
        'X-Pinecone-API-Version': '2024-07',
      },
    });

    const latency = Date.now() - start;
    const responseText = await response.text();

    if (!response.ok) {
      return {
        provider: 'Pinecone',
        status: 'ERROR',
        latency,
        error: `HTTP ${response.status} ${response.statusText}`,
        details: responseText,
      };
    }

    return {
      provider: 'Pinecone',
      status: 'OK',
      latency,
      details: responseText,
    };
  } catch (error) {
    return {
      provider: 'Pinecone',
      status: 'ERROR',
      latency: Date.now() - start,
      error: error.message,
    };
  }
}

function displayResult(result) {
  const icon = result.status === 'OK' ? '✅' : '❌';
  const name = result.provider.padEnd(12);
  const latency = `${result.latency}ms`;
  const statusLabel = result.status === 'OK' ? '' : ` ${result.status}`;
  const arrow = result.response ? ' →' : '';

  console.log(`${icon} ${name}${statusLabel}${arrow} ${latency}`);

  if (result.response) {
    console.log(`"${result.response}"`);
  }

  if (result.error) {
    console.log(`   ↳ ${result.error}`);
  }

  if (result.details && result.status === 'ERROR') {
    console.log(`     details: ${result.details.split('\n')[0]}`);
  }
}

async function listMistralModels() {
  if (!process.env.MISTRAL_API) {
    console.log('\nListe des modèles Mistral : clé manquante.');
    return;
  }

  try {
    const response = await fetch('https://api.mistral.ai/v1/models', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${process.env.MISTRAL_API}`,
      },
    });

    const data = await response.json();
    const models = Array.isArray(data?.models)
      ? data.models.map((model) => model.id || model.name || JSON.stringify(model))
      : Array.isArray(data)
      ? data.map((model) => model.id || model.name || JSON.stringify(model))
      : [];

    console.log('\nModèles Mistral disponibles :');
    if (models.length > 0) {
      models.forEach((model) => console.log(`- ${model}`));
    } else {
      console.log('- Aucun modèle trouvé');
    }
  } catch (error) {
    console.log('\nErreur lors de la récupération des modèles Mistral :', error.message);
  }
}

async function main() {
  console.log('Vérification des connexions API...');
  printEnvStatus();

  console.log('\nDémarrage des tests...');
  const results = await Promise.all(providers.map(checkProvider));
  const pineconeResult = await checkPinecone();

  console.log('\nRésultats :');
  [...results, pineconeResult].forEach(displayResult);

  const successCount = [...results, pineconeResult].filter((result) => result.status === 'OK').length;
  const totalCount = results.length + 1;

  console.log(`\n${successCount}/${totalCount} connexions actives`);

  if (successCount === totalCount) {
    console.log('Tout est vert. Vous êtes prêts pour la suite !');
    console.log('Si vous avez 3/3, bravo, vous êtes prêts pour la suite !');
  } else {
    console.log('Au moins une connexion a échoué. Vérifie les erreurs ci-dessus.');
  }

  await listMistralModels();
}

main().catch((error) => {
  console.error('Erreur inattendue :', error);
  process.exit(1);
});
