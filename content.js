// Phase 1: Navigate from event detail to ticket selection
console.log('HKT Ticket Bot - Content Script Loaded');

let stopped = false;
const pendingTimers = new Set();

function safeTimeout(fn, delay) {
  if (stopped) return;
  const id = setTimeout(() => {
    pendingTimers.delete(id);
    if (!stopped) fn();
  }, delay);
  pendingTimers.add(id);
  return id;
}

function stopAll() {
  stopped = true;
  for (const id of pendingTimers) clearTimeout(id);
  pendingTimers.clear();
  observer.disconnect();
  console.log('HKT Ticket Bot - Stopped');
}

// Helper: find a button by its text content
function findButtonByText(text) {
  for (const btn of document.querySelectorAll('button')) {
    if (btn.textContent.includes(text)) return btn;
  }
  return null;
}

// Helper: querySelector using partial class name (handles CSS Modules hashed classes)
function qsByClass(root, baseName) {
  return root.querySelector(`[class*="${baseName}"]`);
}
function qsAllByClass(root, baseName) {
  return root.querySelectorAll(`[class*="${baseName}"]`);
}

// Function to click the "知悉並同意" (Acknowledge and Agree) button
function clickAcknowledgeButton() {
  const btn = findButtonByText('知悉並同意');
  if (btn) {
    console.log('Found acknowledge button, clicking...');
    btn.click();
    return true;
  }
  return false;
}

// Function to click the "立即購買" (Buy Now) button
function clickBuyNowButton() {
  const btn = findButtonByText('立即購買');
  if (btn) {
    console.log('Found buy now button, clicking...');
    btn.click();
    return true;
  }
  return false;
}

// Check if we're on the event detail page
function isEventDetailPage() {
  return window.location.hash.includes('/allEvents/detail?projectId=');
}

// Main automation function for Phase 1
function runPhase1() {
  if (!isEventDetailPage()) {
    console.log('Not on event detail page, skipping Phase 1');
    return;
  }

  console.log('On event detail page, starting Phase 1 automation...');

  // Try to click acknowledge button first
  if (clickAcknowledgeButton()) {
    // Wait a bit for the popup to close, then click buy now
    safeTimeout(() => {
      clickBuyNowButton();
    }, 500);
  } else {
    // If no acknowledge button, try buy now directly
    clickBuyNowButton();
  }
}

// Wait for page to be fully loaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    safeTimeout(runPhase1, 1000);
  });
} else {
  safeTimeout(runPhase1, 1000);
}

// Also watch for dynamic content changes (since it's a SPA)
const observer = new MutationObserver((mutations) => {
  if (stopped) return;
  // Check if acknowledge button appears
  if (clickAcknowledgeButton()) {
    safeTimeout(() => {
      clickBuyNowButton();
    }, 500);
  }
});

observer.observe(document.body, {
  childList: true,
  subtree: true
});

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'runPhase1') {
    stopped = false;
    runPhase1();
    sendResponse({ status: 'Phase 1 started' });
  } else if (request.action === 'runPhase2') {
    stopped = false;
    runPhase2(request.config);
    sendResponse({ status: 'Phase 2 started' });
  } else if (request.action === 'runPhase3') {
    stopped = false;
    runPhase3();
    sendResponse({ status: 'Phase 3 started' });
  } else if (request.action === 'stopAll') {
    stopAll();
    sendResponse({ status: 'Stopped' });
  }
});

// Auto-run Phase 3 on SPA navigation to confirmOrder
function onUrlChange() {
  console.log('URL changed:', window.location.hash);
  if (isConfirmOrderPage()) {
    console.log('Detected confirmOrder page, running Phase 3...');
    safeTimeout(runPhase3, 1000);
  }
}

window.addEventListener('hashchange', onUrlChange);
window.addEventListener('popstate', onUrlChange);

// ========== PHASE 3: Confirm Order ==========

function isConfirmOrderPage() {
  return window.location.hash.includes('/confirmOrder?');
}

function runPhase3() {
  if (!isConfirmOrderPage()) {
    console.log('Not on confirm order page, skipping Phase 3');
    return;
  }

  console.log('On confirm order page, starting Phase 3 automation...');

  // Step 1: Click agreement checkbox if not already selected
  safeTimeout(() => {
    const checkbox = document.querySelector('[class*="agreementCheckBox"]');
    if (checkbox) {
      const icon = checkbox.querySelector('[class*="agreementIcon"]');
      const isSelected = icon && icon.className.includes('agreementIconSelected');
      if (!isSelected) {
        console.log('Clicking agreement checkbox...');
        checkbox.click();
      } else {
        console.log('Agreement checkbox already selected');
      }
    } else {
      console.log('Agreement checkbox not found');
    }

    // Step 2: Click 分配座位 button
    safeTimeout(() => {
      const buttons = document.querySelectorAll('button');
      for (const btn of buttons) {
        if (btn.textContent.includes('分配座位')) {
          console.log('Found 分配座位 button, clicking...');
          btn.click();
          return;
        }
      }
      console.log('分配座位 button not found');
    }, 500);
  }, 500);
}



// Check if we're on the ticket selection page
function isTicketSelectionPage() {
  return window.location.hash.includes('/allEvents/detail/selectTicket?activityId=');
}

// Function to select session by date
function selectSession(sessionDate) {
  if (!sessionDate) {
    console.log('No session date configured');
    return false;
  }

  const sessions = qsAllByClass(document, 'sessionList');
  for (const session of sessions) {
    const caption = qsByClass(session, 'eventCaption')?.querySelector('span');
    if (caption && caption.textContent.includes(sessionDate)) {
      console.log('Found matching session:', caption.textContent);
      session.click();
      return true;
    }
  }

  console.log('Session not found:', sessionDate);
  return false;
}

