const main = document.querySelector('#main');
const entry = document.querySelector('#beta-settings-entry');

function linkBeta() {
  const settings = main.querySelector('.settings-layout > .panel');
  if (settings && !settings.querySelector('.beta-settings')) {
    settings.append(entry.content.cloneNode(true));
  }
}

new MutationObserver(linkBeta).observe(main, { childList: true });
linkBeta();
