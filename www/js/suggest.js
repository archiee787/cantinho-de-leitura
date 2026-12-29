// =====================================================================
//  Sugestões de leitura
//  - Modo local (padrão): monta um "perfil de gosto" com os livros
//    lidos e as notas, e escolhe de uma lista curada + Open Library.
//  - Modo OpenAI: se houver chave em Ajustes, pede para a IA.
//    ATENÇÃO: no app publicado, o ideal é a chave ficar num servidor
//    seu (proxy) e trocar "openaiEndpoint" para ele. Nunca coloque a
//    chave dentro do código.
// =====================================================================
import { state } from './store.js';
import { searchBooks } from './books-api.js';

// Gêneros que o app entende, e como reconhecer nas categorias dos livros
const GENRES = {
  romance:   /romance|love|amor|romantic/i,
  fantasia:  /fantas|magic|magia|dragon|drag[aã]o/i,
  suspense:  /suspense|thriller|mystery|mist[eé]rio|crime|detective|policial/i,
  classico:  /cl[aá]ssic|classic|literatura brasileira|brazilian|literary/i,
  historico: /hist[oó]r|historical|guerra|war/i,
  real:      /biogra|memoir|mem[oó]ria|true|fatos|autobiog/i,
  ficcao:    /science fiction|fic[cç][aã]o cient|dystop|distop/i,
  bemestar:  /self-help|autoajuda|autoaju|psicolog|spiritual|espiritual|religi|christian|crist/i,
  drama:     /fiction|fic[cç][aã]o|drama|family|fam[ií]lia|novel/i,
};

