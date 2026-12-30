
/* ========================================
   ศูนย์จีนศึกษา — Website V0.6
   ระบบแสดงผลข้อมูล JSON
   ======================================== */


/* ========================================
   01 — ตั้งค่าหลัก
   ======================================== */

const CONFIG = {
    latestNews: 3,
    searchPlaceholder: 'ค้นหาข้อมูล…',
    allCategories: 'ทุกหมวด',
    emptyMessage: 'ไม่พบข้อมูล',
    footnoteHeading: 'เชิงอรรถ',
    readMore: 'อ่านเพิ่มเติม →',
    mapHeading: 'แผนที่'
};

const app = document.querySelector('#app');
const page = document.body.dataset.page;

const labels = {
    about: 'เกี่ยวกับศูนย์',
    team: 'บุคลากร',
    research: 'งานวิจัย',
    publications: 'ผลงานวิชาการ',
    news: 'ข่าวสารและกิจกรรม',
    knowledge: 'คลังความรู้',
    contact: 'ติดต่อเรา'
};


/* ========================================
   02 — ฟังก์ชันพื้นฐาน
   ======================================== */

function el(tag, text, cls) {
    const e = document.createElement(tag);

    if (text !== undefined && text !== null) {
        e.textContent = text;
    }

    if (cls) e.className = cls;

    return e;
}

function safe(url) {
    if (!url) return null;

    try {
        const u = new URL(url, location.href);

        return ['http:', 'https:'].includes(u.protocol)
            ? u.href
            : null;

    } catch {
        return null;
    }
}


/* ========================================
   03 — โหลดข้อมูล JSON
   ======================================== */

async function load(k) {

    const r = await fetch(
        'data/' + k + '.json',
        { cache: 'no-cache' }
    );

    if (!r.ok) {
        throw Error('data/' + k + '.json: ' + r.status);
    }

    const d = await r.json();

    if (!Array.isArray(d)) {
        throw Error('JSON ต้องเป็นรายการ []');
    }

    return d;
}


/* ========================================
   04 — จัดรูปแบบข้อความและเชิงอรรถ

   **ข้อความ**      ตัวหนา
   *ข้อความ*       ตัวเอียง
   ***ข้อความ***   หนาและเอียง
   ## หัวข้อ       หัวข้อหลัก
   ### หัวข้อ      หัวข้อรอง
   - ข้อความ       รายการหัวข้อย่อย
   1. ข้อความ      รายการลำดับเลข
   [^1]            เชิงอรรถ
   [note]...[/note] หมายเหตุ
   ======================================== */

let serial = 0;

