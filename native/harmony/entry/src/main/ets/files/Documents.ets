import { common } from '@kit.AbilityKit'
import { promptAction } from '@kit.ArkUI'
import { webview } from '@kit.ArkWeb'
import { util } from '@kit.ArkTS'
import { fileIo, picker } from '@kit.CoreFileKit'

interface ExportedDocument {
  name: string
  text: string
}

export class GardenDocuments {
  private context: common.UIAbilityContext
  private saving: boolean = false

  constructor(context: common.UIAbilityContext) {
    this.context = context
  }

  showError(): void {
    promptAction.showToast({ message: $r('app.string.file_error') })
  }

  async installDownloadBridge(controller: webview.WebviewController): Promise<void> {
    try {
      const bytes = await this.context.resourceManager.getRawFileContent('downloads.js')
      const script = util.TextDecoder.create('utf-8').decodeToString(bytes)
      // Check the actual document at execution time as loading the packaged script is asynchronous.
      await controller.runJavaScript("if (location.origin === 'https://pixelrepair.local') {\n" + script + "\n}")
    } catch {
      console.error('Could not initialize local document exports.')
    }
  }

  async choose(result: FileSelectorResult): Promise<void> {
    const options = new picker.DocumentSelectOptions()
    options.maxSelectNumber = 1
    let uris: string[] = []
    try {
      uris = await new picker.DocumentViewPicker(this.context).select(options)
    } catch {
      this.showError()
    }
    result.handleFileList(uris)
  }

  async save(payload: string): Promise<void> {
    if (this.saving) return
    this.saving = true
    try {
      const document = JSON.parse(payload) as ExportedDocument
      if (!document || typeof document.name !== 'string' || typeof document.text !== 'string') {
        throw new Error('Invalid download')
      }
      const options = new picker.DocumentSaveOptions()
      options.newFileNames = [document.name.replace(/[\\/\x00-\x1f]/g, '_') || 'export.txt']
      const uris = await new picker.DocumentViewPicker(this.context).save(options)
      if (uris.length === 0) return

      const file = await fileIo.open(uris[0], fileIo.OpenMode.READ_WRITE | fileIo.OpenMode.TRUNC)
      try {
        if (document.text.length === 0) return
        const bytes = util.TextEncoder.create('utf-8').encodeInto(document.text)
        let position = 0
        while (position < bytes.byteLength) {
          const written = await fileIo.write(file.fd, bytes.buffer.slice(position))
          if (written === 0) throw new Error('Incomplete download')
          position += written
        }
      } finally {
        await fileIo.close(file)
      }
    } catch {
      this.showError()
    } finally {
      this.saving = false
    }
  }
}
