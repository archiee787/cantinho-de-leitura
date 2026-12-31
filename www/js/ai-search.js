// =====================================================================
//  "Procurar com IA": pesquisa um livro na internet pela OpenAI.
//  Serve para livros independentes, que só existem na loja do Kindle.
//  Usa a chave colada em Ajustes. Só roda quando a leitora toca no
//  botão, porque cada pesquisa gasta um pouquinho de crédito.
// =====================================================================
import { state } from './store.js';
import { matches } from './books-api.js';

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
export function checkCover(url) {
  return new Promise((ok) => {
    const img = new Image();
    const t = setTimeout(() => ok(''), 6000);
    img.onload = () => { clearTimeout(t); ok(img.naturalWidth > 20 ? url : ''); };
    img.onerror = () => { clearTimeout(t); ok(''); };
    img.referrerPolicy = 'no-referrer';
    img.src = url;
  });
}

export const amazonCover = (asin) => checkCover(`https://images-na.ssl-images-amazon.com/images/P/${asin}.01._SCLZZZZZZZ_.jpg`);

const LOJAS = ['amazon.com.br', 'amazon.com', 'amazon.es', 'skoob.com.br', 'goodreads.com'];

const INSTRUCTIONS = `Você encontra livros para uma leitora brasileira. Muitos são romances independentes, vendidos só como ebook na loja Kindle da Amazon e pouco conhecidos.
Como pesquisar:
1. Corrija acentos e erros de digitação do título (ex.: "nao danca" vira "não dança").
2. Pesquise o título corrigido entre aspas junto com palavras como: livro, romance, ebook Kindle, Amazon, Skoob, autora.
3. Se não aparecer, mude as palavras e pesquise de novo. Não desista na primeira tentativa.
O que devolver: até 4 livros que apareceram na pesquisa, o mais provável primeiro, preferindo a edição em português. Basta o livro aparecer no título ou no endereço de um resultado, mesmo que a página não abra. O título pode ter um subtítulo que a leitora não digitou.
Nunca invente um livro nem um dado: se nada parecido aparecer, devolva a lista vazia. Dado que não apareceu fica vazio ("") e páginas fica 0. "titulo" vai sem o subtítulo de divulgação. "ano" tem 4 dígitos. "genero" é curto, em português. "sinopse" tem no máximo 3 frases, com suas palavras e sem revelar o final. "asin" é o código de 10 letras e números do link da Amazon (/dp/XXXXXXXXXX).`;

async function ask(q, onlyStores) {
  const { openaiKey, openaiEndpoint } = state.settings;
  const headers = { 'Content-Type': 'application/json' };
  if (openaiKey) headers.Authorization = `Bearer ${openaiKey}`;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 90000);
  try {
    const r = await fetch(openaiEndpoint.replace(/\/chat\/completions\/?$/, '/responses'), {
      method: 'POST', headers, signal: stop.signal,
      body: JSON.stringify({
        model: MODEL,
        store: false,
        reasoning: { effort: 'medium' },
        tools: [{
          type: 'web_search', search_context_size: 'medium',
          user_location: { type: 'approximate', country: 'BR' },
          ...(onlyStores ? { filters: { allowed_domains: LOJAS } } : {}),
        }],
        tool_choice: 'required',
        max_tool_calls: 4,
        instructions: INSTRUCTIONS,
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
    return (JSON.parse(out).livros || []).filter((b) => b.titulo).slice(0, 4);
  } finally { clearTimeout(timer); }
}

/** Pesquisa na internet toda e, se o livro não vier, só nas lojas e no Skoob. */
export async function searchWithAI(q, onSecondTry) {
  const fits = (b) => matches(q, { title: b.titulo, author: b.autor });
  let list = await ask(q, false);
  if (!list.some(fits)) {
    onSecondTry?.();
    try {
      const more = await ask(q, true);
      list = [...more, ...list];
    } catch (e) { if (!list.length) throw e; }
  }
  return Promise.all(list.slice(0, 5).map(async (b) => ({
    source: 'ia',
    title: b.titulo, author: b.autor, pages: Math.max(0, b.paginas || 0),
    year: /^\d{4}$/.test(b.ano) ? b.ano : '', language: 'pt',
    categories: b.genero ? [b.genero] : [], description: b.sinopse, isbn: '',
    cover: /^[A-Z0-9]{10}$/.test(b.asin) ? await amazonCover(b.asin) : '',
  })));
}

/**
 * Link da Amazon colado na busca. O app não consegue abrir a página, mas o
 * endereço já traz o código do livro (para a capa) e um título abreviado.
 * O "compartilhar" do celular manda "Título, de Autora https://..." e aí o título vem inteiro.
 */
export function readAmazonLink(text) {
  const m = text.match(/https?:\/\/\S+/);
  if (!m) return null;
  let url;
  try { url = new URL(m[0]); } catch { return null; }
  if (!/(^|\.)(amazon\.[a-z.]+|a\.co|amzn\.to|amzn\.com)$/.test(url.hostname)) return null;
  const asin = (url.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d|kindle-dbs\/product)\/([A-Z0-9]{10})/i) || [])[1] || '';
  let slug = (url.pathname.match(/^\/(?:-\/[a-z]{2}\/)?([^/]+)\/dp\//) || [])[1] || '';
  try { slug = decodeURIComponent(slug); } catch { slug = ''; }
  const around = text.replace(m[0], '').replace(/["“”]/g, '').trim();
  return { asin: asin.toUpperCase(), title: around || slug.replace(/-/g, ' ').replace(/\s+ebook$/i, '').trim() };
}