function rich(text, notes = {}) {

    const root = el('div', '', 'rich');
    const prefix = 'fn-' + (++serial) + '-';
    const used = new Map();

    let occurrence = 0;

    /* จัดรูปแบบข้อความภายในบรรทัด */

    function inline(parent, str, allowNotes = true) {

        const re = /(\*\*\*([^*\n]+)\*\*\*|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|\[\^([\w-]+)\]|\[([^\]\n]+)\]\(([^)\n]+)\))/g;

        let last = 0;

        for (const m of str.matchAll(re)) {

            parent.append(
                document.createTextNode(
                    str.slice(last, m.index)
                )
            );

            let n;

            /* ตัวหนาและตัวเอียง */

            if (m[2]) {

                n = el('strong');
                n.append(el('em', m[2]));

            } else if (m[3]) {

                n = el('strong', m[3]);

            } else if (m[4]) {

                n = el('em', m[4]);

            /* เชิงอรรถ */

            } else if (m[5]) {

                const k = m[5];

                if (
                    !allowNotes ||
                    !Object.prototype.hasOwnProperty.call(notes, k)
                ) {

                    n = el('span', m[0]);

                } else {

                    n = el('sup');

                    const a = el('a', k);

                    a.href = '#' + prefix + k;
                    a.id = prefix + 'ref-' + (++occurrence);

                    if (!used.has(k)) {
                        used.set(k, []);
                    }

                    used.get(k).push(a.id);

                    n.append(a);
                }

            /* ลิงก์ข้อความ */

            } else {

                const url = safe(m[7]);

                n = el(url ? 'a' : 'span', m[6]);

                if (url) n.href = url;
            }

            parent.append(n);

            last = m.index + m[0].length;
        }

        parent.append(
            document.createTextNode(str.slice(last))
        );
    }


    /* แบ่งย่อหน้า หัวข้อ และรายการ */

    function renderBlock(block) {

        const lines = block.split('\n');

        let paragraph = [];
        let list = null;
        let listType = '';

        function flushParagraph() {

            if (!paragraph.length) return;

            const p = el('p');

            inline(p, paragraph.join('\n'));

            root.append(p);

            paragraph = [];
        }

        for (const raw of lines) {

            const line = raw.trim();

            if (!line) {
                flushParagraph();
                list = null;
                continue;
            }

            /* หัวข้อแบบ Markdown */

            const heading = line.match(
                /^(#{2,4})\s+(.+)$/
            );

            /* รองรับหัวข้อตัวหนาจาก JSON รุ่นเดิม */

            const oldHeading = line.match(
                /^\*\*([^*]+)\*\*$/
            );

            if (heading || oldHeading) {

                flushParagraph();

                list = null;

                const h = el(
                    heading ? 'h' + heading[1].length : 'h4',
                    '',
                    'section-heading'
                );

                inline(
                    h,
                    heading ? heading[2] : oldHeading[1]
                );

                root.append(h);

                continue;
            }

            /* รายการหัวข้อย่อยและลำดับเลข */

            const bullet = line.match(/^[-+]\s+(.+)$/);
            const numbered = line.match(/^(\d+)\.\s+(.+)$/);

            if (bullet || numbered) {

                flushParagraph();

                const type = bullet ? 'ul' : 'ol';

                if (!list || listType !== type) {

                    list = el(type);
                    listType = type;

                    if (numbered) {
                        list.start = Number(numbered[1]);
                    }

                    root.append(list);
                }

                const li = el('li');

                if (numbered) {
                    li.value = Number(numbered[1]);
                }

                inline(
                    li,
                    bullet ? bullet[1] : numbered[2]
                );

                list.append(li);

                continue;
            }

            list = null;

            paragraph.push(line);
        }

        flushParagraph();
    }


    /* แสดงเนื้อหาและหมายเหตุ */

    const parts = String(text || '')
        .replace(/\r\n?/g, '\n')
        .split(/(\[note\][\s\S]*?\[\/note\])/g);

    for (const part of parts) {

        if (!part.trim()) continue;

        if (
            part.startsWith('[note]') &&
            part.endsWith('[/note]')
        ) {

            const n = el('aside', '', 'note');

            inline(n, part.slice(6, -7));

            root.append(n);

        } else {

            const blocks = part.trim().split(/\n\s*\n/);

            for (const block of blocks) {
                renderBlock(block);
            }
        }
    }


    /* แสดงรายการเชิงอรรถท้ายเนื้อหา */

    if (used.size) {

        const section = el('section', '', 'footnotes');

        section.append(
            el('h4', CONFIG.footnoteHeading)
        );

        for (const [k, refs] of used) {

            const n = el('p');

            n.id = prefix + k;

            n.append(el('strong', k + '. '));

            inline(n, String(notes[k]), false);

            for (const [i, ref] of refs.entries()) {

                const a = el(
                    'a',
                    ' ↩' + (refs.length > 1 ? i + 1 : '')
                );

                a.href = '#' + ref;

                a.setAttribute(
                    'aria-label',
                    'กลับไปยังข้อความอ้างอิง'
                );

                n.append(a);
            }

            section.append(n);
        }

        root.append(section);
    }

    return root;
}


/* ========================================
   05 — ระบบรูปภาพ

   image         รูปเดียว
   image_caption คำบรรยายรูปเดียว
   images        รูปหลายรูป
   ======================================== */

function renderImages(container, d) {

    const images = Array.isArray(d.images)

        ? d.images

        : d.image

            ? [{
                src: d.image,
                caption: d.image_caption || ''
            }]

            : [];

    for (const item of images) {

        const img = typeof item === 'string'
            ? { src: item }
            : item;

        if (!img || !safe(img.src)) continue;

        const figure = el('figure', '', 'media-image');
        const image = el('img');

        image.src = safe(img.src);
        image.alt = img.alt || img.caption || d.title || '';
        image.loading = 'lazy';

        figure.append(image);

        if (img.caption) {

            figure.append(
                el('figcaption', img.caption)
            );
        }

        container.append(figure);
    }
}


