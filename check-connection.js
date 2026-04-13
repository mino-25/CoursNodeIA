// En haut de votre fichier JS
const dotenv = require('dotenv');
dotenv.config();

const MISTRAL_API = process.env.MISTRAL_API;
const HUGGINGFACE_API = process.env.HUGGINGFACE_API;

if (!MISTRAL_API) {
  console.error("MISTRAL_API n'est pas défini dans le fichier .env");
  process.exit(1);
}

if (!HUGGINGFACE_API) {
  console.error("HUGGINGFACE_API n'est pas défini dans le fichier .env");
  process.exit(1);
}


console.log("HUGGINGFACE_API : présente");
console.log("MISTRAL_API : présente");