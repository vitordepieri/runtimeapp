document.getElementById('t').onclick = () => window.runtimeApp && window.runtimeApp.tentar ? window.runtimeApp.tentar() : location.reload();
document.getElementById('c').onclick = () => window.runtimeApp && window.runtimeApp.abrirTelas();
