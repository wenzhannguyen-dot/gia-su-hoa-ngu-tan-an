(() => {
    const toggle = document.getElementById('vocab-examples-toggle');
    const grid = document.getElementById('vocab-grid');
    if (!toggle || !grid) return;

    const exampleData = JSON.parse(document.getElementById('vocab-example-data').textContent);
    const make = (tag, className, text = '') => {
        const element = document.createElement(tag);
        element.className = className;
        element.textContent = text;
        return element;
    };

    function enhanceCard(card) {
        if (!card.matches?.('.vocab-card')) return;
        const word = card.querySelector('.vocab-chinese').textContent.trim();
        const stroke = make('button', 'anim-btn vocab-stroke-button');
        stroke.type = 'button';
        stroke.title = 'Xem nét chữ';
        stroke.setAttribute('aria-label', 'Xem nét chữ: ' + word);
        stroke.append(make('i', 'bi bi-brush'));
        card.append(stroke);

        let example = card.querySelector('.vocab-example');
        let row;
        if (example) {
            const sentence = example.querySelector('[lang="zh-CN"]').textContent.trim().replace(/^"(.*)"$/s, '$1');
            row = Object.hasOwn(exampleData, sentence) ? exampleData[sentence] : null;
        } else {
            const id = card.querySelector('.vocab-number').textContent.trim();
            row = Object.hasOwn(exampleData, id) ? exampleData[id] : null;
            if (!row) return;
            const sentence = row[0];
            row = row.slice(1);
            example = make('div', 'vocab-example');
            const audio = make('button', 'vocab-example-audio');
            audio.type = 'button';
            audio.title = 'Nghe câu ví dụ';
            const chinese = make('span', '', sentence);
            chinese.lang = 'zh-CN';
            audio.append(make('i', 'bi bi-volume-up'), chinese);
            example.append(audio);
            card.querySelector('.vocab-content').append(example);
        }
        if (row) example.append(
            make('div', 'vocab-example-pinyin', row[0]),
            make('div', 'vocab-example-vietnamese', row[1])
        );
    }

    Array.from(grid.children).forEach(enhanceCard);
    new MutationObserver(records => {
        for (const record of records) {
            for (const node of record.addedNodes) enhanceCard(node);
        }
    }).observe(grid, { childList: true });

    grid.addEventListener('click', event => {
        const button = event.target.closest('.vocab-stroke-button');
        if (!button) return;
        event.stopPropagation();
        const word = button.closest('.vocab-card').querySelector('.vocab-chinese').textContent.trim();
        const dialog = make('dialog', 'vocab-stroke-dialog');
        const header = make('div', 'vocab-stroke-header');
        const label = make('strong', '', 'Luyện nét: ' + word);
        const close = make('button', '', 'Đóng');
        close.type = 'button';
        const writers = make('div', 'vocab-stroke-writers');
        header.append(label, close);
        dialog.append(header, writers);
        close.addEventListener('click', () => dialog.close());
        dialog.addEventListener('close', () => {
            dialog.remove();
            button.focus();
        }, { once: true });
        grid.append(dialog);
        dialog.showModal();

        for (const character of [...word].filter(value => /\p{Script=Han}/u.test(value))) {
            const cell = make('div', 'vocab-stroke-cell');
            writers.append(cell);
            const fallback = () => { cell.textContent = character; };
            if (!window.HanziWriter) {
                fallback();
                continue;
            }
            try {
                const writer = window.HanziWriter.create(cell, character, {
                    width: 76,
                    height: 76,
                    padding: 4,
                    showOutline: true,
                    showCharacter: false,
                    strokeColor: '#333',
                    onLoadCharDataError: fallback
                });
                writer.animateCharacter();
            } catch {
                fallback();
            }
        }
    }, true);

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
