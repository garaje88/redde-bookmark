async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

// Muestra título y dominio de la pestaña que se va a guardar
getActiveTab().then((tab) => {
  if (!tab) return;
  document.getElementById('page-title').textContent = tab.title || tab.url;
  try {
    document.getElementById('page-domain').textContent = new URL(tab.url).hostname.replace('www.', '');
  } catch {
    // URL interna del navegador (chrome://, etc.)
  }
});

document.getElementById('save').addEventListener('click', async () => {
  const { url } = await getActiveTab();
  const target = `https://TU_DOMINIO/app/new?url=${encodeURIComponent(url)}`; // ej: http://localhost:4321
  chrome.tabs.create({ url: target });
});
