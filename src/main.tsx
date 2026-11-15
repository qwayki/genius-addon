// src/main.tsx — точка входа аддона

import { defineAddon } from '@pulsesync/addon-sdk'
// @ts-ignore
import addonConfig from '../addon.config.mjs'

import { settings } from './settings'
import { mount, cleanupInjected } from './mount'
import './genius/styles.css'
import { evictExpired } from './genius/api'
import { setDevMode } from './logger'

export default defineAddon({
    id: addonConfig.id,
    settings,
    async start(api) {
        setDevMode(settings.store.devMode)
        api.onCleanup(api.settings.onChange(() => setDevMode(settings.store.devMode)))

        evictExpired()

        mount(api)

        // Всё, что мы добавили в DOM (блоки, меню, служебные флаги), убираем при выключении
        api.onCleanup(cleanupInjected)
    },
})
