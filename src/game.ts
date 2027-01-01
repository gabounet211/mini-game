import { AmbientLight, Color, DirectionalLight, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from "three";
import { Ui } from "./ui";
import { CameraControle } from "./cameraControle";
import { Selector } from "./selector";
import { GameLogic } from "./gamelogic";
import { AudioManager } from "./audioManager";
import { Character } from "./character";
import { levels } from "./gltf";
import { concentrationBreakEvent, phylacteryEvent } from "./piece";
import { showStory, storyBefore } from "./story";
import { traitEvent } from "./trait";
import { barkEvent } from "./bark";
import { testDoubt } from "./doubt";
import { reactionEvent } from "./reaction";
import { engravingEvent } from "./engraving";
import { playShakenTurn } from "./shaken";
import { makeLastGesture, pendingGestures } from "./lastGesture";



export class Game {
    ui = new Ui(this)
    renderer: WebGLRenderer;
    camera: PerspectiveCamera;
    cameraControle: CameraControle;
    scene = new Scene();
    light: AmbientLight;
    sun: DirectionalLight;
    gameLogic: GameLogic
    selector: Selector;
    audio: AudioManager;
    busy = false
    private settling?: Promise<void>

    constructor(team: Character[], levelKey: string, reserve?: Character) {
        this.renderer = new WebGLRenderer({
            antialias: true,
            alpha: true
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight)
        document.body.appendChild(this.renderer.domElement)
        this.renderer.domElement.onselectstart = () => {
            return false
        }

        this.camera = new PerspectiveCamera(
            75,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        this.cameraControle = new CameraControle(this.camera, new Vector3(), new Vector3())
        this.audio = new AudioManager(this.camera, levels.getLevel(levelKey).music)

        this.light = new AmbientLight(Color.NAMES.white, 1);
        this.scene.add(this.light)
        this.sun = new DirectionalLight(Color.NAMES.white, 1.5)
        this.sun.position.set(5, 10, 3)
        this.scene.add(this.sun)

        concentrationBreakEvent.notify = (piece, lost) => this.ui.showBanner(piece.name + " is hit and loses " + lost + " concentration")
        barkEvent.notify = (piece, text, rank) => this.ui.showBark(piece, text, rank)
        reactionEvent.notify = text => this.ui.announce(text)
        engravingEvent.notify = text => this.ui.announce(text)
        traitEvent.notify = (piece, key) => this.ui.announceTrait(piece, key)
        phylacteryEvent.notify = lich => this.ui.showBanner("The phylactery is destroyed · " + lich.name + " can now be killed")
        this.gameLogic = new GameLogic(this.scene, this.cameraControle, team, levelKey, reserve);
        this.selector = new Selector(this.cameraControle, this.gameLogic, this.ui)
        this.scene.add(this.selector.obj)
        this.scene.add(this.selector.block)
        this.scene.add(this.selector.placementZone)
        this.scene.add(this.selector.areaPreview)
        if (this.gameLogic.state === "Placement") {
            this.ui.setEndTurnLabel('Start battle')
            this.ui.showBanner('Place your heroes')
        }
        this.announceTurn()
        const level = levels.getLevel(levelKey)
        showStory(storyBefore(levelKey, level.chapter, level.title))
    }

    endTurn() {
        if (this.gameLogic.state === "Placement") {
            this.selector.endPlacement()
            this.gameLogic.startBattle()
            this.ui.setEndTurnLabel('End turn')
            this.announceTurn()
            this.playDoubt()
            return
        }
        if (this.busy || this.gameLogic.state !== "PlayerTurn")
            return
        this.selector.unselect()
        this.gameLogic.endTurn()
        this.announceTurn()
        this.playAiTurn()
    }

    announceTurn() {
        const state = this.gameLogic.state
        if (state !== "PlayerTurn" && state !== "AiTurn")
            return
        const arrival = this.gameLogic.arrival
        this.gameLogic.arrival = undefined
        this.ui.showBanner(state === "PlayerTurn" ? "Your turn" + (arrival ? " · " + arrival.name + " joins the battle" : "") : "Enemy turn")
        this.audio.playChime()
    }

    settleLastGestures() {
        this.settling ??= this.playLastGestures().finally(() => this.settling = undefined)
        return this.settling
    }

    private async playLastGestures() {
        const grid = this.gameLogic.grid
        if (this.gameLogic.state === "Victory" || this.gameLogic.state === "Defeat" || !pendingGestures(grid).length)
            return
        const wasBusy = this.busy
        this.busy = true
        this.selector.unselect()
        try {
            for (let piece = pendingGestures(grid)[0]; piece; piece = pendingGestures(grid)[0]) {
                await new Promise(resolve => setTimeout(resolve, 700))
                const alone = !this.gameLogic.reserve && !grid.getPieces(true).some(ally => ally !== piece && !ally.config.npc && (ally.healt > 0 || ally.gesturePending))
                this.ui.announce(makeLastGesture(piece, await this.ui.askLastGesture(piece, alone)))
                grid.removeDead()
            }
        } finally {
            this.busy = wasBusy
        }
    }

    private async playAiTurn() {
        try {
            await this.settleLastGestures()
            const order = this.gameLogic.grid.getPieces(false)
                .map(piece => ({ piece, initiative: piece.config.behavior?.initiative(piece, this) ?? 0 }))
                .sort((a, b) => a.initiative - b.initiative)
            for (const { piece } of order) {
                this.gameLogic.checkEnd()
                if (this.gameLogic.state !== "AiTurn")
                    break
                if (piece.healt <= 0)
                    continue
                await new Promise(resolve => setTimeout(resolve, 500))
                await piece.config.behavior?.takeTurn(piece, this)
                this.gameLogic.grid.removeDead()
                await this.settleLastGestures()
            }
        } finally {
            this.gameLogic.endTurn()
            this.announceTurn()
            await this.settleLastGestures()
            this.playDoubt()
        }
    }

    private async playDoubt() {
        this.gameLogic.checkEnd()
        if (this.gameLogic.state !== "PlayerTurn")
            return
        const shaken = this.gameLogic.grid.getPieces(true).filter(piece => {
            const outcome = testDoubt(piece)
            if (outcome)
                this.ui.announce(piece.name + (outcome === "resolve" ? ' finds new resolve!' : ' is shaken and acts alone!'))
            return outcome === "shaken"
        })
        if (!shaken.length)
            return
        this.busy = true
        this.selector.unselect()
        try {
            for (const piece of shaken) {
                await new Promise(resolve => setTimeout(resolve, 1200))
                this.gameLogic.checkEnd()
                if (this.gameLogic.state !== "PlayerTurn")
                    break
                if (piece.healt <= 0)
                    continue
                await playShakenTurn(piece, this)
                this.gameLogic.grid.removeDead()
                await this.settleLastGestures()
            }
        } finally {
            this.busy = false
        }
    }
}

