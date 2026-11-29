// Runs before the page paints: marks that JavaScript is on, so reveal-on-scroll may hide
// content until it scrolls in. Without this class (script blocked or failed) everything shows.
document.documentElement.classList.add('js');
