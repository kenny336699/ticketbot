// Load saved configuration
chrome.storage.local.get(['sessionDate', 'ticketCategory', 'ticketType', 'ticketQuantity'], (result) => {
  if (result.sessionDate) {
    document.getElementById('sessionDate').value = result.sessionDate;
  }
  if (result.ticketCategory) {
    document.getElementById('ticketCategory').value = result.ticketCategory;
  }
  if (result.ticketType) {
    document.getElementById('ticketType').value = result.ticketType;
  }
  if (result.ticketQuantity) {
    document.getElementById('ticketQuantity').value = result.ticketQuantity;
  } else {
    document.getElementById('ticketQuantity').value = '1';
  }
});

// Save configuration
document.getElementById('saveConfigBtn').addEventListener('click', () => {
  const sessionDate = document.getElementById('sessionDate').value;
  const ticketCategory = document.getElementById('ticketCategory').value;
  const ticketType = document.getElementById('ticketType').value;
  const ticketQuantity = parseInt(document.getElementById('ticketQuantity').value) || 1;

  chrome.storage.local.set({ sessionDate, ticketCategory, ticketType, ticketQuantity }, () => {
    const statusDiv = document.getElementById('status');
    statusDiv.textContent = '設定已儲存';
    setTimeout(() => {
      statusDiv.textContent = 'Ready';
    }, 2000);
  });
});

// Phase 1 button
document.getElementById('phase1Btn').addEventListener('click', async () => {
  const statusDiv = document.getElementById('status');
  statusDiv.textContent = 'Running Phase 1...';

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    // Check if we're on the correct domain
    if (!tab.url || !tab.url.includes('hkt.hkticketing.com')) {
      statusDiv.textContent = 'Please navigate to hkt.hkticketing.com first';
      return;
    }

    const response = await chrome.tabs.sendMessage(tab.id, { action: 'runPhase1' });
    statusDiv.textContent = response.status || 'Phase 1 completed';
  } catch (error) {
    if (error.message.includes('Receiving end does not exist')) {
      statusDiv.textContent = 'Please refresh the page and try again';
    } else {
      statusDiv.textContent = 'Error: ' + error.message;
    }
  }
});

// Phase 3 button
document.getElementById('phase3Btn').addEventListener('click', async () => {
  const statusDiv = document.getElementById('status');
  statusDiv.textContent = 'Running Phase 3...';

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab.url || !tab.url.includes('hkt.hkticketing.com')) {
      statusDiv.textContent = 'Please navigate to hkt.hkticketing.com first';
      return;
    }

    const response = await chrome.tabs.sendMessage(tab.id, { action: 'runPhase3' });
    statusDiv.textContent = response.status || 'Phase 3 completed';
  } catch (error) {
    if (error.message.includes('Receiving end does not exist')) {
      statusDiv.textContent = 'Please refresh the page and try again';
    } else {
      statusDiv.textContent = 'Error: ' + error.message;
    }
  }
});

// Stop All button
document.getElementById('stopAllBtn').addEventListener('click', async () => {
  const statusDiv = document.getElementById('status');
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab.url && tab.url.includes('hkt.hkticketing.com')) {
      await chrome.tabs.sendMessage(tab.id, { action: 'stopAll' });
    }
  } catch (_) {}
  statusDiv.textContent = 'Stopped';
});

// Phase 2 button
document.getElementById('phase2Btn').addEventListener('click', async () => {
  const statusDiv = document.getElementById('status');
  statusDiv.textContent = 'Running Phase 2...';

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab.url || !tab.url.includes('hkt.hkticketing.com')) {
      statusDiv.textContent = 'Please navigate to hkt.hkticketing.com first';
      return;
    }

    // Get saved configuration
    const config = await chrome.storage.local.get(['sessionDate', 'ticketCategory', 'ticketType', 'ticketQuantity']);

    const response = await chrome.tabs.sendMessage(tab.id, {
      action: 'runPhase2',
      config: config
    });
    statusDiv.textContent = response.status || 'Phase 2 completed';
  } catch (error) {
    if (error.message.includes('Receiving end does not exist')) {
      statusDiv.textContent = 'Please refresh the page and try again';
    } else {
      statusDiv.textContent = 'Error: ' + error.message;
    }
  }
});
