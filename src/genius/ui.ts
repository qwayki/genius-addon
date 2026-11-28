// src/genius/ui.ts

import type { GeniusArtist, GeniusAlbum, TrackInfo } from './api'
import { normalize, getLastError, getErrorMessage, sanitizeGeniusHtml, isGeniusDescriptionEmpty } from './api'

export function removeBlock(id: string) {
    document.getElementById(id)?.remove()
}

const GENIUS_ICON_SVG = `<svg class="genius-info-block__badge-icon"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="6 7 56 56"
    width="16"
    height="16"
    fill="currentColor"
    aria-hidden="true">
    <path d="M27.6972 25.8529C27.5602 25.8529 27.309 26.0127 27.309 26.264
        C27.309 27.9999 28.8621 31.4716 32.7907 31.4716C35.6229 31.4716 38.2724 29.1647 38.2724 26.0356
        V21.8329C38.2724 21.5817 38.4552 21.3989 38.7064 21.3989H40.191
        C40.3052 21.3989 40.625 21.3076 40.625 20.965C40.625 20.1199 38.5694 14.3412 37.0619 14.3412
        H33.2018C32.9277 14.3412 32.7679 14.5468 32.7679 14.7752V20.3254
        C32.745 23.4546 30.164 25.8529 27.6972 25.8529Z"/>
    <path d="M10.9094 25.122C10.9094 20.8736 12.5768 17.5617 15.4547 14.6381
        C15.6603 14.4326 15.7745 14.3184 15.9115 14.3184H21.3476
        C21.5988 14.3184 21.8044 14.5239 21.8044 14.7752V20.2569
        C21.8044 20.3711 21.713 20.5082 21.3932 20.8279C18.7894 23.4317 17.1677 27.2233 17.1677 31.2661
        C17.1677 34.0298 17.8986 36.0169 17.9672 36.2225C18.0585 36.428 18.1499 36.7021 18.1499 36.8163
        C18.127 37.1133 17.9443 37.2731 17.7388 37.2731C17.419 37.2731 16.848 36.8392 16.277 36.3367
        C12.6453 33.1847 10.9094 29.6901 10.9094 25.122Z"/>
    <path d="M26.9435 49.6527C30.2782 49.6527 37.336 48.1453 42.5208 43.1888
        C48.6192 37.3417 50.9033 30.9691 50.9033 24.4596C50.9033 19.2748 49.1674 15.4147 49.1674 15.0493
        C49.1674 14.798 49.373 14.6153 49.6014 14.6153C49.7841 14.6153 49.8526 14.6838 49.944 14.7752
        C54.0781 19.0692 56.5906 24.9164 56.5906 31.3803C56.5906 44.5821 45.9012 55.4314 32.8364 55.4314
        C27.1948 55.4314 23.0378 53.6498 19.9315 51.7312C19.4061 51.4115 16.8937 49.5385 16.0714 48.7163
        C15.9115 48.5564 15.8658 48.4422 15.8658 48.3051C15.8658 48.0539 16.0714 47.894 16.2998 47.894
        C16.6196 47.894 18.0128 48.6706 20.571 49.1731C22.3069 49.4928 23.7458 49.6527 26.9435 49.6527Z"/>
</svg>`

const EASING = 'cubic-bezier(0.4, 0, 0.2, 1)'

function animateHeight(el: HTMLElement, fromH: number, toH: number, duration = 300, onfinish?: () => void): Animation {
    el.style.overflow = 'hidden'
    const anim = el.animate(
        [{ height: fromH + 'px' }, { height: toH + 'px' }],
        { duration, easing: EASING, fill: 'none' }
    )
    anim.onfinish = () => {
        el.style.overflow = ''
        onfinish?.()
    }
    return anim
}

function getHeight(el: HTMLElement): number {
    el.style.height = 'auto'
    const h = el.scrollHeight
    el.style.height = ''
    return h
}

