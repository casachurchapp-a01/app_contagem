# Casa Church · Controle de Lugares

App para os obreiros marcarem os lugares do templo em tempo real.
Instala direto pelo navegador (sem App Store nem Play Store) e usa uma **Planilha Google** como banco de dados. **Custo: zero.**

## O que tem

- **Mapa do Templo:** púlpito, corredor central, **Lado A** e **Lado B**, F1 a F14 com 11 lugares por lado (308 no total)
- **Dois perfis:**
  - **Líder:** abre o culto, marca os lugares (livre/ocupado), edita o layout e encerra o culto
  - **Obreiro:** só visualiza o mapa, os contadores e o relatório, em tempo real. Não consegue alterar nada
- **Toque no "F" da fileira:** abre a fileira ampliada, com lugares numerados (o líder também ocupa/libera a fileira inteira)
- **Aviso de lotação:** mostra a % e para qual lado e fileiras direcionar as pessoas
- **Contadores:** Livres, Ocupados, Total, % de Lotação e um resumo separado de cada lado
- **Tempo real:** todos veem as mesmas marcações (atualiza a cada 3 segundos)
- **Sem sinal no templo?** As marcações do líder ficam na fila do celular e sobem sozinhas quando a internet volta
- **Modo Edição (só líder), cada lado independente:**
  - Escolha **Lado A** ou **Lado B** e adicione/remova fileiras no fundo daquele lado
  - Mude quantos lugares tem cada fileira daquele lado
  - **Lista fileira por fileira:** cada fileira tem − e + para mudar os lugares de cada lado e ✕ para tirar a fileira só daquele lado (ex.: tirar a F5 do Lado A e manter a F5 do Lado B). Fileira tirada fica como "sem fileira" com o botão **Pôr** para voltar. Tocar no F do mapa pula até a fileira na lista
  - **Salvar layout** envia para todos
- **Relatório:** presentes, livres, lotação por lado e por fileiras, mapa de ocupação, **Exportar PDF** e **Enviar no WhatsApp**
- **Histórico:** cada toque fica registrado na aba Log (quem, onde e quando)

## Atualizando de uma versão anterior

1. Cole o novo `apps-script/Codigo.gs` no Apps Script e salve
2. **Implantar → Gerenciar implantações → lápis → Versão: Nova versão → Implantar** (a URL continua a mesma)
3. Suba o novo `index.html` e o `sw.js` no GitHub
4. Marcações antigas de "Ala Oeste/Leste" viram "Lado A/B" automaticamente

---

## Passo 1 · Criar a planilha (10 minutos, uma vez só)

1. Entre na conta Google da igreja e crie uma **Planilha em branco** (ex.: "Casa Church Lugares")
2. Menu **Extensões → Apps Script**
3. Apague o que estiver lá e cole todo o conteúdo do arquivo `apps-script/Codigo.gs`
4. Clique no disquete para salvar
5. No topo, escolha a função **setup** e clique em **Executar**
   - O Google vai pedir autorização. Clique em *Revisar permissões*, escolha a conta da igreja, depois *Avançado → Acessar (não seguro)*. É o seu próprio script, pode confiar
6. Volte na planilha: vão aparecer as abas **Config**, **Cultos** e **Log**
7. Na aba **Config**, **troque os PINs**:
   - `pinObreiro` (padrão 1234): para toda a equipe
   - `pinLider` (padrão 4321): só para o líder dos obreiros

## Passo 2 · Publicar o backend

1. No Apps Script: **Implantar → Nova implantação**
2. Na engrenagem, escolha **App da Web**
3. Preencha:
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
4. **Implantar** e copie a URL que termina em `/exec`

> Mexeu no código depois? Use **Implantar → Gerenciar implantações → editar (lápis) → Nova versão**. Assim a URL continua a mesma.

## Passo 3 · Colocar a URL no app

**Opção A, recomendada:** abra o `index.html`, procure por `API_URL: ''` no começo do script e cole a URL entre as aspas:

```js
const CONFIG = {
  API_URL: 'https://script.google.com/macros/s/SEU_CODIGO/exec'
};
```

Assim todo obreiro já entra conectado.

**Opção B:** deixe em branco e cole a URL em *Conexão com a planilha*, na tela de login de cada celular.

## Passo 4 · Publicar no GitHub Pages

1. Crie um repositório no GitHub (ex.: `casa-church-lugares`)
2. Envie todos os arquivos desta pasta (a pasta `apps-script` pode ir junto, não atrapalha)
3. **Settings → Pages →** branch `main`, pasta `/ (root)` → **Save**
4. Em 1 ou 2 minutos o app fica em `https://SEU-USUARIO.github.io/casa-church-lugares/`

## Passo 5 · Instalar no celular

- **iPhone (Safari):** abrir o link → botão **Compartilhar** → **Adicionar à Tela de Início**
- **Android (Chrome):** abrir o link → menu **⋮** → **Instalar app** (ou *Adicionar à tela inicial*)

Pronto: ícone da Casa Church na tela, abre em tela cheia, igual app de loja.

---

## Teste de 5 minutos com a equipe

1. Líder e dois obreiros instalam e entram com o PIN
2. O líder toca em **Começar culto** com a data e hora de hoje. Os obreiros tocam no culto em *Cultos* (a lista atualiza sozinha)
3. O líder marca lugares e os obreiros conferem se aparecem em até 3 segundos. Um obreiro tenta tocar numa cadeira e recebe o aviso de "só visualização"
4. O líder liga o modo avião, marca 3 lugares (aparecem com contorno tracejado), desliga o modo avião e vê tudo sincronizar
5. Líder entra em **Modo Edição**, toca na F5 e tira ela só do Lado A, adiciona uma fileira no fundo do Lado B, salva e confere nos celulares dos obreiros
6. Líder abre **Relatório**, envia no WhatsApp e encerra o culto
7. Confira a aba **Cultos** e a aba **Log** na planilha

## Perguntas rápidas

**É grátis mesmo?** Sim. O Google Apps Script grátis dá conta folgado de uma equipe de obreiros num culto.

**Quantos obreiros ao mesmo tempo?** Uns 10 tranquilo. Se forem muitos mais, aumente `atualizacaoSeg` na aba Config para 5.

**O logo é o oficial?** O `logo.svg` é uma versão desenhada a partir da referência. Para usar o arquivo oficial, substitua o `logo.svg` (mesmo nome) e, se quiser, os ícones `icon-192.png` e `icon-512.png`.

**Atualizei o app e o celular mostra a versão antiga.** Troque `v1` por `v2` no começo do `sw.js` e publique de novo.

**Dá pra usar sem planilha?** Dá. Sem URL configurada, o app roda em *Modo local*: funciona offline, mas só naquele celular. PINs do modo local: obreiro 1234, líder 4321.
