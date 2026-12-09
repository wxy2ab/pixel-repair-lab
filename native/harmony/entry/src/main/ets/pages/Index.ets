import { common } from '@kit.AbilityKit'
import { webview } from '@kit.ArkWeb'
import { window } from '@kit.ArkUI'
import { GardenDocuments } from '../files/Documents'
import { GAME_HOME, installGameAssets, isGameUrl } from '../web/GameAssets'

class GameFullscreenBridge {
  active: boolean = false
  private changed: () => void

  constructor(changed: () => void) {
    this.changed = changed
  }

  setActive(active: boolean): void {
    this.active = active
    this.changed()
  }
}

@Entry
@Component
struct Index {
  private controller: webview.WebviewController = new webview.WebviewController()
  private documents?: GardenDocuments
  private fullscreen?: FullScreenExitHandler
  private attached: boolean = false
  private gameFullscreen: GameFullscreenBridge = new GameFullscreenBridge(() => this.syncSystemBars())
  private pageVisible: boolean = true
  private immersive: boolean = false
  private barUpdates: Promise<void> = Promise.resolve()
  private previousLayout?: boolean
  private previousBars?: window.SystemBarProperties

  private syncSystemBars(): void {
    const active = this.pageVisible && (this.gameFullscreen.active || this.fullscreen !== undefined)
    if (this.immersive === active) return
    this.immersive = active
    const context = getContext(this) as common.UIAbilityContext
    // Complete an in-flight window update before applying a later exit or re-entry.
    this.barUpdates = this.barUpdates.then(async () => {
      if (this.immersive !== active) return
      const win = context.windowStage.getMainWindowSync()
      if (active && this.previousLayout === undefined) {
        this.previousLayout = win.getImmersiveModeEnabledState()
        this.previousBars = win.getWindowSystemBarProperties()
      }
      if (this.previousLayout === undefined) return
      win.setImmersiveModeEnabledState(active || this.previousLayout)
      const bars: window.SpecificSystemBar[] = ['status', 'navigationIndicator', 'navigation']
      for (const bar of bars) {
        try {
          await win.setSpecificSystemBarEnabled(bar, !active)
        } catch (error) {
          console.warn('System bar ' + bar + ': ' + String(error))
        }
      }
      if (!active) {
        if (this.previousBars) await win.setWindowSystemBarProperties(this.previousBars)
        this.previousLayout = undefined
        this.previousBars = undefined
      }
    }).catch((error: Error) => console.warn('System bars: ' + error.message))
  }

  onPageHide(): void {
    this.pageVisible = false
    this.syncSystemBars()
  }

  onPageShow(): void {
    this.pageVisible = true
    this.syncSystemBars()
  }

  private resetFullscreen(): void {
    this.fullscreen = undefined
    this.gameFullscreen.setActive(false)
  }

  aboutToDisappear(): void {
    this.resetFullscreen()
  }

  onBackPress(): boolean {
    if (this.fullscreen) {
      this.fullscreen.exitFullScreen()
      return true
    }
    if (this.gameFullscreen.active) {
      this.gameFullscreen.setActive(false)
      this.controller.runJavaScript("window.dispatchEvent(new Event('pixel-repair-exit-fullscreen'))")
        .catch((error: Error) => console.warn('Exit game fullscreen: ' + error.message))
      return true
    }
    if (this.attached && this.controller.accessBackward()) {
      this.controller.backward()
      return true
    }
    return false
  }

  build() {
    Column() {
      Web({ src: '', controller: this.controller })
        .width('100%')
        .height('100%')
        .javaScriptAccess(true)
        .domStorageAccess(true)
        .fileAccess(false)
        .javaScriptProxy({
          object: this.gameFullscreen,
          name: 'pixelRepairFullscreen',
          methodList: ['setActive'],
          controller: this.controller,
          permission: '{"javascriptProxyPermission":{"urlPermissionList":[{"scheme":"https","host":"pixelrepair.local","port":"","path":"/index.html"}]}}'
        })
        .onControllerAttached(() => {
          const context = getContext(this) as common.UIAbilityContext
          installGameAssets(this.controller, context.resourceManager)
          this.documents = new GardenDocuments(context)
          this.attached = true
          this.controller.loadUrl(GAME_HOME)
        })
        .onLoadIntercept((event) => {
          if (!event) return false
          const url = event.data.getRequestUrl()
          return url !== 'about:blank' && !isGameUrl(url)
        })
        .onPageBegin(() => this.resetFullscreen())
        .onRenderExited(() => this.resetFullscreen())
        .onPageEnd((event) => {
          if (event && isGameUrl(event.url) && isGameUrl(this.controller.getUrl())) {
            this.documents?.installDownloadBridge(this.controller)
          }
        })
        .onShowFileSelector((event) => {
          if (!event || !this.documents || !isGameUrl(this.controller.getUrl())) return false
          this.documents.choose(event.result)
          return true
        })
        .onPrompt((event) => {
          if (!event || !this.documents || !isGameUrl(event.url) || !isGameUrl(this.controller.getUrl())) return false
          if (event.message !== 'pixel-repair-save' && event.message !== 'pixel-repair-file-error') return false
          event.result.handlePromptConfirm('')
          if (event.message === 'pixel-repair-save') this.documents.save(event.value)
          else this.documents.showError()
          return true
        })
        .onFullScreenEnter((event) => {
          if (!event) return
          this.fullscreen = event.handler
          this.syncSystemBars()
        })
        .onFullScreenExit(() => {
          this.fullscreen = undefined
          this.syncSystemBars()
        })
    }
    .width('100%')
    .height('100%')
    .backgroundColor('#0f1624')
    // Extend only the background under the system bars. The Web view stays in the safe area.
    .expandSafeArea([SafeAreaType.SYSTEM], [SafeAreaEdge.TOP, SafeAreaEdge.BOTTOM])
  }
}
