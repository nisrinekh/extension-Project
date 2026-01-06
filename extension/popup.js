const translateBtn = document.getElementById("translateBtn");
const spinner = document.getElementById("spinner");
const outputText = document.getElementById("outputText");

translateBtn.addEventListener("click", async () => {
  const inputText = document.getElementById("inputText").value || "";

  // simple UX: show spinner and disable button
  translateBtn.disabled = true;
  spinner.classList.remove('hidden');
  const btnTextEl = document.querySelector('.btn-text');
  if (btnTextEl) btnTextEl.style.opacity = '0.6';

  try {
    const response = await fetch("http://localhost:8084/traduction/api/translator/translate", {
      method: "POST",
      headers: { 
        "Content-Type": "application/json",
        "Authorization": "Basic " + btoa("user:12345678")
      },
      body: JSON.stringify({ text: inputText })
    });

    const data = await response.json();

    if (data.error) {
      outputText.innerText = "Erreur : " + data.error;
      outputText.setAttribute('dir', 'ltr');
    } else {
      const txt = data.translation || '(Aucune réponse)';
      outputText.innerText = txt;
      // detect Arabic characters and set direction
      const hasArabic = /[\u0600-\u06FF]/.test(txt);
      outputText.setAttribute('dir', hasArabic ? 'rtl' : 'ltr');
    }
  } catch (error) {
    outputText.innerText = "Erreur de connexion.";
    outputText.setAttribute('dir', 'ltr');
    console.error("Translation error:", error);
  } finally {
    translateBtn.disabled = false;
    spinner.classList.add('hidden');
    if (btnTextEl) btnTextEl.style.opacity = '';
  }
});

// copy button
const copyBtn = document.getElementById('copyBtn');
if (copyBtn) {
  copyBtn.addEventListener('click', async () => {
    const text = outputText.innerText || '';
    if (!text) return;
    const prev = copyBtn.innerText;
    try {
      await navigator.clipboard.writeText(text);
      copyBtn.innerText = 'Copié';
      setTimeout(() => copyBtn.innerText = prev, 1400);
    } catch (e) {
      copyBtn.innerText = 'Erreur';
      setTimeout(() => copyBtn.innerText = prev, 1400);
    }
  });
}

// close button
const closeBtn = document.getElementById('closeBtn');
if (closeBtn) closeBtn.addEventListener('click', () => window.close());