/* ========================================
   06 — ระบบแผนที่ Google Maps

   ใช้ URL จากคำสั่ง Embed a map
   ======================================== */

function renderMap(container, d) {

    if (!d.map) return;

    try {

        const url = new URL(d.map);

        const valid =
            url.protocol === 'https:' &&
            url.hostname === 'www.google.com' &&
            (
                url.pathname === '/maps/embed' ||
                url.pathname.startsWith('/maps/embed/')
            );

        if (!valid) {

            console.warn('URL แผนที่ไม่ถูกต้อง');

            container.append(
                el('p', 'กรุณาใช้ลิงก์ฝังแผนที่ Google Maps')
            );

            return;
        }

        const map = el('section', '', 'map-container');

        map.append(
            el('h4', d.map_title || CONFIG.mapHeading)
        );

        const iframe = el('iframe');

        iframe.src = url.href;
        iframe.title = d.map_title || 'แผนที่';
        iframe.loading = 'lazy';
        iframe.allowFullscreen = true;

        iframe.referrerPolicy =
            'no-referrer-when-downgrade';

        map.append(iframe);

        container.append(map);

    } catch (error) {

        console.warn('โหลดแผนที่ไม่สำเร็จ', error);
    }
}


/* ========================================
   07 — สร้างการ์ดแสดงข้อมูล
   ======================================== */

function card(d) {

    const c = el('article', '', 'card');

    const meta = [d.category, d.date]
        .filter(Boolean)
        .join(' · ');

    if (meta) {
        c.append(el('small', meta));
    }

    if (d.title) {
        c.append(el('h3', d.title));
    }

    if (d.name_en) {
        c.append(el('p', d.name_en));
    }

    /* รูปภาพก่อนเนื้อหา */

    renderImages(c, d);

    /* เนื้อหาหลัก */

    if (d.description) {

        c.append(
            rich(d.description, d.footnotes || {})
        );
    }

    /* อีเมล */

    if (d.email) {

        const p = el('p');
        const a = el('a', d.email);

        a.href = 'mailto:' + d.email;

        p.append(a);
        c.append(p);
    }

    /* แผนที่หลังเนื้อหา */

    renderMap(c, d);

    /* ลิงก์อ่านเพิ่มเติม */

    if (d.url && safe(d.url)) {

        const a = el('a', CONFIG.readMore);

        a.href = safe(d.url);

        c.append(a);
    }

    return c;
}


/* ========================================
   08 — ระบบค้นหาและกรองข้อมูล
   ======================================== */

function renderList(data) {

    const f = el('div', '', 'filters');
    const q = el('input');
    const s = el('select');
    const g = el('div', '', 'grid');

    q.placeholder = CONFIG.searchPlaceholder;

    q.setAttribute('aria-label', 'ค้นหาข้อมูล');

    s.setAttribute('aria-label', 'หมวดหมู่');

    const categories = [
        '',
        ...new Set(
            data.map(d => d.category).filter(Boolean)
        )
    ];

    for (const cat of categories) {

        const o = el(
            'option',
            cat || CONFIG.allCategories
        );

        o.value = cat;

        s.append(o);
    }

    f.append(q, s);

    /* หน้าข้อมูลทั่วไปไม่จำเป็นต้องมีช่องค้นหา */

    if (!['about', 'contact'].includes(page)) {
        app.append(f);
    }

    app.append(g);

    function update() {

        g.replaceChildren();

        const keyword = q.value.toLowerCase();

        const items = data.filter(d =>

            (!s.value || d.category === s.value) &&

            JSON.stringify(d)
                .toLowerCase()
                .includes(keyword)
        );

        for (const d of items) {
            g.append(card(d));
        }

        if (!items.length) {
            g.append(el('p', CONFIG.emptyMessage));
        }
    }

    q.oninput = update;
    s.onchange = update;

    update();
}


/* ========================================
   09 — ระบบหน้าแรก
   ======================================== */