// Общий каркас блока (шапка + h2), переиспользуется всеми модулями (в т.ч. lyrics.ts)
export function createInfoBlock(id: string, title: string): HTMLElement {
    removeBlock(id)

    const block = document.createElement('div')
    block.id = id
    block.className = 'genius-info-block'

    const header = document.createElement('div')
    header.className = 'genius-info-block__header'

    const h2 = document.createElement('h2')
    h2.className = 'genius-info-block__title'
    h2.textContent = title
    header.appendChild(h2)

    block.appendChild(header)
    return block
}

export function setBadge(block: HTMLElement, url: string): void {
    block.querySelector('.genius-skeleton-badge')?.remove()
    block.querySelector('.genius-info-block__badge')?.remove()
    const header = block.querySelector('.genius-info-block__header')!
    const badge = document.createElement('a')
    badge.className = 'genius-info-block__badge'
    badge.href = url
    badge.target = '_blank'
    badge.rel = 'noopener noreferrer'
    badge.innerHTML = `${GENIUS_ICON_SVG}Открыть на Genius ↗`
    header.appendChild(badge)
}

// ─── Скелетоны загрузки ───────────────────────────────────────────────────
// Раньше в двух местах (тут и в lyrics.ts) была своя копия этой разметки,
// и в бейдже был лишний вложенный div с инлайн-размером (120×16) внутри
// родителя 110×14 — он не рисовался (без фона), просто вылезал за границы
// родителя и ломал геометрию хедера. Теперь один div = один узел = один размер.
export function buildSkeletonBadge(): HTMLElement {
    const badge = document.createElement('div')
    badge.className = 'genius-skeleton-badge'
    return badge
}

export function buildSkeletonLines(count: number, lastLineWidth = '100%'): HTMLElement {
    const skeleton = document.createElement('div')
    skeleton.className = 'genius-skeleton'
    for (let i = 0; i < count; i++) {
        const line = document.createElement('div')
        if (i === count - 1) line.style.width = lastLineWidth
        skeleton.appendChild(line)
    }
    return skeleton
}

// ─── Построение body с текстом и кнопкой ─────────────────────────────────

function truncateHtml(html: string, maxLen: number): string {
    const tmp = document.createElement('div')
    tmp.innerHTML = html
    const plainText = tmp.innerText || tmp.textContent || ''

    if (plainText.length <= maxLen) return html

    let charCount = 0
    const walker = document.createTreeWalker(tmp, NodeFilter.SHOW_TEXT, null)
    let cutNode: Text | null = null
    let cutOffset = 0

    while (walker.nextNode()) {
        const node = walker.currentNode as Text
        const nodeLen = node.textContent?.length || 0

        if (charCount + nodeLen >= maxLen) {
            cutNode = node
            cutOffset = maxLen - charCount
            break
        }
        charCount += nodeLen
    }

    if (!cutNode) return html

    cutNode.textContent = (cutNode.textContent?.slice(0, cutOffset).trimEnd() || '') + '…'

    let sibling = cutNode.nextSibling
    while (sibling) {
        const toRemove = sibling
        sibling = sibling.nextSibling
        toRemove.remove()
    }

    let parent = cutNode.parentElement
    while (parent && parent !== tmp) {
        sibling = parent.nextSibling
        while (sibling) {
            const toRemove = sibling
            sibling = sibling.nextSibling
            toRemove.remove()
        }
        parent = parent.parentElement
    }

    return tmp.innerHTML
}

function buildBody(text: string, maxLen: number, collapsible: boolean): HTMLElement {
    const body = document.createElement('div')
    body.className = 'genius-info-block__body'

    const tmp = document.createElement('div')
    tmp.innerHTML = text
    const plainTextLength = (tmp.innerText || tmp.textContent || '').length

    const truncated = maxLen > 0 && plainTextLength > maxLen + 50
    const div = document.createElement('div')
    div.className = 'genius-info-block__text'

    div.innerHTML = sanitizeGeniusHtml(truncated ? truncateHtml(text, maxLen) : text)

    body.appendChild(div)

    if (truncated) {
        const btn = document.createElement('button')
        btn.className = 'genius-info-block__toggle'
        const label = document.createElement('span')
        label.textContent = 'Показать полностью'
        btn.appendChild(label)
        let expanded = false
        let collapsedH = 0

        btn.onclick = () => {
            if (!collapsedH) collapsedH = body.scrollHeight
            const fromH = body.scrollHeight
            expanded = !expanded

            if (expanded) {
                div.innerHTML = sanitizeGeniusHtml(text)
                label.textContent = 'Свернуть'
                const toH = body.scrollHeight
                animateHeight(body, fromH, toH)
            } else {
                const anim = animateHeight(body, fromH, collapsedH)
                anim.onfinish = () => {
                    div.innerHTML = sanitizeGeniusHtml(truncateHtml(text, maxLen))
                    label.textContent = 'Показать полностью'
                }
            }
        }
        body.appendChild(btn)
    }

    if (collapsible) {
        body.style.height = '0'
        body.style.overflow = 'hidden'
    }

    return body
}

