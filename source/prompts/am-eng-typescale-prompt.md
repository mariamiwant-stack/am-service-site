# Промпт: аудит и единая шкала размеров текста для сайта «АМ Сервис»

Скопируй текст ниже целиком в ИИ-агента с доступом к папке проекта.

---

Ты — типограф и UI-инженер. Нужно провести аудит размеров всех надписей на сайте «АМ Сервис» и привести их к единой профессиональной типографической шкале. Проблема: заголовки и часть текста местами явно великоваты и спорят друг с другом; размеры заданы разрозненными `clamp()` без системы.

## Проект
- Офлайн-сайт одним файлом: `am-eng-liniya.html` (сборка) и исходники `site/` (`index.html`, `styles.css`, `app.js`, `assets/`, `vendor/`).
- Визуальный язык: тёмный графит `#0a0b0c`, бумажный `#eeeae2`, сигнальный оранжевый `#ff5a1a`, техно-сетка, крупные UPPERCASE-заголовки, моно-подписи.
- Шрифты уже внедрены (не менять): Display — **Oswald** (400–700), Text — **Golos Text** (400–800), Mono — **JetBrains Mono** (400–700). Переменные `--f-d`, `--f-b`, `--f-m`.
- Скролл-сцены: hero с маской строк `.hl > span` (строки `РОБОТ / КЛАДЁТ. / ЛИНИЯ / РАБОТАЕТ.`), sticky-секция робота (текст слева, canvas справа), горизонтальный конвейер карточек, портал, счётчик лет, отрасли, проекты, услуги, контакты. Логику JS, GSAP/ScrollTrigger, canvas и тексты не трогать.

## Текущая картина (что есть в styles.css)
| Роль | Элемент | Сейчас |
|---|---|---|
| Display XL | `.hero h1` | `clamp(3.2rem, 9.6vw, 9rem)`; на ≤760 px `clamp(3rem, 16vw, 5rem)`; `line-height:.88` |
| Display L | `.sec-head h2`, `.contact-left h2` | `clamp(2rem, 5vw, 4.8rem)` и `clamp(2.6rem, 6.2vw, 6rem)` |
| Display L | `.pstage h3` (портал) | `clamp(2rem, 5.4vw, 5rem)` |
| Display L | `.belt-head h2` | `clamp(1.9rem, 4.2vw, 4rem)`; ≤760: `clamp(1.7rem, 8vw, 2.6rem)` |
| Display L | `.free h2` | `clamp(2rem, 4.2vw, 4rem)` |
| Display M | `.arm-copy h2` | `clamp(2rem, 3.9vw, 3.8rem)`; ≤760: `clamp(2rem, 10vw, 3rem)` |
| Display M | `.years-list li h3`, `.pr h3`, `.eq h3`, `.srv h3` | `clamp(18px, 1.9vw, 26px)` / `clamp(18px, 1.7vw, 25px)` / `clamp(19px, 1.7vw, 25px)` / `clamp(19px, 2.3vw, 32px)` |
| Display S | `.cell b`, `.inds-panel h3`, `.contact-addr b`, `.brand-txt b`, `.contact-tel` | `clamp(13px, 1.15vw, 17px)`, `clamp(1.6rem, 2.6vw, 2.5rem)`, 16px, 16px, `clamp(1.8rem, 4vw, 3.6rem)` |
| Цифры | `.hero-specs b`, `.years-big` | `clamp(2rem, 3.4vw, 3.2rem)`; `clamp(7rem, 21vw, 19rem)`; ≤980: `clamp(5rem, 24vw, 11rem)` |
| Тикер | `.ticker-track` | `clamp(18px, 2.2vw, 28px)`; ≤760: 17px |
| Lead | `.lead`, `.sec-head p`, `.pstage p`, `.contact-lead` | `clamp(15px, 1.25vw, 18px)`, `clamp(14px, 1.2vw, 17px)`, `clamp(14px, 1.25vw, 17px)`, `clamp(14px, 1.2vw, 17px)` |
| Body | `body`, `.arm-sub`, `.eq p`, `.pr p`, `.srv p`, `.inds-panel p`, `.free-list li`, `.free-note`, `.years-list li p`, `.belt-note` | 16px (база), 14.5px, 13.5px, 13.5px, 14px, 14.5px, 14.5px, 14.5px, 13.5px, 13.5px |
| Small / UI | `.nav-links`, `.arm-steps li span`, `.contact-addr span`, `.form-note`, `.pr-foot` | 13px, 13px, 13.5px, 12.5px, 13px |
| Mono / метки | `.mono`, `.brand-txt small`, `.hero-specs span`, `.hero-scroll`, `.eq-no`, `.eq-spec`, `.arm-steps li b`, `.arm-hud`, `.years-list li b`, `.years-marks i b`, `.cell .mono`, `.inds-tags span`, `.inds-cta`, `.pr-metric`, `.pr-foot a`, `.srv-num`, `.field label`, `.foot-links a`, `.rail-tip`, `.portal-depth`, `.btn`, `.nav-tel` | 10.5px, 8.5px, 10px, 10px, 10px, 10px, 11px, 13px, 13px, 10px, 9.5px, 10px, 11px, 11px, 11px, 12px, 10.5px, 10.5px, 9.5px, 13px, 12px, 12.5px (плюс мобильные 9–11.5px) |
| Декор | `.eq-vis .eq-mark` | 64px |

