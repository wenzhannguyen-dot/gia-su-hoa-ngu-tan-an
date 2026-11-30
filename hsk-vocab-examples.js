(() => {
    const toggle = document.getElementById('btn-examples');
    const grid = document.getElementById('vocab-grid');
    if (!toggle || !grid) return;

    const vocabularySection = grid.closest('#vocabulary');
    const properCards = new Map();
    let properGrid;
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

    // Labels for HSK2–HSK3 entries whose lesson data leaves the category blank.
    const missingTypes = new Map([
        ['不好意思', 'cụm từ'],
        ['为什么', 'cụm từ nghi vấn'],
        ['有意思', 'cụm từ'],
        ['没意思', 'cụm từ'],
        ['感兴趣', 'cụm từ'],
        ['哈哈', 'thán từ'],
        ['常用', 'tính từ'],
        ['只能', 'cụm động từ'],
        ['不同', 'tính từ'],
        ['怎么办', 'cụm từ nghi vấn'],
        ['常见', 'tính từ']
    ]);

    function enhanceCard(card) {
        if (!card.matches?.('.vocab-card')) return;
        const word = card.querySelector('.vocab-chinese').textContent.trim();
        const info = card.querySelector('.vocab-content');
        const numberBadge = card.querySelector('.vocab-number');
        const number = numberBadge.textContent.trim();
        const matchedItem = itemsByNumber.get(number);
        const item = (matchedItem?.chinese ?? matchedItem?.zh) === word
            ? matchedItem : itemsByWord.get(word);
        const isProper = item?.category === 'proper' || /^[专專]\d+$/.test(number);
        if (isProper && properCards.has(number)) {
            card.remove();
            return;
        }
        for (const badge of info.querySelectorAll('div > span:only-child')) {
            if (badge.parentElement.parentElement === info &&
                /^(?:[课課]文\s*\d+|[专專]有名[词詞]|undefined)$/.test(badge.textContent.trim())) {
                badge.parentElement.remove();
            }
        }
        const meaning = info.querySelector('.vocab-meaning');
        const label = info.querySelector('.vocab-pos') || make('div', 'vocab-pos');
        const rawType = item?.pos || label.textContent.trim() || item?.category || missingTypes.get(word) || '';
        const type = isProper ? partsOfSpeech.proper
            : partsOfSpeech[rawType.trim().replace(/\.$/, '')] ?? rawType;
        if (type) {
            label.textContent = type;
            meaning.after(label);
        } else {
            label.remove();
        }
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

        if (isProper) {
            const lesson = item?.lesson?.match(/\d+$/)?.[0];
            if (lesson) label.after(make('div', 'vocab-note', 'Xuất hiện trong bài khóa ' + lesson));
            numberBadge.remove();
            card.querySelector('.vocab-example')?.remove();
            if (!properGrid) {
                const section = make('div', 'proper-nouns');
                properGrid = make('div', 'vocab-grid');
                section.append(make('h3', '', '专有名词 · Danh từ riêng'), properGrid);
                grid.after(section);
            }
            properCards.set(number, card);
            properGrid.append(card);
            return;
        }

        const example = card.querySelector('.vocab-example') || make('div', 'vocab-example');
        const existingSentence = example.querySelector('[lang="zh-CN"]')?.textContent.trim();
        const entry = Object.hasOwn(exampleData, number) ? exampleData[number] : null;
        const sentence = existingSentence?.replace(/^"(.*)"$/s, '$1') ?? entry?.[0];
        if (!sentence) return;
        const row = existingSentence
            ? (Object.hasOwn(exampleData, sentence) ? exampleData[sentence] : null)
            : entry.slice(1);
        const audio = make('button', 'vocab-example-audio');
        audio.type = 'button';
        audio.title = 'Nghe câu ví dụ';
        const icon = make('span', 'line-audio-btn');
        icon.setAttribute('aria-hidden', 'true');
        icon.append(make('i', 'bi bi-volume-up'));
        const chinese = make('span', '', sentence);
        chinese.lang = 'zh-CN';
        audio.append(icon, chinese);
        const line = make('div', 'example-chinese');
        line.append(audio);
        example.replaceChildren(line);
        if (row) example.append(
            make('div', 'vocab-example-pinyin', row[0]),
            make('div', 'vocab-example-vietnamese', row[1])
        );
        info.append(example);
    }

    const items = typeof vocabulary !== 'undefined' && Array.isArray(vocabulary) ? vocabulary :
        typeof vocabData !== 'undefined' && Array.isArray(vocabData) ? vocabData : [];
    const itemsByNumber = new Map(items.map(item => [String(item.displayId ?? item.id ?? item.num), item]));
    const itemsByWord = new Map(items.map(item => [item.chinese ?? item.zh, item]));

    for (const tab of vocabularySection.querySelectorAll('.vocab-tab')) {
        const match = tab.textContent.match(/^(Tất cả) · \d+$/);
        if (match && items.length) {
            tab.textContent = match[1] + ' · ' + items.filter(item => item.category !== 'proper').length;
        } else if (/ · [专專]\d/.test(tab.textContent)) {
            tab.textContent = tab.textContent.replace(/ · [专專]\d+(?:[–-]\d+)?/g, '');
        }
    }

    function enhanceCards(cards) {
        for (const card of cards) {
            if (!card.matches?.('.vocab-card')) continue;
            if (!vocabularySection.hasAttribute('data-vocab-layout')) {
                const listen = getComputedStyle(card.querySelector('.audio-btn'));
                const border = getComputedStyle(card).borderTopColor;
                vocabularySection.style.setProperty('--vocab-accent', border);
                vocabularySection.style.setProperty('--vocab-ink', listen.color);
                vocabularySection.style.setProperty('--vocab-soft', listen.backgroundColor);
                vocabularySection.setAttribute('data-vocab-layout', '');
            }
            enhanceCard(card);
        }
    }

    enhanceCards(Array.from(grid.children));

    new MutationObserver(records => {
        for (const record of records) {
            enhanceCards(record.addedNodes);
        }
    }).observe(grid, { childList: true });

    vocabularySection.addEventListener('click', event => {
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
        vocabularySection.append(dialog);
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

    toggle.setAttribute('aria-pressed', String(!grid.classList.contains('hide-vocab-examples')));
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