// ─── Общий рендер текстового блока ───────────────────────────────────────

interface TextBlockOptions {
    id: string
    title: string
    text: string
    url: string
    anchor: HTMLElement
    maxLen?: number
    collapsible?: boolean
}

function renderTextBlock({ id, title, text, url, anchor, maxLen = 0, collapsible = false }: TextBlockOptions): void {
    let block = document.getElementById(id)
    if (!block) {
        block = createInfoBlock(id, title)
        anchor.insertAdjacentElement('afterend', block)
    }

    setBadge(block, url)

    const newBody = buildBody(text, maxLen, collapsible)
    const oldBody = block.querySelector('.genius-info-block__body') as HTMLElement | null

    if (collapsible) {
        oldBody ? oldBody.replaceWith(newBody) : block.appendChild(newBody)
        return
    }

    if (oldBody) {
        const fromH = oldBody.scrollHeight
        oldBody.replaceWith(newBody)
        const toH = newBody.scrollHeight
        animateHeight(newBody, fromH, toH)
    } else {
        block.appendChild(newBody)
        const toH = newBody.scrollHeight
        animateHeight(newBody, 0, toH)
    }
}

// ─── Публичные функции ────────────────────────────────────────────────────

function appendFoundNote(blockId: string, foundName: string, foundSub?: string): void {
    const block = document.getElementById(blockId)
    if (!block) return
    const body = block.querySelector('.genius-info-block__body')
    if (!body) return
    const note = document.createElement('p')
    note.className = 'genius-info-block__found-note'
    note.textContent = foundSub ? `Найдено: "${foundName}" — ${foundSub}` : `Найдено: "${foundName}"`
    body.appendChild(note)
}

export function renderArtistBio(artist: GeniusArtist, maxLen: number, anchor: HTMLElement, originalArtist: string): void {
    const raw = artist.description?.html
    const empty = isGeniusDescriptionEmpty(raw)
    const text = empty ? 'Описание ещё не добавлено' : (raw as string)
    renderTextBlock({ id: 'genius-info-bio', title: 'Биография', text, url: artist.url, anchor, maxLen })

    if (normalize(artist.name) !== normalize(originalArtist))
        appendFoundNote('genius-info-bio', artist.name)
}

export function renderTrackAbout(data: TrackInfo, anchor: HTMLElement, maxLen: number, originalTitle: string, originalArtist: string): void {
    const empty = isGeniusDescriptionEmpty(data.description)
    const desc = empty ? 'Описание ещё не добавлено' : data.description
    renderTextBlock({ id: 'genius-info-track', title: 'О треке', text: desc, url: data.url, anchor, maxLen })

    const titleMatch = normalize(data.foundTitle) === normalize(originalTitle)
    const artistMatch = originalArtist
        .split(',').map(a => normalize(a.trim()))
        .some(a => a.includes(normalize(data.foundArtist)) || normalize(data.foundArtist).includes(a))

    if (!titleMatch || !artistMatch)
        appendFoundNote('genius-info-track', data.foundTitle, data.foundArtist)
}

export function renderAlbumDesc(album: GeniusAlbum, anchor: HTMLElement, originalAlbum: string, originalArtist: string): void {
    const raw = album.description_annotation?.annotations?.[0]?.body?.html
    const empty = isGeniusDescriptionEmpty(raw)
    const text = empty ? 'Описание ещё не добавлено' : (raw as string)
    renderTextBlock({ id: 'genius-info-album', title: 'Об альбоме', text, url: album.url, anchor, collapsible: true })
    initCollapsible('genius-info-album')

    if (normalize(album.name) !== normalize(originalAlbum))
        appendFoundNote('genius-info-album', album.name)
}

