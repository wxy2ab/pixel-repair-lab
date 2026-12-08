import { common } from '@kit.AbilityKit'
import { webview } from '@kit.ArkWeb'
import { window } from '@kit.ArkUI'
import { GardenDocuments } from '../files/Documents'
import { GAME_HOME, installGameAssets, isGameUrl } from '../web/GameAssets'

@Entry
@Component
struct Index {
  private controller: webview.WebviewController = new webview.WebviewController()
  private documents?: GardenDocuments
  private fullscreen?: FullScreenExitHandler
  private attached: boolean = false

  private setSystemBars(visible: boolean): void {
    const context = getContext(this) as common.UIAbilityContext
    window.getLastWindow(context).then((win: window.Window) => {
      return win.setWindowSystemBarEnable(visible ? ['status', 'navigation'] : [])
    }).catch((error: Error) => console.warn('System bars: ' + error.message))
  }

  onBackPress(): boolean {
    if (this.fullscreen) {
      this.fullscreen.exitFullScreen()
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
          this.setSystemBars(false)
        })
        .onFullScreenExit(() => {
          this.fullscreen = undefined
          this.setSystemBars(true)
        })
    }
    .width('100%')
    .height('100%')
    .backgroundColor('#0f1624')
    // Extend only the background under the system bars. The Web view stays in the safe area.
    .expandSafeArea([SafeAreaType.SYSTEM], [SafeAreaEdge.TOP, SafeAreaEdge.BOTTOM])
  }
}
