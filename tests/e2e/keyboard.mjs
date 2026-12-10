import process from 'node:process'

// Safari on macOS moves Tab focus only through form fields unless its keyboard-navigation setting is on, and a click
// doesn't focus a button: these keep keyboard tests meaning the same in every browser

/** Tab (or Shift+Tab) that reaches buttons and links: Alt+Tab in WebKit on macOS */
export function tabKey(browserName, shift = false) {
  return `${shift ? 'Shift+' : ''}${isMacWebKit(browserName) ? 'Alt+' : ''}Tab`
}

/** Whether a click leaves a button unfocused (WebKit on macOS) */
export function isMacWebKit(browserName) {
  return browserName === 'webkit' && process.platform === 'darwin'
}
