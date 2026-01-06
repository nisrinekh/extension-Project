chrome.runtime.onInstalled.addListener(() => {
  // Créer le menu contextuel
  chrome.contextMenus.create({
    id: "translateToDarija",
    title: "Translate to Darija",
    contexts: ["selection"]
  });
  
  console.log("Extension installed and context menu created");
});

// Écouter les clics sur le menu contextuel
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  console.log("=== CONTEXT MENU CLICKED ===");
  console.log("Tab ID:", tab.id);
  console.log("Selected text:", info.selectionText);
  
  if (info.menuItemId !== "translateToDarija") {
    return;
  }
  
  if (!info.selectionText || info.selectionText.trim() === "") {
    console.log("No text selected");
    sendMessageToTab(tab.id, {
      type: "showTranslation",
      text: "⚠️ No text selected."
    });
    return;
  }
  
  try {
    console.log("Sending request to API...");
    
    // Appeler votre API Java
    const response = await fetch("http://localhost:8084/traduction/api/translator/translate", {
      method: "POST",
      headers: { 
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Authorization": "Basic " + btoa("nis:1234")
      },
      body: JSON.stringify({ 
        text: info.selectionText.trim() 
      })
    });
    
    console.log("API Response status:", response.status);
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status} - ${response.statusText}`);
    }
    
    const data = await response.json();
    console.log("API Response data:", data);
    
    // Envoyer la traduction au content script
    sendMessageToTab(tab.id, {
      type: "showTranslation",
      original: info.selectionText,
      translation: data.translatedText || data.result || data,
      error: data.error || null
    });
    
  } catch (error) {
    console.error("Translation request failed:", error);
    
    // Envoyer un message d'erreur
    sendMessageToTab(tab.id, {
      type: "showTranslation",
      original: info.selectionText,
      translation: null,
      error: `Connection error: ${error.message}. Make sure the Java backend is running on http://localhost:8084`
    });
  }
});

// Fonction pour envoyer des messages au content script
function sendMessageToTab(tabId, message) {
  console.log("Sending message to tab", tabId, ":", message);
  
  chrome.tabs.sendMessage(tabId, message)
    .then(response => {
      console.log("Message delivered successfully. Response:", response);
    })
    .catch(error => {
      console.error("Failed to send message to tab:", error.message);
      
      // Si le content script n'est pas prêt, on l'injecte dynamiquement
      if (error.message.includes("Receiving end does not exist") || 
          error.message.includes("Could not establish connection")) {
        
        console.log("Content script not ready. Injecting dynamically...");
        
        // Injecter le content script
        chrome.scripting.executeScript({
          target: { tabId: tabId },
          files: ['content.js']
        })
        .then(() => {
          console.log("Content script injected. Retrying message...");
          
          // Réessayer après injection
          setTimeout(() => {
            chrome.tabs.sendMessage(tabId, message)
              .then(() => console.log("Message sent after injection"))
              .catch(err => console.error("Still failed after injection:", err));
          }, 500);
        })
        .catch(injectionError => {
          console.error("Failed to inject content script:", injectionError);
        });
      }
    });
}

// Toggle sidebar when the extension action (toolbar icon) is clicked
chrome.action.onClicked.addListener((tab) => {
  if (!tab || !tab.id) return;
  sendMessageToTab(tab.id, { type: 'toggleSidebar' });
});

// Handle requests from content script (e.g., re-translate / refresh)
chrome.runtime.onMessage.addListener(async (message, sender, sendResponse) => {
  if (!message || !message.type) return;

  if (message.type === 'requestTranslation') {
    const text = message.text || '';
    const tabId = sender && sender.tab && sender.tab.id;
    if (!tabId) {
      sendResponse({ status: 'error', message: 'No tab id available' });
      return;
    }

    try {
      const response = await fetch("http://localhost:8084/traduction/api/translator/translate", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": "Basic " + btoa("user:12345678")
        },
        body: JSON.stringify({ text })
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();

      sendMessageToTab(tabId, {
        type: 'showTranslation',
        original: text,
        translation: data.translatedText || data.result || data,
        error: data.error || null
      });

      sendResponse({ status: 'ok' });
    } catch (err) {
      console.error('requestTranslation failed', err);
      sendMessageToTab(tabId, {
        type: 'showTranslation',
        original: text,
        translation: null,
        error: `Connection error: ${err.message}`
      });
      sendResponse({ status: 'error', message: err.message });
    }

    return true; // will respond asynchronously
  }
});