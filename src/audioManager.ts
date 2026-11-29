import { Audio, AudioListener, Object3D } from 'three';

export type VolumeKind = 'main' | 'sfx' | 'music'

const musicGain = 0.1
const defaultMusic = 'music_test.mp3'
const volumesKey = "miniGameVolumes"
const lobbyMusic = 'lobbyMusic.mp3'

function defaultVolumes(): Record<VolumeKind, number> {
    return { main: 1, sfx: 1, music: 0.5 }
}

function loadVolumes() {
    const volumes = defaultVolumes()
    try {
        const saved = JSON.parse(localStorage.getItem(volumesKey) ?? "null")
        for (const kind of Object.keys(volumes) as VolumeKind[])
            if (typeof saved?.[kind] === "number")
                volumes[kind] = saved[kind]
    } catch (error) {
        console.warn("Volumes could not be loaded", error)
    }
    return volumes
}

function saveVolumes(volumes: Record<VolumeKind, number>) {
    try {
        localStorage.setItem(volumesKey, JSON.stringify(volumes))
    } catch (error) {
        console.warn("Volumes could not be saved", error)
    }
}

export function playLobbyMusic() {
    const element = document.createElement('audio')
    const volumes = loadVolumes()
    const listeners = new AbortController()
    const applyVolume = () => element.volume = volumes.main * volumes.music * musicGain
    element.loop = true
    applyVolume()
    element.src = lobbyMusic
    const play = () => element.play().then(() => listeners.abort(), () => { })
    for (const type of ['pointerdown', 'keydown'])
        document.addEventListener(type, play, { signal: listeners.signal })
    play()
    return {
        volumes,
        setVolume(kind: VolumeKind, value: number) {
            volumes[kind] = value
            applyVolume()
            saveVolumes(volumes)
        },
        stop() {
            listeners.abort()
            element.pause()
            element.removeAttribute('src')
        },
    }
}

export class AudioManager {
    volumes = loadVolumes()

    private listener = new AudioListener()
    private music = new Audio(this.listener)
    private musicElement = document.createElement('audio')
    private loaded = false
    private started = false

    constructor(camera: Object3D, music = defaultMusic) {
        camera.add(this.listener)
        this.musicElement.loop = true
        this.music.setMediaElementSource(this.musicElement)
        this.applyVolumes()
        this.loadMusic(music)

        for (const type of ['pointerdown', 'keydown'])
            document.addEventListener(type, () => this.start(), { once: true })
        this.start()
    }

    private loadMusic(file: string) {
        this.musicElement.oncanplay = () => {
            this.loaded = true
            this.tryPlay()
        }
        this.musicElement.onerror = () => {
            if (file !== defaultMusic)
                this.loadMusic(defaultMusic)
        }
        this.musicElement.src = file
    }

    setVolume(kind: VolumeKind, value: number) {
        this.volumes[kind] = value
        this.applyVolumes()
        saveVolumes(this.volumes)
    }

    playChime() {
        const context = this.listener.context
        if (!this.started || context.state !== "running")
            return
        const volume = this.volumes.main * this.volumes.sfx * 0.2
        if (volume <= 0)
            return
        const notes = [660, 880]
        notes.forEach((frequency, index) => {
            const start = context.currentTime + index * 0.12
            const oscillator = context.createOscillator()
            const gain = context.createGain()
            oscillator.type = "triangle"
            oscillator.frequency.value = frequency
            gain.gain.setValueAtTime(volume, start)
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.2)
            oscillator.connect(gain).connect(context.destination)
            oscillator.start(start)
            oscillator.stop(start + 0.2)
        })
    }

    private applyVolumes() {
        this.music.setVolume(this.volumes.main * this.volumes.music * musicGain)
    }

    private start() {
        if (this.started)
            return
        const context = this.listener.context
        context.resume().then(() => {
            if (this.started || context.state !== "running")
                return
            this.started = true
            this.tryPlay()
        })
    }

    private tryPlay() {
        if (this.started && this.loaded && this.musicElement.paused)
            this.musicElement.play().catch(error => console.warn("Music could not be played", error))
    }
}
