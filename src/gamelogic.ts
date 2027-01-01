import { Game } from "./game";
import { Grid } from "./grid";
import { levels } from './gltf';
import { Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Scene, Vector2, Vector3 } from "three";
import { applyGroundZones, drawGroundZones, GroundZone } from "./groundZone";
import { Selector } from "./selector";
import { CameraControle } from "./cameraControle";
import { Character, createCharacter } from "./character";
import { Piece, PieceConfig } from "./piece";
import { concentrationRegen } from "./action";
import { bark } from "./bark";
import { combatMvp, isDeadly, grantDefeatResults, grantVictoryRewards } from "./rewards";
import { pendingGestures } from "./lastGesture";
import { Drug, drugAction, drugs, drugStock } from "./drug";
import { loadSave } from "./save";
import { BondType, heroBonds, heroBondTypes } from "./bond";
import { allEnemiesDefeated, allHeroesDefeated, EndCondition } from "./endCondition";

const STATE = {
    Placement: {},
    PlayerTurn: {},
    AiTurn: {},
    Victory: {},
    Defeat: {},
} as const satisfies Record<string, {

}>;

export class GameLogic {
    grid: Grid
    state: keyof typeof STATE = "Placement"
    startCells: Vector2[] = []
    victory: EndCondition
    defeat: EndCondition
    heroes: Piece[] = []
    private bonds: Record<string, number> = {}
    private bondTypes: Record<string, BondType> = {}
    private teammates: Character[] = []
    rewards: string[] = []
    levelKey: string
    groundZones: GroundZone[] = []
    zoneGroup = new Group()
    round = 1
    reserve?: Character
    arrival?: Piece
    drugStock: Record<Drug, number> = { volonthium: 0, comprehiensium: 0 }


    constructor(
        scene: Scene,
        cameraControle: CameraControle,
        team: Character[],
        levelKey: string,
        reserve?: Character,
    ) {
        this.levelKey = levelKey
        this.reserve = reserve
        const save = loadSave()
        this.bonds = save.bonds ?? {}
        this.bondTypes = save.bondTypes ?? {}
        this.teammates = reserve ? [...team, reserve] : team
        this.drugStock = { volonthium: drugStock(save, "volonthium"), comprehiensium: drugStock(save, "comprehiensium") }
        scene.add(this.zoneGroup)
        const desLevel1 = levels.getLevel(levelKey)
        this.grid = new Grid(levels.maps[desLevel1.map])
        this.grid.lastGestures = isDeadly(levelKey)
        this.victory = desLevel1.victory ?? allEnemiesDefeated
        this.defeat = desLevel1.defeat ?? allHeroesDefeated
        this.drawTargetCells(scene)
        scene.add(this.grid.scene)
        cameraControle.boundMax.setScalar(this.grid.gridsize / 2)
        cameraControle.boundMin.setScalar(-this.grid.gridsize / 2)
        this.startCells = desLevel1.startCells.map(([x, y]) => new Vector2(x, y)).filter(cell => this.grid.isFree(cell))
        team.slice(0, this.startCells.length).forEach((character, index) => {
            this.heroes.push(this.addHero(character, this.startCells[index]))
        })
        for (const [x, y, entity, player] of desLevel1.entities) {
            const config: PieceConfig = levels.entities[entity]
            this.grid.add(config, createCharacter(entity, config.rarity, config.characterClass), new Vector2(x, y), player)
        }
        for (const hero of this.heroes)
            hero.openBattle()
        if (this.heroes.length) {
            const center = new Vector3()
            for (const hero of this.heroes)
                center.add(hero.obj.position)
            center.divideScalar(this.heroes.length)
            cameraControle.jumpTo(center, center.z > 1 ? 0 : Math.PI)
        }


    }

    isStartCell(pos: Vector2) {
        return this.startCells.some(cell => cell.equals(pos))
    }

    startBattle() {
        if (this.state === "Placement")
            this.state = "PlayerTurn"
        const speaker = this.heroes[Math.floor(Math.random() * this.heroes.length)]
        if (speaker)
            bark(speaker, "start")
    }

    checkEnd() {
        if (this.state !== "PlayerTurn" && this.state !== "AiTurn")
            return
        if (pendingGestures(this.grid).length)
            return
        const battle = { grid: this.grid, round: this.round }
        const reinforcementWaiting = !!this.reserve && allHeroesDefeated.check(battle) && this.startCells.some(cell => this.grid.isFree(cell))
        if (this.defeat.check(battle) && !reinforcementWaiting) {
            this.state = "Defeat"
            this.rewards = grantDefeatResults(this.heroes, this.levelKey)
        }
        else if (this.victory.check(battle)) {
            this.state = "Victory"
            this.rewards = grantVictoryRewards(this.heroes, this.levelKey)
            const speaker = combatMvp(this.heroes) ?? this.heroes.find(hero => hero.healt > 0)
            if (speaker)
                bark(speaker, "victory")
        }
    }

    private callReinforcement() {
        if (!this.reserve || !this.heroes.some(hero => hero.healt <= 0))
            return
        this.grid.removeDead()
        const cell = this.startCells.find(cell => this.grid.isFree(cell))
        if (!cell)
            return
        const character = this.reserve
        this.reserve = undefined
        this.arrival = this.addHero(character, cell)
        this.heroes.push(this.arrival)
    }

    private addHero(character: Character, cell: Vector2) {
        const piece = this.grid.add(levels.entities[character.entity as keyof typeof levels.entities], character, cell, true)
        if (character.injured)
            piece.healt = Math.ceil(piece.maxHealt / 2)
        piece.bonds = heroBonds(this.bonds, character, this.teammates)
        piece.bondTypes = heroBondTypes(this.bondTypes, character, this.teammates)
        piece.actions = [...piece.actions, ...drugs.filter(drug => this.drugStock[drug] > 0).map(drugAction)]
        return piece
    }

    private drawTargetCells(scene: Scene) {
        const group = new Group()
        for (const cell of [...this.victory.cells ?? [], ...this.defeat.cells ?? []]) {
            const pos = this.grid.gridToWorldPos(cell.clone())
            const block = new Mesh(
                new PlaneGeometry(0.9, 0.9),
                new MeshBasicMaterial({ color: Color.NAMES.gold, opacity: 0.45, transparent: true })
            )
            block.rotateX(-Math.PI / 2)
            block.position.set(pos.x, .006, pos.y)
            group.add(block)
        }
        scene.add(group)
    }

    addGroundZone(zone: GroundZone) {
        this.groundZones.push(zone)
        drawGroundZones(this.zoneGroup, this.groundZones, this.grid)
    }

    endTurn() {
        if (this.state !== "PlayerTurn" && this.state !== "AiTurn")
            return
        for (const piece of this.grid.getPieces(this.state === "PlayerTurn"))
            piece.endOwnTurn()
        this.state = this.state === "PlayerTurn" ? "AiTurn" : "PlayerTurn"
        if (this.state === "PlayerTurn")
            this.round++
        this.groundZones = applyGroundZones(this.groundZones, this.grid, this.state === "PlayerTurn")
        drawGroundZones(this.zoneGroup, this.groundZones, this.grid)
        if (this.state === "PlayerTurn")
            this.callReinforcement()
        for (const piece of this.grid.getPieces(this.state === "PlayerTurn"))
            piece.startOwnTurn(concentrationRegen)
        this.grid.removeDead()
        for (const piece of this.grid.getPieces(this.state === "PlayerTurn"))
            piece.standAlone()
    }
}