// ─── Утилиты ─────────────────────────────────────────────────────────────

export function renderLoading(afterEl: HTMLElement, id: string, title: string, collapsed = false) {
    // createInfoBlock уже сам делает removeBlock(id), второй вызов был лишним
    const block = createInfoBlock(id, title)

    const header = block.querySelector('.genius-info-block__header') as HTMLElement
    header.appendChild(buildSkeletonBadge())

    if (!collapsed) {
        const body = document.createElement('div')
        body.className = 'genius-info-block__body'
        body.appendChild(buildSkeletonLines(3, '60%'))
        block.appendChild(body)
    }

    afterEl.insertAdjacentElement('afterend', block)
    return block
}

export function setEmpty(block: HTMLElement) {
    block.querySelector('.genius-skeleton-badge')?.remove()

    let body = block.querySelector('.genius-info-block__body') as HTMLElement | null
    if (!body) {
        body = document.createElement('div')
        body.className = 'genius-info-block__body'
        block.appendChild(body)
    }

    body.innerHTML = ''
    const p = document.createElement('p')
    p.className = 'genius-info-block__text'

    const error = getLastError()
    p.textContent = error ? getErrorMessage(error) : 'Ничего не найдено ＞︿＜'

    body.appendChild(p)
}

export function renderNoToken(anchor: HTMLElement, id: string, title: string, collapsible = false): void {
    removeBlock(id)
    const block = createInfoBlock(id, title)
    anchor.insertAdjacentElement('afterend', block)

    const body = document.createElement('div')
    body.className = 'genius-info-block__body'
    if (collapsible) {
        body.style.height = '0'
        body.style.overflow = 'hidden'
    }
    body.innerHTML = `
        <div class="genius-info-block__notice">
            <span class="genius-info-block__notice-icon">🔑</span>
            <div>
                <div class="genius-info-block__notice-title">Нужен токен Genius</div>
                <div class="genius-info-block__notice-text">Укажите его в настройках аддона</div>
            </div>
        </div>
    `
    block.appendChild(body)
    if (collapsible) initCollapsible(id)
}

// ─── Коллапс альбома ──────────────────────────────────────────────────────

export function initCollapsible(blockId: string): void {
    const block = document.getElementById(blockId)
    if (!block) return
    const header = block.querySelector('.genius-info-block__header') as HTMLElement
    const h2 = block.querySelector('.genius-info-block__title') as HTMLElement
    const badge = block.querySelector('.genius-info-block__badge') as HTMLElement | null
    const body = block.querySelector('.genius-info-block__body') as HTMLElement

    const arrow = document.createElement('span')
    arrow.className = 'genius-info-block__arrow'
    arrow.textContent = '›'
    arrow.style.transform = 'rotate(0deg)'
    h2.prepend(arrow)

    let collapsed = true
    let currentAnim: Animation | null = null

    header.onclick = () => {
        collapsed = !collapsed
        currentAnim?.cancel()

        const fromH = collapsed ? body.scrollHeight : 0
        const toH = collapsed ? 0 : getHeight(body)

        currentAnim = animateHeight(body, fromH, toH, 300, () => {
            if (collapsed) {
                body.style.height = '0'
                body.style.overflow = 'hidden'
            } else {
                body.style.height = ''
            }
            currentAnim = null
        })

        arrow.style.transform = collapsed ? 'rotate(0deg)' : 'rotate(90deg)'
        block.classList.toggle('is-expanded', !collapsed)
    }
    badge?.addEventListener('click', e => e.stopPropagation())
}

// ─── Контекстное меню для блока «Текст» ──────────────────────────────────

function ymIcon(id: string): string {
    return `<svg class="genius-menu__item-icon" aria-hidden="true"><use href="/icons/sprite.svg#${id}"/></svg>`
}

