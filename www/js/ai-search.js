// =====================================================================
//  "Procurar com IA": pesquisa um livro na internet pela OpenAI.
//  Serve para livros independentes, que só existem na loja do Kindle.
//  Usa a chave colada em Ajustes. Só roda quando a leitora toca no
//  botão, porque cada pesquisa gasta um pouquinho de crédito.
// =====================================================================
import { state } from './store.js';

// Precisa ser um modelo que aceite a ferramenta web_search
const MODEL = 'gpt-6-luna';

const text = { type: 'string' };
const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['livros'],
  properties: {
    livros: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false,
        required: ['titulo', 'autor', 'paginas', 'ano', 'genero', 'sinopse', 'asin'],
        properties: { titulo: text, autor: text, paginas: { type: 'integer' }, ano: text, genero: text, sinopse: text, asin: text },
      },
    },
  },
};

const isOpenAI = () => /api\.openai\.com/.test(state.settings.openaiEndpoint);
export const hasAI = () => !!state.settings.openaiKey || !isOpenAI();

/** Só devolve a capa se a imagem existir (a Amazon manda um pontinho vazio quando não tem). */
function checkCover(url) {
  return new Promise((ok) => {
    const img = new Image();
    const t = setTimeout(() => ok(''), 6000);
    img.onload = () => { clearTimeout(t); ok(img.naturalWidth > 20 ? url : ''); };
    img.onerror = () => { clearTimeout(t); ok(''); };
    img.referrerPolicy = 'no-referrer';
    img.src = url;
  });
}

export async function searchWithAI(q) {
  const { openaiKey, openaiEndpoint } = state.settings;
  const headers = { 'Content-Type': 'application/json' };
  if (openaiKey) headers.Authorization = `Bearer ${openaiKey}`;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 60000);
  try {
    const r = await fetch(openaiEndpoint.replace(/\/chat\/completions\/?$/, '/responses'), {
      method: 'POST', headers, signal: stop.signal,
      body: JSON.stringify({
        model: MODEL,
        store: false,
        reasoning: { effort: 'low' },
        tools: [{ type: 'web_search', search_context_size: 'low', user_location: { type: 'approximate', country: 'BR' } }],
        tool_choice: 'required',
        max_tool_calls: 3,
        instructions: 'Você encontra livros para uma leitora brasileira. Pesquise na internet o livro que ela digitou (pode ter erro de digitação ou falta de acento), incluindo ebooks independentes da loja Kindle da Amazon. Devolva até 4 livros que realmente existem e que você viu na pesquisa, o mais provável primeiro, preferindo a edição em português. Nunca invente: se não achar, devolva a lista vazia. Dado que você não viu fica vazio ("") e páginas fica 0. "ano" tem 4 dígitos. "genero" é curto, em português. "sinopse" tem no máximo 3 frases, com suas palavras e sem revelar o final. "asin" é o código de 10 letras e números do link da Amazon (/dp/XXXXXXXXXX).',
        input: `Livro procurado: ${q}`,
        text: { format: { type: 'json_schema', name: 'livros', strict: true, schema: SCHEMA } },
      }),
    });
    if (!r.ok) {
      const e = new Error(`OpenAI respondeu ${r.status}: ${(await r.text()).slice(0, 200)}`);
      e.status = r.status;
      throw e;
    }
    const d = await r.json();
    const out = (d.output || []).filter((o) => o.type === 'message').flatMap((o) => o.content || []).filter((c) => c.type === 'output_text').map((c) => c.text).join('');
    if (!out) throw new Error('A IA não terminou a resposta');
    const list = (JSON.parse(out).livros || []).filter((b) => b.titulo).slice(0, 4);
    return await Promise.all(list.map(async (b) => ({
      source: 'ia',
      title: b.titulo, author: b.autor, pages: Math.max(0, b.paginas || 0),
      year: /^\d{4}$/.test(b.ano) ? b.ano : '', language: 'pt',
      categories: b.genero ? [b.genero] : [], description: b.sinopse, isbn: '',
      cover: /^[A-Z0-9]{10}$/.test(b.asin) ? await checkCover(`https://images-na.ssl-images-amazon.com/images/P/${b.asin}.01._SCLZZZZZZZ_.jpg`) : '',
    })));
  } finally { clearTimeout(timer); }
}
