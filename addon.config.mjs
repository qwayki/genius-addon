const addonConfig = {
    id: 'genius-info',
    directoryName: 'genius-info',
    name: 'Genius Info',
    description: 'Добавляет биографии артистов, описания альбомов и аннотации к текстам из Genius.',
    version: '0.2.2',
    author: 'qwayki',
    image: 'logo.jpg',
    banner: 'banner.jpg',
    libraryLogo: '',
    tags: ['genius', 'biography', 'lyrics', 'annotations'],
    dependencies: [],
    allowedUrls: [
        'https://api.genius.com',
        'https://genius.com',
        'https://images.genius.com',
        'https://filepicker-images.genius.com',
    ],
    // стили трогают нативные элементы ЯМ (.ym-dark-theme / .ym-light-theme, :root), поэтому не изолируем их
    cssScope: 'global',
    supportedVersions: [],
}

export default addonConfig
