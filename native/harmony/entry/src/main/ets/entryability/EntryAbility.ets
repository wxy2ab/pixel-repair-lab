import { UIAbility } from '@kit.AbilityKit'
import { webview } from '@kit.ArkWeb'
import { window } from '@kit.ArkUI'

export default class EntryAbility extends UIAbility {
  onCreate(): void {
    webview.WebviewController.initializeWebEngine()
  }

  onWindowStageCreate(stage: window.WindowStage): void {
    stage.getMainWindow().then((mainWindow: window.Window) => {
      return mainWindow.setWindowSystemBarProperties({
        statusBarColor: '#172235',
        statusBarContentColor: '#e9eef7',
        navigationBarColor: '#0f1624',
        navigationBarContentColor: '#e9eef7'
      })
    }).catch((error: Error) => console.warn('System bar colors: ' + error.message))
    stage.loadContent('pages/Index')
  }
}
