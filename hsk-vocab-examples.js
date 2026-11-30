(() => {
    const toggle = document.getElementById('btn-examples');
    const grid = document.getElementById('vocab-grid');
    if (!toggle || !grid) return;

    const exampleData = JSON.parse(document.getElementById('vocab-example-data').textContent);
    const make = (tag, className, text = '') => {
        const element = document.createElement(tag);
        element.className = className;
        element.textContent = text;
        return element;
    };

    const partsOfSpeech = {
        phr: 'cụm từ', pron: 'đại từ', adj: 'tính từ', n: 'danh từ',
        suf: 'hậu tố', v: 'động từ', proper: 'danh từ riêng', adv: 'phó từ',
        part: 'trợ từ', int: 'thán từ', m: 'lượng từ', conj: 'liên từ',
        mod: 'động từ năng nguyện', num: 'số từ', prep: 'giới từ', pref: 'tiền tố'
    };

    function enhanceCard(card) {
        if (!card.matches?.('.vocab-card')) return;
        const word = card.querySelector('.vocab-chinese').textContent.trim();
        const info = card.querySelector('.vocab-content');
        const numberBadge = card.querySelector('.vocab-number');
        const number = numberBadge.textContent.trim();
        if (/^专\d+$/.test(number)) {
            numberBadge.classList.add('vocab-number-proper');
        }
        const items = typeof vocabulary !== 'undefined' && Array.isArray(vocabulary) ? vocabulary :
            typeof vocabData !== 'undefined' && Array.isArray(vocabData) ? vocabData : [];
        const item = items.find(entry =>
            String(entry.displayId ?? entry.id ?? entry.num) === number &&
            (entry.chinese ?? entry.zh) === word
        ) || items.find(entry => (entry.chinese ?? entry.zh) === word);
        for (const badge of info.querySelectorAll('span')) {
            if (/^(?:课文\s*\d+|专有名词)$/.test(badge.textContent.trim())) {
                if (badge.parentElement.childElementCount === 1 && badge.parentElement.parentElement === info) {
                    badge.parentElement.remove();
                } else {
                    badge.remove();
                }
            }
        }
        const meaning = info.querySelector('.vocab-meaning');
        const label = info.querySelector('.vocab-pos');
        const type = partsOfSpeech[item?.category] ?? item?.pos;
        if (label && meaning) meaning.after(label);
        else if (type && meaning) meaning.after(make('div', 'vocab-pos', type));
        const stroke = make('button', 'anim-btn vocab-stroke-button');
        stroke.type = 'button';
        stroke.title = 'Xem nét chữ';
        stroke.setAttribute('aria-label', 'Xem nét chữ: ' + word);
        stroke.append(make('i', 'bi bi-brush'));
        const actions = make('div', 'vocab-card-actions');
        const listen = card.querySelector('.audio-btn');
        if (listen) {
            if (!listen.hasAttribute('aria-label')) listen.setAttribute('aria-label', 'Nghe ' + word);
            actions.append(listen);
        }
        actions.append(stroke);
        card.append(actions);

        let example = card.querySelector('.vocab-example');
        let row;
        if (example) {
            const chinese = example.querySelector('[lang="zh-CN"]');
            const sentence = chinese.textContent.trim().replace(/^"(.*)"$/s, '$1');
            chinese.textContent = sentence;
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
        const panel = make('div', 'vocab-stroke-panel');
        panel.append(header, writers);
        dialog.append(panel);
        dialog.addEventListener('click', event => {
            if (event.target === dialog) dialog.close();
        });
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
