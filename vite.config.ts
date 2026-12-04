export default {
    base: './',
    build: {
        target: 'esnext'
    },
    define: {
        __APP_VERSION__: JSON.stringify((process.env.GITHUB_SHA ?? 'dev').slice(0, 7))
    }
}
