# 📚 Cantinho de Leitura

App (PWA, mobile-first, pt-BR) de controle de leituras com níveis, metas, desafios literários 2027,
avaliação em rosas pintadas, calendário, lembranças, melhor livro do mês, sugestões de leitura e uma **sala 3D** para decorar com moedas.

Não precisa de build: é HTML + CSS + JavaScript puro (módulos ES). three.js e as fontes já estão em `www/vendor`.

## Como abrir

```bash
npm start            # serve a pasta www em http://localhost:8080
# ou: cd www && python3 -m http.server 8080
```
Abrir `index.html` direto (file://) **não funciona** por causa dos módulos JS; precisa de um servidor.

### Colocar no celular da sua mãe (o jeito mais rápido)
Hospede a pasta `www` em qualquer hospedagem estática com HTTPS (GitHub Pages, Netlify Drop, Vercel, Cloudflare Pages).
Abra o link no celular → menu do navegador → **"Adicionar à tela inicial"**. Ele vira um app com ícone e funciona offline.

### Virar app de verdade (Android) com Capacitor
```bash
npm run cap:init     # instala Capacitor e cria o projeto android/
npm run cap:sync     # copia a pasta www para o app (rode sempre que mudar algo)
npm run cap:open     # abre no Android Studio → Run / Build APK
```
`capacitor.config.json` já aponta `webDir: "www"`.

## Onde mexer
| O quê | Arquivo |
|---|---|
| XP, curva de níveis, títulos, metas, desafios, moedas | `www/js/game.js` |
| Conferir a curva depois de mudar números | `npm run simulacao` → ver `docs/BALANCEAMENTO.md` |
| Itens da loja / preços / modelos .glb | `www/js/room/catalog.js` e `www/models/` |
| Móveis da sala (feitos no Blender) | `www/models/*.glb`; originais `.blend` na pasta `moveis-blender` do projeto |
| Janela e modelos simples de reserva (se um .glb falhar) | `www/js/room/models.js` |
| Sala 3D (câmera, toque, luzes) | `www/js/room/room3d.js` |
| Busca de livro e capa (Apple Books + Open Library, e Google Books com chave) | `www/js/books-api.js` |
| Busca na Amazon brasileira (função do Vercel, variável `SERPAPI_KEY`) | `www/api/livro.mjs` |
| Botão "Procurar com IA" (Gemini com pesquisa no Google, ou OpenAI) | `www/js/ai-search.js` |
| Sugestões (local + OpenAI) | `www/js/suggest.js` |
| Dados salvos (localStorage) e recompensas | `www/js/store.js` |
| Telas | `www/js/views/*.js` |
| Cores e visual | `www/css/app.css` (variáveis no topo) |
| Pinturas em aquarela (flores, papel, molduras) | `www/img/`, geradas por `tools/arte/pintar.mjs` |
| Ícones do menu | `www/js/icons.js` |
| Aba Avaliar | `www/js/views/avaliar.js` |

## OpenAI
Em **Ajustes**, cole a chave → as sugestões passam a vir da IA (modelo padrão `gpt-5.4-mini`, editável).
A chave fica só no aparelho e **não vai no backup**. Para publicar o app para outras pessoas, não deixe a chave no
celular: crie um servidorzinho (proxy) que guarda a chave e troque o "Endereço" em Ajustes para ele.
Nunca coloque a chave no código.

## Regras principais
- Livro: data de início → capa automática → "Lendo" → ao terminar: data final, avaliação de 0 a 5 rosas (aceita meia rosa; por dentro 3,5 rosas = 7/10), comentário → vai para **Lembranças**.
- Aba **Avaliar**: mostra os livros lidos que ainda esperam avaliação e os já avaliados. Avaliar depois não muda o XP.
- XP: 40 + 1 por página ao terminar · 10 por dia de leitura · metas mensais · metas pessoais · desafios (bem mais).
- Moedas: ao subir de nível, cumprir metas e vencer desafios. Gastas na lojinha da sala.
- Ritmo de 2 a 4 livros/mês + metas ≈ **nível 84** em 1 ano; com os 15 desafios ≈ **nível 135** (ver `docs/BALANCEAMENTO.md`).
- Backup: Ajustes → Salvar backup / Restaurar (arquivo .json).
