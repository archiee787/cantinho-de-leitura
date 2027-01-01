// =====================================================================
//  "Procurar com IA": pesquisa um livro na internet.
//  1) Gemini, que pesquisa no próprio Google (acha livros independentes)
//  2) OpenAI, se não houver chave do Gemini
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
export const hasAI = () => !!state.settings.geminiKey || !!state.settings.openaiKey || !isOpenAI();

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

// O que devolver (vale para as duas IAs)
const REGRAS = `O que devolver: até 4 livros que apareceram na pesquisa, o mais provável primeiro, preferindo a edição em português. Basta o livro aparecer no título, no resumo ou no endereço de um resultado, mesmo que a página não abra. O título pode ter um subtítulo que a leitora não digitou.
Nunca invente um livro nem um dado: se nada parecido aparecer, devolva a lista vazia. Dado que não apareceu fica vazio ("") e páginas fica 0. "titulo" vai sem o subtítulo de divulgação. "ano" tem 4 dígitos. "genero" é curto, em português. "sinopse" tem no máximo 3 frases, com suas palavras e sem revelar o final. "asin" é o código de 10 letras e números do link da Amazon (/dp/XXXXXXXXXX).`;

const INSTRUCTIONS = `Você encontra livros para uma leitora brasileira. Muitos são romances independentes da loja Kindle e pouco conhecidos.
Antes de pesquisar, reescreva o título como estaria na capa: corrija erros de digitação e devolva acentos e cedilhas (ex.: "nao danca" vira "Não Dança"). Não troque palavras nem traduza.
Faça estas pesquisas, nesta ordem:
1. O título reescrito entre aspas, mais: livro autora páginas
2. Só se a primeira não trouxer o livro: o título reescrito sem aspas, mais: romance ebook Publisko Livro Barato Skoob Goodreads
A Amazon bloqueia esta pesquisa, então não gaste nenhuma com ela: procure em comparadores de preço, outras livrarias, redes de leitores, blogs e redes sociais da autora.
${REGRAS}`;

const INSTRUCTIONS_GOOGLE = `Você encontra livros para uma leitora brasileira. Muitos são romances independentes da loja Kindle e pouco conhecidos. Corrija acentos e erros de digitação do título antes de pesquisar.
${REGRAS}`;

async function askOpenAI(q) {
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
          filters: { blocked_domains: ['github.com'] }, // o código deste app cita títulos de livros
        }],
        tool_choice: 'required',
        max_tool_calls: 2, // cada consulta custa US$ 0,01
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
    return {
      list: (JSON.parse(out).livros || []).filter((b) => b.titulo).slice(0, 4),
      queries: (d.output || []).filter((o) => o.type === 'web_search_call').flatMap((o) => o.action?.queries || o.action?.query || []),
    };
  } finally { clearTimeout(timer); }
}

// O 2.5 pesquisa no Google de graça, mas o Google só libera para contas antigas.
// Nas contas novas vale o 3.5, que pede faturamento ativo (5.000 pesquisas grátis por mês).
const GEMINI = ['gemini-2.5-flash-lite', 'gemini-3.5-flash-lite'];
let geminiOk = '';

async function askGemini(q) {
  let err;
  for (const model of geminiOk ? [geminiOk] : GEMINI) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 60000);
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', signal: stop.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': state.settings.geminiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: `${INSTRUCTIONS_GOOGLE}\nResponda só com JSON, sem mais nada, neste formato: {"livros":[{"titulo":"","autor":"","paginas":0,"ano":"","genero":"","sinopse":"","asin":""}]}` }] },
          contents: [{ role: 'user', parts: [{ text: `Pesquise no Google o livro: ${q}` }] }],
          tools: [{ google_search: {} }],
        }),
      });
      if (!r.ok) {
        const body = await r.text();
        err = new Error(`Gemini respondeu ${r.status}: ${body.slice(0, 200)}`);
        err.status = /API_KEY_INVALID/.test(body) ? 401 : r.status;
        if (err.status === 401) throw err;
        continue; // este modelo não está liberado para a chave: tenta o próximo
      }
      const c = (await r.json()).candidates?.[0] || {};
      const out = (c.content?.parts || []).filter((x) => !x.thought).map((x) => x.text || '').join('');
      const json = out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1);
      if (!json) throw new Error('A IA não terminou a resposta');
      geminiOk = model;
      return {
        list: (JSON.parse(json).livros || []).filter((b) => b.titulo).slice(0, 4),
        suggestions: c.groundingMetadata?.searchEntryPoint?.renderedContent || '',
      };
    } finally { clearTimeout(timer); }
  }
  throw err;
}

const jaVistos = new Map(); // repetir a mesma busca não gasta crédito de novo

export async function searchWithAI(q) {
  const k = q.trim().toLowerCase();
  if (jaVistos.has(k)) return jaVistos.get(k);
  const { geminiKey, openaiKey } = state.settings;
  let r;
  if (geminiKey) {
    try { r = await askGemini(q); } catch (e) { if (!openaiKey) throw e; console.warn(e); }
  }
  r ||= await askOpenAI(q); // sem Gemini, ou o Gemini recusou
  const out = { list: await toBooks(r.list), suggestions: r.suggestions || '', queries: r.queries || [] };
  jaVistos.set(k, out);
  return out;
}

function toBooks(list) {
  return Promise.all(list.map(async (b) => ({
    source: 'ia',
    title: b.titulo, author: b.autor || '', pages: Math.max(0, b.paginas || 0),
    year: /^\d{4}$/.test(b.ano) ? b.ano : '', language: 'pt',
    categories: b.genero ? [b.genero] : [], description: b.sinopse || '', isbn: '',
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
