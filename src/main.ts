import './style.css'
import { Game } from './game';
import { Clock } from 'three';
import { Lobby } from './lobby';
import { Village } from './village';
import { loadOrCreateSave } from './save';
import { Character } from './character';
import { playLobbyMusic } from './audioManager';
import { SettingMenu } from './settingMenu';
import { loadLevelMap } from './gltf';

const lobbyMusic = playLobbyMusic()
const lobbySetting = new SettingMenu(() => lobbyMusic, () => ({ level: 'Lobby' }))
const save = loadOrCreateSave()
const village = new Village(save, building => lobby.open(building))
const lobby = new Lobby(save, async (team, levelKey, reserve) => {
  village.remove()
  lobbySetting.remove()
  const loading = document.createElement('div')
  loading.className = 'loadingMap'
  loading.textContent = 'Loading...'
  document.body.append(loading)
  try {
    await loadLevelMap(levelKey)
  } catch {
    loading.textContent = 'The map could not be loaded. Reload the page to try again.'
    return
  }
  loading.remove()
  startGame(team, levelKey, reserve)
}, () => village.show())

function startGame(team: Character[], levelKey: string, reserve?: Character) {
  lobbyMusic.stop()
  const game = new Game(team, levelKey, reserve)

  window.addEventListener('resize', () => {
    game.renderer.setSize(window.innerWidth, window.innerHeight)
    game.camera.aspect = window.innerWidth / window.innerHeight
    game.camera.updateProjectionMatrix()
  })

  const keydown: Record<string, boolean> = {}
  const clock = new Clock()

  function animation() {
    if (keydown["q"])
      game.cameraControle.orbit.theta += 0.02
    if (keydown["e"])
      game.cameraControle.orbit.theta -= 0.02

    if (keydown["d"])
      game.cameraControle.delta.x += game.cameraControle.orbit.radius / 100
    if (keydown["a"])
      game.cameraControle.delta.x -= game.cameraControle.orbit.radius / 100

    if (keydown["s"])
      game.cameraControle.delta.y += game.cameraControle.orbit.radius / 100
    if (keydown["w"])
      game.cameraControle.delta.y -= game.cameraControle.orbit.radius / 100

    game.cameraControle.update()
    game.selector.update();
    game.ui.update()
    game.gameLogic.grid.update(clock.getDelta())
    game.gameLogic.checkEnd()

    game.renderer.render(game.scene, game.camera);
  }
  game.renderer.setAnimationLoop(animation)

  document.addEventListener("keydown", (ev) => {
    keydown[ev.key] = true;
  })
  document.addEventListener("keyup", (ev) => {
    keydown[ev.key] = false;
  })
  document.addEventListener("wheel", (ev) => {
    if (!(ev.target instanceof HTMLCanvasElement))
      return
    const delta = game.cameraControle.orbit
    delta.radius += ev.deltaY / 200;
    if (delta.radius < 2.5)
      delta.radius = 2.5
    delta.y = delta.radius;
  })
}
