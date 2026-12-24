// Antes do Runtime carregar, diz para a tela de Palco "quem ela é" (Geral, Pregador...).
// Assim cada TV recebe só as mensagens dela, sem ninguém precisar escolher no menu.
try {
  const arg = process.argv.find(a => a.startsWith('--rt-tela='));
  if (arg) {
    const valor = decodeURIComponent(arg.slice('--rt-tela='.length));
    if (valor) localStorage.setItem('rt-tela', valor);
  }
} catch (e) { /* sem acesso ao armazenamento: a tela usa o padrão */ }
