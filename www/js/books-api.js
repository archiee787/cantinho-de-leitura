// =====================================================================
//  Busca de livros e capas na internet.
//  1) Google Books: só responde com chave grátis (Ajustes > Google Books).
//     Sem chave o Google recusa tudo (erro 429, cota zero).
//  2) Apple Books Brasil: sem chave, bom para edições brasileiras.
//  3) Open Library: sem chave, tem número de páginas.
//  Os resultados são juntados e ordenados pelo quanto parecem com o
//  que foi digitado (sem ligar para acento ou maiúscula).
// =====================================================================
import { state } from './store.js';

const timeout = (ms) => {
  const c = new AbortController();
  setTimeout(() => c.abort(), ms);
  return c.signal;
};

function https(url) {
  return url ? url.replace(/^http:/, 'https:').replace('&edge=curl', '') : '';
}

async function googleBooks(q) {
  if (!state.settings.googleKey) return []; // sem chave o Google sempre recusa
  const key = `&key=${encodeURIComponent(state.settings.googleKey)}`;
  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=12&printType=books${key}`;
  const r = await fetch(url, { signal: timeout(8000) });
  if (!r.ok) throw new Error('google ' + r.status);
  const d = await r.json();
  return (d.items || []).map((it) => {
    const v = it.volumeInfo || {};
    const img = v.imageLinks || {};
    let cover = https(img.extraLarge || img.large || img.medium || img.thumbnail || img.smallThumbnail || '');
    if (cover) cover = cover.replace(/zoom=\d/, 'zoom=1');
    return {
      source: 'google',
      title: [v.title, v.subtitle].filter(Boolean).join(': '),
      author: (v.authors || []).join(', '),
      pages: v.pageCount || 0,
      year: (v.publishedDate || '').slice(0, 4),
      language: v.language || '',
      categories: v.categories || [],
      description: (v.description || '').replace(/<[^>]+>/g, '').slice(0, 1200),
      cover,
      isbn: ((v.industryIdentifiers || []).find((i) => i.type === 'ISBN_13') || {}).identifier || '',
    };
  });
}

const OL_LANG = { por: 'pt', eng: 'en', spa: 'es', fre: 'fr', ita: 'it', ger: 'de' };

const norm = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const LIGACOES = new Set('a o as os e de da do das dos em no na nos nas um uma que the of and'.split(' '));
const keywords = (t) => {
  const all = norm(t).split(' ').filter(Boolean);
  const strong = all.filter((w) => !LIGACOES.has(w));
  return strong.length ? strong : all;
};

async function openLibrary(q) {
  // "editions" devolve a edição que combinou, então o título vem em português
  const fields = 'key,title,author_name,cover_i,number_of_pages_median,first_publish_year,language,subject,edition_count,editions,editions.title,editions.cover_i,editions.language';
  const r = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&lang=pt&limit=12&fields=${fields}`, { signal: timeout(9000) });
  if (!r.ok) throw new Error('openlibrary ' + r.status);
  const d = await r.json();
  return (d.docs || []).map((x) => {
    const ed = x.editions?.docs?.[0] || {};
    const langs = ed.language || x.language || [];
    const coverId = ed.cover_i || x.cover_i;
    return {
      source: 'openlibrary',
      title: ed.title || x.title || '',
      author: (x.author_name || []).slice(0, 2).join(', '),
      pages: x.number_of_pages_median || 0,
      year: String(x.first_publish_year || ''),
      language: langs.includes('por') ? 'pt' : OL_LANG[langs[0]] || '',
      categories: (x.subject || []).slice(0, 8),
      description: '',
      editions: x.edition_count || 0,
      cover: coverId > 0 ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg` : '',
    };
  });
}

async function appleBooks(q) {
  const r = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&country=BR&media=ebook&entity=ebook&limit=15`, { signal: timeout(8000) });
  if (!r.ok) throw new Error('apple ' + r.status);
  const d = await r.json();
  return (d.results || []).map((x) => ({
    source: 'apple',
    title: x.trackName || '',
    author: x.artistName || '',
    pages: 0, // a Apple não informa; completamos com as outras fontes
    year: (x.releaseDate || '').slice(0, 4),
    language: '',
    categories: (x.genres || []).filter((g) => !/^(livros|books)$/i.test(g)),
    description: (x.description || '').replace(/<[^>]+>/g, ' ').replace(/&#?\w+;/g, ' ').replace(/ +/g, ' ').trim().slice(0, 1200),
    cover: https(x.artworkUrl100 || '').replace(/\/\d+x\d+bb/, '/600x600bb'),
  }));
}

/** Quanto do que foi digitado aparece no título ou autor (1 = tudo), com bônus para título igual. */
function relevance(b, words, phrase) {
  const have = norm(`${b.title} ${b.author}`).split(' ');
  const hits = words.filter((w) => have.some((h) => h === w || (w.length >= 4 && h.startsWith(w)))).length;
  const title = norm(b.title);
  const bonus = !phrase ? 0 : title === phrase ? 0.8 : ` ${title} `.includes(` ${phrase} `) ? 0.5 : 0;
  return hits / (words.length || 1) + bonus;
}

/** O livro tem todas as palavras importantes do que foi digitado? */
export const matches = (q, b) => relevance(b, keywords(q), '') >= 1;

/** Livros da Amazon brasileira (função api/livro.mjs no Vercel). Devolve [] se não estiver ligada. */
export async function searchAmazon(q) {
  try {
    const r = await fetch(`api/livro?q=${encodeURIComponent(q)}`, { signal: timeout(30000) });
    if (!r.ok) return [];
    // a Amazon não diz a autora aqui, e ela pode ter sido digitada junto: metade das palavras basta
    return merge(((await r.json()).livros || []).map((x) => ({
      source: 'amazon', asin: x.asin, title: x.titulo, author: '', pages: 0, year: '', language: 'pt', categories: [], description: '', isbn: '',
      // a miniatura da busca é pequena; sem o sufixo vem a capa inteira
      cover: https(x.capa).replace(/\._[^/]+_\.(jpg|png|webp)$/, '.$1'),
    })).filter((b) => relevance(b, keywords(q), '') >= 0.5))
      .sort((a, b) => relevance(b, keywords(q), norm(q)) - relevance(a, keywords(q), norm(q))).slice(0, 6);
  } catch { return []; }
}

/** Autora, páginas, ano e sinopse do livro escolhido. */
export async function amazonDetails(b) {
  try {
    const r = await fetch(`api/livro?asin=${b.asin}&titulo=${encodeURIComponent(b.title)}`, { signal: timeout(55000) });
    if (!r.ok) return b;
    const d = await r.json();
    return { ...b, author: d.autor || '', pages: d.paginas || 0, year: d.ano || '', categories: d.genero ? [d.genero] : [], description: d.sinopse || '', cover: b.cover || https(d.capa) };
  } catch { return b; }
}

/** Junta repetidos, completando o que falta em um com o que o outro tem. */
function merge(list) {
  const map = new Map();
  for (const b of list) {
    if (!b.title) continue;
    const k = norm(b.title) + '|' + (norm(b.author.split(',')[0]).split(' ').pop() || '');
    const old = map.get(k);
    if (!old) { map.set(k, { ...b }); continue; }
    for (const f of ['pages', 'year', 'language', 'description', 'cover', 'isbn', 'editions']) if (!old[f] && b[f]) old[f] = b[f];
    if (!old.categories.length) old.categories = b.categories;
  }
  return [...map.values()];
}

/** Busca em todos os serviços e devolve os mais parecidos primeiro. */
export async function searchBooks(q) {
  const byAuthor = /^inauthor:/.test(q);
  const text = q.replace(/^inauthor:/, '').trim();
  const words = keywords(text), phrase = norm(text);
  const ask = async (t) => {
    const rs = await Promise.allSettled([
      googleBooks(byAuthor ? `inauthor:${t}` : t), appleBooks(t), openLibrary(byAuthor ? `author:"${t}"` : t),
    ]);
    // o Google sem chave devolve [] sem perguntar nada, então não conta como resposta
    const asked = state.settings.googleKey ? rs : rs.slice(1);
    return { list: rs.flatMap((r) => r.value || []), failed: asked.every((r) => r.status === 'rejected') };
  };
  const first = await ask(text);
  if (first.failed) throw new Error('offline');
  let list = first.list;
  const good = (b) => relevance(b, words, phrase) >= 1;
  // nada bateu direito: tenta de novo só com as palavras fortes
  const short = words.join(' ');
  if (!byAuthor && short !== phrase && !list.some(good)) list = [...list, ...(await ask(short)).list];
  return merge(list)
    .map((b, i) => ({ b, i, r: byAuthor ? relevance({ title: '', author: b.author }, words, '') : relevance(b, words, phrase) }))
    .filter((x) => x.r >= 0.5) // melhor dizer "não encontrei" do que mostrar livro nada a ver
    // capa, português e obras com muitas edições (as mais conhecidas) sobem um pouco
    .map((x) => ({ ...x, s: x.r + (x.b.cover ? 0.2 : 0) + (x.b.language === 'pt' ? 0.05 : 0) + Math.min(0.3, Math.log10(1 + (x.b.editions || 0)) * 0.15) }))
    .sort((x, y) => y.s - x.s || x.i - y.i)
    .map((x) => x.b).slice(0, 16);
}

/** Tenta achar só a capa (usado no botão "buscar outra capa"). */
export async function findCovers(title, author) {
  const res = await searchBooks(`${title} ${author || ''}`.trim());
  return [...new Set(res.map((r) => r.cover).filter(Boolean))].slice(0, 9);
}