// html не передан (инструментал) — в меню остаётся только «Открыть в Genius»
export function attachLyricsContextMenu(block: HTMLElement, url: string, html?: string): void {
    block.querySelector('.genius-info-block__menu-btn')?.remove()
    block.querySelector('.genius-info-block__badge')?.remove()

    const header = block.querySelector('.genius-info-block__header') as HTMLElement

    const btn = document.createElement('button')
    btn.className = 'genius-info-block__menu-btn'
    btn.setAttribute('aria-label', 'Меню')
    btn.innerHTML = `<svg style="width:1.25rem;height:1.25rem;fill:currentColor"><use href="/icons/sprite.svg#more_xxs"/></svg>`
    header.appendChild(btn)

    let menu: HTMLElement | null = null

    const closeMenu = () => {
        if (!menu) return
        menu.style.opacity = '0'
        const dying = menu
        menu = null
        document.removeEventListener('click', onOutsideClick, true)
        window.removeEventListener('scroll', closeMenu, true)
        setTimeout(() => dying.remove(), 150)
    }

    const onOutsideClick = (e: MouseEvent) => {
        if (menu && !menu.contains(e.target as Node) && !btn.contains(e.target as Node)) {
            closeMenu()
        }
    }

    btn.addEventListener('click', (e) => {
        e.stopPropagation()

        if (menu) {
            closeMenu()
            return
        }

        // Wrapper как у ЯМ (верхний уровень)
        menu = document.createElement('div')
        menu.className = 'genius-menu__wrapper'
        menu.setAttribute('role', 'menu')
        menu.setAttribute('tabindex', '0')
        menu.style.opacity = '0'
        menu.style.transition = 'opacity 0.15s ease'

        // ─── Открыть в Genius ───
        const itemGenius = document.createElement('button')
        itemGenius.className = 'genius-menu__item'
        itemGenius.setAttribute('type', 'button')
        itemGenius.setAttribute('role', 'menuitem')
        itemGenius.setAttribute('tabindex', '-1')

        const geniusContent = document.createElement('span')
        geniusContent.className = 'genius-menu__item-content'
        geniusContent.innerHTML = `${ymIcon('link_xxs')}Открыть в Genius`
        itemGenius.appendChild(geniusContent)
        itemGenius.addEventListener('click', () => {
            window.open(url, '_blank', 'noopener,noreferrer')
            closeMenu()
        })

        // ─── Скопировать текст ───
        const itemCopy = document.createElement('button')
        itemCopy.className = 'genius-menu__item'
        itemCopy.setAttribute('type', 'button')
        itemCopy.setAttribute('role', 'menuitem')
        itemCopy.setAttribute('tabindex', '-1')

        const copyContent = document.createElement('span')
        copyContent.className = 'genius-menu__item-content'
        copyContent.innerHTML = `${ymIcon('lyrics_xxs')}Скопировать текст`
        itemCopy.appendChild(copyContent)
        itemCopy.addEventListener('click', () => {
            const tmp = document.createElement('div')
            tmp.innerHTML = html ?? ''
            navigator.clipboard.writeText(tmp.innerText).catch(() => {})
            closeMenu()
        })

        menu.appendChild(itemGenius)
        if (html !== undefined) menu.appendChild(itemCopy)

        document.body.appendChild(menu)

        const btnRect = btn.getBoundingClientRect()
        const menuW = menu.offsetWidth
        const menuH = menu.offsetHeight

        // Horizontal positioning
        let left = btnRect.right - menuW
        if (left < 8) left = 8
        if (left + menuW > window.innerWidth - 8) left = window.innerWidth - menuW - 8

        // Vertical positioning
        let top = btnRect.bottom + 6
        if (top + menuH > window.innerHeight - 8) {
            // Not enough space below, try above
            top = btnRect.top - menuH - 6
            // If still not enough space above, align to bottom of viewport
            if (top < 8) top = window.innerHeight - menuH - 8
        }

        menu.style.position = 'fixed'
        menu.style.top = `${top}px`
        menu.style.left = `${left}px`
        menu.style.zIndex = '9999'

        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                if (!menu) return
                menu.style.opacity = '1'
            })
        })

        document.addEventListener('click', onOutsideClick, true)
        window.addEventListener('scroll', closeMenu, { capture: true, passive: true })
    })
}