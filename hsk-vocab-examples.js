(() => {
    const toggle = document.getElementById('vocab-examples-toggle');
    const grid = document.getElementById('vocab-grid');
    if (!toggle || !grid) return;

    toggle.addEventListener('click', () => {
        const visible = !grid.classList.toggle('hide-vocab-examples');
        toggle.setAttribute('aria-pressed', String(visible));
        toggle.classList.toggle('active-toggle', visible);
        const icon = toggle.querySelector('i');
        icon.classList.toggle('bi-eye', visible);
        icon.classList.toggle('bi-eye-slash', !visible);
    });

    grid.addEventListener('click', event => {
        const button = event.target.closest('.vocab-example-audio');
        if (!button) return;
        const sentence = button.querySelector('[lang="zh-CN"]').textContent.trim();
        if (!sentence) return;
        if (typeof window.speak === 'function') {
            window.speak(sentence);
        } else if ('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window) {
            const utterance = new SpeechSynthesisUtterance(sentence);
            utterance.lang = 'zh-CN';
            speechSynthesis.cancel();
            speechSynthesis.speak(utterance);
        }
    });
})();
