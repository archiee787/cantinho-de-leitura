import * as S from '../store.js';
import { esc, toast, confirmBox } from '../ui.js';

export default function settings(el) {
  const st = S.state;
  el.innerHTML = `
    <div class="card stack">
      <h3>Perfil</h3>
      <label class="field"><span>Seu nome</span><input id="name" value="${esc(st.profile.name)}"></label>
    </div>

    <div class="card stack" style="margin-top:14px">
      <h3>💾 Backup</h3>
      <p class="small muted" style="margin:0">Seus dados ficam só neste aparelho. Faça um backup de vez em quando (ou antes de trocar de celular).</p>
      <div class="row"><button class="btn soft grow" id="exp">Salvar backup</button><button class="btn soft grow" id="copy">Copiar backup</button><label class="btn ghost grow" style="cursor:pointer">Restaurar<input type="file" id="imp" accept="application/json,.json" hidden></label></div>
    </div>

    <div class="card stack" style="margin-top:14px">
      <h3>🤖 IA (opcional)</h3>
      <p class="small muted" style="margin:0">Cole uma chave da OpenAI para as sugestões virem da IA e para o botão "Procurar com IA" achar livros que a busca não acha. Cada uso gasta um pouquinho de crédito da OpenAI. As chaves da IA ficam só neste aparelho e não vão no backup.</p>
      <label class="field"><span>Chave do Gemini (para "Procurar com IA" pesquisar no Google)</span><input id="gemkey" type="password" autocomplete="off" value="${esc(st.settings.geminiKey || '')}"></label>
      <label class="field"><span>Chave da OpenAI</span><input id="key" type="password" autocomplete="off" placeholder="sk-..." value="${esc(st.settings.openaiKey)}"></label>
      <div class="grid2">
        <label class="field"><span>Modelo</span><input id="model" value="${esc(st.settings.openaiModel)}"></label>
        <label class="field"><span>Endereço (avançado)</span><input id="endp" value="${esc(st.settings.openaiEndpoint)}"></label>
      </div>
      <label class="field"><span>Chave do Google Books (opcional, se a busca de capas falhar)</span><input id="gkey" autocomplete="off" value="${esc(st.settings.googleKey || '')}"></label>
      <button class="btn" id="save">Salvar ajustes</button>
    </div>

    <div class="card stack" style="margin-top:14px">
      <h3>Zona de perigo</h3>
      <button class="btn ghost" id="reset">Apagar tudo e começar do zero</button>
    </div>
    <p class="center small muted" style="margin-top:18px">Cantinho de Leitura · feito com carinho 🌹</p>`;

  el.querySelector('#save').onclick = () => {
    st.profile.name = el.querySelector('#name').value.trim();
    st.settings.openaiKey = el.querySelector('#key').value.trim();
    st.settings.openaiModel = el.querySelector('#model').value.trim() || 'gpt-5.4-mini';
    st.settings.openaiEndpoint = el.querySelector('#endp').value.trim() || 'https://api.openai.com/v1/chat/completions';
    st.settings.geminiKey = el.querySelector('#gemkey').value.trim();
    st.settings.googleKey = el.querySelector('#gkey').value.trim();
    S.save();
    toast('✔ Ajustes salvos');
  };
  el.querySelector('#name').onchange = () => { st.profile.name = el.querySelector('#name').value.trim(); S.save(); };
  el.querySelector('#exp').onclick = () => {
    const blob = new Blob([S.exportData()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `cantinho-leitura-backup-${S.today()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  el.querySelector('#copy').onclick = async () => {
    try { await navigator.clipboard.writeText(S.exportData()); toast('✔ Backup copiado. Cole num bloco de notas ou mande pra você mesma.'); } catch { toast('Não consegui copiar aqui 😕'); }
  };
  el.querySelector('#imp').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (!(await confirmBox('Restaurar este backup? Os dados atuais serão substituídos.', 'Restaurar'))) return;
    try { S.importData(await f.text()); toast('✔ Backup restaurado'); location.hash = '#/inicio'; location.reload(); } catch (err) { toast('Arquivo inválido 😕'); }
  };
  el.querySelector('#reset').onclick = async () => {
    if (!(await confirmBox('Tem certeza? Isso apaga todos os livros, XP, moedas e a sala.', 'Apagar tudo'))) return;
    if (!(await confirmBox('Última chance: apagar mesmo?', 'Sim, apagar'))) return;
    S.resetAll();
    location.hash = '#/inicio';
    location.reload();
  };
}