Брейкпоинты в CSS: `≤1120px`, `≤980px`, `≤760px`. База: `16px`.

## Задача
1. **Аудит.** Открой сайт на 1440×900, 1280×800, 1024×768, 768×1024 и 390×844. Для каждого текстового элемента из таблицы выше (и любых найденных дополнительно) выпиши: роль, реальный размер в px на 1440 и 390, сколько строк занимает, длину строки в символах, не выглядит ли он великоватым/мелким. Отдельно отметь элементы, которые «кричат» (сейчас, как правило: hero h1 9rem, `.contact-left h2` 6rem, `.pstage h3` 5rem, `.sec-head h2` 4.8rem, `.years-big` 19rem, `.ticker-track` 28px, `.srv h3` 32px, `.hero-specs b` 3.2rem).
2. **Шкала.** Введи в `:root` токены размеров (например `--t-display-xl`, `--t-display-l`, `--t-display-m`, `--t-display-s`, `--t-lead`, `--t-body`, `--t-small`, `--t-mono`, `--t-mono-s`) и переведи на них все правила. Шкала — модульная, с внятными ступенями (ориентир по соотношению ~1.25–1.35 между ступенями, без «случайных» значений). На десктопе 1440 ориентир: display XL ≤ 7–7.5rem (hero должен остаться 4 строки и занимать не больше ~55–60 % высоты первого экрана), display L (заголовки секций) ≤ 3.4–3.8rem, портал h3 ≤ 3.6–4rem, контактный h2 ≤ 4.4–4.8rem, years-big ≤ 14–15rem, тикер ≤ 22–24px, h3 карточек 20–24px, srv h3 ≤ 26–28px; body 14–15px, lead 16–17px, mono-метки 10–11px (не меньше 9.5px на мобильном). Это ориентиры, а не догма — итог обоснуй визуально.
3. **Правила набора.** Для каждой роли задай не только размер, но и `line-height`, `letter-spacing`, `max-width`/`ch` для абзацев (45–75 знаков в строке), `font-weight`. Проверь: UPPERCASE-заголовки Oswald не слипаются (трекинг), длинные русские слова не вылезают за контейнеры, `.arm-copy` (ширина ≤420px) не пересекается с паллетой на canvas, `.cell b` не ломает сетку 3×N, тикер не становится визуальным шумом.
4. **Адаптив.** На ≤1120, ≤980, ≤760 переопредели токены, а не отдельные правила, где возможно. Проверь 390px: hero h1 ≤ ~4.2–4.6rem максимум и не шире экрана; `.years-big` на мобильном не больше ~8–9rem; `.nav-tel` и `.brand` влезают в шапку; `.mono`-подписи не переносятся по одной букве; нет горизонтального скролла.
5. **Ограничения.**
   - не менять шрифты (`Oswald`/`Golos Text`/`JetBrains Mono`), тексты, цифры, разметку и структуру `.hl > span`;
   - не трогать `app.js`, canvas, GSAP/ScrollTrigger, smooth-scroll, анимации и позиционирование сцен (кроме `font-size`/`line-height`/`letter-spacing`/`max-width`);
   - не добавлять внешние ресурсы и анимации; `prefers-reduced-motion` не ломать;
   - визуальный характер сохранить: крупная типографика — часть стиля, задача — убрать «перекосы» и случайность, а не сделать всё мелким.
6. **Сборка и проверка.**
   - `multitool-node --skill websites site.cjs bundle site/index.html am-eng-liniya.html`
   - `multitool-node --skill websites site.cjs check am-eng-liniya.html`
   - `multitool-node --skill websites verify.cjs am-eng-liniya.html --actions site/verify-actions.json`
   - скриншоты hero, секции робота (заголовок + шаги + HUD), конвейера, портала, лет, отраслей, проектов, услуг, контактов на 1440×900 и 390×844 до/после; убедись, что нет обрезаний, наложений и «висячих» слов, а иерархия читается сверху вниз.
7. **Отчёт.** Таблица «элемент → было (1440 / 390) → стало (1440 / 390) → почему»; список введённых токенов; что показали `check`, `verify`, скриншоты; какие места остались компромиссом и почему.

Критерий готовности: все размеры заданы через единые токены; на 1440 нет ни одного элемента, который выглядит непропорционально большим; на 390 ничего не вылезает и не мельчает ниже 9.5px; тексты-абзацы держат 45–75 знаков в строке; `check` и `verify` — OK.
