import { UIAbility } from '@kit.AbilityKit'
import { webview } from '@kit.ArkWeb'
import { window } from '@kit.ArkUI'

export default class EntryAbility extends UIAbility {
  onCreate(): void {
    webview.WebviewController.initializeWebEngine()
  }

  onWindowStageCreate(stage: window.WindowStage): void {
    stage.loadContent('pages/Index')
  }
}