// Lista curada (funciona até sem internet)
const CURATED = [
  { title: 'A Hora da Estrela', author: 'Clarice Lispector', g: ['classico', 'drama'], why: 'curtinho e marcante, um clássico brasileiro para ler numa tarde' },
  { title: 'Memórias Póstumas de Brás Cubas', author: 'Machado de Assis', g: ['classico'], why: 'ironia fina do Machado, ótimo para o desafio de "mais de 50 anos"' },
  { title: 'O Quinze', author: 'Rachel de Queiroz', g: ['classico', 'historico', 'drama'], why: 'história forte do sertão, contada com delicadeza' },
  { title: 'Torto Arado', author: 'Itamar Vieira Junior', g: ['drama', 'classico'], why: 'um dos romances brasileiros mais amados dos últimos anos' },
  { title: 'O Sol é Para Todos', author: 'Harper Lee', g: ['classico', 'drama'], why: 'emocionante e cheio de humanidade' },
  { title: 'A Menina que Roubava Livros', author: 'Markus Zusak', g: ['historico', 'drama'], why: 'uma história sobre o poder dos livros, perfeita para quem ama ler' },
  { title: 'O Nome do Vento', author: 'Patrick Rothfuss', g: ['fantasia'], why: 'fantasia envolvente e com mais de 600 páginas, vale um desafio' },
  { title: 'O Hobbit', author: 'J.R.R. Tolkien', g: ['fantasia', 'classico'], why: 'aventura aconchegante, ótima porta de entrada para fantasia' },
  { title: 'As Crônicas de Nárnia', author: 'C.S. Lewis', g: ['fantasia', 'classico'], why: 'mágico, gostoso de ler e conta como série' },
  { title: 'O Senhor dos Anéis: A Sociedade do Anel', author: 'J.R.R. Tolkien', g: ['fantasia'], why: 'é uma trilogia! vale o desafio inteiro' },
  { title: 'Orgulho e Preconceito', author: 'Jane Austen', g: ['romance', 'classico'], why: 'romance clássico com humor, mais de 200 anos de idade' },
  { title: 'Como Eu Era Antes de Você', author: 'Jojo Moyes', g: ['romance', 'drama'], why: 'romance que faz rir e chorar' },
  { title: 'Os Sete Maridos de Evelyn Hugo', author: 'Taylor Jenkins Reid', g: ['romance', 'drama'], why: 'tem número no título e é difícil de largar' },
  { title: 'Daisy Jones & The Six', author: 'Taylor Jenkins Reid', g: ['romance', 'drama'], why: 'leve, musical e diferente' },
  { title: 'A Paciente Silenciosa', author: 'Alex Michaelides', g: ['suspense'], why: 'suspense com uma reviravolta que ninguém espera' },
  { title: 'Garota Exemplar', author: 'Gillian Flynn', g: ['suspense'], why: 'suspense psicológico que prende do início ao fim' },
  { title: 'E Não Sobrou Nenhum', author: 'Agatha Christie', g: ['suspense', 'classico'], why: 'a rainha do crime no seu melhor, tem número no título também' },
  { title: 'Assassinato no Expresso do Oriente', author: 'Agatha Christie', g: ['suspense', 'classico'], why: 'mistério clássico e elegante' },
  { title: 'O Diário de Anne Frank', author: 'Anne Frank', g: ['real', 'historico'], why: 'baseado em fatos reais e inesquecível' },
  { title: 'Eu Sou Malala', author: 'Malala Yousafzai', g: ['real'], why: 'história real de coragem' },
  { title: 'Minha História', author: 'Michelle Obama', g: ['real'], why: 'biografia calorosa e inspiradora' },
  { title: 'O Rouxinol', author: 'Kristin Hannah', g: ['historico', 'drama'], why: 'duas irmãs na Segunda Guerra, muito emocionante' },
  { title: 'A Livraria Mágica de Paris', author: 'Nina George', g: ['romance', 'drama'], why: 'um livro sobre livros, aconchegante como chá' },
  { title: 'A Biblioteca da Meia-Noite', author: 'Matt Haig', g: ['drama', 'fantasia', 'bemestar'], why: 'reflexivo e cheio de esperança' },
  { title: 'Um Homem Chamado Ove', author: 'Fredrik Backman', g: ['drama'], why: 'engraçado e tocante, para aquecer o coração' },
  { title: 'Pequenas Grandes Mentiras', author: 'Liane Moriarty', g: ['suspense', 'drama'], why: 'drama com mistério, leitura rápida' },
  { title: '1984', author: 'George Orwell', g: ['ficcao', 'classico'], why: 'número no título e mais de 50 anos: dois desafios de uma vez' },
  { title: 'Fahrenheit 451', author: 'Ray Bradbury', g: ['ficcao', 'classico'], why: 'um mundo onde livros são proibidos, imperdível para leitora' },
  { title: 'A Cor Púrpura', author: 'Alice Walker', g: ['classico', 'drama'], why: 'tem uma cor no título e é lindo' },
  { title: 'O Pequeno Príncipe', author: 'Antoine de Saint-Exupéry', g: ['classico', 'bemestar'], why: 'dá para terminar em um dia (desafio!)' },
  { title: 'O Poder do Hábito', author: 'Charles Duhigg', g: ['bemestar'], why: 'ajuda a manter a rotina de leitura, inclusive' },
  { title: 'A Coragem de Ser Imperfeito', author: 'Brené Brown', g: ['bemestar'], why: 'leve e acolhedor' },
  { title: 'Cem Anos de Solidão', author: 'Gabriel García Márquez', g: ['classico', 'fantasia', 'drama'], why: 'número no título e mais de 50 anos' },
  { title: 'Jane Eyre', author: 'Charlotte Brontë', g: ['romance', 'classico'], why: 'romance gótico clássico' },
  { title: 'Mulherzinhas', author: 'Louisa May Alcott', g: ['classico', 'drama'], why: 'história de irmãs, carinhosa e atemporal' },
  { title: 'Verity', author: 'Colleen Hoover', g: ['suspense', 'romance'], why: 'muito comentado (e criticado!), bom para o desafio' },
  { title: 'É Assim que Acaba', author: 'Colleen Hoover', g: ['romance', 'drama'], why: 'um dos mais lidos (e debatidos) dos últimos anos' },
];