async function renderHome() {

    app.replaceChildren(
        el('h2', 'ข่าวสารล่าสุด')
    );

    const g = el('div', '', 'grid');

    app.append(g);

    try {

        const news = await load('news');

        news.sort((a, b) =>
            (b.date || '').localeCompare(a.date || '')
        );

        news.slice(0, CONFIG.latestNews)
            .forEach(d => g.append(card(d)));

    } catch (e) {

        g.append(
            el('p', 'โหลดข่าวไม่สำเร็จ: ' + e.message)
        );
    }

    app.append(el('h2', 'สำรวจเว็บไซต์'));

    const links = el('div', '', 'grid');

    for (const [k, v] of Object.entries(labels)) {

        const a = el('a', v, 'card');

        a.href = k + '.html';

        links.append(a);
    }

    app.append(links);
}


/* ========================================
   10 — เริ่มต้นการทำงาน
   ======================================== */

(async () => {

    try {

        if (page === 'index') {

            await renderHome();

        } else {

            const data = await load(page);

            app.replaceChildren();

            renderList(data);
        }

    } catch (e) {

        app.replaceChildren(

            el(
                'p',
                'โหลดข้อมูลไม่สำเร็จ: ' +
                e.message +
                ' — ตรวจสอบชื่อไฟล์และรูปแบบ JSON'
            )
        );
    }

})();

/* ========================================
   11 — อัปเดตเมนูเว็บไซต์ V0.7
   ======================================== */

// ตั้งชื่อเมนู
labels.publications = 'ผลงานเผยแพร่';
labels.downloads = 'ดาวน์โหลด';

// ปรับลำดับเมนูในส่วนสำรวจเว็บไซต์
delete labels.contact;
labels.contact = 'ติดต่อเรา';

// เปลี่ยนชื่อเมนูเดิม
document.querySelectorAll('nav a').forEach(a => {
    if (a.getAttribute('href') === 'publications.html') {
        a.textContent = 'ผลงานเผยแพร่';
    }
});

// เพิ่มเมนูดาวน์โหลดก่อนติดต่อเรา
document.querySelectorAll('nav').forEach(nav => {

    if (nav.querySelector('a[href="downloads.html"]')) {
        return;
    }

    const link = el('a', 'ดาวน์โหลด');
    link.href = 'downloads.html';

    if (page === 'downloads') {
        link.setAttribute('aria-current', 'page');
    }

    const contact = nav.querySelector(
        'a[href="contact.html"]'
    );

    nav.insertBefore(link, contact);
});

// เปลี่ยนชื่อหัวข้อหน้าผลงานเผยแพร่
if (page === 'publications') {

    document.title = document.title.replaceAll(
        'ผลงานวิชาการ',
        'ผลงานเผยแพร่'
    );

    document.querySelectorAll('h1, h2').forEach(h => {
        h.textContent = h.textContent.replaceAll(
            'ผลงานวิชาการ',
            'ผลงานเผยแพร่'
        );
    });
}

/* ========================================
   12 — ระบบเชื่อมโยงฐานข้อมูลวิชาการ
   V0.8
   ======================================== */

const DATABASE = Promise.all([
    load('team'),
    load('publications'),
    load('knowledge')
]).then(([team, publications, knowledge]) => ({
    team,
    publications,
    knowledge
}));

// สร้างลิงก์เชื่อมโยงข้อมูล
function recordLink(file, record) {
    const a = el('a', record.title);
    a.href = file + '.html?id=' +
        encodeURIComponent(record.id);
    return a;
}

// เก็บระบบสร้างการ์ดเดิม
const originalCard = card;