// Function to select ticket category (A/B/C)
function selectTicketCategory(category) {
  if (!category) {
    console.log('No ticket category configured');
    return false;
  }

  const ticketItems = qsAllByClass(document, 'levelItem');
  for (const item of ticketItems) {
    const text = item.textContent;
    if (text.startsWith(category + '/')) {
      console.log('Found matching ticket category:', text);
      item.click();
      return true;
    }
  }

  console.log('Ticket category not found:', category);
  return false;
}

function setTicketQuantity(ticketCategory, ticketType, quantity) {
  console.log('setTicketQuantity called with:', ticketCategory, ticketType, quantity);
  if (!quantity || quantity < 1) return true;

  // 1. 找對應 ticketCategory 的 bui-card
  let targetCard = null;
  const categoryEls = document.querySelectorAll('[class*="sameSourceTicket"]');
  console.log(`[1] sameSourceTicket 找到 ${categoryEls.length} 個`);

  for (const el of categoryEls) {
    const ticketNumEl = el.querySelector('[class*="ticketNum"]');
    console.log(`[1] ticketNum text:`, ticketNumEl ? ticketNumEl.textContent.trim() : 'null');
    if (ticketNumEl && ticketNumEl.textContent.startsWith(ticketCategory + '/')) {
      targetCard = el.parentElement.querySelector('[class*="bui-card"]');
      console.log(`[1] 找到 bui-card:`, targetCard ? targetCard.className : 'null');
      break;
    }
  }

  if (!targetCard) {
    console.log('[1] 找不到對應的 bui-card:', ticketCategory);
    return false;
  }

  // 2. 在 bui-card 內找對應 ticketType 的 numList
  let targetRow = null;
  const numLists = targetCard.querySelectorAll('[class*="numList"]');
  console.log(`[2] numList 找到 ${numLists.length} 個`);

  for (const row of numLists) {
    const ticketNumEl = row.querySelector('[class*="ticketNum"]');
    console.log(`[2] ticketNum text:`, ticketNumEl ? ticketNumEl.textContent.trim() : 'null');
    if (ticketNumEl && ticketNumEl.textContent.includes(ticketType)) {
      targetRow = row;
      console.log(`[2] 找到目標 numList`);
      break;
    }
  }

  if (!targetRow) {
    console.log('[2] 找不到該票種:', ticketType);
    return false;
  }

  // 3. 找 buyNum 內第三個 span (plus button)
  const buyNumDiv = targetRow.querySelector('[class*="buyNum"]');
  console.log(`[3] buyNum:`, buyNumDiv ? buyNumDiv.className : 'null');
  if (!buyNumDiv) {
    console.log('[3] 找不到 buyNum');
    return false;
  }

  const spans = buyNumDiv.querySelectorAll(':scope > span');
  console.log(`[3] buyNum 內 span 數量: ${spans.length}`);
  const plusSpan = spans[2];
  console.log(`[3] plusSpan:`, plusSpan ? plusSpan.className : 'null');
  if (!plusSpan) {
    console.log('[3] 找不到 plus span');
    return false;
  }

  // 4. 點擊 quantity 次（預設為 0，所以點 quantity 次）
  console.log(`準備點擊 plus ${quantity} 次`);
  for (let i = 0; i < quantity; i++) {
    setTimeout(() => {
      plusSpan.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      plusSpan.click();
      plusSpan.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      console.log(`已點擊第 ${i + 1} 次`);
    }, i * 250);
  }

  return true;
}

// Helper function to wait for an element to appear
function waitForElement(selector, timeout = 5000) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(selector)) return resolve();
    const observer = new MutationObserver(() => {
      if (document.querySelector(selector)) {
        observer.disconnect();
        resolve();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => { observer.disconnect(); reject(); }, timeout);
  });
}

// Function to click the "下一步" (Next) button
function clickNextButton() {
  const buttons = document.querySelectorAll('button');
  for (const btn of buttons) {
    if (btn.textContent.includes('下一步')) {
      console.log('Found next button, clicking...');
      btn.click();
      return true;
    }
  }
  return false;
}

// Main automation function for Phase 2
function runPhase2(config) {
  if (!isTicketSelectionPage()) {
    console.log('Not on ticket selection page, skipping Phase 2');
    return;
  }

  console.log('On ticket selection page, starting Phase 2 automation...');
  console.log('Config:', config);

  // Step 1: Select session
  safeTimeout(() => {
    if (selectSession(config.sessionDate)) {
      // Step 2: Select ticket category
      safeTimeout(() => {
        if (selectTicketCategory(config.ticketCategory)) {
          console.log('Session and ticket category selected');
          // Step 3: 等待 sameSourceTicket 出現後再設定數量
          const quantity = config.ticketQuantity || 1;
          const ticketType = config.ticketType || '普通票';
          waitForElement('[class*="sameSourceTicket"]', 5000).then(() => {
            console.log('sameSourceTicket 已出現，開始設定數量');
            setTicketQuantity(config.ticketCategory, ticketType, quantity);
            // Step 4: Click next button (wait longer to ensure quantity is set)
            setTimeout(() => {
              clickNextButton();
            }, quantity * 250 + 500);
          }).catch(() => {
            console.log('等待 sameSourceTicket 超時');
          });
        }
      }, 500);
    }
  }, 500);
}

