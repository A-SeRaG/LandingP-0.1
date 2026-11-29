// Runs in <head> before the first paint. Kept as a file (not inline) so the site's
// Content-Security-Policy (script-src 'self') allows it.
// 1) the hero's entrance: the words wait for motion.js instead of flashing (700ms safety mark)
document.documentElement.classList.add('m-enter');
setTimeout(() => document.documentElement.classList.add('m-enter-done'), 700);
// 2) the moments' guard: their finished state shows if the loader is late (2.5s safety mark)
document.documentElement.classList.add('mo-js');
setTimeout(() => document.documentElement.classList.add('mo-safe'), 2500);