// เพิ่มความสามารถให้การ์ด
card = function(d) {

    const c = originalCard(d);

    if (d.id) {
        c.id = String(d.id);
    }

    DATABASE.then(db => {

        const info = el('div', '', 'academic-info');

        // รายชื่อผู้เขียน
        if (Array.isArray(d.authors) && d.authors.length) {

            const p = el('p');
            p.append(el('strong', 'ผู้เขียน: '));

            d.authors.forEach((author, i) => {

                if (i > 0) p.append(', ');

                const person = db.team.find(
                    t => String(t.id) === String(author)
                );

                if (person) {
                    p.append(recordLink('team', person));
                } else {
                    p.append(String(author));
                }
            });

            info.append(p);
        }

        // วารสารต้นทาง
        if (d.publication_id) {

            const publication = db.publications.find(
                p => String(p.id) ===
                     String(d.publication_id)
            );

            if (publication) {

                const p = el('p');

                p.append(
                    el('strong', 'เผยแพร่ใน: '),
                    recordLink('publications', publication)
                );

                info.append(p);
            }
        }

        // เลขหน้า
        if (d.pages) {
            info.append(el('p', 'หน้า: ' + d.pages));
        }

        // แสดงข้อมูลใต้ชื่อเรื่อง
        const heading = c.querySelector('h3');

        if (heading && info.childNodes.length) {
            heading.after(info);
        }

        // ผลงานของบุคลากร
        if (page === 'team' && d.id) {

            const works = db.knowledge.filter(
                a => Array.isArray(a.authors) &&
                a.authors.some(
                    id => String(id) === String(d.id)
                )
            );

            appendRelated(
                c,
                'ผลงานเผยแพร่',
                works,
                'knowledge'
            );
        }

        // สารบัญบทความในวารสาร
        if (page === 'publications' && d.id) {

            const articles = db.knowledge.filter(
                a => String(a.publication_id) ===
                     String(d.id)
            );

            appendRelated(
                c,
                'สารบัญบทความ',
                articles,
                'knowledge'
            );
        }

    }).catch(error => {
        console.warn('โหลดข้อมูลเชื่อมโยงไม่สำเร็จ', error);
    });

    return c;
};

// แสดงรายการผลงานที่เกี่ยวข้อง
function appendRelated(container, title, records, file) {

    if (!records.length) return;

    const section = el('section', '', 'related-records');

    section.append(el('h4', title));

    const list = el('ul');

    records.forEach(record => {

        const li = el('li');

        li.append(recordLink(file, record));

        if (record.pages) {
            li.append(' — หน้า ' + record.pages);
        }

        list.append(li);
    });

    section.append(list);
    container.append(section);
}

// เปิดข้อมูลเฉพาะรายการจาก URL
const originalRenderList = renderList;

renderList = function(data) {

    const id = new URLSearchParams(
        location.search
    ).get('id');

    if (id) {

        const record = data.find(
            d => String(d.id) === id
        );

        if (record) {

            const back = el('a', '← กลับไปยังรายการทั้งหมด');
            back.href = page + '.html';

            app.append(back, card(record));

        } else {
            app.append(el('p', 'ไม่พบข้อมูลรายการนี้'));
        }

        return;
    }

    originalRenderList(data);
};

/* ========================================
   13 — ระบบแสดงผลบุคลากร V0.9
   ======================================== */

// ตรวจสอบว่าอยู่ในหน้าประวัติรายบุคคลหรือไม่
const selectedPerson = new URLSearchParams(
    location.search
).get('id');

// เก็บระบบการ์ดเดิม
const previousPersonCard = card;

card = function(d) {

    const c = previousPersonCard(d);

    // ไม่กระทบหน้าอื่น
    if (page !== 'team') return c;

    c.classList.add('person-card');

    // หน้ารวมบุคลากร
    if (!selectedPerson) {

        c.classList.add('person-summary');

        const heading = c.querySelector('h3');

        if (heading && d.id) {

            heading.replaceChildren(
                recordLink('team', d)
            );
        }

        if (d.id) {

            const link = el(
                'a',
                'ดูประวัติและผลงาน →',
                'person-profile-link'
            );

            link.href = 'team.html?id=' +
                encodeURIComponent(d.id);

            c.append(link);
        }

    } else {

        // หน้าประวัติรายบุคคล
        c.classList.add('person-detail');
    }

    return c;
};


// ปรับระบบรายการผลงาน
const previousRelated = appendRelated;

appendRelated = function(
    container, title, records, file
) {

    // หน้าอื่นใช้ระบบเดิม
    if (page !== 'team') {

        return previousRelated(
            container, title, records, file
        );
    }

    // ไม่แสดงผลงานในหน้ารวมบุคลากร
    if (!selectedPerson) return;

    if (!records.length) return;

    // ซ่อนรายการผลงานจนกว่าจะกดเปิด
    const details = el(
        'details', '', 'person-works'
    );

    const summary = el(
        'summary',
        'ดูรายการผลงานเผยแพร่ (' +
        records.length + ' รายการ)'
    );

    details.append(summary);

    const list = el('ol');

    records.forEach(record => {

        const li = el('li');

        li.append(
            recordLink(file, record)
        );

        list.append(li);
    });

    details.append(list);

    container.append(details);
};



