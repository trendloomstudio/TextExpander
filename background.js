chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'save-snippet',
    title: 'Save selection as snippet',
    contexts: ['selection']
  });
  chrome.contextMenus.create({
    id: 'search-snippets',
    title: 'Search snippets...',
    contexts: ['editable']
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'save-snippet') {
    chrome.tabs.sendMessage(tab.id, {
      action: 'save-selection',
      text: info.selectionText
    }).catch(() => {});
  }
  if (info.menuItemId === 'search-snippets') {
    chrome.tabs.sendMessage(tab.id, {
      action: 'quick-search'
    }).catch(() => {});
  }
});

chrome.commands.onCommand.addListener((command) => {
  if (command === 'quick-search') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { action: 'quick-search' }).catch(() => {});
      }
    });
  }
});
