// Interaction UI - DOM built from JavaScript

let showMessage = '';
let messageStartTime = 0;
let messageAlpha = 0;

const setMessage = (text, duration = 3) => {
  showMessage = text;
  messageStartTime = Date.now();
  messageAlpha = 0;
};

const getMessageAlpha = () => {
  if (!showMessage) return 0;
  const elapsed = (Date.now() - messageStartTime) / 1000;
  if (elapsed > 3) {
    showMessage = '';
    messageAlpha = 0;
    return 0;
  }
  if (elapsed < 2 || messageAlpha < 1) {
    messageAlpha = Math.min(1, messageAlpha + 0.1);
  } else {
    messageAlpha = 1 - Math.max(0, (elapsed - 2) / 1);
  }
  return messageAlpha;
};

const createInteractionUI = (THREE, config) => {
  const interactionConfig = config.interaction || {};
  const keys = interactionConfig.keys || { interact: 'KeyF' };

  const promptContainer = document.createElement('div');
  promptContainer.id = 'interaction-prompt';
  promptContainer.style.cssText = `
    position: fixed;
    bottom: 100px;
    left: 50%;
    transform: translateX(-50%);
    background: rgba(0, 0, 0, 0.7);
    color: white;
    padding: 12px 24px;
    border-radius: 24px;
    font-family: Arial, sans-serif;
    font-size: 16px;
    pointer-events: auto;
    z-index: 100;
    display: flex;
    align-items: center;
    gap: 12px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
  `;

  const keyLabel = document.createElement('span');
  keyLabel.id = 'interaction-key';
  keyLabel.style.cssText = 'font-weight: bold; min-width: 50px;';

  const promptText = document.createElement('span');
  promptText.id = 'interaction-text';
  promptText.style.cssText = 'flex: 1; text-align: center;';

  const messageOverlay = document.createElement('div');
  messageOverlay.id = 'interaction-message';
  messageOverlay.style.cssText = `
    position: fixed;
    bottom: 100px;
    left: 50%;
    transform: translateX(-50%);
    background: rgba(0, 0, 0, 0.85);
    color: white;
    padding: 10px 20px;
    border-radius: 16px;
    font-family: Arial, sans-serif;
    font-size: 14px;
    pointer-events: none;
    z-index: 100;
    opacity: 0;
    transition: opacity 0.3s ease;
  `;

  const inventoryPanel = document.createElement('div');
  inventoryPanel.id = 'inventory-panel';
  inventoryPanel.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: rgba(0, 0, 0, 0.7);
    color: white;
    padding: 12px;
    border-radius: 8px;
    font-family: Arial, sans-serif;
    font-size: 14px;
    pointer-events: auto;
    z-index: 100;
    max-width: 200px;
    display: none;
  `;

  const inventoryTitle = document.createElement('div');
  inventoryTitle.id = 'inventory-title';
  inventoryTitle.style.cssText = 'font-weight: bold; margin-bottom: 8px;';

  const inventoryList = document.createElement('div');
  inventoryList.id = 'inventory-list';
  inventoryList.style.cssText = 'display: flex; flex-wrap: wrap; gap: 4px;';

  inventoryPanel.appendChild(inventoryTitle);
  inventoryPanel.appendChild(inventoryList);

  keyLabel.textContent = '[F]';
  promptContainer.appendChild(keyLabel);
  promptContainer.appendChild(promptText);

  promptContainer.style.display = 'none';

  document.body.appendChild(promptContainer);
  document.body.appendChild(messageOverlay);
  document.body.appendChild(inventoryPanel);

  let currentInventory = [];

  const setInventory = (items) => {
    currentInventory = items;
    updateInventoryDisplay();
  };

  const updateInventoryDisplay = () => {
    inventoryList.innerHTML = '';
    if (currentInventory.length === 0) {
      const empty = document.createElement('div');
      empty.textContent = 'Empty';
      empty.style.opacity = '0.5';
      inventoryList.appendChild(empty);
      return;
    }
    for (const item of currentInventory) {
      const itemEl = document.createElement('div');
      itemEl.style.cssText = 'background: rgba(255,255,255,0.2); padding: 4px 8px; border-radius: 4px;';
      itemEl.textContent = item.quantity > 1 ? `${item.name} x${item.quantity}` : item.name;
      inventoryList.appendChild(itemEl);
    }
  };

  let inventoryVisible = false;
  let currentPrompt = null;

  const setPrompt = (text) => {
    currentPrompt = text;
    promptText.textContent = text || '';
  };

  const setPromptVisibility = (visible) => {
    promptContainer.style.display = visible ? 'flex' : 'none';
  };

  const setInventoryVisibility = (visible) => {
    inventoryPanel.style.display = visible ? 'block' : 'none';
    inventoryVisible = visible;
  };

  const toggleInventory = () => {
    setInventoryVisibility(!inventoryVisible);
    return inventoryVisible;
  };

  const isInventoryVisible = () => inventoryVisible;

  const isTyping = () => {
    const activeElement = document.activeElement;
    if (!activeElement) return false;
    const tagName = activeElement.tagName;
    return tagName === 'INPUT' || tagName === 'TEXTAREA';
  };

  const handleTouch = (e) => {
    if (!promptText.textContent) return;
    if (typeof window.onInteract === 'function') {
      window.onInteract();
    }
  };

  promptContainer.addEventListener('touchstart', handleTouch);

  const update = () => {
    const alpha = getMessageAlpha();
    messageOverlay.style.opacity = alpha.toString();
    messageOverlay.style.display = alpha > 0 ? 'flex' : 'none';
    messageOverlay.textContent = showMessage || '';
    setPromptVisibility(currentPrompt !== null);
  };

  const getMessageOverlay = () => messageOverlay;

  const getPromptContainer = () => promptContainer;

  return {
    promptContainer,
    messageOverlay,
    inventoryPanel,
    setPrompt,
    setInventory,
    setMessage,
    update,
    handleTouch,
    isTyping,
    getPromptContainer,
    isInventoryVisible,
    toggleInventory,
    getMessageOverlay
  };
};

const setMessageCallback = (callback) => {
};

export { createInteractionUI, setMessage };