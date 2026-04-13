function estimateTokens(text) {
  if (!text || typeof text !== 'string') {
    return 0;
  }
  return Math.max(1, Math.ceil(text.length / 4));
}

function formatEuro(value) {
  return `${value.toFixed(5).replace(/\.?(0+)$/, '')} €`;
}

function estimateCost(text, label = 'Input') {
  const tokens = estimateTokens(text);
  const providers = [
    { name: 'Mistral Small', ratePerMillion: 0.20 },
    { name: 'Groq Llama 3', ratePerMillion: 0.05 },
    { name: 'GPT-4o', ratePerMillion: 2.50 },
  ];

  console.log(`\nCoût estimé pour : ${label}`);
  console.log('---------------------------------------------------------');
  console.log('| Provider        | Tokens | Prix par 1M | Coût estimé   |');
  console.log('---------------------------------------------------------');

  for (const provider of providers) {
    const cost = (tokens * provider.ratePerMillion) / 1_000_000;
    console.log(
      `| ${provider.name.padEnd(15)} | ${String(tokens).padEnd(6)} | ${String(provider.ratePerMillion.toFixed(2)).padEnd(10)} | ${formatEuro(cost).padEnd(12)} |`
    );
  }

  console.log('---------------------------------------------------------\n');
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.log('Usage: node cost-calculator.js "Votre texte ici" [label]');
    process.exit(0);
  }

  const text = args[0];
  const label = args[1] || 'Input';
  estimateCost(text, label);
}

module.exports = { estimateTokens, estimateCost };
