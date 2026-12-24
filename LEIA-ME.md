# Runtime · app de computador (Windows)

Abre cada tela do Runtime no monitor certo, em tela cheia, e coloca de volta no lugar
quando um HDMI, splitter ou dock é desligado e ligado de novo.

O app carrega o site do Runtime (vntsstagetimer.vercel.app). Tudo que muda no site
aparece no app, sem reinstalar.

## Como gerar o instalador (uma vez)
1. Crie um repositório novo no GitHub chamado `runtime-app`.
2. Envie todos os arquivos desta pasta, inclusive a pasta `.github` (Add file → Upload files).
3. Abra a aba **Actions**: o "Gerar instalador do Runtime (Windows)" roda sozinho (uns 5 minutos).
4. Quando ficar verde, clique nele e baixe **Runtime-instalador-Windows** (em Artifacts).
5. Descompacte e rode `Runtime-Setup-1.0.0.exe`. O Windows avisa "aplicativo desconhecido":
   clique em **Mais informações → Executar assim mesmo**.

## Como usar
1. Abra o Runtime pelo atalho na Área de Trabalho.
2. Toque em **Identificar monitores** para ver o número de cada um.
3. Cole o **link sem login** (Ajustes → Links sem login do site).
4. Em **Telas**, escolha para cada uma: tela do Runtime, monitor, tela cheia e "quem é" (Palco).
5. **Salvar** e **▶ Abrir todas as telas**.

Nas telas: F11 entra e sai da tela cheia; Ctrl + R recarrega.