function norm(s) {
  return (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function tasteProfile() {
  const read = state.books.filter((b) => b.status === 'lido');
  const genres = {};
  const authors = {};
  for (const b of read) {
    const w = b.score ? (b.score - 4) / 3 : 0.5; // nota 10 pesa ~2, nota 4 pesa 0
    const text = [...(b.categories || []), b.title, b.description].join(' ');
    for (const [g, re] of Object.entries(GENRES)) if (re.test(text)) genres[g] = (genres[g] || 0) + w;
    if (b.author) authors[b.author] = (authors[b.author] || 0) + w;
  }
  const topGenres = Object.entries(genres).sort((a, b) => b[1] - a[1]).filter(([, v]) => v > 0).map(([g]) => g);
  const topAuthors = Object.entries(authors).sort((a, b) => b[1] - a[1]).filter(([, v]) => v > 0.6).map(([a]) => a);
  return { read, genres, topGenres, topAuthors };
}

const GENRE_LABEL = { romance: 'romance', fantasia: 'fantasia', suspense: 'suspense', classico: 'clássicos', historico: 'histórias de época', real: 'histórias reais', ficcao: 'ficção científica', bemestar: 'bem-estar', drama: 'dramas' };

export async function localSuggestions() {
  const p = tasteProfile();
  const readSet = new Set(state.books.map((b) => norm(b.title)));
  const scored = CURATED.filter((c) => !readSet.has(norm(c.title))).map((c) => {
    let s = Math.random() * 0.3;
    c.g.forEach((g) => { s += p.genres[g] || 0; });
    if (p.topAuthors.some((a) => norm(a) === norm(c.author))) s += 1.5;
    return { ...c, s };
  }).sort((a, b) => b.s - a.s);

  const out = scored.slice(0, 6).map((c) => ({
    title: c.title, author: c.author,
    reason: c.g.some((g) => p.topGenres.slice(0, 3).includes(g))
      ? `Porque você curte ${GENRE_LABEL[c.g.find((g) => p.topGenres.includes(g))]}: ${c.why}.`
      : `${c.why[0].toUpperCase()}${c.why.slice(1)}.`,
  }));

  // Um "mais do mesmo autor" favorito, se tiver internet
  const fav = p.topAuthors[0];
  if (fav) {
    try {
      const res = await searchBooks(`inauthor:${fav}`);
      const pick = res.find((r) => !readSet.has(norm(r.title)));
      if (pick) out.unshift({ title: pick.title, author: pick.author || fav, reason: `Você deu notas altas para ${fav}. Que tal outro livro dela(e)?`, cover: pick.cover, pages: pick.pages });
    } catch { /* sem internet, segue a lista */ }
  }
  return out.slice(0, 6);
}

export async function openAISuggestions() {
  const { openaiKey, openaiModel, openaiEndpoint } = state.settings;
  const read = state.books.filter((b) => b.status === 'lido').slice(0, 40)
    .map((b) => `- ${b.title} (${b.author || 'autor ?'}) nota ${b.score}/10${b.review ? ` — "${b.review.slice(0, 140)}"` : ''}`).join('\n');
  const reading = state.books.filter((b) => b.status === 'lendo').map((b) => b.title).join(', ');
  const body = {
    model: openaiModel || 'gpt-5.4-mini',
    messages: [
      { role: 'system', content: 'Você é uma livreira brasileira carinhosa. Sugira livros publicados no Brasil, em português. Responda só com JSON no formato {"sugestoes":[{"titulo":"","autor":"","motivo":""}]}. O motivo tem no máximo 2 frases e fala diretamente com a leitora.' },
      { role: 'user', content: `Livros que já li, com minhas notas:\n${read || '(ainda nenhum)'}\n\nLendo agora: ${reading || 'nada'}\n\nMe sugira 6 livros que eu ainda não li, variando entre o que eu gosto e uma surpresa.` },
    ],
    response_format: { type: 'json_object' },
  };
  const headers = { 'Content-Type': 'application/json' };
  if (openaiKey) headers.Authorization = `Bearer ${openaiKey}`;
  const r = await fetch(openaiEndpoint, { method: 'POST', headers, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`OpenAI respondeu ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const d = await r.json();
  const txt = d.choices?.[0]?.message?.content || '{}';
  const json = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1));
  return (json.sugestoes || []).slice(0, 6).map((s) => ({ title: s.titulo, author: s.autor, reason: s.motivo }));
}

export async function getSuggestions({ useAI } = {}) {
  const canAI = !!(state.settings.openaiKey || !/api\.openai\.com/.test(state.settings.openaiEndpoint));
  let list, source = 'local';
  if (useAI !== false && canAI) {
    try { list = await openAISuggestions(); source = 'ia'; } catch (e) { console.warn(e); list = null; source = 'local-erro'; }
  }
  if (!list) list = await localSuggestions();
  // busca capas em paralelo (sem travar se falhar)
  await Promise.all(list.map(async (s) => {
    if (s.cover) return;
    try {
      const r = await searchBooks(`${s.title} ${s.author}`);
      const m = r.find((x) => x.cover);
      if (m) { s.cover = m.cover; s.pages = s.pages || m.pages; s.categories = m.categories; s.year = m.year; }
    } catch { /* ok */ }
  }));
  return { list, source };
}
